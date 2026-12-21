"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Clock3,
  Cylinder,
  Info,
  PackageSearch,
  RefreshCw,
  Siren,
  TrendingDown,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { GasCylinderGauge } from "@/components/gas-cylinder-gauge";
import { Button, buttonVariants } from "@/components/ui/button";
import { createTranslator } from "@/lib/i18n";
import { useAppLanguage } from "@/lib/api/hooks";
import { ambulancesApi, assetsApi, workOrdersApi } from "@/lib/api";
import { cylinderLedgerApi } from "@/lib/api/modules";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useFeatureQuery } from "@/lib/api/query-hooks";
import { logRunsApi } from "@/lib/api/logs";
import { formatDate } from "@/lib/format";
import { PageLoading, ErrorState } from "@/components/api-states";

const statusBar = "h-2 rounded-full";

export default function Page() {
  const { language } = useAppLanguage();
  const queryClient = useQueryClient();
  const [showGuide, setShowGuide] = useState(true);
  const t = useMemo(() => createTranslator(language), [language]);
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list(), () => assetsApi.list());
  const ordersQuery = useFeatureQuery(apiQueryKeys.workOrders.list(), () => workOrdersApi.list());
  const ambulancesQuery = useFeatureQuery(apiQueryKeys.ambulances.list(), () =>
    ambulancesApi.list(),
  );
  const cylinderSnapshotQuery = useFeatureQuery(["cylinders", "snapshot"], () =>
    cylinderLedgerApi.snapshot(),
  );
  const runsQuery = useFeatureQuery(apiQueryKeys.logs.list(), () => logRunsApi.list());
  const data = {
    assets: assetsQuery.data ?? [],
    workOrders: ordersQuery.data ?? [],
    ambulances: ambulancesQuery.data ?? [],
  };
  const cylinderSnapshot = cylinderSnapshotQuery.data?.data;
  const today = new Date().toISOString().slice(0, 10);
  const logRuns = runsQuery.data ?? [];
  const isRefreshing =
    assetsQuery.isFetching ||
    ordersQuery.isFetching ||
    ambulancesQuery.isFetching ||
    cylinderSnapshotQuery.isFetching ||
    runsQuery.isFetching;
  const openOrders = data.workOrders.filter(
    (order) => !["completed", "closed", "cancelled"].includes(order.status),
  );
  const overdue = openOrders.filter((order) => order.dueDate < today);
  const outOfService = data.assets.filter((asset) => asset.operationalStatus === "out_of_service");
  const notReady = data.ambulances.filter(
    (ambulance) => ambulance.status === "not_ready" || ambulance.status === "out_of_service",
  );
  const readyAmbulances = data.ambulances.filter(
    (ambulance) => ambulance.status === "ready" || ambulance.status === "ready_notes",
  );
  const todayRuns = logRuns.filter((run) => run.scheduledDate === today);
  const completedTodayRuns = todayRuns.filter(
    (run) => run.status === "Completed" || run.status === "Late",
  );
  const critical = data.assets.filter((asset) => asset.operationalStatus === "out_of_service");
  const attention = [
    ...critical.map((asset) => ({
      level: "Critical",
      text: `${asset.name} is out of service`,
      href: `/assets/${asset.id}`,
      action: "Review",
    })),
    ...notReady.map((ambulance) => ({
      level: "High",
      text: `${ambulance.identifier} is not ready`,
      href: `/ambulances/${ambulance.id}`,
      action: "Start check",
    })),
    ...overdue.map((order) => ({
      level: "Warning",
      text: `${order.number} is overdue`,
      href: `/workOrders`,
      action: "Assign",
    })),
  ].slice(0, 6);
  const working = data.assets.filter((asset) =>
    ["available", "in_use"].includes(asset.operationalStatus),
  ).length;
  const maintenance = data.assets.filter(
    (asset) => asset.operationalStatus === "under_maintenance",
  ).length;
  const equipmentAvailability = data.assets.length
    ? Math.round((working / data.assets.length) * 100)
    : 0;
  const dashboardQueries = [
    assetsQuery,
    ordersQuery,
    ambulancesQuery,
    cylinderSnapshotQuery,
    runsQuery,
  ];
  const dataError = dashboardQueries.find((query) => query.error)?.error;
  if (dashboardQueries.every((query) => query.isLoading))
    return (
      <AppShell>
        <PageLoading label="Loading dashboard" />
      </AppShell>
    );

  return (
    <AppShell>
      <div className="mx-auto max-w-360 space-y-6">
        {dataError && (
          <ErrorState
            title="Some dashboard data could not be loaded"
            description={dataError instanceof Error ? dataError.message : undefined}
            onRetry={() => dashboardQueries.forEach((query) => void query.refetch())}
          />
        )}
        <section className="flex flex-col gap-5 rounded-md border bg-card p-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm text-primary">
              <span className="size-2 rounded-full bg-emerald-500" />
              {t("hospital")}
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              {t("commandCenter")}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {t("welcome")} Abdulrahman.{" "}
              {attention.length
                ? `${attention.length} items need attention now.`
                : "All clear. Nothing needs urgent attention."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span className="flex items-center justify-center rounded-md border px-2 py-1">
                {formatDate(new Date(), language)}
              </span>
              <span className="flex items-center justify-center rounded-md border px-2 py-1">
                {isRefreshing ? "Refreshing data…" : "Live data"}
              </span>
              <button
                onClick={() => {
                  void queryClient.invalidateQueries({ queryKey: ["assets"] });
                  void queryClient.invalidateQueries({ queryKey: ["workOrders"] });
                  void queryClient.invalidateQueries({ queryKey: ["ambulances"] });
                  void queryClient.invalidateQueries({ queryKey: ["cylinders"] });
                  void queryClient.invalidateQueries({ queryKey: ["logs"] });
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-md border px-2 py-1 hover:bg-muted"
                aria-label="Refresh dashboard data"
              >
                <RefreshCw />
                Refresh
              </button>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <PackageSearch data-icon="inline-start" />
              {t("exportData")}
            </Button>
            <Link href="/workOrders/new" className={buttonVariants()}>
              <Wrench data-icon="inline-start" />
              {t("newWorkOrder")}
            </Link>
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">Needs attention now</h2>
            <p className="text-sm text-muted-foreground">
              Prioritized items requiring action, sorted by severity.
            </p>
          </div>
          <div className="rounded-md border bg-card">
            {attention.length ? (
              attention.map((item) => (
                <div
                  key={item.text}
                  className="flex flex-col gap-3 border-b p-4 last:border-b-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-2 sm:contents">
                    <CircleAlert
                      className={
                        item.level === "Critical"
                          ? "text-destructive"
                          : item.level === "High"
                            ? "text-amber-600"
                            : "text-primary"
                      }
                    />
                    <span className="rounded-full border px-2 py-1 text-xs font-medium">
                      {item.level}
                    </span>
                  </div>
                  <Link href={item.href} className="min-w-0 flex-1 font-medium hover:text-primary">
                    {item.text}
                    <span className="ms-2 text-xs text-muted-foreground">Open now</span>
                  </Link>
                  <Button size="sm" variant="outline">
                    {item.action}
                  </Button>
                </div>
              ))
            ) : (
              <div className="flex items-center gap-3 p-6 text-sm">
                <CheckCircle2 className="text-emerald-600" />
                All clear. Nothing needs urgent attention.
              </div>
            )}
            <div className="border-t p-3 text-center">
              <Link
                href="/workOrders"
                className="inline-flex items-center justify-center gap-1 text-sm font-medium text-primary"
              >
                View all attention items <ArrowUpRight />
              </Link>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-xl font-semibold">Health overview</h2>
            <p className="text-sm text-muted-foreground">
              A glanceable view of equipment, fleet, gas, and work orders.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Link
              href="/assets"
              className="rounded-md border bg-card p-5 transition hover:border-primary"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="rounded-md bg-muted p-2">
                  <Activity />
                </div>
                <Info className="text-muted-foreground" />
              </div>
              <div className="text-sm font-medium">Equipment</div>
              <div className="mt-1 text-3xl font-semibold tabular-nums">
                {equipmentAvailability}%
              </div>
              <div className="mt-4 flex overflow-hidden">
                <div
                  className={`${statusBar} bg-emerald-600`}
                  style={{ width: `${(working / Math.max(data.assets.length, 1)) * 100}%` }}
                />
                <div
                  className={`${statusBar} bg-amber-500`}
                  style={{ width: `${(maintenance / Math.max(data.assets.length, 1)) * 100}%` }}
                />
                <div
                  className={`${statusBar} bg-destructive`}
                  style={{
                    width: `${(outOfService.length / Math.max(data.assets.length, 1)) * 100}%`,
                  }}
                />
              </div>
              <div className="mt-3 flex justify-between text-xs text-muted-foreground">
                <span>{working} working</span>
                <span>{maintenance} maintenance</span>
                <span>{outOfService.length} out</span>
              </div>
            </Link>
            <div className="rounded-md border bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="rounded-md bg-muted p-2">
                  <Siren />
                </div>
                <Link href="/ambulances" className="text-sm text-primary">
                  View
                </Link>
              </div>
              <div className="text-sm font-medium">Ambulances</div>
              <div className="mt-1 text-2xl font-semibold">
                {readyAmbulances.length} of {data.ambulances.length} ready
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2">
                {data.ambulances.map((ambulance) => {
                  const isReady =
                    ambulance.status === "ready" || ambulance.status === "ready_notes";
                  return (
                    <Link
                      key={ambulance.id}
                      href={`/ambulances/${ambulance.id}`}
                      className={`rounded-md border p-2 text-center text-xs transition hover:border-primary ${isReady ? "border-emerald-600/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "border-destructive/50 bg-destructive/10 text-destructive"}`}
                    >
                      <Siren className="mx-auto" />
                      <span className="mt-1 block truncate">
                        {ambulance.identifier.replace("Ambulance ", "AMB-")}
                      </span>
                    </Link>
                  );
                })}
              </div>
              <div className="mt-4 text-xs text-muted-foreground">
                Today&apos;s checks: {Math.max(data.ambulances.length - notReady.length, 0)} of{" "}
                {data.ambulances.length} done
              </div>
            </div>
            <Link
              href="/cylinders"
              className="flex min-h-full flex-col rounded-md border bg-card p-5 transition hover:border-primary"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="rounded-md bg-muted p-2">
                  <Cylinder />
                </div>
                <ArrowUpRight className="text-muted-foreground" />
              </div>
              <div className="text-sm font-medium">Gas cylinders</div>
              <div className="mt-4 flex flex-1 flex-col justify-center gap-3">
                {(() => {
                  const gases = Object.keys(cylinderSnapshot?.byGas ?? {});
                  const oxygen = cylinderSnapshot?.byGas.Oxygen;
                  const full = oxygen?.full ?? 0;
                  const total = oxygen?.total ?? 0;
                  return (
                    <div className="flex items-center gap-3">
                      <GasCylinderGauge full={full} total={total} gas="Oxygen" size="sm" compact />
                      <div className="min-w-0">
                        <div className="text-sm font-medium">Oxygen</div>
                        <div className="text-2xl font-semibold tabular-nums">
                          <bdi dir="ltr">
                            {full} / {total}
                          </bdi>
                        </div>
                        <div className="text-xs text-muted-foreground">full cylinders</div>
                      </div>
                      <span className="ms-auto rounded-full border px-2 py-1 text-xs">
                        {gases.length} gas{gases.length === 1 ? "" : "es"}
                      </span>
                    </div>
                  );
                })()}
              </div>
              <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <span>Last movement: 10:45, issued to ICU</span>
                <span className="text-primary">Issue cylinder</span>
              </div>
            </Link>
            <Link
              href="/workOrders"
              className="rounded-md border bg-card p-5 transition hover:border-primary"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="rounded-md bg-muted p-2">
                  <Wrench />
                </div>
                <ArrowUpRight className="text-muted-foreground" />
              </div>
              <div className="text-sm font-medium">Work orders</div>
              <div className="mt-1 text-3xl font-semibold tabular-nums">{openOrders.length}</div>
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                <div>{overdue.length} overdue</div>
                <div>
                  {openOrders.filter((order) => order.status === "awaiting_verification").length}{" "}
                  awaiting verification
                </div>
                <div>{openOrders.filter((order) => !order.assignee).length} unassigned</div>
              </div>
            </Link>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <section className="rounded-md border bg-card">
            <div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold">Task center</h2>
                <p className="text-sm text-muted-foreground">
                  Your next actions across work orders and maintenance.
                </p>
              </div>
              <div className="flex gap-1 overflow-x-auto rounded-md bg-muted p-1">
                {["My tasks", "Today", "Overdue", "Urgent", "All"].map((tab, index) => (
                  <button
                    key={tab}
                    className={`min-h-9 whitespace-nowrap rounded px-3 text-xs ${index === 0 ? "bg-background font-medium" : "text-muted-foreground"}`}
                  >
                    {tab} {index === 0 && <span className="ms-1">{openOrders.length}</span>}
                  </button>
                ))}
              </div>
            </div>
            <div className="divide-y">
              {openOrders.slice(0, 6).map((order) => (
                <Link
                  key={order.id}
                  href="/workOrders"
                  className="flex items-center gap-3 p-4 hover:bg-muted/40"
                >
                  <div className="rounded-md bg-muted p-2">
                    <Wrench />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{order.title}</div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      {order.number} · {order.departmentId ?? "Hospital-wide"}
                    </div>
                  </div>
                  <span className="rounded-full border px-2 py-1 text-xs">{order.priority}</span>
                  <span className="hidden text-sm text-muted-foreground sm:block">
                    {formatDate(order.dueDate, language)}
                  </span>
                  <Button size="sm" variant="outline">
                    Open
                  </Button>
                </Link>
              ))}
            </div>
            <div className="border-t p-3 text-center">
              <Link
                href="/workOrders"
                className="inline-flex items-center justify-center gap-1 text-sm font-medium text-primary"
              >
                View all work orders <ArrowUpRight />
              </Link>
            </div>
          </section>
          <section className="rounded-md border bg-card p-5">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold">Today&apos;s checks and logs</h2>
                <p className="text-sm text-muted-foreground">
                  Completion progress across recurring checks.
                </p>
              </div>
              <ClipboardCheck className="text-muted-foreground" />
            </div>
            {[
              {
                name: "Daily checks and logs",
                done: completedTodayRuns.length,
                total: todayRuns.length,
              },
            ].map((check) => (
              <div key={check.name} className="mb-4">
                <div className="flex justify-between text-sm">
                  <span>{check.name}</span>
                  <span className="tabular-nums">
                    {check.done} / {check.total}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-emerald-600"
                    style={{ width: `${check.total ? (check.done / check.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {check.total - check.done} pending ·{" "}
                  {todayRuns.filter((run) => run.status === "Missed").length} missed
                </div>
              </div>
            ))}
            <Link href="/logs" className="text-sm font-medium text-primary">
              View logs <ArrowUpRight />
            </Link>
          </section>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-md border bg-card p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Availability by department</h2>
                <p className="text-sm text-muted-foreground">Working equipment by care area.</p>
              </div>
              <TrendingDown className="text-muted-foreground" />
            </div>
            {[
              ["ICU", 92],
              ["Emergency", 84],
              ["Operating Rooms", 96],
              ["NICU", 71],
            ]
              .sort((a, b) => (a[1] as number) - (b[1] as number))
              .map(([name, value]) => (
                <div key={name as string} className="mb-4">
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{name as string}</span>
                    <span className="tabular-nums">{value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-2 rounded-full bg-emerald-600"
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              ))}
          </section>
          <section className="rounded-md border bg-card p-5">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Upcoming</h2>
                <p className="text-sm text-muted-foreground">Next scheduled checks and expiries.</p>
              </div>
              <CalendarClock className="text-muted-foreground" />
            </div>
            {[
              "PM · BIO-ICU-001",
              "Calibration · ICU-04",
              "Safety test · BIO-ER-014",
              "Contract expiry · Vendor 03",
            ].map((item, index) => (
              <Link
                href={index < 2 ? "/maintenance" : "/contracts"}
                key={item}
                className="flex items-center gap-3 border-b py-3 last:border-b-0"
              >
                <Clock3 className="text-muted-foreground" />
                <span className="flex-1 text-sm">{item}</span>
                <span className="text-xs text-muted-foreground">{index + 1} days</span>
              </Link>
            ))}
          </section>
        </div>

        <section className="rounded-md border bg-card p-5">
          <button
            onClick={() => setShowGuide((value) => !value)}
            className="flex w-full items-center justify-between text-start"
          >
            <div>
              <h2 className="text-xl font-semibold">How to read this dashboard</h2>
              <p className="text-sm text-muted-foreground">
                Health cards summarize current service data.
              </p>
            </div>
            <Info className="text-muted-foreground" />
          </button>
          {showGuide && (
            <div className="mt-4 grid gap-2 border-t pt-4 text-sm text-muted-foreground md:grid-cols-3">
              <p>Attention items are prioritized by severity and age.</p>
              <p>Health cards link to the filtered source pages.</p>
              <p>
                <span className="text-emerald-600">Green</span> good ·{" "}
                <span className="text-amber-600">orange</span> warning ·{" "}
                <span className="text-destructive">red</span> needs action.
              </p>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
