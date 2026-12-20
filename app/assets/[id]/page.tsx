"use client";

import { useState } from "react";
import { ArrowLeft, ExternalLink, Printer, QrCode, Wrench } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/auth-provider";
import { Button } from "@/components/ui/button";
import { assetMovementsApi, assetsApi, departmentsApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { useFeatureMutation, useFeatureQuery } from "@/lib/api/query-hooks";
import { ErrorState, PageLoading } from "@/components/api-states";
import { useAppLanguage } from "@/lib/api/hooks";
import { createTranslator } from "@/lib/i18n";
import { can } from "@/lib/permissions";

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  const [page, setPage] = useState(1);
  const [transferOpen, setTransferOpen] = useState(false);
  const [toDepartmentId, setToDepartmentId] = useState("");
  const [toRoom, setToRoom] = useState("");
  const [reason, setReason] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [notice, setNotice] = useState("");
  const assetQuery = useFeatureQuery(
    apiQueryKeys.assets.detail(id),
    () => assetsApi.get(id),
    Boolean(id),
  );
  const departmentsQuery = useFeatureQuery(apiQueryKeys.departments.list(), () =>
    departmentsApi.list(),
  );
  const movementKey = ["assets", "movements", id, page] as const;
  const movementsQuery = useFeatureQuery(
    movementKey,
    () => assetMovementsApi.list(id, page, 10),
    Boolean(id),
  );
  const canTransfer = Boolean(user && can(user.role, "assets.manage"));
  const transferMutation = useFeatureMutation(
    "assets",
    (input: {
      assetId: string;
      toDepartmentId: string;
      toRoom: string;
      reason: string;
      receivedBy: string;
    }) => assetMovementsApi.transfer(user!, input),
    [movementKey, apiQueryKeys.departments.all],
  );
  const asset = assetQuery.data;
  const departments = departmentsQuery.data ?? [];
  const department = departments.find((item) => item.id === asset?.departmentId);
  const movementPages = Math.max(1, Math.ceil((movementsQuery.data?.total ?? 0) / 10));

  if (assetQuery.isLoading || departmentsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label={t("loadingAssets")} />
      </AppShell>
    );
  const loadError = assetQuery.error ?? departmentsQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title={t("assetLoadError")}
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void assetQuery.refetch();
            void departmentsQuery.refetch();
          }}
        />
      </AppShell>
    );
  if (!asset)
    return (
      <AppShell>
        <ErrorState title={t("apiNotFound")} description={t("assetNotFound")} />
      </AppShell>
    );

  const currentAsset = asset;
  async function saveTransfer() {
    if (
      !user ||
      !toDepartmentId ||
      !toRoom.trim() ||
      !reason.trim() ||
      !receivedBy.trim() ||
      transferMutation.isPending
    )
      return;
    try {
      await transferMutation.mutateAsync({
        assetId: currentAsset.id,
        toDepartmentId,
        toRoom: toRoom.trim(),
        reason: reason.trim(),
        receivedBy: receivedBy.trim(),
      });
      setTransferOpen(false);
      setReason("");
      setReceivedBy("");
      setToRoom("");
      setNotice(t("assetTransferSaved"));
      void assetQuery.refetch();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("apiFailed"));
    }
  }

  return (
    <AppShell>
      <main className="mx-auto max-w-5xl space-y-6">
        <Link
          href="/assets"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft />
          {t("backToAssets")}
        </Link>
        <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <span className="size-2 rounded-full bg-primary" />
                {t("registeredEquipment")}
              </div>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight">{asset.name}</h1>
              <p className="mt-2 text-muted-foreground">
                {asset.assetTag} · {asset.manufacturer} {asset.model}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                  {t("assetLifecycle")}: {t(`lifecycle_${asset.lifecycleStatus}` as never)}
                </span>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">
                  {t("assetOperational")}:{" "}
                  {t(
                    asset.operationalStatus === "in_use"
                      ? "inUse"
                      : asset.operationalStatus === "under_maintenance"
                        ? "underMaintenance"
                        : asset.operationalStatus === "out_of_service"
                          ? "outOfService"
                          : (asset.operationalStatus as never),
                  )}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-center gap-3 rounded-xl border bg-background p-4">
              <QRCodeSVG
                value={`${typeof window !== "undefined" ? window.location.origin : ""}/assets/${asset.id}`}
                size={144}
                includeMargin
              />
              <div className="text-center text-xs text-muted-foreground">
                {t("scanToViewHistory")}
              </div>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer />
                {t("printLabel")}
              </Button>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button>
              <Wrench />
              {t("reportFault")}
            </Button>
            <Button variant="outline">
              <ExternalLink />
              {t("viewWorkOrders")}
            </Button>
            <Button variant="outline">
              <QrCode />
              {t("shareQrPage")}
            </Button>
          </div>
        </section>
        {notice && (
          <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </p>
        )}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t("assetDetails")}</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              {[
                [t("assetCategory"), asset.category],
                [t("assetSerial"), asset.serialNumber],
                [t("assetRisk"), t(`risk_${asset.riskClass}` as never)],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-end font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <h2 className="font-semibold">{t("locationCoverage")}</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{t("assetDepartment")}</dt>
                <dd className="text-end font-medium">{department?.name ?? t("unassigned")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{t("assetRoom")}</dt>
                <dd className="text-end font-medium">{asset.room}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{t("assetWarranty")}</dt>
                <dd className="text-end font-medium">{asset.warrantyEnd ?? t("notAvailable")}</dd>
              </div>
            </dl>
          </div>
        </section>
        <section className="overflow-hidden rounded-xl border bg-card">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
            <div>
              <h2 className="font-semibold">{t("assetMovementHistory")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("assetMovementSubtitle")}</p>
            </div>
            {canTransfer && (
              <Button
                onClick={() => {
                  setToDepartmentId(asset.departmentId);
                  setTransferOpen(true);
                }}
              >
                {t("assetTransfer")}
              </Button>
            )}
          </header>
          {movementsQuery.isLoading ? (
            <div className="grid gap-3 p-5" aria-label={t("loading")}>
              <div className="h-6 animate-pulse rounded bg-muted" />
              <div className="h-6 animate-pulse rounded bg-muted" />
              <div className="h-6 animate-pulse rounded bg-muted" />
            </div>
          ) : movementsQuery.error ? (
            <div className="p-6">
              <ErrorState
                title={t("assetMovementError")}
                description={movementsQuery.error.message}
                onRetry={() => void movementsQuery.refetch()}
              />
            </div>
          ) : (movementsQuery.data?.data.length ?? 0) === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">{t("assetMoveEmpty")}</p>
          ) : (
            <>
              <div className="max-w-full overflow-x-auto">
                <table className="w-full min-w-[1050px] text-start text-sm">
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      {[
                        "dateTime",
                        "assetFrom",
                        "assetTo",
                        "assetTransferReason",
                        "assetRequestedBy",
                        "assetApprovedBy",
                        "assetReceivedBy",
                        "assetMovementStatus",
                      ].map((key) => (
                        <th key={key} className="p-3 text-start font-medium">
                          {t(key as never)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {movementsQuery.data?.data.map((movement) => (
                      <tr key={movement.id}>
                        <td className="p-3">{new Date(movement.date).toLocaleString(language)}</td>
                        <td className="p-3">
                          {departments.find((item) => item.id === movement.fromDepartmentId)
                            ?.name ?? t("unassigned")}{" "}
                          · {movement.fromRoom}
                        </td>
                        <td className="p-3">
                          {departments.find((item) => item.id === movement.toDepartmentId)?.name ??
                            t("unassigned")}{" "}
                          · {movement.toRoom}
                        </td>
                        <td className="p-3">{movement.reason}</td>
                        <td className="p-3">{movement.requestedBy}</td>
                        <td className="p-3">{movement.approvedBy ?? "—"}</td>
                        <td className="p-3">{movement.receivedBy ?? "—"}</td>
                        <td className="p-3">{t("completed")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(movementsQuery.data?.total ?? 0) > 10 && (
                <footer className="flex items-center justify-between border-t p-3 text-sm">
                  <span>
                    {t("assetPage")} {page} / {movementPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((value) => value - 1)}
                    >
                      {t("assetPrevious")}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= movementPages}
                      onClick={() => setPage((value) => value + 1)}
                    >
                      {t("assetNext")}
                    </Button>
                  </div>
                </footer>
              )}
            </>
          )}
        </section>
        {transferOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-3">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="transfer-title"
              className="w-full max-w-lg rounded-xl border bg-card p-5 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h2 id="transfer-title" className="text-xl font-semibold">
                  {t("assetTransfer")}
                </h2>
                <Button variant="ghost" onClick={() => setTransferOpen(false)}>
                  {t("close")}
                </Button>
              </div>
              <div className="mt-5 grid gap-4">
                <label className="grid gap-2 text-sm">
                  {t("assetDepartment")}
                  <select
                    value={toDepartmentId}
                    onChange={(event) => setToDepartmentId(event.target.value)}
                    className="h-10 rounded-md border bg-background px-3"
                  >
                    {departments.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-2 text-sm">
                  {t("assetRoom")}
                  <input
                    value={toRoom}
                    onChange={(event) => setToRoom(event.target.value)}
                    className="h-10 rounded-md border bg-background px-3"
                    required
                  />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("assetTransferReason")}
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    className="min-h-20 rounded-md border bg-background p-3"
                    required
                  />
                </label>
                <label className="grid gap-2 text-sm">
                  {t("assetReceivedBy")}
                  <input
                    value={receivedBy}
                    onChange={(event) => setReceivedBy(event.target.value)}
                    className="h-10 rounded-md border bg-background px-3"
                    required
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setTransferOpen(false)}>
                    {t("cancel")}
                  </Button>
                  <Button
                    disabled={
                      !toDepartmentId ||
                      !toRoom.trim() ||
                      !reason.trim() ||
                      !receivedBy.trim() ||
                      transferMutation.isPending
                    }
                    onClick={() => void saveTransfer()}
                  >
                    {t("assetTransfer")}
                  </Button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>
    </AppShell>
  );
}
