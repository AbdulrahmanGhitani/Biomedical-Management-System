"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, CheckCircle2, ClipboardCheck, Plus, Wrench } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, InlineError, PageLoading } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/stat-card";
import { useAuth } from "@/components/auth-provider";
import { ApiError } from "@/lib/api/contracts";
import { assetsApi, workOrdersApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useAppLanguage } from "@/lib/api/hooks";
import { useFeatureMutation, useFeatureQuery } from "@/lib/api/query-hooks";
import {
  calibrationRecordsModuleApi,
  maintenanceApi,
  maintenanceOccurrencesModuleApi,
  maintenancePlansModuleApi,
} from "@/lib/api/modules";
import { can } from "@/lib/permissions";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import type {
  Asset,
  CalibrationRecord,
  MaintenanceOccurrence,
  MaintenancePlan,
  WorkOrder,
} from "@/lib/types";

const planSchema = z.object({
  name: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(120),
  intervalDays: z.coerce.number().int().positive().max(3650),
});
const completionSchema = z.object({
  result: z.enum(["passed", "failed"]),
  notes: z.string().trim().max(500).optional(),
});
const calibrationSchema = z.object({
  assetId: z.string().min(1),
  date: z.string().min(1),
  dueDate: z.string().min(1),
  result: z.enum(["passed", "failed"]),
});
type PlanValues = z.input<typeof planSchema>;
type PlanOutput = z.output<typeof planSchema>;
type CompletionValues = z.infer<typeof completionSchema>;
type CalibrationValues = z.infer<typeof calibrationSchema>;
const emptyPlans: MaintenancePlan[] = [];
const emptyOccurrences: MaintenanceOccurrence[] = [];
const emptyCalibrations: CalibrationRecord[] = [];
const emptyAssets: Asset[] = [];
const statusLabels: Record<MaintenanceOccurrence["status"], TranslationKey> = {
  scheduled: "maintenanceStatusScheduled",
  due_soon: "maintenanceStatusDueSoon",
  overdue: "maintenanceStatusOverdue",
  completed: "maintenanceStatusCompleted",
};
const statusClasses: Record<MaintenanceOccurrence["status"], string> = {
  scheduled: "bg-muted text-muted-foreground",
  due_soon: "bg-primary/10 text-primary",
  overdue: "bg-destructive/10 text-destructive",
  completed: "bg-muted text-muted-foreground",
};

function errorMessage(error: unknown, t: (key: TranslationKey) => string) {
  if (error instanceof ApiError && error.status === 403) return t("apiForbidden");
  if (error instanceof ApiError && error.status === 404) return t("apiNotFound");
  if (error instanceof ApiError && error.requestId)
    return `${t("apiFailed")} · ${t("apiRequestId")}: ${error.requestId}`;
  return t("apiFailed");
}

export default function MaintenancePage() {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [tab, setTab] = useState<"schedule" | "plans" | "calibration">("schedule");
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [showCalibrationForm, setShowCalibrationForm] = useState(false);
  const [selectedOccurrence, setSelectedOccurrence] = useState<MaintenanceOccurrence | null>(null);
  const [correctiveWorkOrder, setCorrectiveWorkOrder] = useState<Omit<WorkOrder, "id"> | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const plansQuery = useFeatureQuery(apiQueryKeys.maintenance.list({ page: 1, perPage: 100 }), () =>
    maintenancePlansModuleApi.list({ page: 1, perPage: 100 }),
  );
  const occurrencesQuery = useFeatureQuery(
    apiQueryKeys.maintenance.list({ sortBy: "dueDate", sortDirection: "asc" }),
    () =>
      maintenanceOccurrencesModuleApi.list({
        page: 1,
        perPage: 100,
        sortBy: "dueDate",
        sortDirection: "asc",
      }),
  );
  const calibrationQuery = useFeatureQuery(
    ["maintenance", "calibration", { page: 1, perPage: 100 }],
    () =>
      calibrationRecordsModuleApi.list({
        page: 1,
        perPage: 100,
        sortBy: "dueDate",
        sortDirection: "asc",
      }),
  );
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list({ perPage: 100 }), () =>
    assetsApi.list(),
  );
  const createPlanMutation = useFeatureMutation(
    "maintenance",
    (input: Omit<MaintenancePlan, "id" | "active">) =>
      maintenancePlansModuleApi.create({ ...input, active: true }),
  );
  const completeMutation = useFeatureMutation(
    "maintenance",
    ({ id, input }: { id: string; input: CompletionValues }) =>
      maintenanceApi.completeOccurrence(id, input),
  );
  const createCalibrationMutation = useFeatureMutation(
    "maintenance",
    (input: Omit<CalibrationRecord, "id">) => calibrationRecordsModuleApi.create(input),
  );
  const createWorkOrderMutation = useFeatureMutation("workOrders", (input: Omit<WorkOrder, "id">) =>
    workOrdersApi.create(input),
  );
  const canManage = Boolean(user && can(user.role, "maintenance.manage"));
  const plans = plansQuery.data?.data ?? emptyPlans;
  const occurrences = occurrencesQuery.data?.data ?? emptyOccurrences;
  const calibrations = calibrationQuery.data?.data ?? emptyCalibrations;
  const assets = assetsQuery.data ?? emptyAssets;
  const errors = [
    plansQuery.error,
    occurrencesQuery.error,
    calibrationQuery.error,
    assetsQuery.error,
  ].filter(Boolean);
  const loading =
    plansQuery.isLoading ||
    occurrencesQuery.isLoading ||
    calibrationQuery.isLoading ||
    assetsQuery.isLoading;
  const pending =
    createPlanMutation.isPending ||
    completeMutation.isPending ||
    createCalibrationMutation.isPending ||
    createWorkOrderMutation.isPending;
  const planForm = useForm<PlanValues, unknown, PlanOutput>({
    resolver: zodResolver(planSchema),
    defaultValues: { name: "", category: "", intervalDays: 90 },
  });
  const completionForm = useForm<CompletionValues>({
    resolver: zodResolver(completionSchema),
    defaultValues: { result: "passed", notes: "" },
  });
  const calibrationForm = useForm<CalibrationValues>({
    resolver: zodResolver(calibrationSchema),
    defaultValues: {
      assetId: "",
      date: new Date().toISOString().slice(0, 10),
      dueDate: "",
      result: "passed",
    },
  });
  const counts = {
    overdue: occurrences.filter((item) => item.status === "overdue").length,
    due: occurrences.filter((item) => item.status === "due_soon" || item.status === "scheduled")
      .length,
    completed: occurrences.filter((item) => item.status === "completed").length,
  };
  const refresh = () => {
    void plansQuery.refetch();
    void occurrencesQuery.refetch();
    void calibrationQuery.refetch();
    void assetsQuery.refetch();
  };

  const createPlan = async (values: PlanOutput) => {
    try {
      await createPlanMutation.mutateAsync(values);
      setNotice(t("maintenanceSaved"));
      planForm.reset({ name: "", category: "", intervalDays: 90 });
      setShowPlanForm(false);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const completeOccurrence = async (values: CompletionValues) => {
    if (!selectedOccurrence) return;
    try {
      const result = await completeMutation.mutateAsync({
        id: selectedOccurrence.id,
        input: values,
      });
      setNotice(t("maintenanceSaved"));
      setCorrectiveWorkOrder(result.data.correctiveWorkOrder ?? null);
      setSelectedOccurrence(null);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const saveCalibration = async (values: CalibrationValues) => {
    try {
      await createCalibrationMutation.mutateAsync(values);
      setNotice(t("maintenanceSaved"));
      calibrationForm.reset();
      setShowCalibrationForm(false);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const createCorrectiveOrder = async () => {
    if (!correctiveWorkOrder || createWorkOrderMutation.isPending) return;
    try {
      await createWorkOrderMutation.mutateAsync(correctiveWorkOrder);
      setCorrectiveWorkOrder(null);
      setNotice(t("maintenanceSaved"));
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };

  if (loading)
    return (
      <AppShell>
        <PageLoading label={t("maintenancePageTitle")} />
      </AppShell>
    );
  if (errors[0] instanceof ApiError && errors[0].status === 403)
    return (
      <AppShell>
        <EmptyState title={t("apiForbidden")} description={errorMessage(errors[0], t)} />
      </AppShell>
    );
  if (errors.length)
    return (
      <AppShell>
        <ErrorState
          title={t("maintenanceLoadError")}
          description={errorMessage(errors[0], t)}
          onRetry={refresh}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main className="mx-auto max-w-[1440px] space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-sm font-medium text-primary">{t("maintenanceCoverageLabel")}</p>
            <h1 className="text-3xl font-semibold tracking-tight">{t("maintenancePageTitle")}</h1>
            <p className="mt-2 text-muted-foreground">{t("maintenancePageDescription")}</p>
          </div>
          <div className="flex gap-2">
            {canManage && (
              <>
                <Button variant="outline" onClick={() => setShowCalibrationForm((value) => !value)}>
                  <Plus data-icon="inline-start" />
                  {t("maintenanceAddCalibration")}
                </Button>
                <Button onClick={() => setShowPlanForm((value) => !value)}>
                  <Plus data-icon="inline-start" />
                  {t("maintenanceNewPlan")}
                </Button>
              </>
            )}
          </div>
        </header>
        {notice && (
          <div role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </div>
        )}
        {correctiveWorkOrder && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card px-4 py-3 text-sm"
          >
            <span>{correctiveWorkOrder.title}</span>
            <Button size="sm" onClick={() => void createCorrectiveOrder()} disabled={pending}>
              {t("maintenanceCorrectiveOrder")}
            </Button>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label={t("maintenanceOverdue")}
            value={counts.overdue}
            tone="red"
            icon={<CalendarDays />}
          />
          <StatCard
            label={t("maintenanceDueWeek")}
            value={counts.due}
            tone="amber"
            icon={<CalendarDays />}
          />
          <StatCard
            label={t("maintenanceCompletedMonth")}
            value={counts.completed}
            tone="green"
            icon={<CheckCircle2 />}
          />
        </div>
        {showPlanForm && (
          <Card>
            <CardHeader>
              <CardTitle>{t("maintenanceNewPlan")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={planForm.handleSubmit(createPlan)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <label className="grid gap-2 text-sm">
                  {t("maintenancePlanName")}
                  <Input {...planForm.register("name")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceCategory")}
                  <Input {...planForm.register("category")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceInterval")}
                  <Input type="number" min="1" {...planForm.register("intervalDays")} />
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pending}>
                    {t("maintenanceCreatePlan")}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowPlanForm(false)}>
                    {t("cylinderCancel")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
        {showCalibrationForm && (
          <Card>
            <CardHeader>
              <CardTitle>{t("maintenanceAddCalibration")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={calibrationForm.handleSubmit(saveCalibration)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <label className="grid gap-2 text-sm">
                  {t("maintenanceAsset")}
                  <select
                    {...calibrationForm.register("assetId")}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    {assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.assetTag} · {asset.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceCalibrationDate")}
                  <Input type="date" {...calibrationForm.register("date")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceDueDate")}
                  <Input type="date" {...calibrationForm.register("dueDate")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceResult")}
                  <select
                    {...calibrationForm.register("result")}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    <option value="passed">{t("maintenancePassed")}</option>
                    <option value="failed">{t("maintenanceFailed")}</option>
                  </select>
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pending}>
                    {t("inventorySave")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCalibrationForm(false)}
                  >
                    {t("cylinderCancel")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
        <div className="flex gap-2 overflow-x-auto rounded-md border bg-card p-2">
          <Button
            variant={tab === "schedule" ? "default" : "ghost"}
            onClick={() => setTab("schedule")}
          >
            {t("maintenanceSchedule")}
          </Button>
          <Button variant={tab === "plans" ? "default" : "ghost"} onClick={() => setTab("plans")}>
            {t("maintenancePlans")}
          </Button>
          <Button
            variant={tab === "calibration" ? "default" : "ghost"}
            onClick={() => setTab("calibration")}
          >
            {t("maintenanceCalibration")}
          </Button>
        </div>
        {tab === "schedule" && (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {occurrences.map((item) => {
              const plan = plans.find((value) => value.id === item.planId);
              const asset = assets.find((value) => value.id === item.assetId);
              return (
                <article key={item.id} className="rounded-md border bg-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-10 items-center justify-center rounded-md bg-muted text-primary">
                      <CalendarDays />
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses[item.status]}`}
                    >
                      {t(statusLabels[item.status])}
                    </span>
                  </div>
                  <h2 className="mt-4 font-semibold">{plan?.name ?? t("maintenancePageTitle")}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {asset?.assetTag ?? item.assetId} · {formatDate(item.dueDate, language)}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t pt-4 text-sm">
                    <span className="text-muted-foreground">{plan?.category}</span>
                    {item.status !== "completed" && canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedOccurrence(item);
                          completionForm.reset({ result: "passed", notes: "" });
                        }}
                      >
                        <ClipboardCheck data-icon="inline-start" />
                        {t("maintenanceCompleteAction")}
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
            {occurrences.length === 0 && <EmptyState title={t("maintenanceNoOccurrences")} />}
          </section>
        )}
        {tab === "plans" && (
          <section className="grid gap-4 md:grid-cols-2">
            {plans.map((plan) => (
              <article key={plan.id} className="rounded-md border bg-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-md bg-muted text-primary">
                    <Wrench />
                  </div>
                  <div>
                    <h2 className="font-semibold">{plan.name}</h2>
                    <p className="text-sm text-muted-foreground">{plan.category}</p>
                  </div>
                </div>
                <div className="mt-5 flex justify-between border-t pt-4 text-sm">
                  <span>
                    {plan.intervalDays} {t("maintenanceInterval")}
                  </span>
                  <span className="text-muted-foreground">
                    {plan.active ? t("maintenanceActive") : t("inventoryPurchasePending")}
                  </span>
                </div>
              </article>
            ))}
            {plans.length === 0 && <EmptyState title={t("maintenanceNoPlans")} />}
          </section>
        )}
        {tab === "calibration" && (
          <section className="flex flex-col gap-3">
            {calibrations.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-4"
              >
                <div>
                  <h2 className="font-medium">
                    {assets.find((asset) => asset.id === item.assetId)?.assetTag ?? item.assetId}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(item.date, language)} · {t("maintenanceDueDate")}:{" "}
                    {formatDate(item.dueDate, language)}
                  </p>
                </div>
                <Badge variant={item.result === "passed" ? "secondary" : "destructive"}>
                  {t(item.result === "passed" ? "maintenancePassed" : "maintenanceFailed")}
                </Badge>
              </article>
            ))}
            {calibrations.length === 0 && <EmptyState title={t("maintenanceNoCalibration")} />}
          </section>
        )}
      </main>
      {selectedOccurrence && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-maintenance-title"
        >
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle id="complete-maintenance-title">
                {t("maintenanceCompleteAction")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={completionForm.handleSubmit(completeOccurrence)}
                className="flex flex-col gap-4"
              >
                <label className="grid gap-2 text-sm">
                  {t("maintenanceResult")}
                  <select
                    {...completionForm.register("result")}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    <option value="passed">{t("maintenancePassed")}</option>
                    <option value="failed">{t("maintenanceFailed")}</option>
                  </select>
                </label>
                <label className="grid gap-2 text-sm">
                  {t("maintenanceNotes")}
                  <Input {...completionForm.register("notes")} />
                </label>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedOccurrence(null)}
                  >
                    {t("cylinderCancel")}
                  </Button>
                  <Button type="submit" disabled={pending}>
                    {pending ? t("pending") : t("maintenanceCompleteAction")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
