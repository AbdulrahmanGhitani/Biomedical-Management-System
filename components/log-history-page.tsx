"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Download, FileText, List, Search, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getLogCompliance, getLogRunItems, getLogSubjectName, type LogRun } from "@/lib/api/logs";
import { exportCsv } from "@/lib/export";
import { LocalizedContent } from "@/components/localized-content";
import { useAppLanguage } from "@/lib/api/hooks";

type View = "table" | "matrix" | "trends";
const statusVariant = (status: LogRun["status"]) =>
  status === "Completed"
    ? "default"
    : status === "Late"
      ? "secondary"
      : status === "Missed"
        ? "outline"
        : "destructive";

export function LogHistoryPage({
  title = "Checks & Records",
  runs,
  preselectedSubject,
}: {
  title?: string;
  runs: LogRun[];
  preselectedSubject?: string;
}) {
  const { language } = useAppLanguage();
  const [view, setView] = useState<View>("table");
  const [query, setQuery] = useState("");
  const visibleRuns = useMemo(
    () =>
      runs.filter(
        (run) =>
          (!preselectedSubject || run.subjectId === preselectedSubject) &&
          getLogSubjectName(run.subjectId).toLowerCase().includes(query.toLowerCase()),
      ),
    [runs, query, preselectedSubject],
  );
  const completed = visibleRuns.filter((run) => run.status === "Completed").length;
  const failed = visibleRuns.filter(
    (run) => run.overallResult === "Failed" || run.overallResult === "Not ready",
  ).length;
  const missed = visibleRuns.filter((run) => run.status === "Missed").length;
  const criticalFailures = visibleRuns.reduce(
    (sum, run) =>
      sum +
      getLogRunItems().filter((item) => item.runId === run.id && item.result === "Fail").length,
    0,
  );
  const days = [...new Set(visibleRuns.map((run) => run.scheduledDate))]
    .sort()
    .reverse()
    .slice(0, 14);
  return (
    <LocalizedContent language={language}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-primary">Logs & Records</p>
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Permanent, timestamped records. Submitted runs are locked.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              exportCsv(
                "bms.suez-log-history.csv",
                ["Date", "Subject", "Status", "Result"],
                visibleRuns.map((run) => [
                  run.scheduledDate,
                  getLogSubjectName(run.subjectId),
                  run.status,
                  run.overallResult || "—",
                ]),
              )
            }
          >
            <Download data-icon="inline-start" />
            Export CSV
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Compliance", `${getLogCompliance(visibleRuns)}%`],
            ["Completed", completed],
            ["Late", visibleRuns.filter((run) => run.status === "Late").length],
            ["Missed", missed],
            ["Critical failures", criticalFailures],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search subject or performer"
              className="ps-10"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant={view === "table" ? "default" : "outline"}
              onClick={() => setView("table")}
            >
              <List data-icon="inline-start" />
              Table
            </Button>
            <Button
              variant={view === "matrix" ? "default" : "outline"}
              onClick={() => setView("matrix")}
            >
              <CalendarDays data-icon="inline-start" />
              Matrix
            </Button>
            <Button
              variant={view === "trends" ? "default" : "outline"}
              onClick={() => setView("trends")}
            >
              <TrendingUp data-icon="inline-start" />
              Trends
            </Button>
          </div>
        </div>
        {view === "table" && (
          <Card>
            <CardHeader>
              <CardTitle>Record history</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b text-start text-xs text-muted-foreground">
                    <th className="px-6 py-3 text-start">Date</th>
                    <th className="px-6 py-3 text-start">Subject</th>
                    <th className="px-6 py-3 text-start">Performed by</th>
                    <th className="px-6 py-3 text-start">Result</th>
                    <th className="px-6 py-3 text-start">Failed items</th>
                    <th className="px-6 py-3 text-start">Work orders</th>
                    <th className="px-6 py-3 text-start">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRuns.map((run) => {
                    const failedItems = getLogRunItems().filter(
                      (item) => item.runId === run.id && item.result === "Fail",
                    ).length;
                    return (
                      <tr key={run.id} className="border-b last:border-0">
                        <td className="px-6 py-4">{run.scheduledDate}</td>
                        <td className="px-6 py-4 font-medium">
                          {getLogSubjectName(run.subjectId)}
                        </td>
                        <td className="px-6 py-4 text-muted-foreground">
                          {run.performedBy || "—"}
                        </td>
                        <td className="px-6 py-4">{run.overallResult || "—"}</td>
                        <td className="px-6 py-4">{failedItems}</td>
                        <td className="px-6 py-4">
                          {run.linkedWorkOrderIds.length ? (
                            <Badge variant="destructive">
                              {run.linkedWorkOrderIds.length} linked
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={statusVariant(run.status)}>{run.status}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}
        {view === "matrix" && (
          <Card>
            <CardHeader>
              <CardTitle>Monthly matrix</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-[180px_repeat(14,minmax(30px,1fr))] gap-1 text-xs">
                  <div className="p-2 font-medium">Subject</div>
                  {days.map((day) => (
                    <div key={day} className="p-2 text-center text-muted-foreground">
                      {day.slice(-2)}
                    </div>
                  ))}
                  {[...new Set(visibleRuns.map((run) => run.subjectId))].map((subjectId) => (
                    <>
                      <div key={`${subjectId}-label`} className="truncate p-2 font-medium">
                        {getLogSubjectName(subjectId)}
                      </div>
                      {days.map((day) => {
                        const run = visibleRuns.find(
                          (entry) => entry.subjectId === subjectId && entry.scheduledDate === day,
                        );
                        return (
                          <div
                            key={`${subjectId}-${day}`}
                            className="flex items-center justify-center p-2"
                          >
                            {run ? (
                              <span
                                title={`${day}: ${run.status}`}
                                className={`size-3 rounded-full ${run.status === "Missed" ? "bg-muted-foreground" : run.overallResult === "Not ready" ? "bg-destructive" : run.status === "Late" || run.overallResult === "Ready with notes" ? "bg-amber-500" : "bg-emerald-500"}`}
                              />
                            ) : (
                              <span className="size-2 rounded-full bg-muted" />
                            )}
                          </div>
                        );
                      })}
                    </>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {view === "trends" && (
          <Card>
            <CardHeader>
              <CardTitle>Compliance trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex h-44 items-end gap-3 border-b border-s-2 p-4">
                {visibleRuns
                  .slice(0, 12)
                  .reverse()
                  .map((run, index) => (
                    <div key={run.id} className="flex flex-1 flex-col items-center gap-2">
                      <div
                        className={`w-full rounded-t ${run.overallResult === "Not ready" ? "bg-destructive" : run.status === "Missed" ? "bg-muted-foreground" : "bg-primary"}`}
                        style={{
                          height: `${run.status === "Missed" ? 18 : run.overallResult === "Not ready" ? 42 : 110 - index * 4}px`,
                        }}
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {run.scheduledDate.slice(-2)}
                      </span>
                    </div>
                  ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Completed on time</p>
                  <p className="text-xl font-semibold">{completed}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Failed records</p>
                  <p className="text-xl font-semibold">{failed}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Audit-ready history</p>
                  <p className="text-xl font-semibold">100%</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        {visibleRuns.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
              <FileText className="text-muted-foreground" />
              <p className="font-medium">No records found</p>
              <p className="text-sm text-muted-foreground">
                Adjust the filters to browse permanent records.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </LocalizedContent>
  );
}
