"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Download, Filter, Plus, Search, Trash2, X } from "lucide-react";
import { AssetTable } from "@/components/assets-table";
import { z } from "zod";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { assetsApi, departmentsApi, maintenancePlansApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { ApiError } from "@/lib/api/contracts";
import { ErrorState, PageLoading } from "@/components/api-states";
import { useAppLanguage } from "@/lib/api/hooks";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import { can, canAny } from "@/lib/permissions";
import { addCalendarMonths, ASSET_DEFAULTS } from "@/lib/api/asset-defaults";
import type { Asset, AssetStatus, Department, LifecycleStatus } from "@/lib/types";

const emptyAssets: Asset[] = [];
const emptyDepartments: Department[] = [];
const lifecycleValues: LifecycleStatus[] = [
  "received",
  "commissioned",
  "active",
  "pending_decommission",
  "decommissioned",
  "disposed",
];
const operationalValues: AssetStatus[] = [
  "available",
  "in_use",
  "restricted",
  "under_maintenance",
  "out_of_service",
  "quarantined",
  "loaned_out",
];
const riskValues: Asset["riskClass"][] = ["life_support", "high", "medium", "low"];
const formSchema = z.object({
  assetTag: z.string().trim().min(1, "assetRequired").max(80),
  name: z.string().trim().min(1, "assetRequired").max(200),
  serialNumber: z.string().trim().min(1, "assetRequired").max(120),
  category: z.string().trim().min(1, "assetRequired").max(120),
  departmentId: z.string().min(1, "assetRequired"),
  manufacturer: z.string().trim().min(1, "assetRequired").max(120),
  model: z.string().trim().min(1, "assetRequired").max(120),
  riskClass: z.enum(riskValues),
  nextPmDue: z.string().date("assetInvalidDate"),
  lifecycleStatus: z.enum(lifecycleValues),
  operationalStatus: z.enum(operationalValues),
  warrantyEnd: z.string().date("assetInvalidDate"),
  room: z.string().trim().max(120),
});
type AssetFormValues = z.infer<typeof formSchema>;

function statusKey(value: AssetStatus): TranslationKey {
  const keys: Record<AssetStatus, TranslationKey> = {
    available: "available",
    in_use: "inUse",
    restricted: "restricted",
    under_maintenance: "underMaintenance",
    out_of_service: "outOfService",
    quarantined: "quarantined",
    loaned_out: "loanedOut",
  };
  return keys[value];
}
function neutralizeCell(value: string) {
  return /^[=+\-@]/.test(value) ? `'${value}` : value;
}
function csvCell(value: string) {
  return `"${neutralizeCell(value).replaceAll('"', '""')}"`;
}

export default function AssetsPage() {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const [department, setDepartment] = useUrlSearchParam("department", "all");
  const [statusFilter, setStatusFilter] = useUrlSearchParam("status", "all");
  const [lifecycleFilter, setLifecycleFilter] = useUrlSearchParam("lifecycle", "all");
  const [categoryFilter, setCategoryFilter] = useUrlSearchParam("category", "all");
  const [deletedFilter, setDeletedFilter] = useUrlSearchParam("deleted", "active");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [dialog, setDialog] = useState<"form" | "delete" | "bulkDelete" | null>(null);
  const [formAsset, setFormAsset] = useState<Asset | null>(null);
  const [deleteAsset, setDeleteAsset] = useState<Asset | null>(null);
  const [reason, setReason] = useState("");
  const [formValues, setFormValues] = useState<AssetFormValues>(() => initialValues());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const includeDeleted = deletedFilter === "deleted";
  const assetsQuery = useFeatureQuery(
    apiQueryKeys.assets.list({ filters: { deleted: deletedFilter } }),
    () => assetsApi.list(includeDeleted ? { onlyDeleted: true } : {}),
  );
  const departmentsQuery = useFeatureQuery(apiQueryKeys.departments.list(), () =>
    departmentsApi.list(),
  );
  const plansQuery = useFeatureQuery(
    apiQueryKeys.maintenance.list({ filters: { kind: "plans" } }),
    () => maintenancePlansApi.list(),
  );
  const assets = assetsQuery.data ?? emptyAssets;
  const departments = departmentsQuery.data ?? emptyDepartments;
  const canManage = Boolean(user && can(user.role, "assets.manage"));
  const canDelete = Boolean(user && canAny(user.role, ["assets.delete", "assets.manage"]));
  const canViewDeleted = Boolean(
    user && (can(user.role, "assets.delete") || can(user.role, "assets.manage")),
  );
  const createMutation = useFeatureMutation("assets", (input: Omit<Asset, "id">) =>
    assetsApi.create(input),
  );
  const updateMutation = useFeatureMutation(
    "assets",
    ({ id, input }: { id: string; input: Partial<Omit<Asset, "id">> }) =>
      assetsApi.update(id, input),
  );
  const deleteMutation = useFeatureMutation(
    "assets",
    ({ id, reason: deleteReason }: { id: string; reason: string }) =>
      assetsApi.softDelete(id, deleteReason),
  );

  const categories = useMemo(
    () => [...new Set(assets.map((asset) => asset.category).filter(Boolean))].sort(),
    [assets],
  );
  const filtered = useMemo(
    () =>
      assets.filter(
        (asset) =>
          (department === "all" || asset.departmentId === department) &&
          (statusFilter === "all" || asset.operationalStatus === statusFilter) &&
          (lifecycleFilter === "all" || asset.lifecycleStatus === lifecycleFilter) &&
          (categoryFilter === "all" || asset.category === categoryFilter) &&
          `${asset.name} ${asset.assetTag} ${asset.serialNumber} ${asset.manufacturer}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [assets, department, statusFilter, lifecycleFilter, categoryFilter, search],
  );
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const pageSelected =
    pageRows.length > 0 && pageRows.every((asset) => selected.includes(asset.id));
  const partialSelected = pageRows.some((asset) => selected.includes(asset.id)) && !pageSelected;
  const departmentName = (id: string) =>
    departments.find((item) => item.id === id)?.name ?? t("unassigned");

  const resetSelectionAndPage = () => {
    setSelected([]);
    setPage(1);
  };

  function startCreate() {
    setFormAsset(null);
    const today = new Date();
    const selectedCategory = categories[0];
    const intervalDays = plansQuery.data?.find(
      (plan) => plan.category === selectedCategory && plan.active,
    )?.intervalDays;
    setFormValues(
      initialValues(
        departments[0]?.id ?? "",
        addCalendarMonths(
          today,
          intervalDays ? Math.ceil(intervalDays / 30.44) : ASSET_DEFAULTS.fallbackPmMonths,
        ),
        addCalendarMonths(today, ASSET_DEFAULTS.warrantyMonths),
      ),
    );
    setFieldErrors({});
    setDialog("form");
  }
  function startEdit(asset: Asset) {
    setFormAsset(asset);
    setFormValues({
      assetTag: asset.assetTag,
      name: asset.name,
      serialNumber: asset.serialNumber,
      category: asset.category,
      departmentId: asset.departmentId,
      manufacturer: asset.manufacturer,
      model: asset.model,
      riskClass: asset.riskClass,
      nextPmDue: asset.nextPmDue ?? "",
      lifecycleStatus: asset.lifecycleStatus,
      operationalStatus: asset.operationalStatus,
      warrantyEnd: asset.warrantyEnd ?? "",
      room: asset.room,
    });
    setFieldErrors({});
    setDialog("form");
  }
  async function saveAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createMutation.isPending || updateMutation.isPending) return;
    const parsed = formSchema.safeParse(formValues);
    if (!parsed.success) {
      setFieldErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
        ),
      );
      return;
    }
    const payload = parsed.data;
    if (
      payload.warrantyEnd < new Date().toISOString().slice(0, 10) &&
      !window.confirm(t("assetWarrantyPast"))
    )
      return;
    const normalizedPayload = {
      ...payload,
      room: payload.room || formAsset?.room || t("unassigned"),
    };
    const assetInput: Omit<Asset, "id"> = {
      ...normalizedPayload,
      nameAr: formAsset?.nameAr ?? payload.name,
    };
    try {
      setFieldErrors({});
      if (formAsset)
        await updateMutation.mutateAsync({ id: formAsset.id, input: normalizedPayload });
      else await createMutation.mutateAsync(assetInput);
      const successMessage = t(formAsset ? "assetSaved" : "assetCreated");
      setNotice(successMessage);
      toast.success(successMessage);
      setDialog(null);
    } catch (error) {
      if (error instanceof ApiError && error.code === "validation")
        setFieldErrors(
          Object.fromEntries(
            Object.entries(error.fieldErrors).map(([key, errors]) => [
              key,
              errors[0] ?? "assetRequired",
            ]),
          ),
        );
      else {
        const message = error instanceof Error ? error.message : t("apiFailed");
        setNotice(message);
        toast.error(message);
      }
    }
  }
  function togglePageSelection() {
    const pageIds = pageRows.map((asset) => asset.id);
    setSelected((current) =>
      pageSelected
        ? current.filter((id) => !pageIds.includes(id))
        : [...new Set([...current, ...pageIds])],
    );
  }
  function downloadCsv(rows: Asset[]) {
    void assetsApi
      .logExport(rows.map((asset) => asset.id))
      .then(() => {
        const header = [
          "assetName",
          "assetTag",
          "assetSerial",
          "assetCategory",
          "assetDepartment",
          "assetRoom",
          "assetLifecycle",
          "assetOperational",
        ].map((key) => t(key as TranslationKey));
        const lines = [
          header,
          ...rows.map((asset) => [
            asset.name,
            asset.assetTag,
            asset.serialNumber,
            asset.category,
            departmentName(asset.departmentId),
            asset.room,
            t(`lifecycle_${asset.lifecycleStatus}` as TranslationKey),
            t(statusKey(asset.operationalStatus)),
          ]),
        ];
        const blob = new Blob(
          [`\uFEFF${lines.map((row) => row.map(csvCell).join(",")).join("\r\n")}`],
          { type: "text/csv;charset=utf-8" },
        );
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `assets-${new Date().toISOString().slice(0, 10)}.csv`;
        anchor.click();
        URL.revokeObjectURL(url);
        setNotice(`${t("assetDownloadItems")} · ${rows.length}`);
      })
      .catch((error) => setNotice(error instanceof Error ? error.message : t("apiFailed")));
  }
  async function confirmDelete() {
    if (!reason.trim() || deleteMutation.isPending) return;
    const ids = dialog === "bulkDelete" ? selected : deleteAsset ? [deleteAsset.id] : [];
    let deleted = 0;
    let blocked = 0;
    for (const id of ids) {
      try {
        await deleteMutation.mutateAsync({ id, reason: reason.trim() });
        deleted += 1;
      } catch (error) {
        if (
          (error instanceof ApiError && error.code === "conflict") ||
          (error instanceof Error && error.message.toLowerCase().includes("open work orders"))
        )
          blocked += 1;
      }
    }
    setSelected([]);
    setReason("");
    setDialog(null);
    setDeleteAsset(null);
    const resultMessage = blocked
      ? `${deleted} · ${blocked} ${t("assetOpenWorkOrders")}`
      : `${deleted} · ${t("assetDelete")}`;
    setNotice(resultMessage);
    if (blocked) toast.error(resultMessage);
    else toast.success(resultMessage);
  }

  if (assetsQuery.isLoading || departmentsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label={t("loadingAssets")} />
      </AppShell>
    );
  const loadError = assetsQuery.error ?? departmentsQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("assetLoadError")}
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void assetsQuery.refetch();
            void departmentsQuery.refetch();
          }}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main className="mx-auto max-w-[1440px] min-w-0 space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">{t("assetRegistry")}</p>
            <h1 className="text-3xl font-semibold tracking-tight">{t("assets")}</h1>
            <p className="mt-1 text-muted-foreground">{t("assetPageDescription")}</p>
          </div>
          {canManage && (
            <Button onClick={startCreate}>
              <Plus data-icon="inline-start" />
              {t("assetAdd")}
            </Button>
          )}
        </header>
        {notice && (
          <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label={t("registeredDevices")} value={assets.length} />
          <Stat
            label={t("workingInUse")}
            value={
              assets.filter((asset) => ["available", "in_use"].includes(asset.operationalStatus))
                .length
            }
          />
          <Stat
            label={t("underMaintenance")}
            value={assets.filter((asset) => asset.operationalStatus === "under_maintenance").length}
          />
          <Stat
            label={t("outOfService")}
            value={assets.filter((asset) => asset.operationalStatus === "out_of_service").length}
          />
        </div>
        <div className="flex min-w-0 items-center gap-2 rounded-xl border bg-card p-3">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                resetSelectionAndPage();
              }}
              aria-label={t("assetSearch")}
              className="h-11 w-full rounded-lg border bg-background ps-10 pe-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              placeholder={t("assetSearch")}
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0 md:size-10"
            title={t("assetFilters")}
            aria-label={t("assetFilters")}
            onClick={() => setFiltersOpen(true)}
          >
            <Filter />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0 md:size-10"
            title={t("assetCsv")}
            aria-label={t("assetCsv")}
            onClick={() => downloadCsv(filtered)}
          >
            <Download />
          </Button>
        </div>
        <p className="mb-2 text-xs text-muted-foreground md:hidden">{t("tableScrollHint")}</p>
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="max-w-full overflow-x-auto">
            <AssetTable
              assets={pageRows}
              departments={departments}
              view="registry"
              language={language}
              t={t}
              canManage={canManage}
              canDelete={canDelete}
              selected={selected}
              pageSelected={pageSelected}
              partialSelected={partialSelected}
              onTogglePageSelection={togglePageSelection}
              onToggleAssetSelection={(id) =>
                setSelected((current) =>
                  current.includes(id)
                    ? current.filter((selectedId) => selectedId !== id)
                    : [...current, id],
                )
              }
              onEdit={startEdit}
              onDelete={(asset) => {
                setDeleteAsset(asset);
                setReason("");
                setDialog("delete");
              }}
            />
          </div>
          {pageRows.length === 0 && (
            <p className="p-8 text-center text-sm text-muted-foreground">{t("assetNoRows")}</p>
          )}
          <div className="flex items-center justify-between border-t p-3 text-sm">
            <span>
              {filtered.length} · {t("assetPage")} {currentPage} / {pageCount}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  setPage((value) => value - 1);
                  setSelected([]);
                }}
              >
                {t("assetPrevious")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount}
                onClick={() => {
                  setPage((value) => value + 1);
                  setSelected([]);
                }}
              >
                {t("assetNext")}
              </Button>
            </div>
          </div>
        </div>
        {selected.length > 0 && (
          <div className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 shadow-lg">
            <span className="text-sm font-medium">
              {selected.length} {t("assetSelected")}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => downloadCsv(assets.filter((asset) => selected.includes(asset.id)))}
              >
                <Download data-icon="inline-start" />
                {t("assetDownloadItems")} {selected.length}
              </Button>
              {canDelete && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setReason("");
                    setDialog("bulkDelete");
                  }}
                >
                  <Trash2 data-icon="inline-start" />
                  {t("assetDelete")}
                </Button>
              )}
            </div>
          </div>
        )}
        {filtersOpen && (
          <div className="fixed inset-0 z-50">
            <button
              aria-label={t("close")}
              className="absolute inset-0 bg-foreground/40"
              onClick={() => setFiltersOpen(false)}
            />
            <aside className="absolute inset-y-0 end-0 w-full max-w-sm border-s bg-card p-6 shadow-xl">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">{t("assetFilters")}</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("close")}
                  onClick={() => setFiltersOpen(false)}
                >
                  <X />
                </Button>
              </div>
              <div className="mt-6 flex flex-col gap-5">
                {canViewDeleted && (
                  <SelectField
                    label={t("assetDeletedFilter")}
                    value={deletedFilter}
                    onChange={(value) => {
                      setDeletedFilter(value);
                      resetSelectionAndPage();
                    }}
                    options={[
                      ["active", t("assetActiveFilter")],
                      ["deleted", t("assetDeletedFilter")],
                    ]}
                  />
                )}
                {
                  <SelectField
                    label={t("assetDepartment")}
                    value={department}
                    onChange={(value) => {
                      setDepartment(value);
                      resetSelectionAndPage();
                    }}
                    options={[
                      ["all", t("allDepartments")],
                      ...departments.map((item) => [item.id, item.name] as [string, string]),
                    ]}
                  />
                }
                {
                  <SelectField
                    label={t("assetOperational")}
                    value={statusFilter}
                    onChange={(value) => {
                      setStatusFilter(value);
                      resetSelectionAndPage();
                    }}
                    options={[
                      ["all", t("allStatuses")],
                      ...operationalValues.map(
                        (value) => [value, t(statusKey(value))] as [string, string],
                      ),
                    ]}
                  />
                }
                {
                  <SelectField
                    label={t("assetLifecycle")}
                    value={lifecycleFilter}
                    onChange={(value) => {
                      setLifecycleFilter(value);
                      resetSelectionAndPage();
                    }}
                    options={[
                      ["all", t("allStatuses")],
                      ...lifecycleValues.map(
                        (value) =>
                          [value, t(`lifecycle_${value}` as TranslationKey)] as [string, string],
                      ),
                    ]}
                  />
                }
                {
                  <SelectField
                    label={t("assetCategory")}
                    value={categoryFilter}
                    onChange={(value) => {
                      setCategoryFilter(value);
                      resetSelectionAndPage();
                    }}
                    options={[
                      ["all", t("allCategories")],
                      ...categories.map((value) => [value, value] as [string, string]),
                    ]}
                  />
                }
              </div>
            </aside>
          </div>
        )}
        {dialog && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-3"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setDialog(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="asset-dialog-title"
              className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border bg-card p-5 shadow-xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 id="asset-dialog-title" className="text-xl font-semibold">
                  {dialog === "form"
                    ? t(formAsset ? "assetEditTitle" : "assetNewDevice")
                    : dialog === "bulkDelete"
                      ? t("assetDelete")
                      : t("assetDeleteConfirm")}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("close")}
                  onClick={() => setDialog(null)}
                >
                  <X />
                </Button>
              </div>
              {dialog === "form" ? (
                <form onSubmit={saveAsset} className="flex flex-col gap-5" noValidate>
                  <FormSection title={t("assetDetails")}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {(
                        [
                          ["name", "assetName"],
                          ["assetTag", "assetTag"],
                          ["serialNumber", "assetSerial"],
                          ["category", "assetCategory"],
                          ["manufacturer", "assetManufacturer"],
                          ["model", "assetModel"],
                          ["room", "assetRoom"],
                        ] as const
                      ).map(([key, label]) => (
                        <TextField
                          key={key}
                          name={key}
                          label={t(label)}
                          value={formValues[key]}
                          error={fieldErrors[key]}
                          errorText={t(fieldErrors[key] as TranslationKey)}
                          onChange={(value) =>
                            setFormValues((current) => {
                              if (key !== "category" || formAsset)
                                return { ...current, [key]: value };
                              const interval = plansQuery.data?.find(
                                (plan) => plan.category === value && plan.active,
                              )?.intervalDays;
                              return {
                                ...current,
                                [key]: value,
                                nextPmDue: addCalendarMonths(
                                  new Date(),
                                  interval
                                    ? Math.ceil(interval / 30.44)
                                    : ASSET_DEFAULTS.fallbackPmMonths,
                                ),
                              };
                            })
                          }
                        />
                      ))}
                      <SelectField
                        label={t("assetDepartment")}
                        value={formValues.departmentId}
                        onChange={(value) =>
                          setFormValues((current) => ({ ...current, departmentId: value }))
                        }
                        options={departments.map((item) => [item.id, item.name])}
                        error={
                          fieldErrors.departmentId
                            ? t(fieldErrors.departmentId as TranslationKey)
                            : undefined
                        }
                      />
                      <SelectField
                        label={t("assetRisk")}
                        value={formValues.riskClass}
                        onChange={(value) =>
                          setFormValues((current) => ({
                            ...current,
                            riskClass: value as Asset["riskClass"],
                          }))
                        }
                        options={riskValues.map((value) => [
                          value,
                          t(`risk_${value}` as TranslationKey),
                        ])}
                      />
                    </div>
                  </FormSection>
                  <FormSection title={t("assetInitialValues")} help={t("assetInitialHelp")}>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <TextField
                        name="nextPmDue"
                        label={t("assetNextPm")}
                        type="date"
                        value={formValues.nextPmDue}
                        error={fieldErrors.nextPmDue}
                        errorText={t("assetRequired")}
                        onChange={(value) =>
                          setFormValues((current) => ({ ...current, nextPmDue: value }))
                        }
                      />
                      <SelectField
                        label={t("assetLifecycle")}
                        value={formValues.lifecycleStatus}
                        onChange={(value) =>
                          setFormValues((current) => ({
                            ...current,
                            lifecycleStatus: value as LifecycleStatus,
                          }))
                        }
                        options={lifecycleValues.map((value) => [
                          value,
                          t(`lifecycle_${value}` as TranslationKey),
                        ])}
                      />
                      <SelectField
                        label={t("assetOperational")}
                        value={formValues.operationalStatus}
                        onChange={(value) =>
                          setFormValues((current) => ({
                            ...current,
                            operationalStatus: value as AssetStatus,
                          }))
                        }
                        options={operationalValues.map((value) => [value, t(statusKey(value))])}
                      />
                      <TextField
                        name="warrantyEnd"
                        label={t("assetWarranty")}
                        type="date"
                        value={formValues.warrantyEnd}
                        error={fieldErrors.warrantyEnd}
                        errorText={t("assetRequired")}
                        onChange={(value) =>
                          setFormValues((current) => ({ ...current, warrantyEnd: value }))
                        }
                      />
                    </div>
                  </FormSection>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setDialog(null)}>
                      {t("cancel")}
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                    >
                      {t("save")}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-4">
                  <p className="text-sm text-muted-foreground">{t("assetDeleteWarning")}</p>
                  <label className="grid gap-2 text-sm font-medium">
                    {t("assetDeleteReason")}
                    <textarea
                      required
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      maxLength={500}
                      className="min-h-24 rounded-md border bg-background p-3 font-normal"
                    />
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setDialog(null)}>
                      {t("cancel")}
                    </Button>
                    <Button
                      variant="destructive"
                      disabled={!reason.trim() || deleteMutation.isPending}
                      onClick={() => void confirmDelete()}
                    >
                      {t("assetDeleteConfirm")}
                    </Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </AppShell>
  );
}

function initialValues(
  departmentId = "",
  nextPmDue = addCalendarMonths(new Date(), ASSET_DEFAULTS.fallbackPmMonths),
  warrantyEnd = addCalendarMonths(new Date(), ASSET_DEFAULTS.warrantyMonths),
): AssetFormValues {
  return {
    assetTag: "",
    name: "",
    serialNumber: "",
    category: "",
    departmentId,
    manufacturer: "",
    model: "",
    riskClass: "medium",
    nextPmDue,
    lifecycleStatus: ASSET_DEFAULTS.lifecycleStatus,
    operationalStatus: ASSET_DEFAULTS.operationalStatus,
    warrantyEnd,
    room: "",
  };
}
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-2xl font-semibold">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}
function SelectField({
  label,
  value,
  onChange,
  options,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<[string, string]>;
  error?: string;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 rounded-md border bg-background px-3 font-normal"
        aria-invalid={Boolean(error)}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </label>
  );
}
function TextField({
  name,
  label,
  value,
  type = "text",
  error,
  errorText,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  type?: string;
  error?: string;
  errorText?: string;
  onChange: (value: string) => void;
}) {
  const id = `asset-${name}`;
  return (
    <label htmlFor={id} className="grid gap-2 text-sm font-medium">
      {label}
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 rounded-md border bg-background px-3 font-normal"
        aria-invalid={Boolean(error)}
      />
      {error && <span className="text-xs text-destructive">{errorText}</span>}
    </label>
  );
}
function FormSection({
  title,
  help,
  children,
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="rounded-lg border p-4">
      <legend className="px-2 font-semibold">{title}</legend>
      {help && <p className="mb-4 text-sm text-muted-foreground">{help}</p>}
      {children}
    </fieldset>
  );
}
