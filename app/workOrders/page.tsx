"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { WorkOrderDialog } from "@/components/work-order-dialog";
import { assetsApi, departmentsApi, workOrdersApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { useAuth } from "@/components/auth-provider";
import { can } from "@/lib/permissions";
import type { Asset, Department, WorkOrder, WorkOrderDraft } from "@/lib/types";
import { ApiError } from "@/lib/api/contracts";
import { useAppLanguage } from "@/lib/api/hooks";
import { createTranslator, translateUiCopy } from "@/lib/i18n";
import { ErrorState } from "@/components/api-states";

const labels: Record<WorkOrder["status"], string> = {
  submitted: "Submitted",
  triaged: "Triaged",
  assigned: "Assigned",
  in_progress: "In progress",
  awaiting_parts: "Awaiting parts",
  awaiting_verification: "Awaiting verification",
  completed: "Completed",
  closed: "Closed",
  cancelled: "Cancelled",
  reopened: "Reopened",
};
const priorities: WorkOrder["priority"][] = ["critical", "high", "medium", "low"];
const emptyWorkOrders: WorkOrder[] = [];
const emptyAssets: Asset[] = [];
const emptyDepartments: Department[] = [];
const priorityLabels: Record<WorkOrder["priority"], string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};
const priorityTone: Record<WorkOrder["priority"], string> = {
  critical: "bg-[var(--danger-bg)] text-destructive",
  high: "bg-[var(--warning-bg)] text-[var(--warning)]",
  medium: "bg-[var(--info-bg)] text-[var(--info)]",
  low: "bg-[var(--neutral-bg)] text-[var(--neutral)]",
};
const statusTone: Record<WorkOrder["status"], string> = {
  submitted: "bg-muted text-muted-foreground",
  triaged: "bg-info-bg text-info",
  assigned: "bg-info-bg text-info",
  in_progress: "bg-info-bg text-info",
  awaiting_parts: "bg-info-bg text-info",
  awaiting_verification: "bg-info-bg text-info",
  completed: "bg-success-bg text-success",
  closed: "bg-success-bg text-success",
  cancelled: "bg-danger-bg text-destructive",
  reopened: "bg-info-bg text-info",
};

function PriorityBadge({ value }: { value: WorkOrder["priority"] }) {
  const { language } = useAppLanguage();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${priorityTone[value]}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {translateUiCopy(language, priorityLabels[value])}
    </span>
  );
}
function StatusBadge({ value }: { value: WorkOrder["status"] }) {
  const { language } = useAppLanguage();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${statusTone[value]}`}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {translateUiCopy(language, labels[value])}
    </span>
  );
}
function compareWorkOrderNumber(left: string, right: string) {
  const parse = (value: string) => /^WO-(\d{4})-(\d+)$/.exec(value)?.slice(1).map(Number);
  const a = parse(left);
  const b = parse(right);
  if (!a || !b) return left.localeCompare(right, undefined, { numeric: true });
  return a[0] - b[0] || a[1] - b[1];
}

export default function WorkOrdersPage() {
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const { user } = useAuth();
  const role = user?.role;
  const [deletedParam, setDeletedParam] = useUrlSearchParam("deleted", "false");
  const deletedOnly = deletedParam === "true";
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const ordersQuery = useFeatureQuery(
    apiQueryKeys.workOrders.list({ filters: { onlyDeleted: deletedOnly } }),
    () => workOrdersApi.list({ onlyDeleted: deletedOnly }),
  );
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list(), () => assetsApi.list());
  const departmentsQuery = useFeatureQuery(apiQueryKeys.departments.list(), () =>
    departmentsApi.list(),
  );
  const orders = ordersQuery.data ?? emptyWorkOrders;
  const assets = assetsQuery.data ?? emptyAssets;
  const departments = departmentsQuery.data ?? emptyDepartments;
  const createMutation = useFeatureMutation("workOrders", (input: Omit<WorkOrder, "id">) =>
    workOrdersApi.create(input),
  );
  const updateMutation = useFeatureMutation(
    "workOrders",
    ({ id, input }: { id: string; input: WorkOrderDraft }) => workOrdersApi.update(id, input),
  );
  const completeMutation = useFeatureMutation("workOrders", (id: string) =>
    workOrdersApi.complete(id),
  );
  const deleteMutation = useFeatureMutation("workOrders", (id: string) => workOrdersApi.remove(id));
  const [filterOpen, setFilterOpen] = useState(false);
  const [editing, setEditing] = useState<WorkOrder | undefined>();
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [validationErrors, setValidationErrors] = useState<Record<string, readonly string[]>>({});
  const [priorityParam, setPriorityFilter] = useUrlSearchParam("priority", "all");
  const [statusParam, setStatusFilter] = useUrlSearchParam("status", "all");
  const [assetFilter, setAssetFilter] = useUrlSearchParam("asset", "all");
  const [sortParam, setSortParam] = useUrlSearchParam("numberSort", "desc");
  const [dueSortParam, setDueSortParam] = useUrlSearchParam("dueSort", "asc");
  const priorityFilter = (
    priorityParam === "all" || priorities.includes(priorityParam as WorkOrder["priority"])
      ? priorityParam
      : "all"
  ) as WorkOrder["priority"] | "all";
  const statusFilter = (statusParam === "all" || statusParam in labels ? statusParam : "all") as
    WorkOrder["status"] | "all";
  const numberSort = sortParam === "asc" || sortParam === "desc" ? sortParam : "none";
  const dueSort = dueSortParam === "desc" ? "desc" : "asc";
  const canCreate = Boolean(
    role && (can(role, "workOrders.manage") || can(role, "workOrders.create")),
  );
  const canComplete = Boolean(
    role && (can(role, "workOrders.manage") || can(role, "workOrders.update")),
  );
  const canEditOrders = Boolean(
    role && (can(role, "workOrders.manage") || can(role, "workOrders.update")),
  );
  const canDelete = Boolean(role && can(role, "workOrders.delete"));
  const finalized = (item: WorkOrder) =>
    ["completed", "closed", "cancelled"].includes(item.status) || Boolean(item.deletedAt);
  const filtered = useMemo(() => {
    const matching = orders.filter((item) => {
      const asset = assets.find((candidate) => candidate.id === item.assetId);
      const department = departments.find((candidate) => candidate.id === item.departmentId);
      const haystack =
        `${item.number} ${item.title} ${asset?.name ?? ""} ${asset?.assetTag ?? ""} ${asset?.serialNumber ?? ""} ${department?.name ?? ""} ${item.priority} ${labels[item.status]} ${item.status} ${item.dueDate}`.toLowerCase();
      return (
        haystack.includes(search.trim().toLowerCase()) &&
        (priorityFilter === "all" || item.priority === priorityFilter) &&
        (statusFilter === "all" || item.status === statusFilter) &&
        (assetFilter === "all" || item.assetId === assetFilter)
      );
    });
    return matching.sort((a, b) => {
      if (numberSort !== "none")
        return compareWorkOrderNumber(a.number, b.number) * (numberSort === "asc" ? 1 : -1);
      const byDueDate = (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
      return dueSort === "asc" ? byDueDate : -byDueDate;
    });
  }, [
    orders,
    assets,
    departments,
    search,
    priorityFilter,
    statusFilter,
    assetFilter,
    numberSort,
    dueSort,
  ]);
  const clearFilters = () => {
    setPriorityFilter("all");
    setStatusFilter("all");
    setAssetFilter("all");
  };
  const openCreate = () => {
    setValidationErrors({});
    setShowNew(true);
  };
  const openEdit = (item: WorkOrder) => {
    setValidationErrors({});
    setEditing(item);
  };
  const closeDialog = () => {
    setShowNew(false);
    setEditing(undefined);
    setValidationErrors({});
  };
  const saveOrder = async (draft: WorkOrderDraft) => {
    if (createMutation.isPending || updateMutation.isPending) return;
    try {
      setValidationErrors({});
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, input: draft });
        toast.success(translateUiCopy(language, "Work order updated."));
      } else {
        const year = new Date().getFullYear();
        const next =
          orders.reduce((highest, item) => {
            const match = new RegExp(`^WO-${year}-(\\d+)$`).exec(item.number);
            return match ? Math.max(highest, Number(match[1])) : highest;
          }, 0) + 1;
        await createMutation.mutateAsync({
          ...draft,
          number: `WO-${year}-${String(next).padStart(4, "0")}`,
          createdAt: new Date().toISOString().slice(0, 10),
          source: "Department request",
        });
        toast.success(translateUiCopy(language, "Work order created."));
      }
      closeDialog();
    } catch (error) {
      if (error instanceof ApiError && error.code === "validation")
        setValidationErrors(error.fieldErrors);
      toast.error(
        error instanceof Error
          ? translateUiCopy(language, error.message)
          : translateUiCopy(language, "This action is not permitted"),
      );
    }
  };
  const completeOrder = async (item: WorkOrder) => {
    if (completeMutation.isPending || finalized(item) || !canComplete) return;
    if (!window.confirm(translateUiCopy(language, "Confirm completion of this work order?")))
      return;
    try {
      await completeMutation.mutateAsync(item.id);
      toast.success(translateUiCopy(language, "Completed work order."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? translateUiCopy(language, error.message)
          : translateUiCopy(language, "This action is not permitted"),
      );
    }
  };
  const deleteOrder = async (item: WorkOrder) => {
    if (deleteMutation.isPending || item.deletedAt || !canDelete) return;
    if (
      !window.confirm(
        translateUiCopy(
          language,
          "Delete this work order? It will be hidden from the list but retained in records.",
        ),
      )
    )
      return;
    try {
      await deleteMutation.mutateAsync(item.id);
      toast.success(translateUiCopy(language, "Work order moved to Deleted."));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? translateUiCopy(language, error.message)
          : translateUiCopy(language, "This action is not permitted"),
      );
    }
  };
  const loadError = ordersQuery.error ?? assetsQuery.error ?? departmentsQuery.error;
  const loading = ordersQuery.isLoading || assetsQuery.isLoading || departmentsQuery.isLoading;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm text-primary">Maintenance operations</p>
            <h1 className="text-3xl font-semibold">Work orders</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Track requests from submission through verification.
            </p>
          </div>
          <Button onClick={openCreate} disabled={!canCreate}>
            <Plus data-icon="inline-start" />
            New work order
          </Button>
        </header>
        {ordersQuery.isFetching && !loading ? (
          <p role="status" className="text-xs text-muted-foreground">
            Updating work orders…
          </p>
        ) : null}
        {loadError ? (
          <ErrorState
            title="Unable to load work orders"
            description={loadError instanceof Error ? loadError.message : undefined}
            onRetry={() => {
              void ordersQuery.refetch();
              void assetsQuery.refetch();
              void departmentsQuery.refetch();
            }}
          />
        ) : null}
        <div className="flex items-center justify-start gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              aria-label="Search assets, priority, status, due date, or work orders"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search assets, priority, status, due date, or work orders"
              className="h-11 w-full rounded-lg border bg-card px-10 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          {canDelete ? (
            <Button
              variant={deletedOnly ? "default" : "outline"}
              className="h-11"
              aria-pressed={deletedOnly}
              onClick={() => setDeletedParam(deletedOnly ? "false" : "true")}
            >
              {deletedOnly ? "Viewing deleted" : "Deleted"}
            </Button>
          ) : null}
          <Button variant="outline" className="h-11" onClick={() => setFilterOpen(true)}>
            <Filter data-icon="inline-start" />
            Filters
          </Button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground md:hidden">{t("tableScrollHint")}</p>
        <div aria-busy={loading} className="overflow-hidden rounded-xl border bg-card">
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="border-b bg-muted/40 text-start text-xs text-muted-foreground">
                <tr>
                  <th className="w-12 bg-muted/40 p-3 md:sticky md:start-0 md:z-10">
                    <input
                      aria-label="Select all work orders"
                      type="checkbox"
                      className="size-[18px]"
                      checked={
                        filtered.length > 0 && filtered.every((item) => selected.includes(item.id))
                      }
                      onChange={(event) =>
                        setSelected(event.target.checked ? filtered.map((item) => item.id) : [])
                      }
                    />
                  </th>
                  <th className="border-e bg-muted/40 p-4 text-start font-medium md:sticky md:start-10 md:z-10">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium hover:text-primary"
                      onClick={() =>
                        setSortParam(
                          numberSort === "desc" ? "asc" : numberSort === "asc" ? "none" : "desc",
                        )
                      }
                    >
                      Work order
                      {numberSort === "asc" ? (
                        <ArrowUp aria-label="Sort ascending" className="size-4" />
                      ) : numberSort === "desc" ? (
                        <ArrowDown aria-label="Sort descending" className="size-4" />
                      ) : (
                        <ArrowUpDown aria-label="Not sorted" className="size-4" />
                      )}
                    </button>
                  </th>
                  <th className="p-4 text-start font-medium">Asset</th>
                  <th className="p-4 text-start font-medium">Priority</th>
                  <th className="p-4 text-start font-medium">Status</th>
                  <th className="p-4 text-start font-medium">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 font-medium hover:text-primary"
                      onClick={() => setDueSortParam(dueSort === "asc" ? "desc" : "asc")}
                    >
                      Due {dueSort === "asc" ? "↑" : "↓"}
                    </button>
                  </th>
                  <th className="w-36 bg-muted/40 p-4 text-end font-medium md:sticky md:end-0 md:z-10">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {loading
                  ? Array.from({ length: 6 }, (_, index) => (
                      <tr key={`skeleton-${index}`} aria-hidden="true">
                        <td colSpan={7} className="p-4">
                          <div className="h-5 animate-pulse rounded bg-muted" />
                        </td>
                      </tr>
                    ))
                  : filtered.map((item) => {
                      const asset = assets.find((candidate) => candidate.id === item.assetId);
                      const overdue =
                        item.dueDate < new Date().toISOString().slice(0, 10) &&
                        !["completed", "closed", "cancelled"].includes(item.status);
                      const canEdit = canEditOrders && !item.deletedAt;
                      const canCompleteOrder = canComplete && !finalized(item);
                      const canDeleteOrder = canDelete && !item.deletedAt;
                      return (
                        <tr
                          key={item.id}
                          className={
                            selected.includes(item.id) ? "bg-primary/5" : "hover:bg-muted/30"
                          }
                        >
                          <td
                            className={`p-3 md:sticky md:start-0 ${selected.includes(item.id) ? "bg-primary/5" : "bg-card"}`}
                          >
                            <input
                              aria-label={`${translateUiCopy(language, "Select work order")} ${item.number}`}
                              type="checkbox"
                              className="size-[18px]"
                              checked={selected.includes(item.id)}
                              onChange={(event) =>
                                setSelected((current) =>
                                  event.target.checked
                                    ? [...current, item.id]
                                    : current.filter((id) => id !== item.id),
                                )
                              }
                            />
                          </td>
                          <td
                            className={`border-e p-4 md:sticky md:start-10 ${selected.includes(item.id) ? "bg-primary/5" : "bg-card"}`}
                          >
                            <Link href={`/workOrders/${item.id}`} className="block">
                              <div className="font-mono font-medium text-primary">
                                {item.number}
                              </div>
                              <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                                {item.title}
                              </div>
                            </Link>
                          </td>
                          <td className="p-4">
                            {asset
                              ? language === "ar"
                                ? asset.nameAr
                                : asset.name
                              : item.assetId || "—"}
                          </td>
                          <td className="p-4">
                            <PriorityBadge value={item.priority} />
                          </td>
                          <td className="p-4">
                            <StatusBadge value={item.status} />
                          </td>
                          <td className={`p-4 ${overdue ? "font-semibold text-destructive" : ""}`}>
                            {overdue && (
                              <span className="me-1" title="Overdue">
                                !
                              </span>
                            )}
                            {item.dueDate || "—"}
                          </td>
                          <td
                            className={`p-4 text-end md:sticky md:end-0 ${selected.includes(item.id) ? "bg-primary/5" : "bg-card"}`}
                          >
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="outline"
                                size="icon"
                                className="size-9"
                                title={
                                  canEdit ? "Edit work order" : "This work order is not editable"
                                }
                                aria-label="Edit work order"
                                aria-description={
                                  !canEdit ? "This work order is not editable" : undefined
                                }
                                disabled={!canEdit}
                                onClick={() => openEdit(item)}
                              >
                                <Pencil aria-hidden="true" />
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="size-9"
                                title={
                                  canCompleteOrder
                                    ? "Complete work order"
                                    : "This action is not permitted"
                                }
                                aria-label="Complete work order"
                                aria-description={
                                  !canCompleteOrder ? "This action is not permitted" : undefined
                                }
                                disabled={!canCompleteOrder || completeMutation.isPending}
                                onClick={() => void completeOrder(item)}
                              >
                                <Check aria-hidden="true" />
                              </Button>
                              <Button
                                variant="outline"
                                size="icon"
                                className="size-9"
                                title={
                                  canDeleteOrder
                                    ? "Delete work order"
                                    : "This action is not permitted"
                                }
                                aria-label="Delete work order"
                                aria-description={
                                  !canDeleteOrder ? "This action is not permitted" : undefined
                                }
                                disabled={!canDeleteOrder || deleteMutation.isPending}
                                onClick={() => void deleteOrder(item)}
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
          <div className="flex min-h-14 items-center justify-between gap-4 border-t bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
            <p className="font-medium">
              <span>{filtered.length}</span>
              <span className="px-2" aria-hidden="true">
                ·
              </span>
              <span>Page 1 / 1</span>
            </p>
            <nav aria-label="Work order pages" className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled aria-label="Previous page">
                Previous
              </Button>
              <Button type="button" variant="outline" size="sm" disabled aria-label="Next page">
                Next
              </Button>
            </nav>
          </div>
        </div>
        {selected.length > 0 ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
            <strong>{selected.length} selected</strong>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.message("Bulk assignment queued.")}
            >
              Assign
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => toast.message("Bulk priority update queued.")}
            >
              Change priority
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSelected([])}>
              Cancel
            </Button>
          </div>
        ) : null}
      </div>
      {filterOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close filters"
            className="absolute inset-0 bg-foreground/40"
            onClick={() => setFilterOpen(false)}
          />
          <aside
            aria-label="Filters"
            className="absolute end-0 top-0 h-full w-full max-w-sm border-s bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Filters</h2>
                <p className="text-sm text-muted-foreground">Narrow the work order table</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setFilterOpen(false)}
                aria-label="Close"
              >
                <X />
              </Button>
            </div>
            <div className="mt-6 grid gap-5">
              <label className="grid gap-2 text-sm font-medium">
                Priority
                <select
                  value={priorityFilter}
                  onChange={(event) =>
                    setPriorityFilter(event.target.value as WorkOrder["priority"] | "all")
                  }
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                >
                  <option value="all">All priorities</option>
                  {priorities.map((value) => (
                    <option key={value} value={value}>
                      {priorityLabels[value]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Status
                <select
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(event.target.value as WorkOrder["status"] | "all")
                  }
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                >
                  <option value="all">All statuses</option>
                  {Object.entries(labels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Asset
                <select
                  value={assetFilter}
                  onChange={(event) => setAssetFilter(event.target.value)}
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                >
                  <option value="all">All assets</option>
                  {assets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-8 flex gap-2">
              <Button className="flex-1" onClick={() => setFilterOpen(false)}>
                Apply filters
              </Button>
              <Button variant="outline" onClick={clearFilters}>
                Reset
              </Button>
            </div>
          </aside>
        </div>
      ) : null}
      {showNew || editing ? (
        <WorkOrderDialog
          key={editing?.id ?? "new"}
          order={editing}
          assets={assets}
          departments={departments}
          isSaving={createMutation.isPending || updateMutation.isPending}
          errors={validationErrors}
          onClose={closeDialog}
          onSave={(draft) => void saveOrder(draft)}
        />
      ) : null}
    </AppShell>
  );
}
