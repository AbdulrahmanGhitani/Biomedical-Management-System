"use client";

import { ErrorStatus } from "@/components/error-status";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <ErrorStatus status={500} onRetry={reset} />
      </body>
    </html>
  );
}
