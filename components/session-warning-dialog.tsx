"use client";

import { useEffect, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";
import { useAppLanguage } from "@/lib/api/hooks";

export function SessionWarningDialog() {
  const { keepAlive, logout } = useAuth();
  const { language } = useAppLanguage();
  const [pending, setPending] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  const text =
    language === "ar"
      ? {
          title: "ستنتهي جلستك قريباً",
          description: "سيتم تسجيل خروجك بسبب عدم النشاط خلال دقيقة واحدة. هل تريد المتابعة؟",
          stay: "متابعة الجلسة",
          signOut: "تسجيل الخروج",
        }
      : {
          title: "Your session is about to expire",
          description:
            "You will be signed out for inactivity in one minute. Would you like to continue?",
          stay: "Keep me signed in",
          signOut: "Sign out",
        };

  const continueSession = async () => {
    setPending(true);
    try {
      await keepAlive();
    } finally {
      setPending(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="session-warning-title"
      aria-describedby="session-warning-description"
      onCancel={(event) => event.preventDefault()}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-sm"
    >
      <div className="mb-4 grid size-11 place-items-center rounded-full bg-warning-bg text-warning">
        <Clock3 aria-hidden="true" />
      </div>
      <h2 id="session-warning-title" className="text-xl font-semibold">
        {text.title}
      </h2>
      <p id="session-warning-description" className="mt-2 text-sm text-muted-foreground">
        {text.description}
      </p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={() => void logout()}>
          {text.signOut}
        </Button>
        <Button onClick={() => void continueSession()} disabled={pending}>
          {pending ? "…" : text.stay}
        </Button>
      </div>
    </dialog>
  );
}
