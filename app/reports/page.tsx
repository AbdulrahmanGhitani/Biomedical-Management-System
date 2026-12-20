"use client";

import { useMemo, useState } from "react";
import { Download, Printer, TrendingUp } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorState, PageLoading } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createTranslator } from "@/lib/i18n";
import { useAppLanguage } from "@/lib/api/hooks";
import { reportApi, type ReportSummary } from "@/lib/api/modules";
import { ApiError } from "@/lib/api/contracts";
import { useFeatureQuery } from "@/lib/api/query-hooks";
import { reportSummaryQueryKey } from "@/lib/api/query-keys";
import { exportCsv } from "@/lib/export";

type ReportPeriod = "month" | "90days" | "year";

function periodStart(period: ReportPeriod) {
  const date = new Date();
  if (period === "month") date.setDate(1);
  if (period === "90days") date.setDate(date.getDate() - 89);
  if (period === "year") date.setMonth(0, 1);
  return date.toISOString().slice(0, 10);
}

function ReportMetric({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}

function DepartmentAvailability({
  summary,
  title,
  unassignedLabel,
}: {
  summary: ReportSummary;
  title: string;
  unassignedLabel: string;
}) {
  const groups = useMemo(() => {
    const byDepartment = new Map<string, { available: number; total: number }>();
    for (const asset of summary.assets) {
      const key = asset.departmentId || "unassigned";
      const group = byDepartment.get(key) ?? { available: 0, total: 0 };
      group.total += 1;
      if (["available", "in_use"].includes(asset.operationalStatus)) group.available += 1;
      byDepartment.set(key, group);
    }
    const departmentNames = new Map(
      summary.departments.map((department) => [department.id, department.name]),
    );
    return [...byDepartment.entries()].map(([departmentId, counts]) => ({
      department:
        departmentId === "unassigned"
          ? unassignedLabel
          : (departmentNames.get(departmentId) ?? departmentId),
      percentage: counts.total ? Math.round((counts.available / counts.total) * 100) : 0,
    }));
  }, [summary.assets, summary.departments, unassignedLabel]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp aria-hidden="true" className="size-4 text-primary" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {groups.length ? (
          groups.map(({ department, percentage }) => (
            <div key={department}>
              <div className="mb-1 flex justify-between gap-4 text-sm">
                <span className="truncate">{department}</span>
                <span className="tabular-nums">{percentage}%</span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${department}: ${percentage}%`}
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          ))
        ) : (
          <EmptyState title={title} />
        )}
      </CardContent>
    </Card>
  );
}

function ReportContent({
  summary,
  language,
  onExport,
}: {
  summary: ReportSummary;
  language: "en" | "ar";
  onExport: () => void;
}) {
  const t = createTranslator(language);
  const metrics = [
    { label: t("equipmentAvailability"), value: `${summary.kpis.equipmentAvailability}%` },
    { label: t("pmCompliance"), value: `${summary.kpis.pmCompliance}%` },
    { label: t("calibrationCompliance"), value: `${summary.kpis.calibrationCompliance}%` },
    { label: t("openWorkOrdersCount"), value: String(summary.kpis.openWorkOrders) },
  ];

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <ReportMetric key={metric.label} {...metric} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <DepartmentAvailability
          summary={summary}
          title={t("availabilityByDepartment")}
          unassignedLabel={t("unassigned")}
        />
        <Card>
          <CardHeader>
            <CardTitle>{t("reports")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <ReportMetric label={t("workOrders")} value={String(summary.workOrders.length)} />
            <ReportMetric label={t("maintenance")} value={String(summary.occurrences.length)} />
            <ReportMetric label={t("calibrations")} value={String(summary.calibration.length)} />
            {summary.costs ? (
              <ReportMetric label={t("inventory")} value={String(summary.costs.length)} />
            ) : null}
          </CardContent>
        </Card>
      </div>
      <div className="flex justify-end">
        <Button onClick={onExport}>
          <Download data-icon="inline-start" />
          {t("exportCsv")}
        </Button>
      </div>
    </>
  );
}

export default function ReportsPage() {
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  const [period, setPeriod] = useState<ReportPeriod>("month");
  const to = new Date().toISOString().slice(0, 10);
  const from = periodStart(period);
  const {
    data: summary,
    error,
    isLoading,
    refetch,
  } = useFeatureQuery(
    reportSummaryQueryKey({ from, to }),
    async () => (await reportApi.summary({ from, to })).data,
  );

  const exportCurrentReport = () => {
    if (!summary) return;
    exportCsv(
      "bms.suez-report.csv",
      ["Metric", "Value"],
      [
        [t("equipmentAvailability"), `${summary.kpis.equipmentAvailability}%`],
        [t("pmCompliance"), `${summary.kpis.pmCompliance}%`],
        [t("calibrationCompliance"), `${summary.kpis.calibrationCompliance}%`],
        [t("openWorkOrdersCount"), summary.kpis.openWorkOrders],
      ],
      language,
    );
  };

  return (
    <AppShell>
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">{t("analyticsCompliance")}</p>
            <h1 className="text-3xl font-semibold text-balance">{t("reports")}</h1>
            <p className="mt-1 text-muted-foreground">{t("reportsSubtitle")}</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => window.print()}>
              <Printer data-icon="inline-start" />
              {t("printReport")}
            </Button>
            {summary ? (
              <Button type="button" onClick={exportCurrentReport}>
                <Download data-icon="inline-start" />
                {t("exportCsv")}
              </Button>
            ) : null}
          </div>
        </header>
        <Card>
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <label className="flex flex-col gap-1 text-sm" htmlFor="report-period">
              <span>{t("reportPeriod")}</span>
              <select
                id="report-period"
                value={period}
                onChange={(event) => setPeriod(event.target.value as ReportPeriod)}
                className="h-10 rounded-md border bg-background px-3 text-foreground"
              >
                <option value="month">{t("thisMonth")}</option>
                <option value="90days">{t("last90Days")}</option>
                <option value="year">{t("thisYear")}</option>
              </select>
            </label>
            <Badge variant="secondary">{t("updatedNow")}</Badge>
          </CardContent>
        </Card>
        {isLoading ? <PageLoading label={t("reportLoading")} compact /> : null}
        {!isLoading && error ? (
          <ErrorState
            title={t("reportLoadError")}
            description={t("apiFailed")}
            requestId={error instanceof ApiError ? error.requestId : undefined}
            onRetry={() => void refetch()}
          />
        ) : null}
        {!isLoading &&
        !error &&
        summary &&
        !summary.assets.length &&
        !summary.workOrders.length &&
        !summary.occurrences.length &&
        !summary.calibration.length ? (
          <EmptyState title={t("noReportData")} />
        ) : null}
        {!isLoading &&
        !error &&
        summary &&
        (summary.assets.length ||
          summary.workOrders.length ||
          summary.occurrences.length ||
          summary.calibration.length) ? (
          <ReportContent summary={summary} language={language} onExport={exportCurrentReport} />
        ) : null}
      </section>
    </AppShell>
  );
}
