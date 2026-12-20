"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";
import type { Asset, Department, WorkOrder, WorkOrderDraft } from "@/lib/types";
import { useAuth } from "@/components/auth-provider";
import { LocalizedContent } from "@/components/localized-content";
import { useDebouncedValue } from "@/lib/api/query-hooks";
import { can } from "@/lib/permissions";
import { useAppLanguage } from "@/lib/api/hooks";
import { translateUiCopy } from "@/lib/i18n";

type Props = {
  order?: WorkOrder;
  assets: Asset[];
  departments: Department[];
  isSaving: boolean;
  errors?: Record<string, readonly string[]>;
  onClose: () => void;
  onSave: (draft: WorkOrderDraft) => void;
};

const priorities: WorkOrder["priority"][] = ["critical", "high", "medium", "low"];
const statuses: WorkOrder["status"][] = [
  "submitted",
  "triaged",
  "assigned",
  "in_progress",
  "awaiting_parts",
  "awaiting_verification",
  "completed",
  "closed",
  "cancelled",
  "reopened",
];
const statusLabels: Record<WorkOrder["status"], string> = {
  submitted: "Submitted",
  triaged: "Triaged",
  assigned: "Assigned",
  in_progress: "In progress",
  awaiting_parts: "Awaiting parts",
  awaiting_verification: "Awaiting verification",
  completed: "Completed",
  closed: "Closed",
  cancelled: "Cancelled",
  reopened: "Reopened",
};
const fieldLabels: Record<string, string> = {
  title: "Problem description",
  departmentId: "Department",
  assetId: "Asset",
  priority: "Priority",
  dueDate: "Due date",
  assignee: "Assignee",
  notes: "Notes",
};

export function WorkOrderDialog({
  order,
  assets,
  departments,
  isSaving,
  errors = {},
  onClose,
  onSave,
}: Props) {
  const { user } = useAuth();
  const { language } = useAppLanguage();
  const departmentLocked = user?.role === "department_user" || user?.role === "department_head";
  const canChangeDepartment = Boolean(user && can(user.role, "workOrders.manage"));
  const canManageWorkOrders = Boolean(user && can(user.role, "workOrders.manage"));
  const userDepartmentId = user?.departmentIds[0];
  const [title, setTitle] = useState(order?.title ?? "");
  const [assetId, setAssetId] = useState(order?.assetId ?? "");
  const [departmentId, setDepartmentId] = useState(order?.departmentId ?? userDepartmentId ?? "");
  const [priority, setPriority] = useState<WorkOrder["priority"]>(order?.priority ?? "medium");
  const [status, setStatus] = useState<WorkOrder["status"]>(order?.status ?? "submitted");
  const [assignee, setAssignee] = useState(order?.assignee ?? "");
  const [dueDate, setDueDate] = useState(order?.dueDate ?? "");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [assetSearch, setAssetSearch] = useState("");
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(assetSearch, 300);
  const filteredDepartments =
    departmentLocked && userDepartmentId
      ? departments.filter((item) => item.id === userDepartmentId)
      : departments;
  const availableAssets = useMemo(
    () =>
      assets.filter(
        (asset) =>
          (!departmentId || asset.departmentId === departmentId) &&
          `${asset.name} ${asset.assetTag} ${asset.serialNumber}`
            .toLowerCase()
            .includes(debouncedSearch.trim().toLowerCase()),
      ),
    [assets, departmentId, debouncedSearch],
  );
  const selectedAsset = assets.find((item) => item.id === assetId);
  const updateDepartment = (value: string) => {
    setDepartmentId(value);
    if (assetId && assets.find((item) => item.id === assetId)?.departmentId !== value)
      setAssetId("");
  };
  const selectAsset = (value: string) => {
    setAssetId(value);
    const asset = assets.find((item) => item.id === value);
    if (asset && !departmentLocked) setDepartmentId(asset.departmentId);
    setAssetPickerOpen(false);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave({
      title,
      assetId: assetId && assetId !== "unregistered" ? assetId : undefined,
      departmentId,
      priority,
      status,
      assignee,
      dueDate,
      notes,
    });
  };

  return (
    <LocalizedContent language={language}>
      <div
        className="fixed inset-0 z-50 grid place-items-center bg-foreground/50 p-4"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <button
          type="button"
          className="absolute inset-0 cursor-default"
          aria-label="Close work-order dialog"
          onClick={onClose}
        />
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="work-order-dialog-title"
          className="relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-xl border bg-card p-5 text-card-foreground shadow-xl sm:p-6"
        >
          <header className="flex items-start justify-between gap-4">
            <div>
              <h2 id="work-order-dialog-title" className="text-xl font-semibold">
                {order ? "Edit work order" : "New work order"}
              </h2>
              {order ? (
                <p className="mt-1 font-mono text-sm text-muted-foreground">{order.number}</p>
              ) : null}
            </div>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-md hover:bg-muted"
              aria-label="Close"
              onClick={onClose}
            >
              <X />
            </button>
          </header>
          {order ? (
            <label className="mt-4 grid gap-2 text-sm font-medium">
              Reference number
              <input
                readOnly
                value={order.number}
                className="h-10 rounded-md border bg-muted px-3 font-mono font-normal"
              />
            </label>
          ) : null}
          {Object.entries(errors).map(([field, messages]) => (
            <p key={field} role="alert" className="mt-3 text-sm text-destructive">
              {translateUiCopy(language, fieldLabels[field] ?? field)}:{" "}
              {messages.map((message) => translateUiCopy(language, message)).join(", ")}
            </p>
          ))}
          <form onSubmit={submit} className="mt-5 grid gap-4">
            <label className="grid gap-2 text-sm font-medium">
              Problem description
              <input
                required
                minLength={3}
                maxLength={500}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-10 rounded-md border bg-background px-3 font-normal"
                placeholder="Describe the fault"
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              <span>
                Department <span aria-hidden="true">*</span>
              </span>
              <select
                required
                value={departmentId}
                onChange={(event) => updateDepartment(event.target.value)}
                disabled={departmentLocked || (!canChangeDepartment && Boolean(order))}
                className="h-10 rounded-md border bg-background px-3 font-normal disabled:opacity-70"
              >
                <option value="">Select department</option>
                {filteredDepartments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {language === "ar" ? department.nameAr : department.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-2 text-sm font-medium">
              <span>Asset</span>
              <div className="relative">
                <button
                  type="button"
                  role="combobox"
                  aria-label="Asset"
                  aria-expanded={assetPickerOpen}
                  aria-controls="work-order-asset-options"
                  onClick={() => setAssetPickerOpen((open) => !open)}
                  className="flex h-11 w-full items-center justify-between rounded-md border bg-background px-3 text-start font-normal"
                >
                  <span className="min-w-0 truncate">
                    {selectedAsset
                      ? language === "ar"
                        ? selectedAsset.nameAr
                        : selectedAsset.name
                      : assetId === "unregistered"
                        ? "Device not in registry"
                        : "Select asset"}
                  </span>
                  <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
                {assetPickerOpen ? (
                  <div
                    id="work-order-asset-options"
                    role="listbox"
                    className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-2 text-popover-foreground shadow-lg"
                  >
                    <label className="sr-only" htmlFor="asset-search">
                      Filter assets by name, tag, or serial
                    </label>
                    <input
                      id="asset-search"
                      autoFocus
                      type="search"
                      value={assetSearch}
                      onChange={(event) => setAssetSearch(event.target.value)}
                      placeholder="Filter assets by name, tag, or serial"
                      className="mb-2 h-10 w-full rounded-md border bg-background px-3 font-normal"
                    />
                    <button
                      type="button"
                      role="option"
                      aria-selected={assetId === "unregistered"}
                      onClick={() => selectAsset("unregistered")}
                      className="w-full rounded-md px-3 py-2 text-start text-sm hover:bg-muted"
                    >
                      Device not in registry
                    </button>
                    {availableAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        role="option"
                        aria-selected={asset.id === assetId}
                        onClick={() => selectAsset(asset.id)}
                        className="flex w-full flex-col items-start rounded-md px-3 py-2 text-start hover:bg-muted"
                      >
                        <span>{language === "ar" ? asset.nameAr : asset.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {asset.assetTag} · {asset.serialNumber}
                        </span>
                      </button>
                    ))}
                    {availableAssets.length === 0 ? (
                      <p className="px-3 py-3 text-sm text-muted-foreground">No assets found</p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-medium">
                Priority
                <select
                  value={priority}
                  onChange={(event) => setPriority(event.target.value as WorkOrder["priority"])}
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                >
                  {priorities.map((value) => (
                    <option key={value} value={value}>
                      {value[0].toUpperCase() + value.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Status
                <select
                  aria-label="Work order status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value as WorkOrder["status"])}
                  disabled={Boolean(order && !canManageWorkOrders)}
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                >
                  {statuses.map((value) => (
                    <option key={value} value={value}>
                      {translateUiCopy(language, statusLabels[value])}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                Due date
                <input
                  aria-label="Due date"
                  required
                  type="date"
                  value={dueDate}
                  onChange={(event) => setDueDate(event.target.value)}
                  className="h-10 rounded-md border bg-background px-3 font-normal"
                />
              </label>
            </div>
            <label className="grid gap-2 text-sm font-medium">
              Assignee
              <input
                maxLength={120}
                value={assignee}
                onChange={(event) => setAssignee(event.target.value)}
                className="h-10 rounded-md border bg-background px-3 font-normal"
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Notes
              <textarea
                maxLength={2000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                className="rounded-md border bg-background px-3 py-2 font-normal"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-md border px-4 text-sm font-medium hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || !departmentId}
                className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {isSaving ? "Saving…" : order ? "Save changes" : "Create work order"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </LocalizedContent>
  );
}
