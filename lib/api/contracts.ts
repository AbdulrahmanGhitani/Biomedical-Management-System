import { z } from "zod";
import { apiContractSource } from "./contract-source";
import type { ApiModuleName } from "./contract-source";

export { apiContractSource };
export { apiEndpointBasePath, apiEndpointPath } from "./contract-source";
export type { ApiEndpointDefinition, ApiEndpointId, ApiModuleName } from "./contract-source";
export const apiModuleNames = Object.keys(apiContractSource.modules) as ApiModuleName[];
export type ApiSortDirection = "asc" | "desc";
export type ApiFilterValue = string | number | boolean | null;
export type ApiFilters = Readonly<Record<string, ApiFilterValue | readonly ApiFilterValue[]>>;
export type ApiListQuery = Readonly<{
  page?: number;
  perPage?: number;
  search?: string;
  sortBy?: string;
  sortDirection?: ApiSortDirection;
  filters?: ApiFilters;
}>;
export type ApiPageMeta = Readonly<{
  page: number;
  perPage: number;
  total: number;
  lastPage: number;
}>;
export type ApiEnvelope<T> = Readonly<{ data: T; meta?: ApiPageMeta }>;
export type ApiFieldErrors = Readonly<Record<string, readonly string[]>>;

export type ApiErrorCode =
  | "network"
  | "timeout"
  | "bad_request"
  | "unauthenticated"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "rate_limited"
  | "server"
  | "unexpected_response"
  | "unknown";

export type ApiErrorOptions = Readonly<{
  status: number;
  code: ApiErrorCode;
  messageKey: string;
  message: string;
  fieldErrors?: ApiFieldErrors;
  requestId?: string;
  retryable?: boolean;
  retryAfterMs?: number;
}>;

export class ApiError extends Error implements ApiErrorOptions {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly messageKey: string;
  readonly fieldErrors: ApiFieldErrors;
  readonly requestId?: string;
  readonly retryable: boolean;
  readonly retryAfterMs?: number;

  constructor(options: ApiErrorOptions) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.messageKey = options.messageKey;
    this.fieldErrors = options.fieldErrors ?? {};
    this.requestId = options.requestId;
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export const apiPageMetaSchema = z.object({
  page: z.number().int().positive(),
  perPage: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  lastPage: z.number().int().positive(),
});

export const apiErrorEnvelopeSchema = z.object({
  message: z.string().optional(),
  errors: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
  code: z.string().optional(),
});

export function apiEnvelopeSchema<T extends z.ZodType>(dataSchema: T) {
  return z.object({ data: dataSchema, meta: apiPageMetaSchema.optional() });
}

export type ApiResourceService<
  T extends { id: string },
  TCreate = Omit<T, "id">,
  TUpdate = Partial<TCreate>,
> = Readonly<{
  list(query?: ApiListQuery, options?: { signal?: AbortSignal }): Promise<ApiEnvelope<T[]>>;
  get(id: string, options?: { signal?: AbortSignal }): Promise<ApiEnvelope<T | null>>;
  create(
    input: TCreate,
    options?: { signal?: AbortSignal; idempotencyKey?: string },
  ): Promise<ApiEnvelope<T>>;
  update(
    id: string,
    input: TUpdate,
    options?: { signal?: AbortSignal; version?: string | number },
  ): Promise<ApiEnvelope<T>>;
  remove(
    id: string,
    options?: { signal?: AbortSignal; version?: string | number },
  ): Promise<ApiEnvelope<{ success: boolean }>>;
}>;

export function toApiFieldErrors(value: unknown): ApiFieldErrors {
  const parsed = z.record(z.string(), z.union([z.string(), z.array(z.string())])).safeParse(value);
  if (!parsed.success) return {};
  return Object.fromEntries(
    Object.entries(parsed.data).map(([field, messages]) => [
      field,
      Array.isArray(messages) ? messages : [messages],
    ]),
  );
}
