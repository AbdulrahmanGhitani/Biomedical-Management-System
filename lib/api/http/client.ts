import {
  ApiError,
  toApiFieldErrors,
  type ApiErrorCode,
  type ApiErrorOptions,
  type ApiEnvelope,
} from "../contracts";
import { apiBaseUrl, assertHttpApiConfigured } from "../mode";

export type HttpRequestOptions = Omit<RequestInit, "method" | "body"> & {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  idempotencyKey?: string;
  expectedRequestId?: string;
};

function requestId() {
  return (
    globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

function currentLanguage() {
  if (typeof document !== "undefined" && document.documentElement.lang)
    return document.documentElement.lang;
  return "en";
}

function readCsrfCookie() {
  if (typeof document === "undefined") return undefined;
  const cookie = document.cookie.split("; ").find((part) => part.startsWith("XSRF-TOKEN="));
  if (!cookie) return undefined;
  try {
    return decodeURIComponent(cookie.slice("XSRF-TOKEN=".length));
  } catch {
    return undefined;
  }
}

function codeForStatus(status: number): ApiErrorCode {
  if (status === 400) return "bad_request";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "validation";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server";
  return "unknown";
}

function messageKeyForCode(code: ApiErrorCode) {
  return `errors.${code === "unauthenticated" ? "sessionExpired" : code === "forbidden" ? "forbidden" : code === "not_found" ? "notFound" : code === "validation" ? "validation" : code === "conflict" ? "conflict" : code === "rate_limited" ? "rateLimited" : code === "network" ? "offline" : code === "timeout" ? "timeout" : code === "bad_request" ? "badRequest" : code === "server" ? "server" : code === "unexpected_response" ? "invalidResponse" : "unknown"}`;
}

function retryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function makeError(
  options: Omit<ApiErrorOptions, "messageKey"> & { messageKey?: string },
): ApiError {
  const code = options.code;
  return new ApiError({ ...options, messageKey: options.messageKey ?? messageKeyForCode(code) });
}

function errorFromPayload(status: number, payload: unknown, id: string, retryAfter: string | null) {
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const code = codeForStatus(status);
  const errors = code === "validation" ? toApiFieldErrors(record.errors) : {};
  return makeError({
    status,
    code,
    message: "The request could not be completed.",
    fieldErrors: errors,
    requestId: id,
    retryable: code === "server",
    retryAfterMs: code === "rate_limited" ? retryAfterMs(retryAfter) : undefined,
  });
}

function combineSignals(signal: AbortSignal | null | undefined, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    },
  };
}

export async function apiRequest<T>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<ApiEnvelope<T>> {
  assertHttpApiConfigured();
  const method = options.method ?? "GET";
  const id = options.expectedRequestId ?? requestId();
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.set("Accept-Language", currentLanguage());
  headers.set("X-Request-Id", id);
  if (options.body !== undefined && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  if (options.idempotencyKey) headers.set("Idempotency-Key", options.idempotencyKey);
  const csrf = readCsrfCookie();
  if (csrf && method !== "GET") headers.set("X-XSRF-TOKEN", csrf);

  const { signal, timedOut, cleanup } = combineSignals(options.signal, 15_000);
  const { body, ...init } = options;
  const requestInit: RequestInit = {
    ...init,
    method,
    headers,
    signal,
    credentials: "include",
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  };
  const url = `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const retries = method === "GET" ? 2 : 0;

  try {
    for (let attempt = 0; ; attempt++) {
      try {
        const response = await fetch(url, requestInit);
        const responseId = response.headers.get("X-Request-Id") ?? id;
        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          payload = undefined;
        }
        if (!response.ok) {
          const apiError = errorFromPayload(
            response.status,
            payload,
            responseId,
            response.headers.get("Retry-After"),
          );
          if (response.status === 401 && typeof window !== "undefined")
            window.dispatchEvent(new Event("app:session-expired"));
          if (response.status === 409 && typeof window !== "undefined")
            window.dispatchEvent(
              new CustomEvent("app:conflict", { detail: { requestId: responseId } }),
            );
          throw apiError;
        }
        if (!payload || typeof payload !== "object" || !("data" in payload)) {
          throw makeError({
            status: 502,
            code: "unexpected_response",
            message: "The server response did not match the expected format.",
            requestId: responseId,
          });
        }
        return payload as ApiEnvelope<T>;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (options.signal?.aborted) throw error;
        if (timedOut())
          throw makeError({
            status: 408,
            code: "timeout",
            message: "The request timed out.",
            requestId: id,
            retryable: false,
          });
        if (attempt < retries) {
          const exponential = 250 * 2 ** attempt;
          const jitter = Math.floor(Math.random() * 150);
          await new Promise((resolve) => setTimeout(resolve, exponential + jitter));
          continue;
        }
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        throw makeError({
          status: 0,
          code: "network",
          message: offline ? "The device is offline." : "The server could not be reached.",
          requestId: id,
          retryable: true,
        });
      }
    }
  } finally {
    cleanup();
  }
}
