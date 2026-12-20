"use client";

import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, InlineError, PageLoading } from "@/components/api-states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/auth-provider";
import { ApiError, type ApiListQuery } from "@/lib/api/contracts";
import { assetsApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useAppLanguage } from "@/lib/api/hooks";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { requestsApi } from "@/lib/api/modules";
import { can } from "@/lib/permissions";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import type { Asset, WorkOrder, WorkOrderStatus } from "@/lib/types";

const requestFormSchema = z.object({
  title: z.string().trim().min(3, "requestValidationTitle").max(500),
  assetId: z.string().min(1, "requestValidationAsset"),
  priority: z.enum(["low", "medium", "high", "critical"]),
  dueDate: z.string().min(1, "requestValidationDueDate"),
});
type RequestFormValues = z.infer<typeof requestFormSchema>;
type RequestNotice = Readonly<{ key: TranslationKey; requestId?: string }>;
const emptyOrders: WorkOrder[] = [];
const emptyAssets: Asset[] = [];
const statusLabels: Record<WorkOrderStatus, TranslationKey> = {
  submitted: "requestStatusSubmitted",
  triaged: "requestStatusTriaged",
  assigned: "requestStatusAssigned",
  in_progress: "requestStatusInProgress",
  awaiting_parts: "requestStatusAwaitingParts",
  awaiting_verification: "requestStatusAwaitingVerification",
  completed: "requestStatusCompleted",
  closed: "requestStatusClosed",
  cancelled: "requestStatusCancelled",
  reopened: "requestStatusReopened",
};
const priorityLabels: Record<WorkOrder["priority"], TranslationKey> = {
  low: "requestPriorityLow",
  medium: "requestPriorityMedium",
  high: "requestPriorityHigh",
  critical: "requestPriorityCritical",
};

function tomorrowIsoDate() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

function requestError(error: unknown, t: (key: TranslationKey) => string) {
  if (error instanceof ApiError && error.status === 403) return t("requestForbidden");
  if (error instanceof ApiError && error.status === 404) return t("apiNotFound");
  if (error instanceof ApiError && error.requestId)
    return `${t("requestCreateError")} · ${t("apiRequestId")}: ${error.requestId}`;
  return t("requestCreateError");
}

function requestNotice(error: unknown): RequestNotice {
  if (error instanceof ApiError && error.status === 403) return { key: "requestForbidden" };
  if (error instanceof ApiError && error.status === 404) return { key: "apiNotFound" };
  return {
    key: "requestCreateError",
    requestId: error instanceof ApiError ? error.requestId : undefined,
  };
}

export default function ServiceRequestPortal() {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [queryParam, setQuery] = useUrlSearchParam("q");
  const [statusParam, setStatus] = useUrlSearchParam("status", "all");
  const statusFilter = statusParam === "all" || statusParam in statusLabels ? statusParam : "all";
  const [pageParam, setPageParam] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const search = useDebouncedValue(queryParam, 300);
  const filters: ApiListQuery["filters"] = statusFilter === "all" ? {} : { status: statusFilter };
  const listQuery = useFeatureQuery(
    apiQueryKeys.requests.list({
      page,
      perPage: 5,
      search,
      sortBy: "createdAt",
      sortDirection: "desc",
      filters,
    }),
    () =>
      requestsApi.list({
        page,
        perPage: 5,
        search,
        sortBy: "createdAt",
        sortDirection: "desc",
        filters,
      }),
  );
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list({ perPage: 100 }), () =>
    assetsApi.list(),
  );
  const [idempotency, setIdempotency] = useState<{ signature: string; key: string } | null>(null);
  const createMutation = useFeatureMutation(
    "requests",
    (input: RequestFormValues) => {
      const signature = JSON.stringify(input);
      const idempotencyKey =
        idempotency?.signature === signature ? idempotency.key : crypto.randomUUID();
      if (idempotency?.signature !== signature) setIdempotency({ signature, key: idempotencyKey });
      return requestsApi.submit(input, { idempotencyKey });
    },
    [apiQueryKeys.workOrders.all],
  );
  const confirmMutation = useFeatureMutation("requests", (id: string) => requestsApi.confirm(id), [
    apiQueryKeys.workOrders.all,
  ]);
  const reopenMutation = useFeatureMutation("requests", (id: string) => requestsApi.reopen(id), [
    apiQueryKeys.workOrders.all,
  ]);
  const [notice, setNotice] = useState<RequestNotice | null>(null);
  const canCreate = Boolean(
    user && (can(user.role, "workOrders.create") || can(user.role, "workOrders.manage")),
  );
  const canManage = Boolean(user && can(user.role, "workOrders.manage"));
  const assets = assetsQuery.data ?? emptyAssets;
  const orders = listQuery.data?.data ?? emptyOrders;
  const loading = listQuery.isLoading || assetsQuery.isLoading;
  const loadError = listQuery.error ?? assetsQuery.error;
  const busy = createMutation.isPending || confirmMutation.isPending || reopenMutation.isPending;
  const form = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: { title: "", assetId: "", priority: "medium", dueDate: "" },
  });
  useEffect(() => {
    form.setValue("dueDate", tomorrowIsoDate());
  }, [form]);

  const refresh = () => {
    void listQuery.refetch();
    void assetsQuery.refetch();
  };
  const submitRequest = async (values: RequestFormValues) => {
    setNotice(null);
    form.clearErrors();
    try {
      await createMutation.mutateAsync(values);
      setIdempotency(null);
      setNotice({ key: "requestCreateSuccess" });
      form.reset({ title: "", assetId: "", priority: "medium", dueDate: tomorrowIsoDate() });
    } catch (error) {
      if (error instanceof ApiError && error.code === "validation") {
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (
            field === "title" ||
            field === "assetId" ||
            field === "priority" ||
            field === "dueDate"
          )
            form.setError(field, { message: messages[0] });
        }
      }
      setNotice(requestNotice(error));
    }
  };
  const transition = async (id: string, kind: "confirm" | "reopen") => {
    try {
      if (kind === "confirm") await confirmMutation.mutateAsync(id);
      else await reopenMutation.mutateAsync(id);
      setNotice({ key: "requestActionSuccess" });
    } catch (error) {
      setNotice(requestNotice(error));
    }
  };
  const fieldMessage = (message?: string) =>
    message === "requestValidationTitle"
      ? t("requestValidationTitle")
      : message === "requestValidationAsset"
        ? t("requestValidationAsset")
        : message === "requestValidationDueDate"
          ? t("requestValidationDueDate")
          : message;

  if (loading)
    return (
      <AppShell>
        <PageLoading label={t("requestPortalTitle")} />
      </AppShell>
    );
  if (loadError instanceof ApiError && loadError.status === 403)
    return (
      <AppShell>
        <EmptyState title={t("requestForbidden")} description={requestError(loadError, t)} />
      </AppShell>
    );
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("requestLoadingError")}
          description={requestError(loadError, t)}
          onRetry={refresh}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main className="mx-auto max-w-5xl space-y-6">
        <header>
          <p className="mb-2 text-sm font-medium text-primary">{t("requestPortalTitle")}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{t("requestPortalTitle")}</h1>
          <p className="mt-2 text-muted-foreground">{t("requestPortalDescription")}</p>
        </header>
        {notice && (
          <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {t(notice.key)}
            {notice.requestId ? ` · ${t("apiRequestId")}: ${notice.requestId}` : ""}
          </p>
        )}
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-md border bg-card p-6">
            <div className="mb-5">
              <h2 className="font-semibold">{t("requestFormTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("requestFormIntro")}</p>
            </div>
            {notice?.key === "requestCreateSuccess" ? (
              <div role="status" className="rounded-md border bg-muted p-5 text-center">
                <h3 className="font-semibold">{t("requestSubmitted")}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t("requestCreateSuccess")}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4"
                  onClick={() => setNotice(null)}
                >
                  {t("requestReportAnother")}
                </Button>
              </div>
            ) : (
              <form
                onSubmit={form.handleSubmit(submitRequest)}
                className="flex flex-col gap-4"
                noValidate
              >
                <label className="flex flex-col gap-2 text-sm font-medium">
                  {t("requestAssetLabel")}
                  <select
                    {...form.register("assetId")}
                    aria-invalid={Boolean(form.formState.errors.assetId)}
                    className="h-11 rounded-md border bg-background px-3 font-normal"
                  >
                    <option value="">{t("requestValidationAsset")}</option>
                    {assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.assetTag} · {asset.name}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.assetId && (
                    <InlineError
                      message={
                        fieldMessage(form.formState.errors.assetId.message) ??
                        t("requestValidationAsset")
                      }
                    />
                  )}
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  {t("requestProblemLabel")}
                  <textarea
                    {...form.register("title")}
                    aria-invalid={Boolean(form.formState.errors.title)}
                    className="min-h-28 rounded-md border bg-background p-3 font-normal"
                    placeholder={t("requestProblemHelp")}
                  />
                  {form.formState.errors.title && (
                    <InlineError
                      message={
                        fieldMessage(form.formState.errors.title.message) ??
                        t("requestValidationTitle")
                      }
                    />
                  )}
                  <span className="text-xs font-normal text-muted-foreground">
                    {t("requestProblemHelp")}
                  </span>
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    {t("requestPriorityLabel")}
                    <select
                      {...form.register("priority")}
                      className="h-11 rounded-md border bg-background px-3 font-normal"
                    >
                      {(["low", "medium", "high", "critical"] as const).map((priority) => (
                        <option key={priority} value={priority}>
                          {t(priorityLabels[priority])}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    {t("requestDueDateLabel")}
                    <Input
                      type="date"
                      min={new Date().toISOString().slice(0, 10)}
                      {...form.register("dueDate")}
                      aria-invalid={Boolean(form.formState.errors.dueDate)}
                    />
                    {form.formState.errors.dueDate && (
                      <InlineError
                        message={
                          fieldMessage(form.formState.errors.dueDate.message) ??
                          t("requestValidationDueDate")
                        }
                      />
                    )}
                  </label>
                </div>
                {createMutation.error && (
                  <InlineError message={requestError(createMutation.error, t)} />
                )}
                <Button type="submit" disabled={!canCreate || busy}>
                  {busy ? t("pending") : t("requestSubmit")}
                </Button>
              </form>
            )}
          </section>

          <section className="flex flex-col gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("requestListTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Input
                  value={queryParam}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPageParam("1");
                  }}
                  placeholder={t("requestSearch")}
                  aria-label={t("requestSearch")}
                />
                <label className="grid gap-2 text-sm">
                  {t("requestStatus")}
                  <select
                    value={statusFilter}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPageParam("1");
                    }}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    <option value="all">{t("all")}</option>
                    {Object.entries(statusLabels).map(([value, label]) => (
                      <option key={value} value={value}>
                        {t(label)}
                      </option>
                    ))}
                  </select>
                </label>
                {orders.length === 0 ? (
                  <EmptyState title={t("requestNoItems")} />
                ) : (
                  orders.map((order) => (
                    <article key={order.id} className="rounded-md border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-sm text-primary">{order.number}</p>
                          <h2 className="mt-1 font-medium">{order.title}</h2>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {assets.find((asset) => asset.id === order.assetId)?.assetTag ??
                              order.assetId}{" "}
                            · {order.createdAt}
                          </p>
                        </div>
                        <span className="rounded-full border px-2 py-1 text-xs">
                          {t(statusLabels[order.status])}
                        </span>
                      </div>
                      {canManage && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {order.status === "submitted" && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void transition(order.id, "confirm")}
                            >
                              {t("requestConfirm")}
                            </Button>
                          )}
                          {["completed", "closed"].includes(order.status) && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void transition(order.id, "reopen")}
                            >
                              {t("requestReopen")}
                            </Button>
                          )}
                        </div>
                      )}
                    </article>
                  ))
                )}
                <div className="flex items-center justify-between">
                  <Button
                    variant="outline"
                    disabled={page <= 1 || listQuery.isFetching}
                    onClick={() => setPageParam(String(page - 1))}
                  >
                    {t("previous")}
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {page} / {listQuery.data?.meta?.lastPage ?? 1}
                  </span>
                  <Button
                    variant="outline"
                    disabled={page >= (listQuery.data?.meta?.lastPage ?? 1) || listQuery.isFetching}
                    onClick={() => setPageParam(String(page + 1))}
                  >
                    {t("next")}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      </main>
    </AppShell>
  );
}
