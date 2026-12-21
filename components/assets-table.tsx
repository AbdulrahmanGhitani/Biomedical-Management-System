"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import type { Asset, AssetStatus, Department, Language } from "@/lib/types";
import type { TranslationKey } from "@/lib/i18n";

type AssetTableView = "registry" | "department" | "maintenance";
type AssetTableProps = {
  assets: Asset[];
  departments: Department[];
  view: AssetTableView;
  language: Language;
  t: (key: TranslationKey) => string;
  canManage?: boolean;
  canDelete?: boolean;
  selected?: string[];
  pageSelected?: boolean;
  partialSelected?: boolean;
  onTogglePageSelection?: () => void;
  onToggleAssetSelection?: (id: string) => void;
  onEdit?: (asset: Asset) => void;
  onDelete?: (asset: Asset) => void;
  maintenanceStartDates?: Record<string, string | undefined>;
};

function statusKey(value: AssetStatus): TranslationKey {
  const keys: Record<AssetStatus, TranslationKey> = {
    available: "available",
    in_use: "inUse",
    restricted: "restricted",
    under_maintenance: "underMaintenance",
    out_of_service: "outOfService",
    quarantined: "quarantined",
    loaned_out: "loanedOut",
  };
  return keys[value];
}

function daysSince(date: string | undefined) {
  if (!date) return undefined;
  const timestamp = Date.parse(date);
  if (!Number.isFinite(timestamp)) return undefined;
  return Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
}

export function AssetTable({
  assets,
  departments,
  view,
  language,
  t,
  canManage = false,
  canDelete = false,
  selected = [],
  pageSelected = false,
  partialSelected = false,
  onTogglePageSelection,
  onToggleAssetSelection,
  onEdit,
  onDelete,
  maintenanceStartDates = {},
}: AssetTableProps) {
  const router = useRouter();
  const hasSelection = view === "registry";
  const rowsSelected = (asset: Asset) => selected.includes(asset.id);
  const departmentName = (id: string) =>
    departments.find((department) => department.id === id)?.name ?? t("unassigned");

  return (
    <table
      className={`w-full text-sm ${view === "registry" ? "min-w-[920px]" : view === "maintenance" ? "min-w-[1120px]" : "min-w-[640px]"}`}
    >
      <thead className="border-b bg-muted/40 text-start text-xs text-muted-foreground">
        <tr>
          {hasSelection && (
            <th className="bg-muted/40 p-3 md:sticky md:start-0 md:z-10">
              <input
                type="checkbox"
                checked={pageSelected}
                ref={(element) => {
                  if (element) element.indeterminate = partialSelected;
                }}
                onChange={onTogglePageSelection}
                aria-label={t("selectAllCurrentPage")}
              />
            </th>
          )}
          <th
            className={`border-e bg-muted/40 p-4 text-start font-medium md:sticky md:z-10 ${hasSelection ? "md:start-10" : "md:start-0"}`}
          >
            {t("assetName")}
          </th>
          {view === "department" ? (
            <>
              <th className="p-4 text-start font-medium">{t("assetRoom")}</th>
              <th className="p-4 text-start font-medium">{t("assetOperational")}</th>
              <th className="p-4 text-start font-medium">{t("assetNextPm")}</th>
            </>
          ) : (
            <>
              <th className="p-4 text-start font-medium">{t("assetCategory")}</th>
              <th className="p-4 text-start font-medium">
                {t("assetDepartment")} / {t("assetRoom")}
              </th>
              <th className="p-4 text-start font-medium">{t("assetLifecycle")}</th>
              <th className="p-4 text-start font-medium">{t("assetOperational")}</th>
              {view === "maintenance" && (
                <>
                  <th className="p-4 text-start font-medium">{t("assetMaintenanceStart")}</th>
                  <th className="p-4 text-start font-medium">{t("assetDaysInMaintenance")}</th>
                </>
              )}
            </>
          )}
          <th className="bg-muted/40 p-4 text-end font-medium md:sticky md:end-0 md:z-10">
            {t("actions")}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {assets.map((asset) => {
          const isSelected = rowsSelected(asset);
          const startDate = maintenanceStartDates[asset.id];
          const days = daysSince(startDate);
          return (
            <tr key={asset.id} className={isSelected ? "bg-primary/5" : "hover:bg-muted/30"}>
              {hasSelection && (
                <td className={`p-3 md:sticky md:start-0 ${isSelected ? "bg-primary/5" : "bg-card"}`}>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleAssetSelection?.(asset.id)}
                    aria-label={`${t("selectAsset")} ${asset.name}`}
                  />
                </td>
              )}
              <td
                className={`border-e p-4 md:sticky ${hasSelection ? "md:start-10" : "md:start-0"} ${isSelected ? "bg-primary/5" : "bg-card"}`}
              >
                <Link
                  href={`/assets/${asset.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {asset.name}
                </Link>
                <div className="mt-1 text-xs text-muted-foreground">
                  {asset.assetTag}
                  {view === "registry" ? ` · ${asset.serialNumber}` : ""}
                </div>
              </td>
              {view === "department" ? (
                <>
                  <td className="p-4">{asset.room}</td>
                  <td className="p-4">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                      {t(statusKey(asset.operationalStatus))}
                    </span>
                  </td>
                  <td className="p-4">
                    {asset.nextPmDue ? formatDate(asset.nextPmDue, language) : "—"}
                  </td>
                </>
              ) : (
                <>
                  <td className="p-4">
                    {asset.category}
                    <div className="text-xs text-muted-foreground">
                      {asset.manufacturer} {asset.model}
                    </div>
                  </td>
                  <td className="p-4">
                    {departmentName(asset.departmentId)}
                    <div className="text-xs text-muted-foreground">{asset.room}</div>
                  </td>
                  <td className="p-4">
                    {t(`lifecycle_${asset.lifecycleStatus}` as TranslationKey)}
                  </td>
                  <td className="p-4">
                    <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                      {t(statusKey(asset.operationalStatus))}
                    </span>
                  </td>
                  {view === "maintenance" && (
                    <>
                      <td className="p-4">{startDate ? formatDate(startDate, language) : "—"}</td>
                      <td className="p-4 tabular-nums">{days ?? "—"}</td>
                    </>
                  )}
                </>
              )}
              <td className={`p-2 md:sticky md:end-0 ${isSelected ? "bg-primary/5" : "bg-card"}`}>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 md:size-9"
                    title={t("assetDetailsAction")}
                    aria-label={`${t("assetDetailsAction")} ${asset.name}`}
                    onClick={() => router.push(`/assets/${asset.id}`)}
                  >
                    <Eye />
                  </Button>
                  {canManage && (
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={
                        Boolean(asset.deletedAt) || asset.lifecycleStatus === "decommissioned"
                      }
                      title={
                        asset.deletedAt || asset.lifecycleStatus === "decommissioned"
                          ? t("assetNotEditable")
                          : t("assetEdit")
                      }
                      aria-label={`${t("assetEdit")} ${asset.name}`}
                      className="size-11 md:size-9"
                      onClick={() => onEdit?.(asset)}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={Boolean(asset.deletedAt)}
                      title={t("assetDelete")}
                      aria-label={`${t("assetDelete")} ${asset.name}`}
                      className="size-11 md:size-9"
                      onClick={() => onDelete?.(asset)}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
