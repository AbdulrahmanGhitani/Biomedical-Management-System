"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/auth-provider";
import { authCopy } from "@/lib/auth/copy";
import { getRoleHome } from "@/lib/auth/service";
import { getPasswordStrength, validatePassword } from "@/lib/auth";
import { useAppLanguage } from "@/lib/api/hooks";

export default function ChangePasswordPage() {
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const { context, changePassword } = useAuth();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const strength = getPasswordStrength(password);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (password !== confirmation) return setError(text.mismatch);
    if (!validatePassword(password)) return setError(text.weak);
    setPending(true);
    try {
      await changePassword({ currentPassword, newPassword: password });
      setDone(true);
      window.setTimeout(
        () =>
          router.replace(
            context ? getRoleHome(context.user.role, context.user.departmentIds) : "/login",
          ),
        800,
      );
    } catch {
      setError(text.weak);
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
        <Card>
          <div className="h-1.5 bg-primary" />
          <CardHeader className="gap-3 pt-7">
            <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <LockKeyhole />
            </div>
            <CardTitle className="text-2xl">{text.changeTitle}</CardTitle>
            <CardDescription>{text.changeDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <p role="status" className="rounded-lg bg-success-bg p-4 text-sm text-success">
                {text.passwordChanged}
              </p>
            ) : (
              <form onSubmit={submit} className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5 text-sm font-medium">
                  {text.currentPassword}
                  <Input
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(event) => setCurrentPassword(event.target.value)}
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
                  <span>
                    {strength <= 2
                      ? text.passwordWeak
                      : strength === 3
                        ? text.passwordFair
                        : strength === 4
                          ? text.passwordGood
                          : text.passwordStrong}
                  </span>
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
                <p className="text-xs text-muted-foreground">{text.passwordPolicy}</p>
                <Button type="submit" disabled={pending}>
                  {pending ? (
                    text.loading
                  ) : (
                    <>
                      <Check data-icon="inline-start" />
                      {text.updatePassword}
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
