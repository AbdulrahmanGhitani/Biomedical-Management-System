"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthAdapter, getPasswordStrength, validatePassword } from "@/lib/auth";
import { authCopy } from "@/lib/auth/copy";
import { useAppLanguage } from "@/lib/api/hooks";

export default function ResetPasswordPage() {
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const strength = getPasswordStrength(password);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (password !== confirmation) return setError(text.mismatch);
    if (!validatePassword(password)) return setError(text.weak);
    setPending(true);
    try {
      await getAuthAdapter().confirmPasswordReset({ token, newPassword: password });
      setDone(true);
    } catch {
      setError(text.resetError);
    } finally {
      setPending(false);
    }
  };
  const strengthLabel =
    strength <= 2
      ? text.passwordWeak
      : strength === 3
        ? text.passwordFair
        : strength === 4
          ? text.passwordGood
          : text.passwordStrong;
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
              <LockKeyhole />
            </div>
            <CardTitle className="text-2xl">{text.resetTitle}</CardTitle>
            <CardDescription>{text.passwordPolicy}</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <div role="status" className="flex flex-col gap-4">
                <p className="rounded-lg bg-success-bg p-4 text-sm text-success">
                  {text.resetSuccess}
                </p>
                <Link href="/login">
                  <Button className="w-full">{text.signIn}</Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={submit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {text.tokenLabel}
                  <Input
                    autoComplete="one-time-code"
                    required
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {text.newPassword}
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={10}
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{text.strength}</span>
                  <span>{password ? strengthLabel : text.passwordWeak}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-[width] ${strength <= 2 ? "w-1/4 bg-destructive" : strength === 3 ? "w-1/2 bg-warning" : strength === 4 ? "w-3/4 bg-primary" : "w-full bg-success"}`}
                  />
                </div>
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {text.confirmPassword}
                  <Input
                    type="password"
                    autoComplete="new-password"
                    minLength={10}
                    required
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                  />
                </label>
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
                <Button type="submit" disabled={pending}>
                  {pending ? (
                    text.loading
                  ) : (
                    <>
                      <Check data-icon="inline-start" />
                      {text.resetPassword}
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
