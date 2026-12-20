import type { z } from "zod";
import { ApiError } from "./contracts";

export function mapKeysToCamelCase(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(mapKeysToCamelCase);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      mapKeysToCamelCase(nested),
    ]),
  );
}

export function mapIsoDates<T extends Record<string, unknown>>(
  value: T,
  fields: readonly (keyof T)[],
): T {
  const mapped = { ...value };
  for (const field of fields) {
    const item = mapped[field];
    if (
      typeof item === "string" &&
      /^\d{4}-\d{2}-\d{2}T/.test(item) &&
      !Number.isNaN(Date.parse(item))
    ) {
      mapped[field] = new Date(item) as T[keyof T];
    }
  }
  return mapped;
}

export function parseAndMapDto<T>(schema: z.ZodType<T>, payload: unknown, requestId?: string): T {
  const result = schema.safeParse(mapKeysToCamelCase(payload));
  if (result.success) return result.data;
  throw new ApiError({
    status: 502,
    code: "unexpected_response",
    messageKey: "errors.invalidResponse",
    message: "The server response did not match the expected format.",
    requestId,
  });
}
