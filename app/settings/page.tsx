"use client";

import { useState } from "react";
import { Download, FileUp, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useAppLanguage } from "@/lib/api/hooks";
import { useFeatureQuery } from "@/lib/api/query-hooks";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { auditApi, settingsApi } from "@/lib/api/modules";
import { exportCsv } from "@/lib/export";
import { ApiError } from "@/lib/api/contracts";
import { EmptyState, ErrorState, PageLoading } from "@/components/api-states";
import { authCopy } from "@/lib/auth/copy";
import { createTranslator } from "@/lib/i18n";
import { UserManagement } from "@/components/user-management";
export default function SettingsPage() {
  const [tab, setTab] = useState("users");
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const t = createTranslator(language);
  const auditQuery = useFeatureQuery(
    apiQueryKeys.audit.list({ page: 1, perPage: 100 }),
    async () => (await auditApi.list({ page: 1, perPage: 100 })).data,
    tab === "audit",
  );
  const audit =
    auditQuery.data
      ?.slice()
      .reverse()
      .map(
        (entry) =>
          [
            entry.actor,
            `${entry.action.replaceAll("_", " ")} ${entry.entity}${entry.recordId ? ` · ${entry.recordId}` : ""}`,
            new Date(entry.timestamp).toLocaleString(),
          ] as const,
      ) ?? [];
  const backupQuery = useFeatureQuery(
    ["settings", "backup"],
    async () => (await settingsApi.backup()).data,
    tab === "backup",
  );
  const exportJson = () => {
    if (!backupQuery.data) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(backupQuery.data, null, 2)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "bms.suez-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  const exportCsvTemplate = () => {
    if (!backupQuery.data) return;
    exportCsv(
      "assets-template.csv",
      ["Asset tag", "Name", "Category"],
      backupQuery.data.assets.map((asset) => [asset.assetTag, asset.name, asset.category]),
      language,
    );
  };
  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <p className="text-sm font-medium text-primary">{text.settingsAdminSection}</p>
          <h1 className="text-3xl font-semibold tracking-tight">{text.settingsTitle}</h1>
          <p className="mt-1 text-muted-foreground">{text.settingsDescription}</p>
        </div>
        <div className="flex gap-2 overflow-x-auto border-b pb-2">
          {[
            ["users", text.usersAndRoles],
            ["permissions", text.settingsPermissions],
            ["master", text.settingsMasterData],
            ["audit", text.settingsAuditLog],
            ["custom", text.settingsCustomLogBuilder],
            ["backup", text.settingsBackupImport],
          ].map(([key, label]) => (
            <Button
              key={key}
              variant={tab === key ? "default" : "ghost"}
              onClick={() => setTab(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        {tab === "users" && <UserManagement />}
        {tab === "permissions" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="text-primary" />
                Record permissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b text-left">
                      <th className="p-3">Log / record</th>
                      <th className="p-3">Admin</th>
                      <th className="p-3">Supervising Eng.</th>
                      <th className="p-3">Biomedical Eng.</th>
                      <th className="p-3">Technician</th>
                      <th className="p-3">Dept. User / Head</th>
                      <th className="p-3">Ambulance</th>
                      <th className="p-3">Storekeeper</th>
                      <th className="p-3">Mgmt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      [
                        "Ambulance daily check",
                        "V",
                        "V + addendum",
                        "V",
                        "V",
                        "—",
                        "C own / V history",
                        "—",
                        "V",
                      ],
                      [
                        "Department checks",
                        "V",
                        "V + templates",
                        "V",
                        "V",
                        "C/V own dept",
                        "—",
                        "—",
                        "V",
                      ],
                      [
                        "PM / calibration / safety",
                        "V",
                        "V + addendum",
                        "V/C",
                        "V/C assigned",
                        "V own dept",
                        "—",
                        "—",
                        "V",
                      ],
                      [
                        "Cylinder ledger / stock",
                        "V",
                        "V",
                        "V",
                        "V",
                        "—",
                        "V own ambulance",
                        "V/C",
                        "V",
                      ],
                      [
                        "Stock ledger / counts",
                        "V",
                        "V",
                        "V",
                        "V own issues",
                        "—",
                        "—",
                        "V/C",
                        "V",
                      ],
                      [
                        "Asset movement / loans",
                        "V",
                        "V + approve",
                        "V/C",
                        "V",
                        "V own dept",
                        "—",
                        "V",
                        "V",
                      ],
                      ["Custom log builder", "V/C/E", "V/C/E", "—", "—", "—", "—", "—", "—"],
                    ].map((row) => (
                      <tr key={row[0]} className="border-b last:border-0">
                        {row.map((cell, index) => (
                          <td
                            key={`${row[0]}-${index}`}
                            className={`p-3 ${index === 0 ? "font-medium" : "text-muted-foreground"}`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Submitted records are immutable. Corrections require a Supervisor/Admin addendum
                with a mandatory reason; exports are recorded in the audit log.
              </p>
            </CardContent>
          </Card>
        )}
        {tab === "master" && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Equipment categories", "18 configured"],
              ["Manufacturers", "42 configured"],
              ["Locations", "12 departments · 38 rooms"],
              ["Gas types", "6 configured"],
              ["Priority levels", "4 configured"],
              ["Checklist templates", "8 active templates"],
            ].map(([label, value]) => (
              <Card key={label}>
                <CardHeader>
                  <CardTitle className="text-base">{label}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{value}</span>
                  <Button variant="outline" size="sm">
                    <SlidersHorizontal data-icon="inline-start" />
                    Manage
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
        {tab === "custom" && (
          <Card>
            <CardHeader>
              <CardTitle>Custom log builder</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Create a reusable record template without code. New logs inherit table, matrix,
                trends, tasks, and export behavior.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder="Log name" />
                <Input placeholder="Subject type" />
                <Input placeholder="Frequency" />
                <Input placeholder="Item label" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Pass / Fail</Badge>
                <Badge variant="secondary">Number with limits</Badge>
                <Badge variant="secondary">Text</Badge>
                <Badge variant="secondary">Date</Badge>
                <Badge variant="secondary">Photo</Badge>
              </div>
              <Button onClick={() => alert("Custom log template saved")}>Save template</Button>
            </CardContent>
          </Card>
        )}
        {tab === "audit" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="text-primary" />
                {text.settingsAuditLog}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {auditQuery.isLoading ? <PageLoading label={t("auditLoading")} compact /> : null}
              {!auditQuery.isLoading && auditQuery.error ? (
                <ErrorState
                  title={t("auditLoadError")}
                  description={t("apiFailed")}
                  requestId={
                    auditQuery.error instanceof ApiError ? auditQuery.error.requestId : undefined
                  }
                  onRetry={() => void auditQuery.refetch()}
                />
              ) : null}
              {!auditQuery.isLoading && !auditQuery.error && !audit.length ? (
                <EmptyState title={t("auditEmpty")} />
              ) : null}
              {!auditQuery.isLoading && !auditQuery.error
                ? audit.map(([who, action, when]) => (
                    <div
                      key={`${who}-${when}`}
                      className="flex flex-col gap-1 border-b pb-3 last:border-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <span className="font-medium">{who}</span>
                        <span className="ms-2 text-muted-foreground">{action}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{when}</span>
                    </div>
                  ))
                : null}
            </CardContent>
          </Card>
        )}
        {tab === "backup" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Export all data</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {backupQuery.isLoading ? <PageLoading label={t("reportLoading")} compact /> : null}
                {!backupQuery.isLoading && backupQuery.error ? (
                  <ErrorState
                    title={t("reportLoadError")}
                    description={t("apiFailed")}
                    requestId={
                      backupQuery.error instanceof ApiError
                        ? backupQuery.error.requestId
                        : undefined
                    }
                    onRetry={() => void backupQuery.refetch()}
                  />
                ) : null}
                <p className="text-sm text-muted-foreground">
                  Download an administrator-authorized JSON backup.
                </p>
                <Button onClick={exportJson} disabled={!backupQuery.data}>
                  <Download data-icon="inline-start" />
                  Export JSON backup
                </Button>
                <Button variant="outline" onClick={exportCsvTemplate} disabled={!backupQuery.data}>
                  Download CSV template
                </Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Import from Excel or CSV</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Upload a file, then map columns before importing.
                </p>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-sm hover:bg-muted">
                  <FileUp />
                  Choose file
                  <input type="file" accept=".csv,.xlsx" className="sr-only" />
                </label>
                <Button variant="outline" disabled>
                  Continue to column mapping
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
