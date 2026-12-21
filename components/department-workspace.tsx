"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Gauge,
  LockKeyhole,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AssetTable } from "@/components/assets-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";
import { ErrorState, PageLoading } from "@/components/api-states";
import { canAccessDepartment, assetsApi, departmentsApi, workOrdersApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useAppLanguage } from "@/lib/api/hooks";
import { useDebouncedValue, useFeatureQuery, useUrlSearchParam } from "@/lib/api/query-hooks";
import { createTranslator } from "@/lib/i18n";
import { can } from "@/lib/permissions";
import { formatDate, formatNumber } from "@/lib/format";
import type { WorkOrder } from "@/lib/types";

const terminalWorkOrderStatuses = ["completed", "closed", "cancelled"];
const tabKeys = ["overview", "devices", "requests", "maintenance"] as const;
const priorityKeys = {
  low: "departmentPriorityLow",
  medium: "departmentPriorityMedium",
  high: "departmentPriorityHigh",
  critical: "departmentPriorityCritical",
} as const;
const workOrderStatusKeys = {
  submitted: "departmentStatusSubmitted",
  triaged: "departmentStatusTriaged",
  assigned: "departmentStatusAssigned",
  in_progress: "departmentStatusInProgress",
  awaiting_parts: "departmentStatusAwaitingParts",
  awaiting_verification: "departmentStatusAwaitingVerification",
  completed: "departmentStatusCompleted",
  closed: "departmentStatusClosed",
  cancelled: "departmentStatusCancelled",
  reopened: "departmentStatusReopened",
} as const;

type DepartmentTab = (typeof tabKeys)[number];

function isDepartmentTab(value: string): value is DepartmentTab {
  return tabKeys.includes(value as DepartmentTab);
}

function openWorkOrders(orders: WorkOrder[]) {
  return orders.filter((order) => !terminalWorkOrderStatuses.includes(order.status));
}

function maintenanceDates(orders: WorkOrder[]) {
  const dates: Record<string, string | undefined> = {};
  for (const order of openWorkOrders(orders)) {
    if (!order.assetId) continue;
    const existing = dates[order.assetId];
    if (!existing || order.createdAt < existing) dates[order.assetId] = order.createdAt;
  }
  return dates;
}

function Forbidden({ t }: { t: ReturnType<typeof createTranslator> }) {
  const router = useRouter();
  return (
    <AppShell>
      <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center">
        <Card className="w-full text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <LockKeyhole />
            </div>
            <CardTitle>403 — {t("departmentAccessDenied")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{t("departmentAccessDescription")}</p>
            <Button className="mt-6" onClick={() => router.push("/")}>
              {t("departmentReturn")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

function DepartmentRequests({
  orders,
  language,
  t,
}: {
  orders: WorkOrder[];
  language: "en" | "ar";
  t: ReturnType<typeof createTranslator>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("departmentRequests")}</CardTitle>
        <p className="text-sm text-muted-foreground">{t("departmentRequestsDescription")}</p>
      </CardHeader>
      <CardContent>
        {orders.length ? (
          <div className="divide-y rounded-lg border">
            {orders.map((order) => (
              <Link
                key={order.id}
                href="/workOrders"
                className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{order.title}</div>
                  <div className="mt-1 text-sm text-muted-foreground">
                    {order.number} · {order.assetId ?? t("assetName")}
                  </div>
                </div>
                <Badge variant="outline">{t(workOrderStatusKeys[order.status])}</Badge>
                <Badge
                  variant={
                    order.priority === "critical" || order.priority === "high"
                      ? "destructive"
                      : "secondary"
                  }
                >
                  {t(priorityKeys[order.priority])}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {formatDate(order.dueDate, language)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">
            {t("departmentNoRequests")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function DepartmentWorkspace({ id }: { id: string }) {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = useMemo(() => createTranslator(language), [language]);
  const [tabValue, setTabValue] = useUrlSearchParam("tab", "overview");
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const activeTab = isDepartmentTab(tabValue) ? tabValue : "overview";

  const departmentsQuery = useFeatureQuery(apiQueryKeys.departments.list(), () =>
    departmentsApi.list(),
  );
  const assetsQuery = useFeatureQuery(
    apiQueryKeys.assets.list({ filters: { departmentId: id } }),
    () => assetsApi.list({ departmentId: id }),
  );
  const maintenanceAssetsQuery = useFeatureQuery(
    apiQueryKeys.assets.list({ filters: { departmentId: id, maintenanceOnly: "true" } }),
    () => assetsApi.list({ departmentId: id, maintenanceOnly: true }),
  );
  const workOrdersQuery = useFeatureQuery(apiQueryKeys.workOrders.list(), () =>
    workOrdersApi.list(),
  );
  const department = departmentsQuery.data?.find((item) => item.id === id);
  const assets = assetsQuery.data ?? [];
  const maintenanceAssets = maintenanceAssetsQuery.data ?? [];
  const departmentOrders = (workOrdersQuery.data ?? []).filter(
    (order) => order.departmentId === id,
  );
  const openOrders = openWorkOrders(departmentOrders);
  const startDates = maintenanceDates(departmentOrders);
  const canManageAssets = Boolean(user && can(user.role, "assets.manage"));
  const canDeleteAssets = Boolean(
    user && (can(user.role, "assets.delete") || can(user.role, "assets.manage")),
  );

  if (
    departmentsQuery.isLoading ||
    assetsQuery.isLoading ||
    maintenanceAssetsQuery.isLoading ||
    workOrdersQuery.isLoading
  )
    return (
      <AppShell>
        <PageLoading label={t("departmentLoad")} />
      </AppShell>
    );
  const loadError =
    departmentsQuery.error ??
    assetsQuery.error ??
    maintenanceAssetsQuery.error ??
    workOrdersQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("departmentLoadError")}
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void departmentsQuery.refetch();
            void assetsQuery.refetch();
            void maintenanceAssetsQuery.refetch();
            void workOrdersQuery.refetch();
          }}
        />
      </AppShell>
    );
  if (!department || !user || !canAccessDepartment(user, id)) return <Forbidden t={t} />;

  const visibleDevices = assets.filter((asset) =>
    `${asset.name} ${asset.assetTag} ${asset.room}`.toLowerCase().includes(search.toLowerCase()),
  );
  const visibleMaintenance = maintenanceAssets.filter((asset) =>
    `${asset.name} ${asset.assetTag} ${asset.room}`.toLowerCase().includes(search.toLowerCase()),
  );
  const maintenanceIds = new Set(maintenanceAssets.map((asset) => asset.id));
  const availableCount = assets.filter(
    (asset) => asset.operationalStatus !== "out_of_service" && !maintenanceIds.has(asset.id),
  ).length;
  const today = new Date().toISOString().slice(0, 10);
  const upcomingPm = assets.filter((asset) => asset.nextPmDue && asset.nextPmDue >= today).length;
  const kpis = [
    { label: t("departmentTotalDevices"), value: assets.length, Icon: Gauge },
    {
      label: t("departmentAvailability"),
      value: assets.length
        ? `${formatNumber(Math.round((availableCount / assets.length) * 100), language)}%`
        : "—",
      Icon: Activity,
    },
    { label: t("departmentOpenRequests"), value: openOrders.length, Icon: ClipboardList },
    { label: t("departmentUpcomingPm"), value: upcomingPm, Icon: CalendarClock },
    {
      label: t("outOfService"),
      value: assets.filter((asset) => asset.operationalStatus === "out_of_service").length,
      Icon: ShieldAlert,
    },
  ];
  const labels: Record<DepartmentTab, string> = {
    overview: t("departmentOverview"),
    devices: t("departmentDeviceTab"),
    requests: t("departmentRequests"),
    maintenance: t("departmentMaintenanceTab"),
  };

  return (
    <AppShell>
      <main className="mx-auto max-w-[1440px] space-y-6">
        <header className="rounded-2xl border bg-card p-5 shadow-sm md:p-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
                <span className="size-2 rounded-full bg-emerald-500" />
                {t("departmentPrivateWorkspace")}
              </div>
              <h1 className="text-balance text-3xl font-semibold tracking-tight">
                {department.name}
              </h1>
              <p className="mt-2 text-muted-foreground">
                {department.building} · {t("departmentFloor")} {department.floor} ·{" "}
                {t("departmentHead")}: {department.head} · {department.phone}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setTabValue("requests")}>
                <Wrench data-icon="inline-start" />
                {t("departmentReportFault")}
              </Button>
              <Button onClick={() => setTabValue("requests")}>
                <Package data-icon="inline-start" />
                {t("departmentRequestService")}
              </Button>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {kpis.map(({ label, value, Icon }) => (
              <div key={label} className="rounded-xl bg-muted/50 p-4">
                <Icon className="mb-3 text-primary" />
                <div className="text-2xl font-semibold tabular-nums">{value}</div>
                <div className="mt-1 text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
        </header>

        <nav
          className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1"
          aria-label={t("departmentPrivateWorkspace")}
          role="tablist"
        >
          {tabKeys.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              onClick={() => setTabValue(tab)}
              className={`min-h-10 shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${activeTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
            >
              {labels[tab]}
              {tab === "maintenance" && (
                <span className="ms-2 rounded-full bg-background/70 px-2 py-0.5 text-xs tabular-nums">
                  {maintenanceAssets.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        {activeTab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
            <Card>
              <CardHeader>
                <CardTitle>{t("departmentStatus")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border p-5">
                    <div className="mb-3 flex items-center gap-2 text-emerald-600">
                      <CheckCircle2 />
                      {t("departmentWorking")}
                    </div>
                    <div className="text-3xl font-semibold tabular-nums">{availableCount}</div>
                  </div>
                  <div className="rounded-xl border p-5">
                    <div className="mb-3 flex items-center gap-2 text-amber-600">
                      <RefreshCw />
                      {t("departmentMaintenance")}
                    </div>
                    <div className="text-3xl font-semibold tabular-nums">
                      {maintenanceAssets.length}
                    </div>
                  </div>
                  <div className="rounded-xl border p-5">
                    <div className="mb-3 flex items-center gap-2 text-destructive">
                      <ShieldAlert />
                      {t("outOfService")}
                    </div>
                    <div className="text-3xl font-semibold tabular-nums">
                      {
                        assets.filter((asset) => asset.operationalStatus === "out_of_service")
                          .length
                      }
                    </div>
                  </div>
                </div>
                <div className="mt-6 flex items-center gap-3 rounded-xl bg-primary/5 p-4">
                  <Bell className="shrink-0 text-primary" />
                  <div>
                    <div className="font-medium">{t("departmentAnnouncement")}</div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {t("departmentAnnouncementCopy")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{t("departmentRecentActivity")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {departmentOrders.slice(0, 6).map((order) => (
                  <div key={order.id} className="flex items-start gap-3">
                    <div className="mt-1 size-2 rounded-full bg-primary" />
                    <div>
                      <div className="text-sm font-medium">{order.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {order.number} · {t(workOrderStatusKeys[order.status])}
                      </div>
                    </div>
                  </div>
                ))}
                {departmentOrders.length === 0 && (
                  <p className="text-sm text-muted-foreground">{t("departmentNoRequests")}</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "devices" && (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle>{t("departmentDevices")}</CardTitle>
                <div className="relative w-full sm:w-64">
                  <Search
                    aria-hidden="true"
                    className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label={t("departmentSearchDevices")}
                    className="h-10 w-full rounded-lg border bg-background ps-9 pe-3 text-sm"
                    placeholder={t("departmentSearchDevices")}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="mb-2 text-xs text-muted-foreground md:hidden">
                {t("tableScrollHint")}
              </p>
              <div className="overflow-hidden rounded-lg border">
                <div className="overflow-x-auto">
                  <AssetTable
                    assets={visibleDevices}
                    departments={[department]}
                    view="department"
                    language={language}
                    t={t}
                    canManage={canManageAssets}
                    canDelete={canDeleteAssets}
                  />
                </div>
              </div>
              {visibleDevices.length === 0 && (
                <p className="p-8 text-center text-sm text-muted-foreground">{t("assetNoRows")}</p>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "requests" && (
          <DepartmentRequests orders={departmentOrders} language={language} t={t} />
        )}

        {activeTab === "maintenance" && (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>{t("departmentMaintenanceTab")}</CardTitle>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("departmentMaintenanceScope")}
                  </p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search
                    aria-hidden="true"
                    className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    aria-label={t("departmentSearchDevices")}
                    className="h-10 w-full rounded-lg border bg-background ps-9 pe-3 text-sm"
                    placeholder={t("departmentSearchDevices")}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="mb-2 text-xs text-muted-foreground md:hidden">
                {t("tableScrollHint")}
              </p>
              <div className="overflow-hidden rounded-lg border">
                <div className="overflow-x-auto">
                  <AssetTable
                    assets={visibleMaintenance}
                    departments={[department]}
                    view="maintenance"
                    language={language}
                    t={t}
                    canManage={canManageAssets}
                    canDelete={canDeleteAssets}
                    maintenanceStartDates={startDates}
                  />
                </div>
              </div>
              {visibleMaintenance.length === 0 && (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  {t("departmentNoMaintenance")}
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </AppShell>
  );
}
