"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Download,
  Filter,
  History,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AmbulanceIcon } from "@/components/ambulance-icon";
import { Button } from "@/components/ui/button";
import { ErrorState, PageLoading } from "@/components/api-states";
import { ambulancesApi } from "@/lib/api";
import { logRunsApi } from "@/lib/api/logs";
import { apiQueryKeys } from "@/lib/api/query-keys";
import {
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
  useDebouncedValue,
} from "@/lib/api/query-hooks";
import type { Ambulance as AmbulanceType, LogRun } from "@/lib/types";

const emptyAmbulances: AmbulanceType[] = [];
const emptyRuns: LogRun[] = [];
const statusMeta = {
  ready: { label: "Ready", icon: CheckCircle2, tone: "success" },
  ready_notes: { label: "Ready with notes", icon: AlertTriangle, tone: "warning" },
  not_ready: { label: "Not ready", icon: X, tone: "danger" },
  out_of_service: { label: "Under maintenance", icon: Wrench, tone: "warning" },
} as const;
const toneClass = {
  success: "text-[var(--success)] bg-[var(--success-bg)] border-[var(--success)]/30",
  warning: "text-[var(--warning)] bg-[var(--warning-bg)] border-[var(--warning)]/30",
  danger: "text-[var(--danger)] bg-[var(--danger-bg)] border-[var(--danger)]/30",
  info: "text-[var(--info)] bg-[var(--info-bg)] border-[var(--info)]/30",
  neutral: "text-[var(--neutral)] bg-[var(--neutral-bg)] border-[var(--border)]",
};

function PlateBadge({ plate }: { plate: string }) {
  const parts = plate.split(" ");
  const digits = parts.at(-1) ?? "";
  const letters = parts.slice(0, -1).join(" ");
  return (
    <span
      className="inline-flex items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-2 py-1 font-mono text-xs"
      aria-label={`Plate ${digits} ${letters}`}
    >
      <bdi dir="ltr">{digits}</bdi>
      <span className="text-[var(--text-faint)]">/</span>
      <bdi dir="rtl" className="tracking-widest">
        {letters
          .split("")
          .filter((char) => char !== " ")
          .join(" ")}
      </bdi>
    </span>
  );
}

function PageHeader() {
  return (
    <header className="flex items-center gap-4">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--surface-muted)] text-[var(--primary-text)]">
        <AmbulanceIcon size={40} />
      </div>
      <div>
        <h1>Ambulances</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Daily readiness checks and assigned biomedical equipment.
        </p>
        <p className="mt-1 text-xs text-[var(--text-faint)]">
          Readiness <span aria-hidden="true">·</span> Ambulances
        </p>
      </div>
    </header>
  );
}

function StatusBadge({ status }: { status: AmbulanceType["status"] }) {
  const meta = statusMeta[status];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${toneClass[meta.tone]}`}
    >
      <Icon size={14} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

function CheckBadge({ run }: { run?: LogRun }) {
  if (!run || run.status === "Pending")
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${toneClass.neutral}`}
      >
        <Clock3 size={14} />
        Pending · due 08:00
      </span>
    );
  if (run.status === "In progress")
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${toneClass.info}`}
      >
        <ClipboardCheck size={14} />
        In progress · resume
      </span>
    );
  const late = run.status === "Late";
  const missed = run.status === "Missed";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${toneClass[missed ? "danger" : late ? "warning" : "success"]}`}
    >
      {missed ? <X size={14} /> : <Check size={14} />}
      {run.status}
      {run.submittedAt
        ? ` · ${new Date(run.submittedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
        : ""}
    </span>
  );
}

function HistoryDots({ ambulanceId, runs }: { ambulanceId: string; runs: LogRun[] }) {
  const dates = Array.from({ length: 14 }, (_, index) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - index);
    return date.toISOString().slice(0, 10);
  });
  return (
    <div className="flex items-center gap-1" aria-label="Last 14 days check history">
      {dates.map((date) => {
        const run = runs.find(
          (item) => item.subjectId === ambulanceId && item.scheduledDate === date,
        );
        const color = !run
          ? "bg-[var(--surface-muted)] border-[var(--border)]"
          : run.status === "Missed"
            ? "bg-[var(--danger)]"
            : run.overallResult === "Not ready"
              ? "bg-[var(--danger)]"
              : run.overallResult === "Ready with notes" || run.status === "Late"
                ? "bg-[var(--warning)]"
                : "bg-[var(--success)]";
        return (
          <Link
            key={date}
            href={run ? `/logs/${run.id}` : "#"}
            title={`${date}: ${run?.overallResult ?? run?.status ?? "Not scheduled"}`}
            className={`size-3 rounded-sm border ${color}`}
            aria-label={`${date}: ${run?.overallResult ?? run?.status ?? "Not scheduled"}`}
          />
        );
      })}
    </div>
  );
}

export default function AmbulancesPage() {
  const router = useRouter();
  const [filterParam, setFilterParam] = useUrlSearchParam("status");
  const filter = filterParam || null;
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const [notice, setNotice] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const itemsQuery = useFeatureQuery(apiQueryKeys.ambulances.list(), () => ambulancesApi.list());
  const runsQuery = useFeatureQuery(
    apiQueryKeys.logs.list({ filters: { subjectType: "ambulance" } }),
    () => logRunsApi.list(),
  );
  const startMutation = useFeatureMutation("logs", (ambulanceId: string) =>
    logRunsApi.start(ambulanceId),
  );
  const items = itemsQuery.data ?? emptyAmbulances;
  const runs = (runsQuery.data ?? emptyRuns).filter((run) => run.subjectType === "ambulance");
  const pending = items.filter(
    (item) =>
      !runs.some(
        (run) =>
          run.subjectId === item.id &&
          run.scheduledDate === today &&
          (run.status === "Completed" || run.status === "Late"),
      ),
  ).length;
  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (!filter ||
            item.status === filter ||
            (filter === "maintenance" && item.status === "out_of_service") ||
            (filter === "checks" &&
              !runs.some(
                (run) =>
                  run.subjectId === item.id &&
                  run.scheduledDate === today &&
                  run.status === "Completed",
              ))) &&
          `${item.identifier} ${item.plate} ${item.station}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [items, filter, search, runs, today],
  );
  const startCheck = async (item: AmbulanceType) => {
    if (startMutation.isPending) return;
    try {
      const run = await startMutation.mutateAsync(item.id);
      router.push(`/ambulances/${item.id}/check/${run.id}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to start check");
    }
  };
  const latest = runs
    .slice()
    .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate))
    .slice(0, 10);
  const summary = items.filter((i) => i.status === "not_ready").length
    ? `${items.filter((i) => i.status === "not_ready").length} ambulance is not ready. ${pending} checks are still pending today.`
    : "All ambulances are ready and checked today.";
  if (itemsQuery.isLoading || runsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label="Loading ambulance readiness" />
      </AppShell>
    );
  const loadError = itemsQuery.error ?? runsQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title="Unable to load ambulance data"
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void itemsQuery.refetch();
            void runsQuery.refetch();
          }}
        />
      </AppShell>
    );
  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6">
        <PageHeader />
        {notice && (
          <div
            role="status"
            className="rounded-md border border-[var(--primary)]/40 bg-[var(--primary-subtle)] px-4 py-3 text-sm"
          >
            {notice}
          </div>
        )}
        <section aria-label="Fleet summary" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            ["ready", "Ready", items.filter((i) => i.status === "ready").length],
            [
              "ready_notes",
              "Ready with notes",
              items.filter((i) => i.status === "ready_notes").length,
            ],
            ["not_ready", "Not ready", items.filter((i) => i.status === "not_ready").length],
            [
              "maintenance",
              "Under maintenance / out of service",
              items.filter((i) => i.status === "out_of_service").length,
            ],
            ["checks", "Today's checks", `${items.length - pending} of ${items.length} done`],
          ].map(([key, label, value]) => (
            <button
              key={key}
              onClick={() => setFilterParam(filter === key ? "" : String(key))}
              className={`rounded-md border bg-card p-4 text-start hover:border-[var(--primary)] ${filter === key ? "border-[var(--primary)] ring-1 ring-[var(--primary)]" : ""}`}
            >
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={`size-2 rounded-full ${key === "not_ready" ? "bg-[var(--danger)]" : key === "ready_notes" || key === "maintenance" ? "bg-[var(--warning)]" : key === "checks" ? "bg-[var(--info)]" : "bg-[var(--success)]"}`}
                />
                {label}
              </div>
              <p className="mt-2 text-xl font-semibold">{value}</p>
              {key === "checks" && (
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className="h-full bg-[var(--success)]"
                    style={{
                      width: `${((items.length - pending) / Math.max(items.length, 1)) * 100}%`,
                    }}
                  />
                </div>
              )}
            </button>
          ))}{" "}
        </section>
        <p className="text-sm text-muted-foreground">{summary}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, plate, or station"
              className="h-10 w-full rounded-md border bg-background ps-9 pe-3 text-sm"
            />
          </div>
          <Button variant="outline">
            <Filter data-icon="inline-start" />
            Filters
          </Button>
        </div>
        <section className="grid gap-4 xl:grid-cols-2">
          {filtered.map((item) => {
            const meta = statusMeta[item.status];
            const reason =
              item.status === "not_ready"
                ? "Oxygen cylinder pressure low · open work order"
                : item.status === "ready_notes"
                  ? "Low consumable level noted"
                  : item.status === "out_of_service"
                    ? "Defibrillator under maintenance"
                    : "";
            const run = runs.find((r) => r.subjectId === item.id && r.scheduledDate === today);
            return (
              <article
                key={item.id}
                className="relative overflow-hidden rounded-md border bg-card p-5 ps-6"
              >
                <span
                  className={`absolute inset-y-0 start-0 w-1 ${item.status === "not_ready" ? "bg-[var(--danger)]" : item.status === "ready_notes" || item.status === "out_of_service" ? "bg-[var(--warning)]" : "bg-[var(--success)]"}`}
                />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative flex size-[72px] items-center justify-center rounded-md bg-[var(--surface-muted)] text-[var(--primary-text)]">
                      <AmbulanceIcon size={58} />
                      <span className="absolute bottom-0 end-0 rounded-full bg-card p-1">
                        <meta.icon size={16} className={`text-[var(--${meta.tone})]`} />
                      </span>
                    </div>
                    <div>
                      <h2>{item.identifier}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{item.model}</p>
                      <PlateBadge plate={item.plate} />
                    </div>
                  </div>
                  <Link
                    href={`/ambulances/${item.id}`}
                    className="text-xs text-muted-foreground underline"
                  >
                    Details
                  </Link>
                </div>
                <div className="mt-5 grid gap-3 border-t pt-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Readiness
                    </p>
                    <div className="mt-1">
                      <StatusBadge status={item.status} />
                    </div>
                    {reason && <p className="mt-2 text-xs text-muted-foreground">{reason}</p>}
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Today&apos;s check
                    </p>
                    <div className="mt-1">
                      <CheckBadge run={run} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">Station: {item.station}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div>
                    <p className="mb-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                      Last 14 days
                    </p>
                    <HistoryDots ambulanceId={item.id} runs={runs} />
                  </div>
                  <div className="text-end text-xs text-muted-foreground">
                    <p>
                      12 devices assigned ·{" "}
                      <Link href="/workOrders" className="underline">
                        {item.status === "not_ready" ? "1 open work order" : "0 open work orders"}
                      </Link>
                    </p>
                    <p className="mt-1">
                      {item.status === "out_of_service"
                        ? "2 under maintenance"
                        : "0 under maintenance"}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    onClick={() => startCheck(item)}
                    disabled={item.status === "out_of_service" || startMutation.isPending}
                    className="min-h-11"
                  >
                    {run?.status === "Completed"
                      ? "View today's record"
                      : item.status === "not_ready"
                        ? "Review issues"
                        : "Start check"}
                  </Button>
                  <Link
                    href={`/ambulances/logs?subject=${item.id}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-transparent px-4 py-2 text-sm font-medium hover:bg-[var(--surface-hover)]"
                  >
                    <History size={16} />
                    History
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
        <section className="rounded-md border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2>Latest checks</h2>
              <p className="text-sm text-muted-foreground">
                The last 10 saved checks across the fleet.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <Download data-icon="inline-start" />
                Export CSV
              </Button>
              <Link
                href="/ambulances/logs"
                className="inline-flex min-h-9 items-center gap-2 rounded-md px-3 text-sm font-medium text-[var(--primary-text)] hover:bg-[var(--surface-hover)]"
              >
                View all in Daily Check Log <ArrowRight size={16} />
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-sm">
              <thead>
                <tr className="border-b text-start text-xs text-muted-foreground">
                  <th className="px-5 py-3 text-start">Date & time</th>
                  <th className="px-5 py-3 text-start">Ambulance</th>
                  <th className="px-5 py-3 text-start">Shift</th>
                  <th className="px-5 py-3 text-start">Performed by</th>
                  <th className="px-5 py-3 text-start">Result</th>
                  <th className="px-5 py-3 text-start">Status</th>
                </tr>
              </thead>
              <tbody>
                {latest.map((run) => (
                  <tr key={run.id} className="border-b last:border-0">
                    <td className="px-5 py-3">{run.scheduledDate}</td>
                    <td className="px-5 py-3">{run.subjectId.replace("amb-", "Ambulance ")}</td>
                    <td className="px-5 py-3">{run.shift}</td>
                    <td className="px-5 py-3">{run.performedBy || "—"}</td>
                    <td className="px-5 py-3">
                      {run.overallResult ? (
                        <span
                          className={`rounded-md border px-2 py-1 text-xs ${toneClass[run.overallResult === "Not ready" ? "danger" : run.overallResult === "Ready with notes" ? "warning" : "success"]}`}
                        >
                          {run.overallResult}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3">{run.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

export { statusMeta };
