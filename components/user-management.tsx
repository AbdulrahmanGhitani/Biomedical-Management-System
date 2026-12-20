"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { KeyRound, LockKeyhole, Plus, ShieldCheck, UserRound, UserRoundX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState, PageLoading } from "@/components/api-states";
import type { AuthUserInput, ManagedUser } from "@/lib/auth/types";
import type { Role } from "@/lib/types";
import { useAuth } from "@/components/auth-provider";
import { useAppLanguage } from "@/lib/api/hooks";
import {
  useDebouncedValue,
  useFeatureMutation,
  useFeatureQuery,
  useUrlSearchParam,
} from "@/lib/api/query-hooks";
import { apiQueryKeys } from "@/lib/api/query-keys";
import { usersApi } from "@/lib/api/modules";
import type { ApiListQuery } from "@/lib/api/contracts";
import { departmentsApi } from "@/lib/api";
import { authCopy, localizedRoleLabels } from "@/lib/auth/copy";
import { createTranslator } from "@/lib/i18n";

const roles: Role[] = [
  "admin",
  "supervisor",
  "engineer",
  "technician",
  "department_user",
  "department_head",
  "ambulance",
  "storekeeper",
  "management",
];
const userFormSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  role: z.enum([
    "admin",
    "supervisor",
    "engineer",
    "technician",
    "department_user",
    "department_head",
    "ambulance",
    "storekeeper",
    "management",
  ]),
});
type UserFormValues = z.infer<typeof userFormSchema>;
const emptyUsers: ManagedUser[] = [];

function temporaryError(
  error: unknown,
  t: (key: "apiForbidden" | "apiNotFound" | "apiFailed") => string,
) {
  if (error instanceof Error && error.message.includes("permission-denied"))
    return t("apiForbidden");
  if (error instanceof Error && error.message.includes("not-found")) return t("apiNotFound");
  return t("apiFailed");
}

export function UserManagement() {
  const { user: actor } = useAuth();
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const roleNames = localizedRoleLabels(language);
  const t = useMemo(() => createTranslator(language), [language]);
  const [searchParam, setSearch] = useUrlSearchParam("userQ");
  const [roleParam, setRoleFilter] = useUrlSearchParam("userRole", "all");
  const [pageParam, setPageParam] = useUrlSearchParam("userPage", "1");
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const search = useDebouncedValue(searchParam, 300);
  const roleFilter = roleParam === "all" || roles.includes(roleParam as Role) ? roleParam : "all";
  const filters: ApiListQuery["filters"] = roleFilter === "all" ? undefined : { role: roleFilter };
  const query = { page, perPage: 10, search, filters };
  const usersQuery = useFeatureQuery(
    apiQueryKeys.users.list(query),
    () => usersApi.list(query),
    actor?.role === "admin",
  );
  const departmentsQuery = useFeatureQuery(
    apiQueryKeys.departments.list({ perPage: 100 }),
    () => departmentsApi.list(),
    actor?.role === "admin",
  );
  const createMutation = useFeatureMutation("users", (input: AuthUserInput) =>
    usersApi.create(input),
  );
  const updateMutation = useFeatureMutation(
    "users",
    ({ id, changes }: { id: string; changes: Partial<AuthUserInput> & { active?: boolean } }) =>
      usersApi.update(id, changes),
  );
  const unlockMutation = useFeatureMutation("users", (id: string) => usersApi.unlock(id));
  const resetMutation = useFeatureMutation("users", (id: string) => usersApi.resetPassword(id));
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [credential, setCredential] = useState<{ email: string; password: string } | null>(null);
  const [notice, setNotice] = useState("");
  const pending =
    createMutation.isPending ||
    updateMutation.isPending ||
    unlockMutation.isPending ||
    resetMutation.isPending;
  const form = useForm<UserFormValues>({
    resolver: zodResolver(userFormSchema),
    defaultValues: { name: "", email: "", role: "technician" },
  });
  const users = usersQuery.data?.data ?? emptyUsers;
  const departments = departmentsQuery.data ?? [];

  if (actor?.role !== "admin")
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">{text.adminOnly}</CardContent>
      </Card>
    );
  if (usersQuery.isLoading || departmentsQuery.isLoading)
    return <PageLoading label={text.accountList} />;
  const loadError = usersQuery.error ?? departmentsQuery.error;
  if (loadError)
    return (
      <ErrorState
        title={t("apiFailed")}
        description={temporaryError(loadError, t)}
        onRetry={() => {
          void usersQuery.refetch();
          void departmentsQuery.refetch();
        }}
      />
    );

  const toggleDepartment = (id: string) =>
    setDepartmentIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  const clearFeedback = () => {
    setError("");
    setNotice("");
    setCredential(null);
  };
  const createUser = async (values: UserFormValues) => {
    clearFeedback();
    try {
      const created = await createMutation.mutateAsync({
        ...values,
        email: values.email.trim().toLowerCase(),
        departmentIds,
      });
      setCredential({ email: created.data.user.email, password: created.data.temporaryPassword });
      setNotice(text.temporaryPasswordWarning);
      form.reset({ name: "", email: "", role: "technician" });
      setDepartmentIds([]);
    } catch (cause) {
      setError(temporaryError(cause, t));
    }
  };
  const updateUser = async (id: string, changes: Partial<AuthUserInput> & { active?: boolean }) => {
    clearFeedback();
    try {
      await updateMutation.mutateAsync({ id, changes });
      setNotice(t("maintenanceSaved"));
    } catch (cause) {
      setError(temporaryError(cause, t));
    }
  };
  const resetPassword = async (managedUser: ManagedUser) => {
    clearFeedback();
    try {
      const result = await resetMutation.mutateAsync(managedUser.id);
      setCredential({ email: result.data.user.email, password: result.data.temporaryPassword });
      setNotice(text.temporaryPasswordWarning);
    } catch (cause) {
      setError(temporaryError(cause, t));
    }
  };
  const unlockUser = async (id: string) => {
    clearFeedback();
    try {
      await unlockMutation.mutateAsync(id);
      setNotice(t("maintenanceSaved"));
    } catch (cause) {
      setError(temporaryError(cause, t));
    }
  };
  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md border bg-card px-4 py-3 text-sm">
          {notice}
        </p>
      )}
      {credential && (
        <section role="status" className="rounded-md border border-warning/40 bg-warning-bg p-4">
          <p className="font-semibold text-warning">{text.temporaryPasswordWarning}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <code className="rounded bg-background px-3 py-2 text-sm">{credential.email}</code>
            <code className="rounded bg-background px-3 py-2 text-sm">{credential.password}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                void navigator.clipboard?.writeText(`${credential.email}\n${credential.password}`)
              }
            >
              {text.copy}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCredential(null)}>
              {t("cylinderCancel")}
            </Button>
          </div>
          <p className="mt-2 text-xs text-warning">{text.temporaryPasswordPolicy}</p>
        </section>
      )}
      <div className="flex flex-wrap gap-2">
        <Input
          value={searchParam}
          onChange={(event) => {
            setSearch(event.target.value);
            setPageParam("1");
          }}
          placeholder={t("search")}
          aria-label={t("search")}
          className="max-w-sm"
        />
        <select
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value);
            setPageParam("1");
          }}
          className="h-9 rounded-md border bg-background px-3"
        >
          <option value="all">{t("all")}</option>
          {roles.map((role) => (
            <option key={role} value={role}>
              {roleNames[role]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="text-primary" />
              {text.accountList}
            </CardTitle>
            <CardDescription>{text.accountListDescription}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {users.map((managedUser) => (
              <article key={managedUser.id} className="rounded-md border p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <UserRound aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{managedUser.name}</p>
                    <p className="truncate text-sm text-muted-foreground">{managedUser.email}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Badge variant={managedUser.active ? "secondary" : "destructive"}>
                        {managedUser.active ? text.activeLabel : text.inactiveLabel}
                      </Badge>
                      {managedUser.forcePasswordChange && (
                        <Badge variant="outline">{text.passwordChangeRequired}</Badge>
                      )}
                      {managedUser.lockedUntil && (
                        <Badge variant="destructive">
                          {new Date(managedUser.lockedUntil).toLocaleTimeString(language)}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void updateUser(managedUser.id, { active: !managedUser.active })
                      }
                      disabled={managedUser.id === actor.id || pending}
                    >
                      <UserRoundX data-icon="inline-start" />
                      {managedUser.active ? text.deactivate : text.activate}
                    </Button>
                    {managedUser.lockedUntil && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void unlockUser(managedUser.id)}
                        disabled={pending}
                      >
                        <LockKeyhole data-icon="inline-start" />
                        {text.unlock}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void resetPassword(managedUser)}
                      disabled={pending}
                    >
                      <KeyRound data-icon="inline-start" />
                      {text.passwordReset}
                    </Button>
                  </div>
                </div>
                <details className="mt-3 border-t pt-3">
                  <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                    {text.editRoleScope}
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <label className="flex max-w-sm flex-col gap-2 text-sm">
                      {text.roleLabel}
                      <select
                        defaultValue={managedUser.role}
                        onChange={(event) =>
                          void updateUser(managedUser.id, { role: event.target.value as Role })
                        }
                        className="h-9 rounded-md border bg-background px-3"
                      >
                        {roles.map((role) => (
                          <option key={role} value={role}>
                            {roleNames[role]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {departments.map((department) => (
                        <label key={department.id} className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            defaultChecked={managedUser.departmentIds.includes(department.id)}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...managedUser.departmentIds, department.id]
                                : managedUser.departmentIds.filter((id) => id !== department.id);
                              void updateUser(managedUser.id, {
                                departmentIds: [...new Set(next)],
                              });
                            }}
                          />
                          <span>{department.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </details>
              </article>
            ))}
            {users.length === 0 && (
              <EmptyState title={text.accountList} description={t("requestNoItems")} />
            )}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                disabled={page <= 1 || usersQuery.isFetching}
                onClick={() => setPageParam(String(page - 1))}
              >
                {t("previous")}
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {usersQuery.data?.meta?.lastPage ?? 1}
              </span>
              <Button
                variant="outline"
                disabled={page >= (usersQuery.data?.meta?.lastPage ?? 1) || usersQuery.isFetching}
                onClick={() => setPageParam(String(page + 1))}
              >
                {t("next")}
              </Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="text-primary" />
              {text.addAccount}
            </CardTitle>
            <CardDescription>{text.temporaryPasswordDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(createUser)} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {text.fullName}
                <Input autoComplete="name" required {...form.register("name")} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {text.emailLabel}
                <Input type="email" autoComplete="email" required {...form.register("email")} />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {text.roleLabel}
                <select
                  {...form.register("role")}
                  className="h-9 rounded-md border bg-background px-3"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {roleNames[role]}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">{text.departmentAccess}</legend>
                {departments.map((department) => (
                  <label key={department.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={departmentIds.includes(department.id)}
                      onChange={() => toggleDepartment(department.id)}
                    />
                    <span>{department.name}</span>
                  </label>
                ))}
              </fieldset>
              <Button type="submit" disabled={pending}>
                {pending ? text.creating : text.createAccount}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
