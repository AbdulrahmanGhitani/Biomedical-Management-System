"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, InlineError, PageLoading } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/stat-card";
import { useAuth } from "@/components/auth-provider";
import { ApiError, type ApiListQuery } from "@/lib/api/contracts";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useAppLanguage } from "@/lib/api/hooks";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import {
  inventoryApi,
  partsModuleApi,
  purchaseRequestsApi,
  stockMovementsApi,
  type InventoryTransactionInput,
} from "@/lib/api/modules";
import { can } from "@/lib/permissions";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import type { PurchaseRequest, SparePart, StockMovement } from "@/lib/types";

const pageSize = 8;
const partSchema = z.object({
  code: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(120),
  quantity: z.coerce.number().int().min(0).max(100000),
  minimum: z.coerce.number().int().min(0).max(100000),
  unit: z.string().trim().min(1).max(40),
  location: z.string().trim().min(1).max(120),
});
const transactionSchema = z.object({
  quantity: z.coerce.number().int().positive().max(10000),
  reason: z.string().trim().min(2).max(300),
  workOrderId: z.string().optional(),
});
const purchaseSchema = z.object({
  partId: z.string().min(1),
  quantity: z.coerce.number().int().positive().max(10000),
});
type PartValues = z.input<typeof partSchema>;
type PartOutput = z.output<typeof partSchema>;
type TransactionValues = z.input<typeof transactionSchema>;
type TransactionOutput = z.output<typeof transactionSchema>;
type PurchaseValues = z.input<typeof purchaseSchema>;
type PurchaseOutput = z.output<typeof purchaseSchema>;
type TransactionKind = "issue" | "receive" | "reserve" | "release";
const emptyParts: SparePart[] = [];
const emptyMovements: StockMovement[] = [];
const emptyPurchases: PurchaseRequest[] = [];

function errorMessage(error: unknown, t: (key: TranslationKey) => string) {
  if (error instanceof ApiError && error.status === 403) return t("inventoryNoPermission");
  if (error instanceof ApiError && error.status === 404) return t("apiNotFound");
  if (error instanceof ApiError && error.requestId)
    return `${t("apiFailed")} · ${t("apiRequestId")}: ${error.requestId}`;
  return t("apiFailed");
}

export default function InventoryPage() {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [queryParam, setQuery] = useUrlSearchParam("q");
  const [pageParam, setPageParam] = useUrlSearchParam("page", "1");
  const [lowParam, setLowParam] = useUrlSearchParam("low", "false");
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const lowOnly = lowParam === "true";
  const search = useDebouncedValue(queryParam, 300);
  const filters: ApiListQuery["filters"] = lowOnly ? { lowStock: true } : {};
  const query = {
    page,
    perPage: pageSize,
    search,
    sortBy: "code",
    sortDirection: "asc" as const,
    filters,
  };
  const partsQuery = useFeatureQuery(apiQueryKeys.parts.list(query), () =>
    partsModuleApi.list(query),
  );
  const summaryQuery = useFeatureQuery(apiQueryKeys.parts.list({ page: 1, perPage: 100 }), () =>
    partsModuleApi.list({ page: 1, perPage: 100 }),
  );
  const movementsQuery = useFeatureQuery(
    ["inventory", "movements", { page: 1, perPage: 100 }],
    () => stockMovementsApi.list({ page: 1, perPage: 100, sortBy: "date", sortDirection: "desc" }),
  );
  const purchasesQuery = useFeatureQuery(
    ["inventory", "purchase-requests", { page: 1, perPage: 100 }],
    () =>
      purchaseRequestsApi.list({
        page: 1,
        perPage: 100,
        sortBy: "createdAt",
        sortDirection: "desc",
      }),
  );
  const createPartMutation = useFeatureMutation("parts", (input: Omit<SparePart, "id">) =>
    partsModuleApi.create(input),
  );
  const transactionMutation = useFeatureMutation(
    "parts",
    ({ kind, input }: { kind: TransactionKind; input: InventoryTransactionInput }) =>
      inventoryApi[kind](input),
    [["inventory", "movements"]],
  );
  const createPurchaseMutation = useFeatureMutation(
    "parts",
    (input: { partId: string; quantity: number }) => purchaseRequestsApi.create(input),
    [["inventory", "purchase-requests"]],
  );
  const approvePurchaseMutation = useFeatureMutation(
    "parts",
    (id: string) => purchaseRequestsApi.approve(id),
    [["inventory", "purchase-requests"]],
  );
  const [notice, setNotice] = useState("");
  const [showPartForm, setShowPartForm] = useState(false);
  const [activeTransaction, setActiveTransaction] = useState<{
    kind: TransactionKind;
    part: SparePart;
  } | null>(null);
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const canManage = Boolean(user && can(user.role, "inventory.manage"));
  const canApprove = Boolean(user && can(user.role, "inventory.approve"));
  const parts = partsQuery.data?.data ?? emptyParts;
  const allParts = summaryQuery.data?.data ?? emptyParts;
  const movements = movementsQuery.data?.data ?? emptyMovements;
  const purchases = purchasesQuery.data?.data ?? emptyPurchases;
  const firstError =
    partsQuery.error ?? summaryQuery.error ?? movementsQuery.error ?? purchasesQuery.error;
  const isLoading =
    partsQuery.isLoading ||
    summaryQuery.isLoading ||
    movementsQuery.isLoading ||
    purchasesQuery.isLoading;
  const pending =
    createPartMutation.isPending ||
    transactionMutation.isPending ||
    createPurchaseMutation.isPending ||
    approvePurchaseMutation.isPending;
  const partForm = useForm<PartValues, unknown, PartOutput>({
    resolver: zodResolver(partSchema),
    defaultValues: {
      code: "",
      name: "",
      category: "",
      quantity: 0,
      minimum: 0,
      unit: "each",
      location: "",
    },
  });
  const txForm = useForm<TransactionValues, unknown, TransactionOutput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: { quantity: 1, reason: "", workOrderId: "" },
  });
  const purchaseForm = useForm<PurchaseValues, unknown, PurchaseOutput>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: { partId: "", quantity: 1 },
  });
  const month = new Date().toISOString().slice(0, 7);
  const lowStockCount = allParts.filter(
    (part) => part.quantity - part.reserved <= part.minimum,
  ).length;
  const receivedCount = movements
    .filter((item) => item.type === "received" && item.date.startsWith(month))
    .reduce((sum, item) => sum + item.quantity, 0);
  const issuedCount = movements
    .filter((item) => item.type === "issued" && item.date.startsWith(month))
    .reduce((sum, item) => sum + item.quantity, 0);
  const refresh = () => {
    void partsQuery.refetch();
    void summaryQuery.refetch();
    void movementsQuery.refetch();
    void purchasesQuery.refetch();
  };

  const createPart = async (values: PartOutput) => {
    try {
      await createPartMutation.mutateAsync({ ...values, reserved: 0 });
      setNotice(t("inventoryTransactionSaved"));
      partForm.reset({
        code: "",
        name: "",
        category: "",
        quantity: 0,
        minimum: 0,
        unit: "each",
        location: "",
      });
      setShowPartForm(false);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const saveTransaction = async (values: TransactionOutput) => {
    if (!activeTransaction) return;
    try {
      await transactionMutation.mutateAsync({
        kind: activeTransaction.kind,
        input: { partId: activeTransaction.part.id, ...values },
      });
      setNotice(t("inventoryTransactionSaved"));
      txForm.reset({ quantity: 1, reason: "", workOrderId: "" });
      setActiveTransaction(null);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const createPurchase = async (values: PurchaseOutput) => {
    try {
      await createPurchaseMutation.mutateAsync(values);
      setNotice(t("inventoryPurchaseSaved"));
      purchaseForm.reset({ partId: "", quantity: 1 });
      setShowPurchaseForm(false);
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const approvePurchase = async (id: string) => {
    try {
      await approvePurchaseMutation.mutateAsync(id);
      setNotice(t("inventoryPurchaseApproved"));
    } catch (error) {
      setNotice(errorMessage(error, t));
    }
  };
  const openTransaction = (kind: TransactionKind, part: SparePart) => {
    setActiveTransaction({ kind, part });
    txForm.reset({ quantity: 1, reason: "", workOrderId: "" });
  };

  if (isLoading)
    return (
      <AppShell>
        <PageLoading label={t("inventoryPageTitle")} />
      </AppShell>
    );
  if (firstError instanceof ApiError && firstError.status === 403)
    return (
      <AppShell>
        <EmptyState title={t("inventoryNoPermission")} description={errorMessage(firstError, t)} />
      </AppShell>
    );
  if (firstError)
    return (
      <AppShell>
        <ErrorState
          title={t("inventoryLoadError")}
          description={errorMessage(firstError, t)}
          onRetry={refresh}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">{t("inventoryPageTitle")}</p>
            <h1 className="text-3xl font-semibold tracking-tight">{t("inventoryPageTitle")}</h1>
            <p className="mt-1 text-muted-foreground">{t("inventoryPageDescription")}</p>
          </div>
          <Button onClick={() => setShowPartForm((value) => !value)} disabled={!canManage}>
            <Plus data-icon="inline-start" />
            {t("inventoryNewPart")}
          </Button>
        </header>
        {notice && (
          <div role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label={t("inventoryStockItems")}
            value={summaryQuery.data?.meta?.total ?? 0}
            detail={t("inventoryPartsTitle")}
            tone="blue"
            icon={<Boxes />}
          />
          <StatCard
            label={t("inventoryLowStock")}
            value={lowStockCount}
            detail={t("inventoryMinimum")}
            tone="red"
            icon={<AlertTriangle />}
          />
          <StatCard
            label={t("inventoryReceivedMonth")}
            value={receivedCount}
            detail={t("inventoryReceivedMonth")}
            tone="green"
            icon={<ArrowDownToLine />}
          />
          <StatCard
            label={t("inventoryIssuedMonth")}
            value={issuedCount}
            detail={t("inventoryIssuedMonth")}
            tone="amber"
            icon={<ArrowUpFromLine />}
          />
        </div>
        {showPartForm && (
          <Card>
            <CardHeader>
              <CardTitle>{t("inventoryNewPart")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={partForm.handleSubmit(createPart)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <label className="grid gap-2 text-sm">
                  {t("inventoryPartCode")}
                  <Input {...partForm.register("code")} />
                  {partForm.formState.errors.code && (
                    <InlineError message={t("inventoryInvalidQuantity")} />
                  )}
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryPartName")}
                  <Input {...partForm.register("name")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryCategory")}
                  <Input {...partForm.register("category")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryUnit")}
                  <Input {...partForm.register("unit")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryInitialQuantity")}
                  <Input type="number" min="0" {...partForm.register("quantity")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryMinimum")}
                  <Input type="number" min="0" {...partForm.register("minimum")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("inventoryLocation")}
                  <Input {...partForm.register("location")} />
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pending}>
                    {t("inventorySave")}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowPartForm(false)}>
                    {t("cylinderCancel")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              {t("inventoryPartsTitle")}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                ({partsQuery.data?.meta?.total ?? parts.length})
              </span>
            </CardTitle>
            <div className="relative w-full sm:w-80">
              <Search
                aria-hidden="true"
                className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={queryParam}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPageParam("1");
                }}
                placeholder={t("inventorySearch")}
                aria-label={t("inventorySearch")}
                className="ps-9"
              />
            </div>
            <Button
              type="button"
              variant={lowOnly ? "default" : "outline"}
              aria-pressed={lowOnly}
              onClick={() => {
                setLowParam(lowOnly ? "false" : "true");
                setPageParam("1");
              }}
            >
              {t("inventoryLowStock")}
            </Button>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-sm">
                <thead>
                  <tr className="border-b text-start text-muted-foreground">
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryPart")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryCategory")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryOnHand")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryReserved")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryAvailable")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryMinimum")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryLocation")}</th>
                    <th className="px-3 py-3 text-start font-medium">{t("inventoryAction")}</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((part) => (
                    <tr key={part.id} className="border-b last:border-0">
                      <td className="px-3 py-3">
                        <div className="font-mono font-medium">{part.code}</div>
                        <div>{part.name}</div>
                      </td>
                      <td className="px-3 py-3">{part.category}</td>
                      <td className="px-3 py-3 tabular-nums">
                        {part.quantity} {part.unit}
                      </td>
                      <td className="px-3 py-3 tabular-nums">{part.reserved}</td>
                      <td className="px-3 py-3 tabular-nums">{part.quantity - part.reserved}</td>
                      <td className="px-3 py-3 tabular-nums">{part.minimum}</td>
                      <td className="px-3 py-3">{part.location}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {canManage &&
                            (["issue", "receive", "reserve", "release"] as TransactionKind[]).map(
                              (kind) => (
                                <Button
                                  key={kind}
                                  size="sm"
                                  variant="outline"
                                  disabled={pending}
                                  onClick={() => openTransaction(kind, part)}
                                >
                                  {t(
                                    kind === "issue"
                                      ? "inventoryIssue"
                                      : kind === "receive"
                                        ? "inventoryReceive"
                                        : kind === "reserve"
                                          ? "inventoryReserve"
                                          : "inventoryRelease",
                                  )}
                                </Button>
                              ),
                            )}
                          {canManage && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                purchaseForm.setValue("partId", part.id);
                                setShowPurchaseForm(true);
                              }}
                            >
                              {t("inventoryCreatePurchase")}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parts.length === 0 && <EmptyState title={t("inventoryNoParts")} />}
            </div>
            <div className="mt-5 flex items-center justify-between">
              <Button
                variant="outline"
                disabled={page <= 1 || partsQuery.isFetching}
                onClick={() => setPageParam(String(page - 1))}
              >
                {t("previous")}
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {partsQuery.data?.meta?.lastPage ?? 1}
              </span>
              <Button
                variant="outline"
                disabled={page >= (partsQuery.data?.meta?.lastPage ?? 1) || partsQuery.isFetching}
                onClick={() => setPageParam(String(page + 1))}
              >
                {t("next")}
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("inventoryPurchaseRequests")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {purchases.map((request) => (
              <div
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"
              >
                <div>
                  <p className="font-medium">
                    {allParts.find((part) => part.id === request.partId)?.name ?? request.partId}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {request.quantity} ·{" "}
                    {request.status === "pending"
                      ? t("inventoryPurchasePending")
                      : t("inventoryPurchaseApproved")}
                  </p>
                </div>
                {canApprove && request.status === "pending" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending || request.requestedBy === user?.id}
                    title={
                      request.requestedBy === user?.id
                        ? t("inventoryCreatorCannotApprove")
                        : undefined
                    }
                    onClick={() => void approvePurchase(request.id)}
                  >
                    {t("inventoryApprovePurchase")}
                  </Button>
                )}
              </div>
            ))}
            {purchases.length === 0 && <EmptyState title={t("inventoryNoPurchases")} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("inventoryPartsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {movements.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="flex justify-between gap-3 border-b py-2 last:border-b-0"
              >
                <span>
                  {item.type} ·{" "}
                  {allParts.find((part) => part.id === item.partId)?.code ?? item.partId}
                </span>
                <span className="tabular-nums">
                  {item.quantity} · {formatDate(item.date, language)}
                </span>
              </div>
            ))}
            {movements.length === 0 && <EmptyState title={t("inventoryNoMovements")} />}
          </CardContent>
        </Card>
        {showPurchaseForm && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-title"
          >
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle id="purchase-title">{t("inventoryCreatePurchase")}</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={purchaseForm.handleSubmit(createPurchase)}
                  className="flex flex-col gap-4"
                >
                  <label className="grid gap-2 text-sm">
                    {t("inventoryPart")}
                    <select
                      {...purchaseForm.register("partId")}
                      className="h-10 rounded-md border bg-background px-3"
                    >
                      {allParts.map((part) => (
                        <option key={part.id} value={part.id}>
                          {part.code} · {part.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-2 text-sm">
                    {t("inventoryQuantity")}
                    <Input type="number" min="1" {...purchaseForm.register("quantity")} />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setShowPurchaseForm(false)}
                    >
                      {t("cylinderCancel")}
                    </Button>
                    <Button type="submit" disabled={pending}>
                      {t("inventorySave")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
        {activeTransaction && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-foreground/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-title"
          >
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle id="transaction-title">
                  {t("inventoryTransaction")} · {activeTransaction.part.code}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={txForm.handleSubmit(saveTransaction)}
                  className="flex flex-col gap-4"
                >
                  <label className="grid gap-2 text-sm">
                    {t("inventoryQuantity")}
                    <Input type="number" min="1" {...txForm.register("quantity")} />
                    {txForm.formState.errors.quantity && (
                      <InlineError message={t("inventoryInvalidQuantity")} />
                    )}
                  </label>
                  <label className="grid gap-2 text-sm">
                    {t("inventoryReason")}
                    <Input {...txForm.register("reason")} />
                    {txForm.formState.errors.reason && (
                      <InlineError message={t("inventoryInvalidQuantity")} />
                    )}
                  </label>
                  <label className="grid gap-2 text-sm">
                    {t("inventoryWorkOrder")}
                    <Input {...txForm.register("workOrderId")} />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setActiveTransaction(null)}
                    >
                      {t("cylinderCancel")}
                    </Button>
                    <Button type="submit" disabled={pending}>
                      {pending ? t("pending") : t("inventorySave")}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </AppShell>
  );
}
