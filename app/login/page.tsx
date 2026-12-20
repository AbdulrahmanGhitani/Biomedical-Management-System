"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DemoCredentials } from "@/components/demo-credentials";
import { useAuth } from "@/components/auth-provider";
import { authCopy } from "@/lib/auth/copy";
import { getRoleHome, isInternalPath } from "@/lib/auth/service";
import { useAppLanguage } from "@/lib/api/hooks";
import { translateUiCopy } from "@/lib/i18n";

function getReturnTo() {
  const target = new URLSearchParams(window.location.search).get("returnTo");
  return isInternalPath(target) ? target : "/";
}

export default function LoginPage() {
  const { language, setLanguage } = useAppLanguage();
  const text = authCopy(language);
  const { login, context, status, mode } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const direction = language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    if (status === "authenticated" && context) {
      const returnTo = getReturnTo();
      router.replace(
        context.requiresPasswordChange
          ? "/change-password"
          : returnTo !== "/"
            ? returnTo
            : getRoleHome(context.user.role, context.user.departmentIds),
      );
    }
  }, [status, context, router]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const next = await login({ identifier, password, rememberMe });
      const returnTo = getReturnTo();
      router.replace(
        next.requiresPasswordChange
          ? "/change-password"
          : returnTo !== "/"
            ? returnTo
            : getRoleHome(next.user.role, next.user.departmentIds),
      );
    } catch {
      setError(text.invalid);
    } finally {
      setPending(false);
    }
  };

  return (
    <main dir={direction} className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-[460px]">
        <header className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
              <Activity aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] text-primary">{text.brand}</p>
              <p className="text-xs text-muted-foreground">{text.biomedicalDepartment}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void setLanguage(language === "en" ? "ar" : "en")}
            aria-label={language === "en" ? "العربية" : "Switch to English"}
          >
            {language === "en" ? "العربية" : "English"}
          </Button>
        </header>
        <Card className="overflow-hidden border-border shadow-xl shadow-black/5">
          <div className="h-1.5 bg-primary" />
          <CardHeader className="gap-2 px-6 pt-7 sm:px-8">
            <p className="text-sm font-medium text-primary">{text.secureAccess}</p>
            <CardTitle className="text-2xl">{text.title}</CardTitle>
            <CardDescription className="leading-relaxed">{text.subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5 px-6 pb-7 sm:px-8">
            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {text.identifier}
                <Input
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {text.password}
                <Input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <div className="flex items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 font-normal">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                  />
                  <span>{text.remember}</span>
                </label>
                <Link
                  href="/forgot-password"
                  className="font-medium text-primary underline-offset-4 hover:underline"
                >
                  {text.forgot}
                </Link>
              </div>
              <p className="-mt-2 text-xs text-muted-foreground">{text.rememberHint}</p>
              {error && (
                <p
                  role="alert"
                  className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              {mode === "http" && (
                <p
                  role="status"
                  className="rounded-md bg-warning-bg px-3 py-2 text-sm text-warning"
                >
                  {text.notConfigured}
                </p>
              )}
              <Button
                type="submit"
                className="mt-1 h-11 w-full"
                disabled={pending || mode === "http"}
              >
                {pending ? text.signingIn : text.signIn}
              </Button>
            </form>
            <DemoCredentials />
            <div className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-3 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <p>
                {text.noAccount}
                <br />
                <span>{text.privacyNotice}</span>
              </p>
            </div>
          </CardContent>
        </Card>
        <p className="mt-5 text-center text-xs text-muted-foreground">
          {translateUiCopy(language, "Al-Swais Specialist Hospital · Biomedical Engineering")}
        </p>
      </div>
    </main>
  );
}
