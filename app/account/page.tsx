"use client";

import useSWR from "swr";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Globe2,
  KeyRound,
  LogOut,
  Monitor,
  Shield,
  Smartphone,
  UserRound,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";
import { authCopy } from "@/lib/auth/copy";
import { getAuthAdapter } from "@/lib/auth";
import { localizedRoleLabels } from "@/lib/auth/copy";
import { useAppLanguage, useAppTheme } from "@/lib/api/hooks";

export default function AccountPage() {
  const { context, logout } = useAuth();
  const { language, setLanguage } = useAppLanguage();
  const { dark, setDark } = useAppTheme();
  const text = authCopy(language);
  const roleNames = localizedRoleLabels(language);
  const [notice, setNotice] = useState("");
  const adapter = getAuthAdapter();
  const { data: sessions = [], mutate: refreshSessions } = useSWR(
    context ? "auth-managed-sessions" : null,
    () => adapter.listSessions?.() ?? Promise.resolve([]),
    { revalidateOnFocus: true, shouldRetryOnError: false },
  );

  const revokeSession = async (sessionId: string, current: boolean) => {
    if (current) return logout();
    await adapter.revokeSession?.(sessionId);
    await refreshSessions();
    setNotice(text.sessionRevoked);
  };

  if (!context) return null;
  const profileFields = [
    [text.emailAddress, context.user.email],
    [text.role, roleNames[context.user.role]],
    [
      text.departments,
      context.user.departmentIds.length ? context.user.departmentIds.join(", ") : "—",
    ],
  ];

  return (
    <AppShell>
      <div
        dir={language === "ar" ? "rtl" : "ltr"}
        className="mx-auto flex max-w-5xl flex-col gap-6"
      >
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-primary">{text.profile}</p>
            <h1 className="text-3xl font-semibold">{text.accountTitle}</h1>
            <p className="mt-1 text-muted-foreground">{text.accountSummary}</p>
          </div>
          <Button variant="outline" onClick={() => void logout()}>
            <LogOut data-icon="inline-start" />
            {text.signOut}
          </Button>
        </header>
        {notice && (
          <p role="status" className="rounded-lg bg-success-bg px-4 py-3 text-sm text-success">
            {notice}
          </p>
        )}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserRound className="text-primary" />
                {text.profile}
              </CardTitle>
              <CardDescription>{text.identitySource}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {profileFields.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col gap-1 border-b border-border pb-3 last:border-0"
                >
                  <span className="text-xs text-muted-foreground">{label}</span>
                  <span className="font-medium">{value}</span>
                </div>
              ))}
              <Link
                href="/change-password"
                className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <KeyRound className="size-4" />
                {text.changeTitle}
                <ArrowRight className="size-4" />
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe2 className="text-primary" />
                {text.preferences}
              </CardTitle>
              <CardDescription>{text.preferencesLocal}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{text.language}</p>
                  <p className="text-xs text-muted-foreground">
                    {language === "ar" ? "العربية" : "English"}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => void setLanguage(language === "en" ? "ar" : "en")}
                >
                  {language === "en" ? "العربية" : "English"}
                </Button>
              </div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-medium">{text.theme}</p>
                  <p className="text-xs text-muted-foreground">
                    {dark ? text.darkMode : text.lightMode}
                  </p>
                </div>
                <Button variant="outline" onClick={() => void setDark(!dark)}>
                  <Monitor data-icon="inline-start" />
                  {dark ? text.lightMode : text.darkMode}
                </Button>
              </div>
            </CardContent>
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="text-primary" />
                {text.security}
              </CardTitle>
              <CardDescription>
                {text.sessions} · {text.mockSessions}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">{text.noSessions}</p>
              ) : (
                sessions.map((session) => (
                  <div
                    key={session.sessionId}
                    className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center"
                  >
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                      <Smartphone aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">
                        {session.current ? text.currentSession : text.signedInDevice}
                        {session.current && (
                          <span className="ms-2 rounded-full bg-success-bg px-2 py-1 text-xs text-success">
                            {text.current}
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {text.started} {new Date(session.createdAt).toLocaleString()} ·{" "}
                        {text.expires} {new Date(session.expiresAt).toLocaleString()}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void revokeSession(session.sessionId, session.current)}
                    >
                      {text.revoke}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
