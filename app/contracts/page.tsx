"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CalendarDays, FileText, Plus, Search, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, InlineError, PageLoading } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatCard } from "@/components/stat-card";
import { useAuth } from "@/components/auth-provider";
import { assetsApi } from "@/lib/api";
import { ApiError } from "@/lib/api/contracts";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useAppLanguage } from "@/lib/api/hooks";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { contractsModuleApi, vendorsModuleApi } from "@/lib/api/modules";
import { can } from "@/lib/permissions";
import { createTranslator, type TranslationKey } from "@/lib/i18n";
import type { Asset, Contract, Vendor } from "@/lib/types";

const pageSize = 20;
const contractSchema = z
  .object({
    vendorId: z.string().min(1),
    reference: z.string().trim().min(2).max(80),
    type: z.string().trim().min(2).max(120),
    scope: z.string().trim().min(2).max(500),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ["endDate"],
    message: "contractsValidation",
  });
const vendorSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.string().trim().min(2).max(120),
  contact: z.string().trim().min(2).max(200),
  phone: z.string().trim().min(3).max(60),
  rating: z.coerce.number().min(0).max(5),
});
type ContractFormValues = z.infer<typeof contractSchema>;
type VendorFormValues = z.input<typeof vendorSchema>;
type VendorOutput = z.output<typeof vendorSchema>;
const emptyContracts: Contract[] = [];
const emptyVendors: Vendor[] = [];
const emptyAssets: Asset[] = [];
const statusLabels: Record<Contract["status"], TranslationKey> = {
  active: "contractsStatusActive",
  expiring: "contractsStatusExpiring",
  expired: "contractsStatusExpired",
};

function expiryDays(contract: Contract) {
  return Math.ceil((Date.parse(`${contract.endDate}T23:59:59Z`) - Date.now()) / 86400000);
}
function contractError(error: unknown, t: (key: TranslationKey) => string) {
  if (error instanceof ApiError && error.status === 403) return t("apiForbidden");
  if (error instanceof ApiError && error.status === 404) return t("apiNotFound");
  if (error instanceof ApiError && error.requestId)
    return `${t("apiFailed")} · ${t("apiRequestId")}: ${error.requestId}`;
  return t("apiFailed");
}

export default function ContractsPage() {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [queryParam, setQuery] = useUrlSearchParam("q");
  const [statusParam, setStatus] = useUrlSearchParam("status", "all");
  const [pageParam, setPageParam] = useUrlSearchParam("page", "1");
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const search = useDebouncedValue(queryParam, 300);
  const statusFilter = ["all", "active", "expiring", "expired"].includes(statusParam)
    ? statusParam
    : "all";
  const listQuery = {
    page,
    perPage: pageSize,
    search,
    sortBy: "endDate",
    sortDirection: "asc" as const,
  };
  const contractsQuery = useFeatureQuery(apiQueryKeys.contracts.list(listQuery), () =>
    contractsModuleApi.list(listQuery),
  );
  const vendorsQuery = useFeatureQuery(
    apiQueryKeys.vendors.list({ page: 1, perPage: 100, search }),
    () => vendorsModuleApi.list({ page: 1, perPage: 100, search }),
  );
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list({ perPage: 100 }), () =>
    assetsApi.list(),
  );
  const createContractMutation = useFeatureMutation("contracts", (input: Omit<Contract, "id">) =>
    contractsModuleApi.create(input),
  );
  const createVendorMutation = useFeatureMutation("vendors", (input: Omit<Vendor, "id">) =>
    vendorsModuleApi.create(input),
  );
  const [notice, setNotice] = useState("");
  const [showContractForm, setShowContractForm] = useState(false);
  const [showVendorForm, setShowVendorForm] = useState(false);
  const canManage = Boolean(user && can(user.role, "contracts.manage"));
  const contracts = contractsQuery.data?.data ?? emptyContracts;
  const vendors = vendorsQuery.data?.data ?? emptyVendors;
  const assets = assetsQuery.data ?? emptyAssets;
  const visibleContracts = contracts.filter(
    (contract) =>
      statusFilter === "all" ||
      (statusFilter === "expired"
        ? expiryDays(contract) <= 0
        : statusFilter === "expiring"
          ? expiryDays(contract) > 0 && expiryDays(contract) <= 90
          : expiryDays(contract) > 90),
  );
  const loading = contractsQuery.isLoading || vendorsQuery.isLoading || assetsQuery.isLoading;
  const loadError = contractsQuery.error ?? vendorsQuery.error ?? assetsQuery.error;
  const pending = createContractMutation.isPending || createVendorMutation.isPending;
  const contractForm = useForm<ContractFormValues>({
    resolver: zodResolver(contractSchema),
    defaultValues: {
      vendorId: "",
      reference: "",
      type: "",
      scope: "",
      startDate: new Date().toISOString().slice(0, 10),
      endDate: "",
    },
  });
  const vendorForm = useForm<VendorFormValues, unknown, VendorOutput>({
    resolver: zodResolver(vendorSchema),
    defaultValues: { name: "", type: "", contact: "", phone: "", rating: 4 },
  });
  const coveredAssets = assets.filter(
    (asset) =>
      (asset.warrantyEnd && asset.warrantyEnd >= new Date().toISOString().slice(0, 10)) ||
      contracts.some(
        (contract) =>
          expiryDays(contract) > 0 &&
          contract.scope.toLowerCase().includes(asset.category.toLowerCase()),
      ),
  );
  const expiringCount = contracts.filter(
    (contract) => expiryDays(contract) > 0 && expiryDays(contract) <= 90,
  ).length;
  const refresh = () => {
    void contractsQuery.refetch();
    void vendorsQuery.refetch();
    void assetsQuery.refetch();
  };

  const saveContract = async (values: ContractFormValues) => {
    try {
      await createContractMutation.mutateAsync({ ...values, status: "active" });
      setNotice(t("contractsSaveSuccess"));
      contractForm.reset();
      setShowContractForm(false);
    } catch (error) {
      setNotice(contractError(error, t));
    }
  };
  const saveVendor = async (values: VendorOutput) => {
    try {
      await createVendorMutation.mutateAsync(values);
      setNotice(t("vendorsSaveSuccess"));
      vendorForm.reset();
      setShowVendorForm(false);
    } catch (error) {
      setNotice(contractError(error, t));
    }
  };

  if (loading)
    return (
      <AppShell>
        <PageLoading label={t("contractsPageTitle")} />
      </AppShell>
    );
  if (loadError instanceof ApiError && loadError.status === 403)
    return (
      <AppShell>
        <EmptyState title={t("apiForbidden")} description={contractError(loadError, t)} />
      </AppShell>
    );
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("contractsLoadError")}
          description={contractError(loadError, t)}
          onRetry={refresh}
        />
      </AppShell>
    );

  return (
    <AppShell>
      <main className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">{t("contractsPageTitle")}</p>
            <h1 className="text-3xl font-semibold tracking-tight">{t("contractsPageTitle")}</h1>
            <p className="mt-1 text-muted-foreground">{t("contractsPageDescription")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <>
                <Button variant="outline" onClick={() => setShowVendorForm((value) => !value)}>
                  <Plus data-icon="inline-start" />
                  {t("contractsNewVendor")}
                </Button>
                <Button onClick={() => setShowContractForm((value) => !value)}>
                  <Plus data-icon="inline-start" />
                  {t("contractsNewContract")}
                </Button>
              </>
            )}
          </div>
        </header>
        {notice && (
          <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard
            label={t("contractsCountActive")}
            value={contracts.filter((item) => expiryDays(item) > 90).length}
            detail={t("contractsRegisterTitle")}
            tone="green"
            icon={<FileText />}
          />
          <StatCard
            label={t("contractsExpiringSoon")}
            value={expiringCount}
            detail={t("contractsExpiry90")}
            tone="amber"
            icon={<CalendarDays />}
          />
          <StatCard
            label={t("contractsNoCoverage")}
            value={Math.max(0, assets.length - coveredAssets.length)}
            detail={t("contractsNoCoverageLabel")}
            tone="red"
            icon={<FileText />}
          />
          <StatCard
            label={t("contractsVendorsCount")}
            value={vendorsQuery.data?.meta?.total ?? vendors.length}
            detail={t("contractsVendorTitle")}
            tone="blue"
            icon={<Users />}
          />
        </div>
        {showVendorForm && (
          <Card>
            <CardHeader>
              <CardTitle>{t("contractsNewVendor")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={vendorForm.handleSubmit(saveVendor)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <label className="grid gap-2 text-sm">
                  {t("contractsVendor")}
                  <Input {...vendorForm.register("name")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsType")}
                  <Input {...vendorForm.register("type")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsContact")}
                  <Input {...vendorForm.register("contact")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsPhone")}
                  <Input {...vendorForm.register("phone")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsRating")}
                  <Input
                    type="number"
                    min="0"
                    max="5"
                    step="0.1"
                    {...vendorForm.register("rating")}
                  />
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pending}>
                    {t("inventorySave")}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowVendorForm(false)}>
                    {t("cylinderCancel")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
        {showContractForm && (
          <Card>
            <CardHeader>
              <CardTitle>{t("contractsNewContract")}</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={contractForm.handleSubmit(saveContract)}
                className="grid gap-3 sm:grid-cols-2"
              >
                <label className="grid gap-2 text-sm">
                  {t("contractsVendor")}
                  <select
                    {...contractForm.register("vendorId")}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    <option value="">{t("contractsVendor")}</option>
                    {vendors.map((vendor) => (
                      <option key={vendor.id} value={vendor.id}>
                        {vendor.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsReference")}
                  <Input {...contractForm.register("reference")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsType")}
                  <Input {...contractForm.register("type")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsScope")}
                  <Input {...contractForm.register("scope")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsStartDate")}
                  <Input type="date" {...contractForm.register("startDate")} />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("contractsEndDate")}
                  <Input type="date" {...contractForm.register("endDate")} />
                </label>
                <div className="flex items-end gap-2">
                  <Button type="submit" disabled={pending}>
                    {t("inventorySave")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowContractForm(false)}
                  >
                    {t("cylinderCancel")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
        <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Card>
            <CardHeader className="flex flex-col gap-4 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="text-base">{t("contractsRegisterTitle")}</CardTitle>
              <div className="relative w-full sm:w-64">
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
                  placeholder={t("contractsSearch")}
                  aria-label={t("contractsSearch")}
                  className="ps-9"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPageParam("1");
                }}
                aria-label={t("contractsStatusActive")}
                className="h-10 rounded-md border bg-background px-3"
              >
                <option value="all">{t("all")}</option>
                {(["active", "expiring", "expired"] as const).map((status) => (
                  <option key={status} value={status}>
                    {t(statusLabels[status])}
                  </option>
                ))}
              </select>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {visibleContracts.map((contract) => {
                const vendor = vendors.find((item) => item.id === contract.vendorId);
                const days = expiryDays(contract);
                const expiryLabel =
                  days <= 30
                    ? t("contractsExpiry30")
                    : days <= 60
                      ? t("contractsExpiry60")
                      : t("contractsExpiry90");
                return (
                  <article key={contract.id} className="rounded-md border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">
                          {contract.reference} · {contract.type}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                          {vendor?.name ?? contract.vendorId}
                        </p>
                      </div>
                      <Badge
                        variant={days <= 0 ? "destructive" : days <= 30 ? "outline" : "secondary"}
                      >
                        {t(
                          days <= 0
                            ? "contractsStatusExpired"
                            : days <= 90
                              ? "contractsStatusExpiring"
                              : "contractsStatusActive",
                        )}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">{contract.scope}</p>
                    <div className="mt-3 flex flex-wrap justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
                      <span>
                        {t("contractsStartDate")}: {contract.startDate}
                      </span>
                      <span>
                        {t("contractsEndDate")}: {contract.endDate}
                        {days > 0 && days <= 90 ? ` · ${expiryLabel}` : ""}
                      </span>
                    </div>
                  </article>
                );
              })}
              {visibleContracts.length === 0 && <EmptyState title={t("contractsNoRows")} />}
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  disabled={page <= 1 || contractsQuery.isFetching}
                  onClick={() => setPageParam(String(page - 1))}
                >
                  {t("previous")}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {page} / {contractsQuery.data?.meta?.lastPage ?? 1}
                </span>
                <Button
                  variant="outline"
                  disabled={
                    page >= (contractsQuery.data?.meta?.lastPage ?? 1) || contractsQuery.isFetching
                  }
                  onClick={() => setPageParam(String(page + 1))}
                >
                  {t("next")}
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("contractsVendorTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {vendors.map((vendor) => (
                <article key={vendor.id} className="rounded-md border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">{vendor.name}</h2>
                      <p className="text-sm text-muted-foreground">{vendor.type}</p>
                    </div>
                    <Badge variant="secondary">{vendor.rating.toFixed(1)}</Badge>
                  </div>
                  <p className="mt-3 text-sm">
                    {vendor.contact} · {vendor.phone}
                  </p>
                </article>
              ))}
              {vendors.length === 0 && <EmptyState title={t("vendorsNoRows")} />}
            </CardContent>
          </Card>
        </div>
      </main>
    </AppShell>
  );
}
