"use client";

import { FileText, Plus, Search } from "lucide-react";
import { useMemo } from "react";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { recordLogDefinitions } from "@/lib/records-catalog";
import { logRunsApi } from "@/lib/api/logs";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useDebouncedValue, useFeatureQuery, useUrlSearchParam } from "@/lib/api/query-hooks";
import { ErrorState, PageLoading } from "@/components/api-states";

export default function LogsPage() {
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const runsQuery = useFeatureQuery(apiQueryKeys.logs.list(), () => logRunsApi.list());
  const runs = runsQuery.data ?? [];
  const visible = useMemo(
    () =>
      recordLogDefinitions.filter((item) =>
        `${item.title} ${item.description} ${item.owner}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [search],
  );
  const completed = runs.filter(
    (run) => run.status === "Completed" || run.status === "Late",
  ).length;
  const missed = runs.filter((run) => run.status === "Missed").length;
  const failed = runs.filter(
    (run) => run.overallResult === "Failed" || run.overallResult === "Not ready",
  ).length;
  if (runsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label="Loading logs and records" />
      </AppShell>
    );
  if (runsQuery.error)
    return (
      <AppShell>
        <ErrorState
          title="Unable to load logs"
          description={runsQuery.error instanceof Error ? runsQuery.error.message : undefined}
          onRetry={() => void runsQuery.refetch()}
        />
      </AppShell>
    );
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-primary">Logs & Records</p>
            <h1 className="text-3xl font-semibold tracking-tight">Permanent record tables</h1>
            <p className="mt-1 max-w-2xl text-muted-foreground">
              Every check, movement, test, and count is timestamped, locked after submission, and
              available for audit.
            </p>
          </div>
          <Button>
            <Plus data-icon="inline-start" />
            Create record
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Visible checks", String(runs.length)],
            ["Completed", String(completed)],
            ["Late", String(runs.filter((run) => run.status === "Late").length)],
            ["Missed", String(missed)],
            ["Failed", String(failed)],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="relative max-w-xl">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="ps-10"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search logs, subjects, or owners"
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <Card key={item.slug} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div className={`mt-1 size-3 shrink-0 rounded-full ${item.color}`} />
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base">{item.title}</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                  </div>
                  <Badge variant="secondary">{item.owner}</Badge>
                </div>
              </CardHeader>
              <CardContent className="mt-auto space-y-4">
                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Compliance</p>
                    <p className="font-semibold">{item.compliance}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Completed</p>
                    <p className="font-semibold">{item.completed}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Missed</p>
                    <p className="font-semibold">{item.missed}</p>
                  </div>
                </div>
                <Button className="w-full">
                  <a href={`/logs/${item.slug}`}>
                    <FileText data-icon="inline-start" />
                    Open history
                  </a>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
