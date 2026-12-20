"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { authCopy } from "@/lib/auth/copy";
import { useAppLanguage } from "@/lib/api/hooks";

export function ErrorStatus({
  status,
  onRetry,
}: {
  status: 401 | 403 | 404 | 500;
  onRetry?: () => void;
}) {
  const { language } = useAppLanguage();
  const text = authCopy(language);
  const title = status === 401 ? "401" : status === 403 ? "403" : status === 404 ? "404" : "500";
  const description =
    status === 401
      ? text.unauthorized
      : status === 403
        ? text.forbidden
        : status === 404
          ? text.notFound
          : text.unexpected;
  const primaryLabel = status === 401 ? text.signIn : text.home;
  const primaryHref = status === 401 ? "/login" : "/";
  return (
    <main
      dir={language === "ar" ? "rtl" : "ltr"}
      className="grid min-h-screen place-items-center bg-background p-6"
    >
      <section className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
        <p className="font-mono text-sm font-semibold tracking-widest text-primary">{title}</p>
        <h1 className="mt-3 text-2xl font-semibold">
          {status === 404
            ? text.notFound.split(".")[0]
            : status === 403
              ? text.forbidden
              : status === 401
                ? text.signIn
                : text.unexpected.split(".")[0]}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              {text.retry}
            </Button>
          )}
          <Link href={primaryHref}>
            <Button>{primaryLabel}</Button>
          </Link>
        </div>
      </section>
    </main>
  );
}
