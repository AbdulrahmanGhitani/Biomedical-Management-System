"use client";

import { ErrorStatus } from "@/components/error-status";

export default function ApplicationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorStatus status={500} onRetry={reset} />;
}
