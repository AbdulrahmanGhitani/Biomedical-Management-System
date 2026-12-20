export type ApiMode = "mock" | "http";

function readMode(value: string | undefined): ApiMode {
  return value === "http" ? "http" : "mock";
}

export const apiMode = readMode(process.env.NEXT_PUBLIC_API_MODE);
export const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, "") ?? "";
export const mockLatencyMs = Math.min(
  600,
  Math.max(100, Number(process.env.NEXT_PUBLIC_MOCK_LATENCY_MS) || 200),
);
export const mockFailureRate = Math.min(
  1,
  Math.max(0, Number(process.env.NEXT_PUBLIC_MOCK_FAILURE_RATE) || 0),
);

export function assertHttpApiConfigured() {
  if (apiMode !== "http") return;
  try {
    const url = new URL(apiBaseUrl);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Invalid API protocol");
  } catch {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL must be a valid HTTP(S) URL when NEXT_PUBLIC_API_MODE=http.",
    );
  }
}
