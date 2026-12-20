"use client";

import { ErrorStatus } from "@/components/error-status";

export function RouteErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorStatus status={500} onRetry={reset} />;
}

export function RouteNotFoundBoundary() {
  return <ErrorStatus status={404} />;
}
