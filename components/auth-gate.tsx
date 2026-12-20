"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";
import { SessionExpiredDialog } from "./session-expired-dialog";
import { SessionWarningDialog } from "./session-warning-dialog";
import { AppShell } from "@/components/app-shell";

const publicRoutes = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/401",
  "/403",
  "/404",
  "/500",
];

export function AuthGate({ children }: { children: ReactNode }) {
  const { context, status, expired, warning } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = publicRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  useEffect(() => {
    if (status === "unauthenticated" && !isPublic && !expired) {
      const returnTo = `${pathname || "/"}${window.location.search}`;
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [status, isPublic, expired, pathname, router]);

  useEffect(() => {
    if (context?.requiresPasswordChange && pathname !== "/change-password")
      router.replace("/change-password");
  }, [context?.requiresPasswordChange, pathname, router]);

  if (isPublic) return <>{children}</>;
  if (status === "loading" && !context)
    return (
      <div
        className="grid min-h-screen place-items-center bg-background"
        role="status"
        aria-label="Loading session"
      >
        <span className="size-8 animate-spin rounded-full border-2 border-primary border-e-transparent" />
      </div>
    );
  if (context?.requiresPasswordChange && pathname !== "/change-password") return null;
  if (!context)
    return (
      <div aria-hidden="true" inert className="invisible h-0 overflow-hidden">
        {children}
      </div>
    );

  return (
    <AppShell>
      {children}
      {expired && <SessionExpiredDialog />}
      {warning && <SessionWarningDialog />}
    </AppShell>
  );
}
