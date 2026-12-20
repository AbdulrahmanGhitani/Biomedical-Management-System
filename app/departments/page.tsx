"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Building2, Plus, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { assetsApi, departmentsApi } from "@/lib/api";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/contracts";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { ErrorState, PageLoading } from "@/components/api-states";
import type { Asset, Department } from "@/lib/types";

const emptyDepartments: Department[] = [];
const emptyAssets: Asset[] = [];

export default function DepartmentsPage() {
  const departmentsQuery = useFeatureQuery(apiQueryKeys.departments.list(), () =>
    departmentsApi.list(),
  );
  const assetsQuery = useFeatureQuery(apiQueryKeys.assets.list(), () => assetsApi.list());
  const departments = departmentsQuery.data ?? emptyDepartments;
  const assets = assetsQuery.data ?? emptyAssets;
  const createMutation = useFeatureMutation("departments", (input: Omit<Department, "id">) =>
    departmentsApi.create(input),
  );
  const [query, setQuery] = useUrlSearchParam("q");
  const search = useDebouncedValue(query);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [building, setBuilding] = useState("Main Hospital");
  const [notice, setNotice] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, readonly string[]>>({});
  const filtered = useMemo(
    () =>
      departments.filter((d) =>
        `${d.name} ${d.nameAr} ${d.building} ${d.head}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [departments, search],
  );
  const addDepartment = async () => {
    if (createMutation.isPending || !name.trim()) return;
    try {
      setValidationErrors({});
      await createMutation.mutateAsync({
        name: name.trim(),
        nameAr: name.trim(),
        building,
        floor: "G",
        head: "To be assigned",
        phone: "—",
      });
      setName("");
      setShowForm(false);
      setNotice("Department created successfully.");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "validation")
        setValidationErrors(cause.fieldErrors);
      setNotice(cause instanceof Error ? cause.message : "Unable to create department");
    }
  };
  if (departmentsQuery.isLoading || assetsQuery.isLoading)
    return (
      <AppShell>
        <PageLoading label="Loading departments" />
      </AppShell>
    );
  const loadError = departmentsQuery.error ?? assetsQuery.error;
  if (loadError)
    return (
      <AppShell>
        <ErrorState
          title="Unable to load department data"
          description={loadError instanceof Error ? loadError.message : undefined}
          onRetry={() => {
            void departmentsQuery.refetch();
            void assetsQuery.refetch();
          }}
        />
      </AppShell>
    );
  return (
    <AppShell>
      <div className="mx-auto max-w-[1440px] space-y-6">
        {notice && (
          <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
            {notice}
          </p>
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">Organization</p>
            <h1 className="text-3xl font-semibold tracking-tight">Departments</h1>
            <p className="mt-1 text-muted-foreground">
              Equipment availability and service workload by clinical area.
            </p>
          </div>
          <Button onClick={() => setShowForm(true)}>
            <Plus data-icon="inline-start" />
            Add department
          </Button>
        </div>
        <div className="relative max-w-xl">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 w-full rounded-lg border bg-card ps-10 pe-3 text-sm"
            placeholder="Search departments"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {filtered.map((d) => {
            const items = assets.filter((a) => a.departmentId === d.id);
            const working = items.filter((a) =>
              ["available", "in_use"].includes(a.operationalStatus),
            ).length;
            const maintenance = items.filter(
              (a) => a.operationalStatus === "under_maintenance",
            ).length;
            const down = items.filter((a) => a.operationalStatus === "out_of_service").length;
            return (
              <Link
                key={d.id}
                href={`/departments/${d.id}`}
                className="group rounded-xl border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 />
                  </div>
                  <span className="text-xs text-muted-foreground">Floor {d.floor}</span>
                </div>
                <h2 className="mt-5 font-semibold group-hover:text-primary">{d.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {d.building} · {d.head}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-center">
                  <div>
                    <div className="font-semibold">{items.length}</div>
                    <div className="text-[11px] text-muted-foreground">Devices</div>
                  </div>
                  <div>
                    <div className="font-semibold text-emerald-600">{working}</div>
                    <div className="text-[11px] text-muted-foreground">Working</div>
                  </div>
                  <div>
                    <div
                      className={`font-semibold ${down ? "text-destructive" : "text-amber-600"}`}
                    >
                      {down || maintenance}
                    </div>
                    <div className="text-[11px] text-muted-foreground">Needs care</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-0 sm:items-center sm:p-6">
            <div className="w-full max-w-lg rounded-t-2xl border bg-card p-6 shadow-xl sm:rounded-2xl">
              <h2 className="text-xl font-semibold">Add department</h2>
              {Object.entries(validationErrors).map(([field, messages]) => (
                <p key={field} role="alert" className="mt-3 text-sm text-destructive">
                  {field}: {messages.join(", ")}
                </p>
              ))}
              <div className="mt-6 flex flex-col gap-4">
                <label className="text-sm font-medium">
                  Department name
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 h-11 w-full rounded-lg border bg-background px-3 font-normal"
                    placeholder="e.g. Endoscopy"
                  />
                </label>
                <label className="text-sm font-medium">
                  Building
                  <input
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    className="mt-1 h-11 w-full rounded-lg border bg-background px-3 font-normal"
                  />
                </label>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={addDepartment}
                    disabled={createMutation.isPending}
                  >
                    {createMutation.isPending ? "Creating…" : "Create department"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
