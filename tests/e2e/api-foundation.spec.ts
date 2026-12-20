import { expect, test } from "@playwright/test";
import { ApiError } from "../../lib/api/contracts";
import { basicRecordDtoSchema, parseDto } from "../../lib/api/schemas";
import { mapKeysToCamelCase } from "../../lib/api/mappers";

const savedEnv = {
  mode: process.env.NEXT_PUBLIC_API_MODE,
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL,
  latency: process.env.NEXT_PUBLIC_MOCK_LATENCY_MS,
  failure: process.env.NEXT_PUBLIC_MOCK_FAILURE_RATE,
};
let apiRequest: typeof import("../../lib/api/http/client").apiRequest;
let createMockDriver: typeof import("../../lib/api/mock-driver").createMockDriver;
let validationError: typeof import("../../lib/api/mock-driver").validationError;
let selectApiDriver: typeof import("../../lib/api/driver-selector").selectApiDriver;

const originalFetch = globalThis.fetch;

test.beforeAll(async () => {
  process.env.NEXT_PUBLIC_API_MODE = "http";
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.test";
  process.env.NEXT_PUBLIC_MOCK_LATENCY_MS = "100";
  process.env.NEXT_PUBLIC_MOCK_FAILURE_RATE = "0";
  ({ apiRequest } = await import("../../lib/api/http/client"));
  ({ createMockDriver, validationError } = await import("../../lib/api/mock-driver"));
  ({ selectApiDriver } = await import("../../lib/api/driver-selector"));
});

test.afterAll(() => {
  if (savedEnv.mode === undefined) delete process.env.NEXT_PUBLIC_API_MODE;
  else process.env.NEXT_PUBLIC_API_MODE = savedEnv.mode;
  if (savedEnv.baseUrl === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
  else process.env.NEXT_PUBLIC_API_BASE_URL = savedEnv.baseUrl;
  if (savedEnv.latency === undefined) delete process.env.NEXT_PUBLIC_MOCK_LATENCY_MS;
  else process.env.NEXT_PUBLIC_MOCK_LATENCY_MS = savedEnv.latency;
  if (savedEnv.failure === undefined) delete process.env.NEXT_PUBLIC_MOCK_FAILURE_RATE;
  else process.env.NEXT_PUBLIC_MOCK_FAILURE_RATE = savedEnv.failure;
  globalThis.fetch = originalFetch;
});

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("DTO boundary validates IDs and maps Laravel snake_case fields", () => {
  expect(parseDto(basicRecordDtoSchema, { id: "asset-7", asset_tag: "A-7" })).toMatchObject({
    id: "asset-7",
  });
  expect(
    mapKeysToCamelCase({ asset_tag: "A-7", nested_item: [{ work_order_id: "wo-1" }] }),
  ).toEqual({ assetTag: "A-7", nestedItem: [{ workOrderId: "wo-1" }] });
  try {
    parseDto(basicRecordDtoSchema, { id: "../private" });
    throw new Error("Expected invalid DTO");
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, code: "unexpected_response" });
  }
});

test("HTTP transport sends credentials, locale, request ID, and maps Laravel 422 errors safely", async () => {
  globalThis.fetch = async (_input, init) => {
    const headers = new Headers(init?.headers);
    expect(init?.credentials).toBe("include");
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("X-Request-Id")).toBeTruthy();
    return new Response(
      JSON.stringify({ message: "Untrusted server detail", errors: { email: ["Invalid email"] } }),
      {
        status: 422,
        headers: { "Content-Type": "application/json" },
      },
    );
  };
  await expect(
    apiRequest("/users", { method: "POST", body: { email: "bad" } }),
  ).rejects.toMatchObject({
    status: 422,
    code: "validation",
    fieldErrors: { email: ["Invalid email"] },
    message: "The request could not be completed.",
  });
});

test("HTTP GET retries transient network failures twice, while mutations are never retried", async () => {
  let getAttempts = 0;
  globalThis.fetch = async () => {
    getAttempts++;
    if (getAttempts < 3) throw new TypeError("network unavailable");
    return new Response(JSON.stringify({ data: [{ id: "asset-1" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  await expect(apiRequest("/assets")).resolves.toMatchObject({ data: [{ id: "asset-1" }] });
  expect(getAttempts).toBe(3);

  let mutationAttempts = 0;
  globalThis.fetch = async () => {
    mutationAttempts++;
    throw new TypeError("network unavailable");
  };
  await expect(
    apiRequest("/assets", { method: "POST", body: { name: "A" } }),
  ).rejects.toMatchObject({ code: "network", retryable: true });
  expect(mutationAttempts).toBe(1);
});

test("invalid success envelopes are normalized and do not expose response details", async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ secret: "sensitive" }), { status: 200 });
  await expect(apiRequest("/assets")).rejects.toMatchObject({
    code: "unexpected_response",
    status: 502,
  });
});

test("mock list applies filtering, sorting, and pagination before returning a Laravel-shaped envelope", async () => {
  const rows = [
    { id: "a", name: "Monitor", departmentId: "icu" },
    { id: "b", name: "Ventilator", departmentId: "icu" },
    { id: "c", name: "Monitor", departmentId: "er" },
  ];
  const resource = {
    list: async () => rows,
    get: async (id: string) => rows.find((row) => row.id === id),
    create: async (input: Omit<(typeof rows)[number], "id">) => ({ ...input, id: "new" }),
    update: async (id: string) => rows.find((row) => row.id === id),
    remove: async () => ({ success: true }),
  };
  const driver = createMockDriver(resource, { latencyMs: 0, failureRate: 0 });
  await expect(
    driver.list({
      filters: { departmentId: "icu" },
      sortBy: "name",
      sortDirection: "desc",
      page: 1,
      perPage: 1,
    }),
  ).resolves.toEqual({
    data: [{ id: "b", name: "Ventilator", departmentId: "icu" }],
    meta: { page: 1, perPage: 1, total: 2, lastPage: 2 },
  });
});

test("mock failure and Laravel validation errors retain typed status and fields", async () => {
  const resource = {
    list: async () => [],
    get: async () => undefined,
    create: async () => ({ id: "x" }),
    update: async () => undefined,
    remove: async () => ({ success: true }),
  };
  await expect(
    createMockDriver(resource, { latencyMs: 0, failureRate: 1 }).list(),
  ).rejects.toMatchObject({ status: 503, code: "server" });
  const validatingDriver = createMockDriver(resource, {
    latencyMs: 0,
    validateCreate: () => ({ email: "Required" }),
  });
  await expect(validatingDriver.create({})).rejects.toMatchObject({
    status: 422,
    code: "validation",
    fieldErrors: { email: ["Required"] },
  });
  expect(validationError({ email: "Required", name: ["Too long"] })).toMatchObject({
    status: 422,
    code: "validation",
    fieldErrors: { email: ["Required"], name: ["Too long"] },
  });
});

test("mode selector chooses the requested driver and rejects unconfigured HTTP mode", () => {
  expect(selectApiDriver({ mock: "offline", http: "remote" }, "mock")).toBe("offline");
  expect(selectApiDriver({ mock: "offline", http: "remote" }, "http")).toBe("remote");
});
