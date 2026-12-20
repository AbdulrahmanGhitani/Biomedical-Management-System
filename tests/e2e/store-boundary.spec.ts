import { expect, test } from "@playwright/test";
import {
  assetsApi,
  dataStore,
  departmentsApi,
  getMockCurrentUser,
  workOrdersApi,
} from "../../lib/api/index";
import { getLogRuns, logRunsApi } from "../../lib/api/logs";
import { mockAuthAdapter } from "../../lib/auth/mock-adapter";
import { isInternalPath } from "../../lib/auth/service";
import { demoCredentialsPassword } from "../../lib/auth/demo-credentials";
import { createMemoryStore } from "../../lib/api/store";
import type { Asset, User, WorkOrder } from "../../lib/types";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, String(value));
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
  clear() {
    this.values.clear();
  }
}

const browserStorage = new MemoryStorage();
const admin: User = {
  id: "test-admin",
  name: "Test Admin",
  email: "admin@test.local",
  role: "admin",
  departmentIds: [],
  active: true,
};
const assetInput: Omit<Asset, "id"> = {
  assetTag: `QA-ASSET-${Date.now()}`,
  name: "Boundary test asset",
  nameAr: "جهاز اختبار",
  category: "Monitor",
  manufacturer: "Test",
  model: "QA-1",
  serialNumber: "QA-1",
  departmentId: "dept-icu",
  room: "QA room",
  riskClass: "low",
  lifecycleStatus: "received",
  operationalStatus: "available",
};
const workOrderInput: Omit<WorkOrder, "id"> = {
  number: `WO-QA-${Date.now()}`,
  title: "Boundary test work order",
  assetId: "asset-001",
  departmentId: "dept-icu",
  priority: "low",
  status: "submitted",
  dueDate: "2026-12-31",
  createdAt: "2026-11-29",
  source: "Service boundary test",
};

async function signIn(identifier: string) {
  return mockAuthAdapter.login({ identifier, password: demoCredentialsPassword });
}

test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { localStorage: browserStorage, addEventListener() {}, removeEventListener() {} },
  });
});

test.beforeEach(async () => {
  await mockAuthAdapter.logout();
});

test("service reads require a signed-in account and remain department-scoped", async () => {
  await expect(assetsApi.list()).rejects.toThrow("valid session");
  await signIn("icu.staff@bms.suez.local");
  expect(getMockCurrentUser()).toMatchObject({
    role: "department_user",
    departmentIds: ["dept-icu"],
  });
  const icuAssets = await assetsApi.list();
  expect(icuAssets.map((asset) => asset.id)).toEqual(["asset-001"]);
  await expect(assetsApi.get("asset-002")).resolves.toBeUndefined();
  await expect(departmentsApi.get("dept-er")).resolves.toBeUndefined();
  expect((await departmentsApi.list()).map((department) => department.id)).toEqual(["dept-icu"]);
});

test("department-head permissions come from the authenticated account", async () => {
  const departmentHead = await signIn("icu.head@bms.suez.local");
  expect(departmentHead.user).toMatchObject({
    role: "department_head",
    isHead: true,
    departmentIds: ["dept-icu"],
  });
  expect((await assetsApi.list()).map((asset) => asset.id)).toEqual(["asset-001"]);
});

test("read-only management can read but cannot mutate records", async () => {
  await signIn("management@bms.suez.local");
  expect((await assetsApi.list()).length).toBeGreaterThan(0);
  await expect(assetsApi.update("asset-001", { room: "Unauthorized room" })).rejects.toThrow(
    "Permission denied",
  );
  await expect(assetsApi.create(assetInput)).rejects.toThrow("Permission denied");
});

test("technicians cannot create work orders or update assets", async () => {
  await signIn("technician@bms.suez.local");
  await expect(workOrdersApi.create(workOrderInput)).rejects.toThrow("Permission denied");
  await expect(assetsApi.update("asset-001", { room: "Unauthorized room" })).rejects.toThrow(
    "Permission denied",
  );
});

test("service calls ignore a forged caller-selected actor", async () => {
  await signIn("management@bms.suez.local");
  const createWithForgedActor = assetsApi.create as unknown as (
    input: Omit<Asset, "id">,
    actor: User,
  ) => Promise<Asset>;
  await expect(createWithForgedActor(assetInput, admin)).rejects.toThrow("Permission denied");
  expect(getMockCurrentUser()?.role).toBe("management");
});

test("successful admin mutations are audited and duplicate natural keys are rejected", async () => {
  await signIn("admin@bms.suez.local");
  const created = await assetsApi.create(assetInput);
  await expect(assetsApi.create(assetInput)).rejects.toThrow("Duplicate assets record");
  const entry = dataStore.get().auditLogs.find((log) => log.recordId === created.id);
  expect(entry).toMatchObject({
    actor: "Demo Administrator",
    actorId: "demo-admin",
    actorRole: "admin",
    action: "create",
    entity: "assets",
  });
  expect(Number.isNaN(Date.parse(entry?.timestamp ?? ""))).toBe(false);
});

test("soft-deleted work orders stay available in the deleted filter without browser persistence", async () => {
  await signIn("admin@bms.suez.local");
  const created = await workOrdersApi.create(workOrderInput);
  await workOrdersApi.update(created.id, { status: "triaged" });
  expect(
    dataStore
      .get()
      .auditLogs.some((log) => log.recordId === created.id && log.action === "status_change"),
  ).toBe(true);
  expect((await workOrdersApi.remove(created.id)).success).toBe(true);
  expect(await workOrdersApi.get(created.id)).toBeUndefined();
  expect((await workOrdersApi.list()).some((order) => order.id === created.id)).toBe(false);
  const deleted = await workOrdersApi.list({ onlyDeleted: true });
  expect(deleted.some((order) => order.id === created.id)).toBe(true);

  const freshSessionStore = createMemoryStore(dataStore.getInitial());
  expect(
    freshSessionStore.get().workOrders.find((order) => order.id === created.id),
  ).toBeUndefined();
  expect(browserStorage.getItem("biomed-data")).toBeNull();
});

test("work orders accept a selected status and completed orders can be edited", async () => {
  await signIn("admin@bms.suez.local");
  const created = await workOrdersApi.create({
    ...workOrderInput,
    number: `WO-QA-${Date.now()}`,
    status: "completed",
  });
  expect(created.status).toBe("completed");
  expect(created.completedAt).toBeTruthy();

  const updated = await workOrdersApi.update(created.id, {
    title: "Updated completed work order",
    status: "reopened",
  });
  expect(updated).toMatchObject({ title: "Updated completed work order", status: "reopened" });
});

test("starting the same scheduled check twice is idempotent", async () => {
  await signIn("supervisor@bms.suez.local");
  const date = new Date().toISOString().slice(0, 10);
  const countBefore = getLogRuns().filter(
    (run) => run.subjectId === "amb-04" && run.scheduledDate === date,
  ).length;
  const first = await logRunsApi.start("amb-04");
  const second = await logRunsApi.start("amb-04");
  expect(second.id).toBe(first.id);
  expect(
    getLogRuns().filter((run) => run.subjectId === "amb-04" && run.scheduledDate === date),
  ).toHaveLength(countBefore + 1);
  expect(browserStorage.getItem("biomed-logs")).toBeNull();
});

test("business state uses an in-memory store and never writes a business storage key", () => {
  const seed = { entries: ["safe-default"] };
  const store = createMemoryStore(seed);
  store.set({ entries: ["changed"] });
  expect(store.get()).toEqual({ entries: ["changed"] });
  expect(browserStorage.getItem("malformed-test-store")).toBeNull();
});

test("mock sessions expose only the minimal identity fields", async () => {
  const context = await signIn("admin@bms.suez.local");
  expect(Object.keys(context.session).sort()).toEqual([
    "departmentIds",
    "expiresAt",
    "role",
    "sessionId",
    "userId",
  ]);
  expect(context).not.toHaveProperty("password");
  expect(context).not.toHaveProperty("passwordHash");
  expect((await mockAuthAdapter.listSessions?.())?.some((session) => session.current)).toBe(true);
});

test("admin account operations omit password hashes and prevent self-deactivation", async () => {
  await signIn("admin@bms.suez.local");
  const users = await mockAuthAdapter.listUsers?.();
  expect(users?.length).toBeGreaterThan(0);
  expect(users?.[0]).not.toHaveProperty("passwordHash");
  await expect(mockAuthAdapter.updateUser?.("demo-admin", { active: false })).rejects.toThrow(
    "permission-denied",
  );
  const email = `qa-${Date.now()}@bms.suez.local`;
  const created = await mockAuthAdapter.createUser?.(
    { name: "QA Temporary User", email, role: "technician", departmentIds: [] },
    demoCredentialsPassword,
  );
  expect(created).toMatchObject({ email, role: "technician", active: true });
  expect(created).not.toHaveProperty("passwordHash");
  expect(
    (await mockAuthAdapter.listUsers?.())?.find((user) => user.email === email)
      ?.forcePasswordChange,
  ).toBe(true);
});

test("failed sign-in attempts lock accounts and Admin can unlock them", async () => {
  const identifier = "er.staff@bms.suez.local";
  const invalidPassword = crypto.randomUUID();
  for (let attempt = 0; attempt < 5; attempt++)
    await expect(mockAuthAdapter.login({ identifier, password: invalidPassword })).rejects.toThrow(
      "incorrect",
    );
  await signIn("admin@bms.suez.local");
  const lockedUser = (await mockAuthAdapter.listUsers?.())?.find(
    (user) => user.email === identifier,
  );
  expect(lockedUser?.lockedUntil).toBeTruthy();
  await mockAuthAdapter.unlockUser?.("user-er-staff");
  expect(
    (await mockAuthAdapter.listUsers?.())?.find((user) => user.email === identifier)?.lockedUntil,
  ).toBeUndefined();
});

test("password reset tokens are single-use and do not require an active session", async () => {
  const request = await mockAuthAdapter.requestPasswordReset("technician@bms.suez.local");
  expect(request.accepted).toBe(true);
  expect(request.developmentToken).toBeTruthy();
  await mockAuthAdapter.confirmPasswordReset({
    token: request.developmentToken!,
    newPassword: demoCredentialsPassword,
  });
  await expect(
    mockAuthAdapter.confirmPasswordReset({
      token: request.developmentToken!,
      newPassword: demoCredentialsPassword,
    }),
  ).rejects.toThrow("invalid-reset-token");
});

test("internal redirects reject external destinations and sensitive query parameters", () => {
  expect(isInternalPath("/settings?tab=users")).toBe(true);
  expect(isInternalPath("//example.com/settings")).toBe(false);
  expect(isInternalPath("/settings?sessionId=private")).toBe(false);
  expect(isInternalPath("/reset-password?token=private")).toBe(false);
});

test("demo role simulation requires both switches and restores the administrator", async () => {
  const previousDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE;
  const previousShowCredentials = process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS;
  try {
    process.env.NEXT_PUBLIC_DEMO_MODE = "true";
    delete process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS;
    await signIn("admin@bms.suez.local");
    await expect(mockAuthAdapter.impersonateRole!("technician")).rejects.toThrow(
      "permission-denied",
    );

    process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS = "true";
    const simulated = await mockAuthAdapter.impersonateRole!("technician");
    expect(simulated).toMatchObject({ isImpersonating: true, user: { role: "technician" } });
    await expect(mockAuthAdapter.impersonateRole!("engineer")).rejects.toThrow("permission-denied");

    const restored = await mockAuthAdapter.stopImpersonating!();
    expect(restored).toMatchObject({ isImpersonating: false, user: { role: "admin" } });
  } finally {
    if (previousDemoMode === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
    else process.env.NEXT_PUBLIC_DEMO_MODE = previousDemoMode;
    if (previousShowCredentials === undefined) delete process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS;
    else process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS = previousShowCredentials;
    await mockAuthAdapter.logout();
  }
});
