import type { AppData } from "../types";

export type MemoryStore<T> = {
  get: () => T;
  getInitial: () => T;
  set: (value: T) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createMemoryStore<T>(initialValue: T): MemoryStore<T> {
  let value = initialValue;
  const listeners = new Set<() => void>();

  return {
    get: () => value,
    getInitial: () => initialValue,
    set(next) {
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function isEntityArray(value: unknown): value is Array<{ id: string }> {
  return (
    Array.isArray(value) &&
    value.every((item) =>
      Boolean(
        item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
      ),
    )
  );
}

export function isAppData(value: unknown): value is AppData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  const collections = [
    "departments",
    "assets",
    "assetMovements",
    "workOrders",
    "ambulances",
    "cylinders",
    "cylinderEvents",
    "vendors",
    "contracts",
    "parts",
    "stockMovements",
    "purchaseRequests",
    "notifications",
    "users",
    "auditLogs",
    "maintenancePlans",
    "maintenanceOccurrences",
    "calibrationRecords",
  ];
  if (!collections.every((key) => isEntityArray(data[key]))) return false;
  const users = data.users as Array<Record<string, unknown>>;
  const auditLogs = data.auditLogs as Array<Record<string, unknown>>;
  const validRoles = [
    "admin",
    "supervisor",
    "engineer",
    "technician",
    "department_user",
    "department_head",
    "ambulance",
    "storekeeper",
    "management",
  ];
  return (
    users.every(
      (user) =>
        typeof user.role === "string" &&
        validRoles.includes(user.role) &&
        Array.isArray(user.departmentIds) &&
        typeof user.active === "boolean",
    ) &&
    auditLogs.every(
      (entry) =>
        typeof entry.actor === "string" &&
        typeof entry.action === "string" &&
        typeof entry.entity === "string" &&
        typeof entry.timestamp === "string",
    )
  );
}
