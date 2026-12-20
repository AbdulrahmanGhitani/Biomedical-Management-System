import {
  ApiError,
  type ApiEnvelope,
  type ApiListQuery,
  type ApiPageMeta,
  type ApiResourceService,
} from "./contracts";
import { mockFailureRate, mockLatencyMs } from "./mode";

type LegacyResource<T extends { id: string }> = {
  list(options?: { includeDeleted?: boolean; onlyDeleted?: boolean }): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  create(input: Omit<T, "id">): Promise<T>;
  update(id: string, input: Partial<Omit<T, "id">>): Promise<T | undefined>;
  remove(id: string): Promise<{ success: boolean }>;
};

const sleep = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function compareValues(left: unknown, right: unknown) {
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left ?? "").localeCompare(String(right ?? ""), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function matches<T extends { id: string }>(item: T, query: ApiListQuery) {
  const record = item as Record<string, unknown>;
  if (query.search) {
    const search = query.search.trim().toLocaleLowerCase();
    if (
      !Object.values(record).some(
        (value) => typeof value === "string" && value.toLocaleLowerCase().includes(search),
      )
    )
      return false;
  }
  return Object.entries(query.filters ?? {}).every(([field, filter]) => {
    if (field === "lowStock") {
      const lowStock =
        typeof record.quantity === "number" &&
        typeof record.reserved === "number" &&
        typeof record.minimum === "number" &&
        record.quantity - record.reserved <= record.minimum;
      return lowStock === (filter === true || filter === "true");
    }
    const value = record[field];
    return Array.isArray(filter)
      ? filter.includes(value as never)
      : String(value ?? "") === String(filter ?? "");
  });
}

function pageMeta(total: number, page: number, perPage: number): ApiPageMeta {
  return { page, perPage, total, lastPage: Math.max(1, Math.ceil(total / perPage)) };
}

export function createMockDriver<T extends { id: string }>(
  resource: LegacyResource<T>,
  options: {
    latencyMs?: number;
    failureRate?: number;
    validateCreate?: (input: Omit<T, "id">) => Record<string, string | string[]> | undefined;
    validateUpdate?: (
      id: string,
      input: Partial<Omit<T, "id">>,
    ) => Record<string, string | string[]> | undefined;
  } = {},
): ApiResourceService<T> {
  const latency = options.latencyMs ?? mockLatencyMs;
  const failureRate = options.failureRate ?? mockFailureRate;
  const before = async (signal?: AbortSignal) => {
    await sleep(latency);
    if (signal?.aborted) throw signal.reason ?? new DOMException("Request cancelled", "AbortError");
    if (Math.random() < failureRate)
      throw new ApiError({
        status: 503,
        code: "server",
        messageKey: "errors.server",
        message: "The service is temporarily unavailable.",
        retryable: true,
      });
  };
  const wrap = async <R>(signal: AbortSignal | undefined, run: () => Promise<R>): Promise<R> => {
    await before(signal);
    return run();
  };
  return {
    async list(query = {}, requestOptions = {}) {
      return wrap(requestOptions.signal, async () => {
        const page = Math.max(1, Math.floor(query.page ?? 1));
        const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 25)));
        let records = (await resource.list()).filter((item) => matches(item, query));
        if (query.sortBy) {
          const direction = query.sortDirection === "desc" ? -1 : 1;
          records = [...records].sort(
            (a, b) =>
              direction *
              compareValues(
                (a as Record<string, unknown>)[query.sortBy!],
                (b as Record<string, unknown>)[query.sortBy!],
              ),
          );
        }
        const meta = pageMeta(records.length, page, perPage);
        return { data: records.slice((page - 1) * perPage, page * perPage), meta };
      });
    },
    async get(id, requestOptions = {}) {
      return wrap(requestOptions.signal, async () => ({ data: (await resource.get(id)) ?? null }));
    },
    async create(input, requestOptions = {}) {
      return wrap(requestOptions.signal, async () => {
        const errors = options.validateCreate?.(input);
        if (errors && Object.keys(errors).length > 0) throw validationError(errors);
        return { data: await resource.create(input) };
      });
    },
    async update(id, input, requestOptions = {}) {
      return wrap(requestOptions.signal, async () => {
        const errors = options.validateUpdate?.(id, input);
        if (errors && Object.keys(errors).length > 0) throw validationError(errors);
        const result = await resource.update(id, input);
        if (!result)
          throw new ApiError({
            status: 404,
            code: "not_found",
            messageKey: "errors.notFound",
            message: "The requested record was not found.",
          });
        return { data: result };
      });
    },
    async remove(id, requestOptions = {}) {
      return wrap(requestOptions.signal, async () => ({ data: await resource.remove(id) }));
    },
  };
}

export function validationError(
  fieldErrors: Record<string, string | string[]>,
  requestId?: string,
) {
  return new ApiError({
    status: 422,
    code: "validation",
    messageKey: "errors.validation",
    message: "The submitted data is invalid.",
    fieldErrors: Object.fromEntries(
      Object.entries(fieldErrors).map(([field, value]) => [
        field,
        Array.isArray(value) ? value : [value],
      ]),
    ),
    requestId,
  });
}
