"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthAdapter } from "@/lib/auth";
import { authCopy } from "@/lib/auth/copy";
import { useAppLanguage } from "@/lib/api/hooks";

export default function ForgotPasswordPage() {
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const [identifier, setIdentifier] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [developmentToken, setDevelopmentToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = await getAuthAdapter().requestPasswordReset(identifier);
      setDevelopmentToken(result.developmentToken ?? "");
      setSubmitted(true);
    } catch {
      setError(text.notConfigured);
    } finally {
      setPending(false);
    }
  };
  return (
    <main
      dir={language === "ar" ? "rtl" : "ltr"}
      className="grid min-h-screen place-items-center bg-background px-4 py-10"
    >
      <div className="w-full max-w-[460px]">
        <Link
          href="/login"
          className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {text.backToLogin}
        </Link>
        <Card>
          <div className="h-1.5 bg-primary" />
          <CardHeader className="gap-3 pt-7">
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Activity />
            </div>
            <CardTitle className="text-2xl">{text.resetTitle}</CardTitle>
            <CardDescription>{text.resetDescription}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!submitted ? (
              <form onSubmit={submit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {text.identifier}
                  <Input
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={pending}>
                  {pending ? text.loading : text.sendReset}
                </Button>
              </form>
            ) : (
              <div
                role="status"
                className="rounded-lg border border-success/30 bg-success-bg p-4 text-sm text-success"
              >
                {text.genericReset}
              </div>
            )}
            {developmentToken && process.env.NODE_ENV !== "production" && (
              <div role="status" className="rounded-lg border border-warning/40 bg-warning-bg p-4">
                <p className="text-sm font-semibold text-warning">{text.tokenLabel}</p>
                <code className="mt-2 block break-all rounded bg-background p-2 text-xs">
                  {developmentToken}
                </code>
                <p className="mt-2 text-xs text-warning">{text.tokenHelp}</p>
                <Link
                  href="/reset-password"
                  className="mt-3 inline-block text-sm font-semibold text-warning underline"
                >
                  {text.resetPassword}
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
