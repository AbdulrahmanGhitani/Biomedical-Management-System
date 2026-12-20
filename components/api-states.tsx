"use client";

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, LoaderCircle, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createTranslator, translateUiCopy } from "@/lib/i18n";
import { useAppLanguage } from "@/lib/api/hooks";

type StateCopy = { title: string; description?: string; className?: string };

export function PageLoading({
  label = "Loading",
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  const { language } = useAppLanguage();
  const titleSource = label.replace(/^loading\s+/i, "").replace(/\.\.\.$/, "");
  const title = translateUiCopy(
    language,
    titleSource.charAt(0).toUpperCase() + titleSource.slice(1),
  );
  return (
    <section
      aria-label={translateUiCopy(language, label)}
      aria-busy="true"
      className={compact ? "flex flex-col gap-3" : "mx-auto flex w-full max-w-7xl flex-col gap-6"}
    >
      <div
        role="status"
        className={compact ? "flex items-center gap-3 text-sm text-muted-foreground" : "sr-only"}
      >
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        <span>{translateUiCopy(language, label)}</span>
      </div>
      {compact ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <div className="h-8 w-2/5 animate-pulse rounded bg-muted" />
          <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-20 animate-pulse rounded-md bg-muted" />
            <div className="h-20 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
      ) : (
        <>
          <header className="flex min-h-16 items-center justify-between gap-4">
            <h1 className="text-balance text-3xl font-semibold">{title}</h1>
            <div
              aria-hidden="true"
              className="h-10 w-36 shrink-0 animate-pulse rounded-md bg-primary/15"
            />
          </header>
          <div className="overflow-hidden rounded-xl border bg-card" aria-hidden="true">
            <div className="h-12 border-b bg-muted/40" />
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex h-14 items-center gap-4 border-b px-4 last:border-0">
                <div className="size-4 shrink-0 animate-pulse rounded bg-muted" />
                <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
                <div className="hidden h-4 w-32 animate-pulse rounded bg-muted sm:block" />
                <div className="h-4 w-20 animate-pulse rounded bg-muted" />
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function EmptyState({ title, description, className }: StateCopy) {
  return (
    <section
      className={`flex flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-card px-6 py-10 text-center ${className ?? ""}`}
    >
      <CheckCircle2 aria-hidden="true" className="size-5 text-muted-foreground" />
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      {description ? (
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
    </section>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  className,
  requestId,
}: StateCopy & { onRetry?: () => void; requestId?: string }) {
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  return (
    <section
      role="alert"
      className={`flex flex-col items-start gap-3 rounded-md border border-destructive/30 bg-card p-4 text-card-foreground ${className ?? ""}`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <AlertTriangle aria-hidden="true" className="size-4 text-destructive" />
        {title}
      </div>
      {description ? (
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
      {requestId ? (
        <p className="text-xs text-muted-foreground">
          {t("apiRequestId")}: <code>{requestId}</code>
        </p>
      ) : null}
      {onRetry ? (
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t("apiRetry")}
        </Button>
      ) : null}
    </section>
  );
}

export function InlineError({ message, className }: { message: string; className?: string }) {
  return (
    <p role="alert" className={`text-sm leading-relaxed text-destructive ${className ?? ""}`}>
      {message}
    </p>
  );
}

export function OfflineBanner({
  message,
  onDismiss,
}: {
  message?: string;
  onDismiss?: () => void;
}) {
  const { language } = useAppLanguage();
  const t = createTranslator(language);
  return (
    <aside
      role="status"
      className="flex items-center justify-between gap-3 border-b bg-muted px-4 py-3 text-sm text-foreground"
    >
      <span className="flex items-center gap-2">
        <WifiOff aria-hidden="true" className="size-4" />
        {message ?? t("offlineNotice")}
      </span>
      {onDismiss ? (
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
          {t("offlineDismiss")}
        </Button>
      ) : null}
    </aside>
  );
}

export function ConflictDialog({
  title,
  description,
  children,
}: StateCopy & { children?: ReactNode }) {
  return (
    <dialog
      open
      aria-labelledby="conflict-dialog-title"
      aria-describedby={description ? "conflict-dialog-description" : undefined}
      className="flex flex-col gap-3 rounded-md border bg-card p-4 text-card-foreground"
    >
      <h2 id="conflict-dialog-title" className="font-semibold">
        {title}
      </h2>
      {description ? (
        <p
          id="conflict-dialog-description"
          className="text-sm leading-relaxed text-muted-foreground"
        >
          {description}
        </p>
      ) : null}
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </dialog>
  );
}
