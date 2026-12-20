import type { ApiListQuery, ApiModuleName } from "./contracts";

const modules: readonly ApiModuleName[] = [
  "assets",
  "workOrders",
  "requests",
  "departments",
  "ambulances",
  "cylinders",
  "contracts",
  "vendors",
  "parts",
  "maintenance",
  "logs",
  "users",
  "reports",
  "notifications",
  "audit",
];

function createModuleKeys(moduleName: ApiModuleName) {
  return {
    all: [moduleName] as const,
    lists: () => [moduleName, "list"] as const,
    list: (query: ApiListQuery = {}) => [moduleName, "list", query] as const,
    details: () => [moduleName, "detail"] as const,
    detail: (id: string) => [moduleName, "detail", id] as const,
  };
}

export const apiQueryKeys = Object.fromEntries(
  modules.map((name) => [name, createModuleKeys(name)]),
) as {
  [Name in ApiModuleName]: ReturnType<typeof createModuleKeys>;
};

export const reportSummaryQueryKey = (
  query: { from?: string; to?: string; departmentId?: string; category?: string } = {},
) => ["reports", "summary", query] as const;

export const dashboardQueryKeys = {
  all: ["dashboard"] as const,
  summary: () => ["dashboard", "summary"] as const,
};
