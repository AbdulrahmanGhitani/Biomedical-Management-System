"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Ambulance,
  Building2,
  ClipboardList,
  Cylinder,
  FileBarChart,
  Globe2,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  QrCode,
  Search,
  Settings,
  Sun,
  UserRound,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationCenter } from "@/components/notification-center";
import { LocalizedContent } from "@/components/localized-content";
import { createTranslator, translateUiCopy } from "@/lib/i18n";
import { canAny, roleInitials, roleLabels } from "@/lib/permissions";
import { useAppLanguage, useAppTheme, useOnlineStatus } from "@/lib/api/hooks";
import { OfflineBanner } from "@/components/api-states";
import { ApiConflictHandler } from "@/components/api-conflict-handler";
import { useAuth } from "@/components/auth-provider";
import { Toaster } from "sonner";
import type { AppShellProps, ModuleName, Role } from "@/lib/types";
import type { TranslationKey } from "@/lib/i18n";

const rail = [
  {
    key: "dashboard" as ModuleName,
    icon: LayoutDashboard,
    label: "dashboard" as TranslationKey,
    permissions: ["dashboard.view"],
  },
  {
    key: "workOrders" as ModuleName,
    icon: ClipboardList,
    label: "workOrders" as TranslationKey,
    permissions: ["workOrders.view", "workOrders.own.view"],
  },
  {
    key: "assets" as ModuleName,
    icon: Gauge,
    label: "assets" as TranslationKey,
    permissions: ["assets.view", "assets.view.own"],
  },
  {
    key: "departments" as ModuleName,
    icon: Building2,
    label: "departments" as TranslationKey,
    permissions: ["departments.view", "departments.own.view"],
  },
  {
    key: "ambulances" as ModuleName,
    icon: Ambulance,
    label: "ambulances" as TranslationKey,
    permissions: ["ambulances.view"],
  },
  {
    key: "cylinders" as ModuleName,
    icon: Cylinder,
    label: "cylinders" as TranslationKey,
    permissions: ["cylinders.view"],
  },
  {
    key: "maintenance" as ModuleName,
    icon: Wrench,
    label: "maintenance" as TranslationKey,
    permissions: ["maintenance.view"],
  },
  {
    key: "inventory" as ModuleName,
    icon: Package,
    label: "inventory" as TranslationKey,
    permissions: ["inventory.view"],
  },
  {
    key: "contracts" as ModuleName,
    icon: FileBarChart,
    label: "contracts" as TranslationKey,
    permissions: ["contracts.view"],
  },
  {
    key: "logs" as ModuleName,
    icon: FileBarChart,
    label: "logs" as TranslationKey,
    permissions: ["logs.view", "logs.view.own"],
  },
  {
    key: "reports" as ModuleName,
    icon: FileBarChart,
    label: "reports" as TranslationKey,
    permissions: ["reports.view"],
  },
];

const disabledRailItems = new Set<ModuleName>([
  "maintenance",
  "inventory",
  "contracts",
  "logs",
  "reports",
]);

const demoRoles = Object.keys(roleLabels) as Role[];
const AppShellContext = createContext(false);

export function AppShell({ children }: AppShellProps) {
  const insideShell = useContext(AppShellContext);
  return insideShell ? (
    <ShellPageContent>{children}</ShellPageContent>
  ) : (
    <AppShellLayout>{children}</AppShellLayout>
  );
}

function ShellPageContent({ children }: AppShellProps) {
  const { language } = useAppLanguage();
  return <LocalizedContent language={language}>{children}</LocalizedContent>;
}

function AppShellLayout({ children }: AppShellProps) {
  const { language, setLanguage } = useAppLanguage();
  const { dark, setDark } = useAppTheme();
  const auth = useAuth();
  const online = useOnlineStatus();
  const user = auth.user;
  const role = user?.role;
  const visibleRail = role ? rail.filter((item) => canAny(role, item.permissions)) : [];
  const pathname = usePathname();
  const activeRail =
    rail.find(
      (item) =>
        pathname === `/${item.key}` ||
        pathname.startsWith(`/${item.key}/`) ||
        (item.key === "dashboard" && pathname === "/"),
    )?.key ?? "dashboard";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [roleError, setRoleError] = useState("");
  const t = useMemo(() => createTranslator(language), [language]);
  const direction = language === "ar" ? "rtl" : "ltr";

  if (!user || !role) return null;
  const toggleTheme = () => {
    void setDark(!dark);
  };
  const switchLanguage = () => {
    void setLanguage(language === "en" ? "ar" : "en");
  };
  const simulateRole = async (value: string) => {
    setRoleError("");
    if (!value) return;
    try {
      await auth.impersonateRole(value as Role);
    } catch {
      setRoleError(translateUiCopy(language, "Role simulation is unavailable."));
    }
  };

  return (
    <AppShellContext.Provider value>
      <div dir={direction} className="min-h-screen bg-background text-foreground">
        <ApiConflictHandler />
        {!online ? <OfflineBanner /> : null}
        {auth.context?.isImpersonating && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-center gap-3 bg-warning-bg px-4 py-2 text-center text-xs font-medium text-warning sm:text-sm"
          >
            <span>
              {language === "ar"
                ? "محاكاة دور العرض نشطة. يتم تسجيل الإجراءات."
                : "Demo role simulation is active. Actions are audited."}
            </span>
            <Button size="sm" variant="outline" onClick={() => void auth.stopImpersonating()}>
              {language === "ar" ? "إيقاف المحاكاة" : "Stop simulation"}
            </Button>
          </div>
        )}
        <div className="flex min-h-screen">
          <aside
            className={`${mobileOpen ? "fixed inset-0 z-50 flex" : "hidden"} w-full bg-sidebar md:relative md:flex md:w-[88px] md:bg-sidebar dark:md:bg-[var(--rail-bg)]`}
          >
            <div className="flex w-[88px] shrink-0 flex-col items-center border-e border-border/50 bg-sidebar py-4 dark:bg-[var(--rail-bg)]">
              <button
                className="mb-6 rounded-lg p-2 text-[var(--text)] hover:bg-[var(--surface-hover)]"
                onClick={() => setMobileOpen(false)}
                aria-label={translateUiCopy(language, "Close menu")}
              >
                <Menu />
              </button>
              <nav
                aria-label={translateUiCopy(language, "Primary navigation")}
                className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-1"
              >
                {visibleRail.map((item) => {
                  const disabled = disabledRailItems.has(item.key);
                  const className = `flex w-16 flex-col items-center gap-1 rounded-lg p-2 text-[11px] ${
                    disabled
                      ? "cursor-not-allowed font-sans text-[var(--text-muted)] opacity-50"
                      : activeRail === item.key
                        ? "bg-[var(--surface-hover)] text-[var(--primary-text)]"
                        : "text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                  }`;
                  const content = (
                    <>
                      <item.icon size={20} aria-hidden="true" />
                      <span className="text-center">{t(item.label)}</span>
                    </>
                  );

                  return disabled ? (
                    <button key={item.key} type="button" disabled className={className}>
                      {content}
                    </button>
                  ) : (
                    <Link
                      key={item.key}
                      href={item.key === "dashboard" ? "/" : `/${item.key}`}
                      onClick={() => setMobileOpen(false)}
                      className={className}
                    >
                      {content}
                    </Link>
                  );
                })}
              </nav>
              {canAny(role, ["settings.view"]) && (
                <Link
                  href="/settings"
                  className="rounded-lg p-3 text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                  aria-label={t("settings")}
                >
                  <Settings size={19} aria-hidden="true" />
                </Link>
              )}
              <div
                title={roleLabels[role]}
                className="mt-3 flex size-9 items-center justify-center rounded-full bg-[var(--surface-muted)] text-xs font-semibold text-[var(--text)]"
              >
                {roleInitials[role]}
              </div>
            </div>
          </aside>
          {mobileOpen && (
            <button
              className="fixed inset-0 z-40 bg-black/50 md:hidden"
              onClick={() => setMobileOpen(false)}
              aria-label={translateUiCopy(language, "Close navigation")}
            />
          )}
          <div className="min-w-0 flex-1">
            <header
              data-app-shell
              className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-background px-4 md:px-7"
            >
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label={translateUiCopy(language, "Open menu")}
              >
                <Menu />
              </Button>
              <div className="relative max-w-xl flex-1">
                <Search
                  className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  size={18}
                  aria-hidden="true"
                />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-surface ps-10 pe-16 text-sm outline-none focus:ring-2 focus:ring-ring"
                  placeholder={t("search")}
                />
                <span className="absolute end-2 top-1/2 -translate-y-1/2 rounded bg-primary px-2 py-1 text-[11px] font-semibold text-primary-foreground">
                  ⌘K
                </span>
              </div>
              <div className="ms-auto flex items-center gap-1">
                <span className="hidden max-w-36 truncate text-xs text-muted-foreground xl:block">
                  {user.name}
                </span>
                <Button
                  variant="outline"
                  size="icon"
                  className="hidden sm:flex"
                  aria-label={t("scanQr")}
                >
                  <QrCode size={18} />
                </Button>
                <NotificationCenter />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={switchLanguage}
                  aria-label={translateUiCopy(language, "Switch language")}
                >
                  <Globe2 size={18} />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={toggleTheme}
                  aria-label={dark ? t("lightMode") : t("darkMode")}
                >
                  {dark ? <Sun size={18} /> : <Moon size={18} />}
                </Button>
                <Link
                  href="/account"
                  aria-label={translateUiCopy(language, "Account settings")}
                  className="inline-flex size-9 items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-muted"
                >
                  <UserRound size={18} />
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => void auth.logout()}
                  aria-label={translateUiCopy(language, "Sign out")}
                >
                  <LogOut size={18} />
                </Button>
                {process.env.NEXT_PUBLIC_DEMO_MODE === "true" &&
                  process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS === "true" &&
                  user.id === "demo-admin" &&
                  !auth.context?.isImpersonating && (
                    <label className="sr-only" htmlFor="demo-role">
                      {translateUiCopy(language, "Simulate demo role")}
                    </label>
                  )}
                {process.env.NEXT_PUBLIC_DEMO_MODE === "true" &&
                  process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS === "true" &&
                  user.id === "demo-admin" &&
                  !auth.context?.isImpersonating && (
                    <select
                      id="demo-role"
                      defaultValue=""
                      onChange={(event) => void simulateRole(event.target.value)}
                      aria-label={translateUiCopy(language, "Simulate demo role")}
                      className="hidden h-9 max-w-32 rounded-lg border border-border bg-surface px-2 text-xs md:block"
                    >
                      <option value="">{translateUiCopy(language, "Simulate role")}</option>
                      {demoRoles
                        .filter((item) => item !== "admin")
                        .map((item) => (
                          <option key={item} value={item}>
                            {roleLabels[item]}
                          </option>
                        ))}
                    </select>
                  )}
              </div>
            </header>
            {roleError && (
              <p role="alert" className="px-4 pt-2 text-xs text-destructive md:px-7">
                {translateUiCopy(language, roleError)}
              </p>
            )}
            <main className="p-4 pb-24 md:p-7 md:pb-8">
              <LocalizedContent language={language}>{children}</LocalizedContent>
            </main>
          </div>
        </div>
        <Toaster position={direction === "rtl" ? "top-left" : "top-right"} />
      </div>
    </AppShellContext.Provider>
  );
}
