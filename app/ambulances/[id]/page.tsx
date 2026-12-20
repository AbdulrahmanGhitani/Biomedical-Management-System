"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck, History, LineChart, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AmbulanceIcon } from "@/components/ambulance-icon";
import { LogHistoryPage } from "@/components/log-history-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ambulancesApi } from "@/lib/api";
import { logRunsApi } from "@/lib/api/logs";
import { apiQueryKeys } from "@/lib/api/query-keys";
import {
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
  useDebouncedValue,
} from "@/lib/api/query-hooks";
import { ErrorState, PageLoading } from "@/components/api-states";

export default function AmbulanceDetailPage({ params }: { params: { id: string } }) {
  const ambulanceQuery = useFeatureQuery(
    apiQueryKeys.ambulances.detail(params.id),
    () => ambulancesApi.get(params.id),
    Boolean(params.id),
  );
  const runsQuery = useFeatureQuery(
    apiQueryKeys.logs.list({ filters: { subjectId: params.id } }),
    () => logRunsApi.list({ subjectId: params.id }),
  );
  const itemHistoryQuery = useFeatureQuery(
    ["logs", "items", params.id],
    async () =>
      (await Promise.all((runsQuery.data ?? []).map((run) => logRunsApi.items(run.id)))).flat(),
    Boolean(runsQuery.data),
  );
  const runs = runsQuery.data ?? [];
  const ambulance = ambulanceQuery.data ?? undefined;
  const [tab, setTab] = useState<"history" | "items">("history");
  const [notice, setNotice] = useState("");
  const [itemQuery, setItemQuery] = useUrlSearchParam("q");
  const itemSearch = useDebouncedValue(itemQuery);
  const submitMutation = useFeatureMutation("logs", (input: { id: string }) =>
    logRunsApi.submit(input.id, {
      overallResult: "Ready",
      notes: "",
      signatureName: "Fleet operator",
    }),
  );
  const itemHistory = useMemo(
    () =>
      (itemHistoryQuery.data ?? []).filter((item) =>
        item.labelSnapshot.en.toLowerCase().includes(itemSearch.toLowerCase()),
      ),
    [itemHistoryQuery.data, itemSearch],
  );
  if (ambulanceQuery.isLoading || runsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label="Loading ambulance details" />
      </AppShell>
    );
  const loadError = ambulanceQuery.error ?? runsQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title="Unable to load ambulance details"
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void ambulanceQuery.refetch();
            void runsQuery.refetch();
          }}
        />
      </AppShell>
    );
  if (!ambulance)
    return (
      <AppShell>
        <ErrorState title="Ambulance not found" />
      </AppShell>
    );
  if (tab === "items" && itemHistoryQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label="Loading checklist item history" />
      </AppShell>
    );
  if (tab === "items" && itemHistoryQuery.error)
    return (
      <AppShell>
        <ErrorState
          title="Unable to load checklist item history"
          description={
            itemHistoryQuery.error instanceof Error ? itemHistoryQuery.error.message : undefined
          }
          onRetry={() => void itemHistoryQuery.refetch()}
        />
      </AppShell>
    );
  const submitDemoCheck = async () => {
    if (submitMutation.isPending) return;
    const pending = runs.find((run) => run.status === "Pending" || run.status === "In progress");
    if (!pending) {
      setNotice("No pending check is available for this ambulance.");
      return;
    }
    try {
      await submitMutation.mutateAsync({ id: pending.id });
      setNotice("Check submitted and locked in the permanent history.");
      setTimeout(() => setNotice(""), 3500);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Unable to submit check");
    }
  };
  return (
    <AppShell>
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
        <Link
          href="/ambulances"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft />
          Back to ambulances
        </Link>
        <header className="flex flex-col gap-4 rounded-md border bg-card p-5 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-md border border-border bg-[var(--surface-muted)] text-[var(--primary-text)]">
              <AmbulanceIcon size={40} />
            </div>
            <div>
              <p className="text-xs text-[var(--text-faint)]">Readiness · Ambulances</p>
              <h1 className="mt-1 text-2xl font-semibold">{ambulance.identifier}</h1>
              <p className="mt-1 text-muted-foreground">
                {ambulance.plate} · {ambulance.model} · {ambulance.station}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Required shift:{" "}
                {ambulance.checkFrequency === "per-shift" ? "Morning and evening" : "Once daily"}
              </p>
            </div>
          </div>
          <Button
            onClick={submitDemoCheck}
            disabled={submitMutation.isPending}
            className="min-h-11"
          >
            <ClipboardCheck data-icon="inline-start" />
            Start check
          </Button>
        </header>
        {notice && (
          <div
            role="status"
            className="rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary"
          >
            {notice}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Compliance</p>
              <p className="mt-1 text-2xl font-semibold">
                {Math.round(
                  (runs.filter((run) => run.status === "Completed" || run.status === "Late")
                    .length /
                    Math.max(runs.length, 1)) *
                    100,
                )}
                %
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Completed checks</p>
              <p className="mt-1 text-2xl font-semibold">
                {runs.filter((run) => run.status === "Completed").length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Missed / failed</p>
              <p className="mt-1 text-2xl font-semibold">
                {
                  runs.filter((run) => run.status === "Missed" || run.overallResult === "Not ready")
                    .length
                }
              </p>
            </CardContent>
          </Card>
        </div>
        <nav className="flex gap-2 border-b">
          <Button
            variant={tab === "history" ? "default" : "ghost"}
            onClick={() => setTab("history")}
          >
            <History data-icon="inline-start" />
            Check History
          </Button>
          <Button variant={tab === "items" ? "default" : "ghost"} onClick={() => setTab("items")}>
            <LineChart data-icon="inline-start" />
            Per-item history
          </Button>
        </nav>
        {tab === "history" && (
          <LogHistoryPage
            title={`${ambulance.identifier} — Check History`}
            runs={runs}
            preselectedSubject={params.id}
          />
        )}
        {tab === "items" && (
          <Card>
            <CardHeader>
              <CardTitle>Item history</CardTitle>
              <div className="relative">
                <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={itemQuery}
                  onChange={(event) => setItemQuery(event.target.value)}
                  placeholder="Search checklist item"
                  className="ps-10"
                />
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-sm">
                <thead>
                  <tr className="border-b text-start text-xs text-muted-foreground">
                    <th className="px-3 py-3 text-start">Item</th>
                    <th className="px-3 py-3 text-start">Date</th>
                    <th className="px-3 py-3 text-start">Value</th>
                    <th className="px-3 py-3 text-start">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {itemHistory.map((item) => {
                    const run = runs.find((entry) => entry.id === item.runId);
                    return (
                      <tr key={`${item.runId}-${item.itemId}`} className="border-b">
                        <td className="px-3 py-3 font-medium">{item.labelSnapshot.en}</td>
                        <td className="px-3 py-3">{run?.scheduledDate}</td>
                        <td className="px-3 py-3">{item.numericValue ?? item.textValue ?? "—"}</td>
                        <td className="px-3 py-3">{item.result}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}

export const dynamic = "force-dynamic";
