"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useAuth } from "./auth-provider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAppLanguage } from "@/lib/api/hooks";

export function SessionExpiredDialog() {
  const { login } = useAuth();
  const { language } = useAppLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const text =
    language === "ar"
      ? {
          title: "انتهت جلستك",
          desc: "سجّل الدخول للمتابعة. ستبقى مدخلاتك غير المحفوظة محفوظة في هذه الصفحة.",
          email: "البريد الإلكتروني",
          password: "كلمة المرور",
          submit: "تسجيل الدخول والمتابعة",
          error: "تعذر تسجيل الدخول. تحقق من بياناتك وحاول مرة أخرى.",
        }
      : {
          title: "Your session expired",
          desc: "Sign in to continue. Unsaved form entries remain in this page while you reconnect.",
          email: "Email or username",
          password: "Password",
          submit: "Sign in and continue",
          error: "Unable to sign in. Check your details and try again.",
        };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await login({ identifier, password });
    } catch {
      setError(text.error);
    } finally {
      setPending(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="session-expired-title"
      aria-describedby="session-expired-description"
      onCancel={(event) => event.preventDefault()}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm"
    >
      <div
        className="mb-4 flex size-11 items-center justify-center rounded-full bg-warning-bg text-warning"
        aria-hidden="true"
      >
        !
      </div>
      <h2 id="session-expired-title" className="text-xl font-semibold">
        {text.title}
      </h2>
      <p id="session-expired-description" className="mt-2 text-sm text-muted-foreground">
        {text.desc}
      </p>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {text.email}
          <Input
            autoComplete="username"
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
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "…" : text.submit}
        </Button>
      </form>
    </dialog>
  );
}
