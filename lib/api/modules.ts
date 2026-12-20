import { z } from "zod";
import { apiEndpointBasePath, apiEndpointPath } from "./contract-source";
import type { ApiEnvelope, ApiListQuery, ApiResourceService } from "./contracts";
import { ApiError, apiEnvelopeSchema } from "./contracts";
import { selectApiDriver } from "./driver-selector";
import { apiRequest } from "./http/client";
import { mockFailureRate, mockLatencyMs } from "./mode";
import { mapKeysToCamelCase } from "./mappers";
import { createMockDriver, validationError } from "./mock-driver";
import { parseDto } from "./schemas";
import {
  appendAuditLog,
  canAccessDepartment,
  contractsApi as legacyContractsApi,
  calibrationRecordsApi as legacyCalibrationRecordsApi,
  getMockCurrentUser,
  cylindersApi as legacyCylindersApi,
  dataStore,
  maintenanceOccurrencesApi as legacyMaintenanceOccurrencesApi,
  maintenancePlansApi as legacyMaintenancePlansApi,
  partsApi as legacyPartsApi,
  requireAuthenticatedUser,
  vendorsApi as legacyVendorsApi,
  workOrdersApi as legacyWorkOrdersApi,
} from "./index";
import { can, canAny } from "../permissions";
import { getAuthAdapter } from "../auth";
import { AuthError, type AuthUserInput, type ManagedUser } from "../auth/types";
import type {
  AppData,
  Asset,
  AuditLog,
  CalibrationRecord,
  Contract,
  Cylinder,
  CylinderEvent,
  Department,
  MaintenanceOccurrence,
  MaintenancePlan,
  PurchaseRequest,
  Role,
  SparePart,
  StockMovement,
  User,
  Vendor,
  WorkOrder,
} from "../types";
import { apiListEnvelopeSchema, basicRecordDtoSchema, identifierSchema } from "./schemas";

export function validateIdentifier(value: string) {
  const parsed = identifierSchema.safeParse(value);
  if (!parsed.success)
    throw new ApiError({
      status: 400,
      code: "bad_request",
      messageKey: "errors.badRequest",
      message: "A valid record identifier is required.",
    });
  return parsed.data;
}

function encodeId(value: string) {
  return encodeURIComponent(validateIdentifier(value));
}

function queryPath(path: string, query: ApiListQuery = {}) {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.perPage !== undefined) params.set("perPage", String(query.perPage));
  if (query.search) params.set("search", query.search);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortDirection) params.set("sortDirection", query.sortDirection);
  for (const [key, filter] of Object.entries(query.filters ?? {})) {
    const value = Array.isArray(filter) ? filter.join(",") : filter;
    if (value !== undefined && value !== null) params.set(`filter[${key}]`, String(value));
  }
  const queryString = params.toString();
  return queryString ? `${path}?${queryString}` : path;
}

export function createModuleResource<T extends { id: string }>(
  path: string,
  resource: {
    list: (options?: { includeDeleted?: boolean; onlyDeleted?: boolean }) => Promise<T[]>;
    get: (id: string) => Promise<T | undefined>;
    create: (input: Omit<T, "id">) => Promise<T>;
    update: (id: string, input: Partial<Omit<T, "id">>) => Promise<T | undefined>;
    remove: (id: string) => Promise<{ success: boolean }>;
  },
  schema: z.ZodType<T>,
): ApiResourceService<T> {
  const mock = createMockDriver(resource);
  const listSchema = apiListEnvelopeSchema(schema);
  const detailSchema = apiEnvelopeSchema(schema.nullable());
  const responseSchema = apiEnvelopeSchema(schema);
  const successSchema = apiEnvelopeSchema(z.object({ success: z.boolean() }));
  const http: ApiResourceService<T> = {
    async list(query = {}, options = {}) {
      const value = await apiRequest<unknown>(queryPath(path, query), { signal: options.signal });
      return parseDto(listSchema, mapKeysToCamelCase(value));
    },
    async get(id, options = {}) {
      const value = await apiRequest<unknown>(`${path}/${encodeId(id)}`, {
        signal: options.signal,
      });
      return parseDto(detailSchema, mapKeysToCamelCase(value)) as ApiEnvelope<T | null>;
    },
    async create(input, options = {}) {
      const value = await apiRequest<unknown>(path, {
        method: "POST",
        body: input,
        signal: options.signal,
        idempotencyKey: options.idempotencyKey,
      });
      return parseDto(responseSchema, mapKeysToCamelCase(value));
    },
    async update(id, input, options = {}) {
      const headers =
        options.version === undefined ? undefined : { "If-Match": String(options.version) };
      const value = await apiRequest<unknown>(`${path}/${encodeId(id)}`, {
        method: "PATCH",
        body: input,
        signal: options.signal,
        headers,
      });
      return parseDto(responseSchema, mapKeysToCamelCase(value));
    },
    async remove(id, options = {}) {
      const headers =
        options.version === undefined ? undefined : { "If-Match": String(options.version) };
      const value = await apiRequest<unknown>(`${path}/${encodeId(id)}`, {
        method: "DELETE",
        signal: options.signal,
        headers,
      });
      return parseDto(successSchema, mapKeysToCamelCase(value));
    },
  };
  return selectApiDriver({ mock, http });
}

const stringField = z.string().trim().min(1).max(500);
const currencyCents = z.number().int().nonnegative().optional();
const cylinderSchema = basicRecordDtoSchema
  .extend({
    cylinderId: stringField,
    gasType: stringField,
    size: z.number().positive(),
    status: z.enum(["full", "in_use", "empty", "awaiting_refill", "at_supplier", "out_of_service"]),
    location: stringField,
    testDue: z.string(),
    minimumStock: z.number().int().nonnegative().optional(),
    ambulanceId: identifierSchema.optional(),
  })
  .passthrough() as z.ZodType<Cylinder>;
const vendorSchema = basicRecordDtoSchema
  .extend({
    name: stringField,
    type: stringField,
    contact: stringField,
    phone: stringField,
    rating: z.number().min(0).max(5),
  })
  .passthrough() as z.ZodType<Vendor>;
const contractSchema = basicRecordDtoSchema
  .extend({
    reference: stringField,
    vendorId: identifierSchema,
    startDate: z.string(),
    endDate: z.string(),
    status: z.enum(["active", "expiring", "expired"]),
    type: stringField,
    scope: stringField,
    costCents: currencyCents,
  })
  .passthrough() as z.ZodType<Contract>;
const partSchema = basicRecordDtoSchema
  .extend({
    code: stringField,
    name: stringField,
    quantity: z.number().int().nonnegative(),
    reserved: z.number().int().nonnegative(),
    minimum: z.number().int().nonnegative(),
    unit: stringField,
    location: stringField,
    category: stringField,
  })
  .refine((part) => part.reserved <= part.quantity, {
    path: ["reserved"],
    message: "errors.inventory.reservedExceedsOnHand",
  })
  .passthrough() as z.ZodType<SparePart>;
const workOrderSchema = basicRecordDtoSchema
  .extend({
    number: stringField,
    title: stringField,
    priority: z.enum(["low", "medium", "high", "critical"]),
    status: z.enum([
      "submitted",
      "triaged",
      "assigned",
      "in_progress",
      "awaiting_parts",
      "awaiting_verification",
      "completed",
      "closed",
      "cancelled",
      "reopened",
    ]),
    dueDate: z.string(),
    createdAt: z.string(),
    source: stringField,
  })
  .passthrough() as z.ZodType<WorkOrder>;
const maintenancePlanSchema = basicRecordDtoSchema
  .extend({
    name: stringField,
    category: stringField,
    intervalDays: z.number().int().positive(),
    active: z.boolean(),
  })
  .passthrough() as z.ZodType<MaintenancePlan>;
const occurrenceSchema = basicRecordDtoSchema
  .extend({
    planId: identifierSchema,
    assetId: identifierSchema,
    dueDate: z.string(),
    status: z.enum(["scheduled", "due_soon", "overdue", "completed"]),
  })
  .passthrough() as z.ZodType<MaintenanceOccurrence>;

async function transitionRequestMock(id: string, target: "triaged" | "reopened") {
  const user = requireAuthenticatedUser();
  if (!canAny(user.role, ["workOrders.manage"]))
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "Request transition is forbidden.",
    });
  const current = await legacyWorkOrdersApi.get(id);
  if (!current)
    throw new ApiError({
      status: 404,
      code: "not_found",
      messageKey: "errors.notFound",
      message: "The requested work order was not found.",
    });
  const allowed =
    target === "triaged"
      ? current.status === "submitted"
      : ["completed", "closed"].includes(current.status);
  if (!allowed)
    throw new ApiError({
      status: 409,
      code: "conflict",
      messageKey: "errors.conflict",
      message: "This request cannot be transitioned from its current state.",
    });
  const updated = await legacyWorkOrdersApi.update(id, { status: target });
  if (!updated)
    throw new ApiError({
      status: 404,
      code: "not_found",
      messageKey: "errors.notFound",
      message: "The requested work order was not found.",
    });
  return { data: updated };
}

const requestResource = createModuleResource(
  apiEndpointPath("requests.list"),
  legacyWorkOrdersApi,
  workOrderSchema,
);
export type ServiceRequestInput = Readonly<{
  title: string;
  assetId: string;
  priority: WorkOrder["priority"];
  dueDate: string;
}>;
const serviceRequestInputSchema = z.object({
  title: z.string().trim().min(3, { message: "requestValidationTitle" }).max(500),
  assetId: z
    .string()
    .trim()
    .min(1, { message: "requestValidationAsset" })
    .max(128)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, { message: "requestValidationAsset" }),
  priority: z.enum(["low", "medium", "high", "critical"]),
  dueDate: z.string().date({ message: "requestValidationDueDate" }),
});
export const requestsApi = {
  ...requestResource,
  async submit(
    input: ServiceRequestInput,
    options: { signal?: AbortSignal; idempotencyKey?: string } = {},
  ): Promise<ApiEnvelope<WorkOrder>> {
    return selectApiDriver({
      mock: async () => {
        const parsed = serviceRequestInputSchema.safeParse(input);
        if (!parsed.success)
          throw validationError(
            Object.fromEntries(
              parsed.error.issues.map((issue) => [
                String(issue.path[0] ?? "request"),
                issue.message,
              ]),
            ),
          );
        const user = requireAuthenticatedUser();
        if (!canAny(user.role, ["workOrders.create", "workOrders.manage"]))
          throw new ApiError({
            status: 403,
            code: "forbidden",
            messageKey: "errors.forbidden",
            message: "Request access is forbidden.",
          });
        const state = dataStore.get();
        const asset = state.assets.find((item) => item.id === parsed.data.assetId);
        if (!asset)
          throw new ApiError({
            status: 404,
            code: "not_found",
            messageKey: "errors.notFound",
            message: "The requested asset was not found.",
          });
        if (!canAccessDepartment(user, asset.departmentId))
          throw new ApiError({
            status: 403,
            code: "forbidden",
            messageKey: "errors.forbidden",
            message: "Department access is forbidden.",
          });
        const year = new Date().getFullYear();
        const next =
          state.workOrders.reduce((maximum, order) => {
            const match = order.number.match(new RegExp(`^WO-${year}-(\\d+)$`));
            return match ? Math.max(maximum, Number(match[1])) : maximum;
          }, 0) + 1;
        const record = await legacyWorkOrdersApi.create({
          ...parsed.data,
          number: `WO-${year}-${String(next).padStart(4, "0")}`,
          departmentId: asset.departmentId,
          status: "submitted",
          createdAt: new Date().toISOString().slice(0, 10),
          source: "Department request",
        });
        return { data: record };
      },
      http: async () => {
        const value = await apiRequest<unknown>(apiEndpointPath("requests.create"), {
          method: "POST",
          body: input,
          signal: options.signal,
          idempotencyKey: options.idempotencyKey,
        });
        return parseDto(apiEnvelopeSchema(workOrderSchema), mapKeysToCamelCase(value));
      },
    })();
  },
  async confirm(
    id: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<WorkOrder>> {
    return selectApiDriver({
      mock: async () => transitionRequestMock(id, "triaged"),
      http: async () =>
        apiRequest<WorkOrder>(apiEndpointPath("requests.confirm").replace("{id}", encodeId(id)), {
          method: "POST",
          body: {},
          signal: options.signal,
        }),
    })();
  },
  async reopen(
    id: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<WorkOrder>> {
    return selectApiDriver({
      mock: async () => transitionRequestMock(id, "reopened"),
      http: async () =>
        apiRequest<WorkOrder>(apiEndpointPath("requests.reopen").replace("{id}", encodeId(id)), {
          method: "POST",
          body: {},
          signal: options.signal,
        }),
    })();
  },
};
export const vendorsModuleApi = createModuleResource(
  apiEndpointBasePath("vendors.crud"),
  legacyVendorsApi,
  vendorSchema,
);
const contractsResource = createModuleResource(
  apiEndpointBasePath("contracts.crud"),
  legacyContractsApi,
  contractSchema,
);
function contractStatus(contract: Contract): Contract["status"] {
  const remainingDays = Math.ceil(
    (Date.parse(`${contract.endDate}T23:59:59Z`) - Date.now()) / 86400000,
  );
  return remainingDays <= 0 ? "expired" : remainingDays <= 90 ? "expiring" : "active";
}
function redactContract(contract: Contract): Contract {
  const safeContract = { ...contract, status: contractStatus(contract) };
  return can(getMockCurrentUser()?.role, "contracts.cost")
    ? safeContract
    : { ...safeContract, costCents: undefined };
}
export const contractsModuleApi = {
  async list(query: ApiListQuery = {}, options?: { signal?: AbortSignal }) {
    const response = await contractsResource.list(query, options);
    return { ...response, data: response.data.map(redactContract) };
  },
  async get(id: string, options?: { signal?: AbortSignal }) {
    const response = await contractsResource.get(id, options);
    return { ...response, data: response.data ? redactContract(response.data) : null };
  },
  async create(
    input: Omit<Contract, "id">,
    options?: { signal?: AbortSignal; idempotencyKey?: string },
  ) {
    const response = await contractsResource.create(input, options);
    return { ...response, data: redactContract(response.data) };
  },
  async update(
    id: string,
    input: Partial<Omit<Contract, "id">>,
    options?: { signal?: AbortSignal; version?: string | number },
  ) {
    const response = await contractsResource.update(id, input, options);
    return { ...response, data: redactContract(response.data) };
  },
  remove: contractsResource.remove,
  async coverage(
    assetId: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<
    ApiEnvelope<{
      assetId: string;
      type: "contract" | "warranty" | "none";
      contractId?: string;
      endDate?: string;
    }>
  > {
    return selectApiDriver<
      () => Promise<
        ApiEnvelope<{
          assetId: string;
          type: "contract" | "warranty" | "none";
          contractId?: string;
          endDate?: string;
        }>
      >
    >({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!can(user.role, "contracts.view"))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "Coverage access is forbidden.",
            });
          const data = dataStore.get();
          const asset = data.assets.find((item) => item.id === assetId);
          if (!asset || !canAccessDepartment(user, asset.departmentId))
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The asset was not found.",
            });
          const today = new Date().toISOString().slice(0, 10);
          const contract = data.contracts
            .filter(
              (item) =>
                item.endDate >= today &&
                item.scope.toLowerCase().includes(asset.category.toLowerCase()),
            )
            .sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
          const warrantyEnd =
            asset.warrantyEnd && asset.warrantyEnd >= today ? asset.warrantyEnd : undefined;
          return {
            data: {
              assetId,
              type: contract ? "contract" : warrantyEnd ? "warranty" : "none",
              contractId: contract?.id,
              endDate: contract?.endDate ?? warrantyEnd,
            },
          };
        }),
      http: async () =>
        apiRequest<{
          assetId: string;
          type: "contract" | "warranty" | "none";
          contractId?: string;
          endDate?: string;
        }>(
          `${apiEndpointPath("contracts.coverage")}?assetId=${encodeURIComponent(validateIdentifier(assetId))}`,
          { signal: options.signal },
        ),
    })();
  },
};
export const partsModuleApi = createModuleResource(
  apiEndpointBasePath("parts.crud"),
  legacyPartsApi,
  partSchema,
);
export const cylinderRecordsApi = createModuleResource(
  apiEndpointBasePath("cylinders.records"),
  legacyCylindersApi,
  cylinderSchema,
);
export const maintenancePlansModuleApi = createModuleResource(
  apiEndpointBasePath("maintenance.plans"),
  legacyMaintenancePlansApi,
  maintenancePlanSchema,
);
export const maintenanceOccurrencesModuleApi = createModuleResource(
  apiEndpointBasePath("maintenance.occurrences"),
  legacyMaintenanceOccurrencesApi,
  occurrenceSchema,
);
const calibrationSchema = basicRecordDtoSchema
  .extend({
    assetId: identifierSchema,
    date: z.string(),
    dueDate: z.string(),
    result: z.enum(["passed", "failed"]),
  })
  .passthrough() as z.ZodType<CalibrationRecord>;
export const calibrationRecordsModuleApi = createModuleResource(
  apiEndpointBasePath("maintenance.calibrations"),
  legacyCalibrationRecordsApi,
  calibrationSchema,
);
export type MaintenanceCompletion = Readonly<{
  occurrence: MaintenanceOccurrence;
  nextOccurrence?: MaintenanceOccurrence;
  correctiveWorkOrder?: Omit<WorkOrder, "id">;
}>;
export const maintenanceApi = {
  async completeOccurrence(
    id: string,
    input: { result: "passed" | "failed"; notes?: string },
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<MaintenanceCompletion>> {
    return selectApiDriver<() => Promise<ApiEnvelope<MaintenanceCompletion>>>({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!can(user.role, "maintenance.manage"))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "Maintenance update is forbidden.",
            });
          const state = dataStore.get();
          const current = state.maintenanceOccurrences.find((item) => item.id === id);
          if (!current)
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The maintenance occurrence was not found.",
            });
          const asset = state.assets.find((item) => item.id === current.assetId);
          if (!asset || !canAccessDepartment(user, asset.departmentId))
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The maintenance occurrence was not found.",
            });
          const plan = state.maintenancePlans.find((item) => item.id === current.planId);
          if (!plan)
            throw new ApiError({
              status: 409,
              code: "conflict",
              messageKey: "errors.conflict",
              message: "The maintenance plan is unavailable.",
            });
          const nextDate = new Date(`${current.dueDate}T00:00:00.000Z`);
          nextDate.setUTCDate(nextDate.getUTCDate() + plan.intervalDays);
          const dueDate = nextDate.toISOString().slice(0, 10);
          const nextOccurrence = state.maintenanceOccurrences.find(
            (item) =>
              item.planId === current.planId &&
              item.assetId === current.assetId &&
              item.dueDate === dueDate,
          ) ?? {
            id: `occ-${crypto.randomUUID()}`,
            planId: current.planId,
            assetId: current.assetId,
            dueDate,
            status: "scheduled" as const,
          };
          const isNewNext = !state.maintenanceOccurrences.some(
            (item) => item.id === nextOccurrence.id,
          );
          const completed =
            current.status === "completed" ? current : { ...current, status: "completed" as const };
          dataStore.set({
            ...state,
            maintenanceOccurrences: [
              ...state.maintenanceOccurrences.map((item) => (item.id === id ? completed : item)),
              ...(isNewNext ? [nextOccurrence] : []),
            ],
          });
          if (current.status !== "completed")
            appendAuditLog(
              user,
              "status_change",
              "maintenanceOccurrences",
              id,
              `PM result: ${input.result}${input.notes ? ` · ${input.notes.slice(0, 200)}` : ""}`,
            );
          if (isNewNext)
            appendAuditLog(
              user,
              "create",
              "maintenanceOccurrences",
              nextOccurrence.id,
              "Next occurrence scheduled",
            );
          const correctiveWorkOrder =
            input.result === "failed"
              ? {
                  number: `WO-${new Date().getFullYear()}-${String(state.workOrders.length + 1).padStart(4, "0")}`,
                  title: `Corrective maintenance: ${asset.name}`,
                  assetId: asset.id,
                  departmentId: asset.departmentId,
                  priority: "high" as const,
                  status: "submitted" as const,
                  dueDate: new Date().toISOString().slice(0, 10),
                  createdAt: new Date().toISOString().slice(0, 10),
                  source: "Failed preventive maintenance",
                }
              : undefined;
          return { data: { occurrence: completed, nextOccurrence, correctiveWorkOrder } };
        }),
      http: async () =>
        apiRequest<MaintenanceCompletion>(
          apiEndpointPath("maintenance.complete").replace("{id}", encodeId(id)),
          { method: "POST", body: input, signal: options.signal },
        ),
    })();
  },
};

export type InventoryTransactionInput = Readonly<{
  partId: string;
  quantity: number;
  reason: string;
  workOrderId?: string;
}>;
export type InventoryTransactionResult = Readonly<{ part: SparePart; movement: StockMovement }>;
const transactionSchema = z.object({
  partId: identifierSchema,
  quantity: z.number().int().positive().max(10000),
  reason: z.string().trim().min(2).max(300),
  workOrderId: identifierSchema.optional(),
});
const assertInventoryManager = (user: User) => {
  if (!can(user.role, "inventory.manage"))
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "Inventory update is forbidden.",
    });
};
const assertInventoryViewer = (user: User) => {
  if (!can(user.role, "inventory.view"))
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "Inventory access is forbidden.",
    });
};

function recordLowStockCrossing(
  partBefore: SparePart,
  partAfter: SparePart,
  notifications: AppData["notifications"],
) {
  const wasLow = partBefore.quantity - partBefore.reserved <= partBefore.minimum;
  const isLow = partAfter.quantity - partAfter.reserved <= partAfter.minimum;
  const source = `low-stock:${partAfter.id}`;
  const active = notifications.some(
    (item) => item.source === "low_stock" && item.recordId === partAfter.id && !item.resolvedAt,
  );
  if (!wasLow && isLow && !active) {
    const recipients = dataStore
      .get()
      .users.filter((user) => user.active && can(user.role, "inventory.view"));
    return [
      ...notifications,
      ...recipients.map((user) => ({
        id: `${source}:${Date.now()}:${user.id}`,
        userId: user.id,
        source: "low_stock" as const,
        recordId: partAfter.id,
        messageKey: "notifications.lowStock",
        href: "/inventory",
        createdAt: new Date().toISOString(),
      })),
    ];
  }
  if (wasLow && !isLow)
    return notifications.map((item) =>
      item.source === "low_stock" && item.recordId === partAfter.id && !item.resolvedAt
        ? { ...item, resolvedAt: new Date().toISOString() }
        : item,
    );
  return notifications;
}

async function applyInventoryTransaction(
  kind: "received" | "issued" | "reserved" | "released",
  input: InventoryTransactionInput,
  options: { signal?: AbortSignal } = {},
): Promise<ApiEnvelope<InventoryTransactionResult>> {
  return mockCommand(options.signal, async () => {
    const parsed = transactionSchema.safeParse(input);
    if (!parsed.success)
      throw validationError(
        Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0] ?? "quantity"), issue.message]),
        ),
      );
    const user = requireAuthenticatedUser();
    assertInventoryManager(user);
    const state = dataStore.get();
    const part = state.parts.find((item) => item.id === parsed.data.partId);
    if (!part)
      throw new ApiError({
        status: 404,
        code: "not_found",
        messageKey: "errors.notFound",
        message: "The requested part was not found.",
      });
    if (parsed.data.workOrderId) {
      const order = state.workOrders.find(
        (item) =>
          item.id === parsed.data.workOrderId &&
          !(item as WorkOrder & { deletedAt?: string }).deletedAt,
      );
      if (!order || (order.departmentId && !canAccessDepartment(user, order.departmentId)))
        throw new ApiError({
          status: 404,
          code: "not_found",
          messageKey: "errors.notFound",
          message: "The work order was not found.",
        });
    }
    let updated = part;
    if (kind === "received") updated = { ...part, quantity: part.quantity + parsed.data.quantity };
    if (kind === "issued") {
      if (part.quantity - part.reserved < parsed.data.quantity)
        throw validationError({ quantity: "inventory.insufficientAvailableStock" });
      updated = { ...part, quantity: part.quantity - parsed.data.quantity };
    }
    if (kind === "reserved") {
      if (part.quantity - part.reserved < parsed.data.quantity)
        throw validationError({ quantity: "inventory.insufficientAvailableStock" });
      updated = { ...part, reserved: part.reserved + parsed.data.quantity };
    }
    if (kind === "released") {
      if (part.reserved < parsed.data.quantity)
        throw validationError({ quantity: "inventory.releaseExceedsReserved" });
      updated = { ...part, reserved: part.reserved - parsed.data.quantity };
    }
    const movement: StockMovement = {
      id: `stock-${crypto.randomUUID()}`,
      partId: part.id,
      type: kind,
      quantity: parsed.data.quantity,
      date: new Date().toISOString(),
      reason: parsed.data.reason,
      actorId: user.id,
      workOrderId: parsed.data.workOrderId,
    };
    const notifications = recordLowStockCrossing(part, updated, state.notifications);
    dataStore.set({
      ...state,
      parts: state.parts.map((item) => (item.id === part.id ? updated : item)),
      stockMovements: [...state.stockMovements, movement],
      notifications,
    });
    appendAuditLog(user, kind, "parts", part.id, `${kind} quantity ${parsed.data.quantity}`);
    return { data: { part: updated, movement } };
  });
}

function paginate<T extends { id: string }>(items: T[], query: ApiListQuery = {}) {
  const filtered = items.filter(
    (item) =>
      !query.search ||
      Object.values(item as Record<string, unknown>).some(
        (value) =>
          typeof value === "string" && value.toLowerCase().includes(query.search!.toLowerCase()),
      ),
  );
  const page = Math.max(1, Math.floor(query.page ?? 1));
  const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 25)));
  return {
    data: filtered.slice((page - 1) * perPage, page * perPage),
    meta: {
      page,
      perPage,
      total: filtered.length,
      lastPage: Math.max(1, Math.ceil(filtered.length / perPage)),
    },
  };
}

export const stockMovementsApi = {
  async list(query: ApiListQuery = {}, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          assertInventoryViewer(user);
          return paginate([...dataStore.get().stockMovements].reverse(), query);
        }),
      http: async () =>
        apiRequest<StockMovement[]>(queryPath(apiEndpointPath("inventory.movements"), query), {
          signal: options.signal,
        }),
    })();
  },
};

export const purchaseRequestsApi = {
  async list(query: ApiListQuery = {}, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          assertInventoryViewer(user);
          return paginate([...dataStore.get().purchaseRequests].reverse(), query);
        }),
      http: async () =>
        apiRequest<PurchaseRequest[]>(
          queryPath(apiEndpointPath("inventory.purchaseRequests.list"), query),
          { signal: options.signal },
        ),
    })();
  },
  async create(
    input: { partId: string; quantity: number },
    options: { signal?: AbortSignal; idempotencyKey?: string } = {},
  ) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          assertInventoryManager(user);
          if (
            !identifierSchema.safeParse(input.partId).success ||
            !Number.isInteger(input.quantity) ||
            input.quantity < 1 ||
            input.quantity > 10000
          )
            throw validationError({ quantity: "inventory.invalidQuantity" });
          const state = dataStore.get();
          if (!state.parts.some((part) => part.id === input.partId))
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The requested part was not found.",
            });
          const request: PurchaseRequest = {
            id: `purchase-${crypto.randomUUID()}`,
            partId: input.partId,
            quantity: input.quantity,
            status: "pending",
            requestedBy: user.id,
            createdAt: new Date().toISOString(),
          };
          dataStore.set({ ...state, purchaseRequests: [...state.purchaseRequests, request] });
          appendAuditLog(user, "create", "purchaseRequests", request.id);
          return { data: request };
        }),
      http: async () =>
        apiRequest<PurchaseRequest>(apiEndpointPath("inventory.purchaseRequests.create"), {
          method: "POST",
          body: input,
          signal: options.signal,
          idempotencyKey: options.idempotencyKey,
        }),
    })();
  },
  async approve(
    id: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<PurchaseRequest>> {
    return selectApiDriver<() => Promise<ApiEnvelope<PurchaseRequest>>>({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!can(user.role, "inventory.approve"))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "Purchase approval is forbidden.",
            });
          const state = dataStore.get();
          const request = state.purchaseRequests.find((item) => item.id === id);
          if (!request)
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The purchase request was not found.",
            });
          if (request.requestedBy === user.id)
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "The request creator cannot approve this purchase.",
            });
          if (request.status !== "pending")
            throw new ApiError({
              status: 409,
              code: "conflict",
              messageKey: "errors.conflict",
              message: "The purchase request is no longer pending.",
            });
          const updated = { ...request, status: "approved" as const, approvedBy: user.id };
          dataStore.set({
            ...state,
            purchaseRequests: state.purchaseRequests.map((item) =>
              item.id === id ? updated : item,
            ),
          });
          appendAuditLog(user, "approve", "purchaseRequests", id);
          return { data: updated };
        }),
      http: async () =>
        apiRequest<PurchaseRequest>(
          apiEndpointPath("inventory.purchaseRequests.approve").replace("{id}", encodeId(id)),
          { method: "POST", body: {}, signal: options.signal },
        ),
    })();
  },
};

export const inventoryApi = {
  receive: (input: InventoryTransactionInput, options?: { signal?: AbortSignal }) =>
    selectApiDriver({
      mock: () => applyInventoryTransaction("received", input, options),
      http: () =>
        apiRequest<InventoryTransactionResult>(apiEndpointPath("inventory.receive"), {
          method: "POST",
          body: input,
          signal: options?.signal,
        }),
    })(),
  issue: (input: InventoryTransactionInput, options?: { signal?: AbortSignal }) =>
    selectApiDriver({
      mock: () => applyInventoryTransaction("issued", input, options),
      http: () =>
        apiRequest<InventoryTransactionResult>(apiEndpointPath("inventory.issue"), {
          method: "POST",
          body: input,
          signal: options?.signal,
        }),
    })(),
  reserve: (input: InventoryTransactionInput, options?: { signal?: AbortSignal }) =>
    selectApiDriver({
      mock: () => applyInventoryTransaction("reserved", input, options),
      http: () =>
        apiRequest<InventoryTransactionResult>(apiEndpointPath("inventory.reserve"), {
          method: "POST",
          body: input,
          signal: options?.signal,
        }),
    })(),
  release: (input: InventoryTransactionInput, options?: { signal?: AbortSignal }) =>
    selectApiDriver({
      mock: () => applyInventoryTransaction("released", input, options),
      http: () =>
        apiRequest<InventoryTransactionResult>(apiEndpointPath("inventory.release"), {
          method: "POST",
          body: input,
          signal: options?.signal,
        }),
    })(),
};

export type CylinderMovementInput = Readonly<{
  cylinderId?: string;
  gasType?: string;
  destination?: string;
  notes?: string;
}>;
export type CylinderMovementResult = Readonly<{ cylinder: Cylinder; event: CylinderEvent }>;
export type CylinderCounts = Readonly<{
  total: number;
  full: number;
  inUse: number;
  empty: number;
  awaitingRefill: number;
  atSupplier: number;
  outOfService: number;
  testAlerts: number;
}>;
export type CylinderSnapshot = CylinderCounts & Readonly<{ byGas: Record<string, CylinderCounts> }>;

async function mockCommand<T>(signal: AbortSignal | undefined, operation: () => T): Promise<T> {
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(resolve, mockLatencyMs);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timeout);
        reject(signal.reason ?? new DOMException("Request cancelled", "AbortError"));
      },
      { once: true },
    );
  });
  if (signal?.aborted) throw signal.reason ?? new DOMException("Request cancelled", "AbortError");
  if (Math.random() < mockFailureRate)
    throw new ApiError({
      status: 503,
      code: "server",
      messageKey: "errors.server",
      message: "The service is temporarily unavailable.",
      retryable: true,
    });
  return operation();
}

function requireCylinderViewer(user: User) {
  if (!can(user.role, "cylinders.view"))
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "You do not have permission to view cylinders.",
    });
}

function canViewCylinder(user: User, cylinder: Cylinder) {
  return user.role !== "ambulance" || cylinder.ambulanceId === user.ambulanceId;
}

function requireCylinderMovement(
  user: User,
  action: "issue" | "receive" | "refill" | "return" | "outOfService" | "undo",
  cylinder?: Cylinder,
) {
  const ambulanceReturn =
    user.role === "ambulance" && action === "return" && cylinder?.ambulanceId === user.ambulanceId;
  const staffMove = canAny(user.role, [
    "cylinders.manage",
    "logs.movement.manage",
    "logs.movement.approve",
  ]);
  if (!ambulanceReturn && !staffMove)
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "You do not have permission to update cylinder stock.",
    });
}

function appendCylinderEvent(input: {
  cylinder: Cylinder;
  type: CylinderEvent["type"];
  from: string;
  to: string;
  actor: User;
  notes?: string;
  linkedEventId?: string;
  previousStatus?: Cylinder["status"];
  previousLocation?: string;
}) {
  const data = dataStore.get();
  const event: CylinderEvent = {
    id: `cylinder-event-${crypto.randomUUID()}`,
    cylinderId: input.cylinder.cylinderId,
    type: input.type,
    date: new Date().toISOString(),
    from: input.from,
    to: input.to,
    actor: input.actor.name,
    gasType: input.cylinder.gasType,
    notes: input.notes,
    linkedEventId: input.linkedEventId,
    previousStatus: input.previousStatus,
    previousLocation: input.previousLocation,
  };
  dataStore.set({ ...data, cylinderEvents: [...data.cylinderEvents, event] });
  appendAuditLog(
    input.actor,
    input.type === "reversal"
      ? "reverse"
      : input.type === "issued" ||
          input.type === "returned_empty" ||
          input.type === "received_full" ||
          input.type === "sent_supplier" ||
          input.type === "out_of_service"
        ? "status_change"
        : "update",
    "cylinders",
    input.cylinder.id,
    `Ledger event ${event.type}`,
  );
  return event;
}

function commitCylinderMovement(
  user: User,
  cylinder: Cylinder,
  type: CylinderEvent["type"],
  next: Partial<Cylinder>,
  notes?: string,
) {
  if (!canViewCylinder(user, cylinder))
    throw new ApiError({
      status: 404,
      code: "not_found",
      messageKey: "errors.notFound",
      message: "The requested record was not found.",
    });
  const data = dataStore.get();
  const previous = { status: cylinder.status, location: cylinder.location };
  const updated = { ...cylinder, ...next };
  dataStore.set({
    ...data,
    cylinders: data.cylinders.map((item) => (item.id === cylinder.id ? updated : item)),
  });
  const event = appendCylinderEvent({
    cylinder: updated,
    type,
    from: cylinder.location,
    to: updated.location,
    actor: user,
    notes,
    previousStatus: previous.status,
    previousLocation: previous.location,
  });
  return { cylinder: updated, event };
}

export const cylinderLedgerApi = {
  async list(
    query: ApiListQuery = {},
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<CylinderEvent[]>> {
    return selectApiDriver({
      mock: async () => {
        const user = requireAuthenticatedUser();
        requireCylinderViewer(user);
        const events = dataStore
          .get()
          .cylinderEvents.filter(
            (event) =>
              user.role !== "ambulance" ||
              dataStore
                .get()
                .cylinders.some(
                  (cylinder) =>
                    cylinder.cylinderId === event.cylinderId && canViewCylinder(user, cylinder),
                ),
          );
        const filtered = query.search
          ? events.filter((event) =>
              `${event.cylinderId} ${event.type} ${event.actor} ${event.from} ${event.to}`
                .toLowerCase()
                .includes(query.search!.trim().toLowerCase()),
            )
          : events;
        const page = Math.max(1, Math.floor(query.page ?? 1));
        const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 25)));
        const sorted = query.sortBy
          ? [...filtered].sort(
              (a, b) =>
                String(a[query.sortBy as keyof CylinderEvent] ?? "").localeCompare(
                  String(b[query.sortBy as keyof CylinderEvent] ?? ""),
                ) * (query.sortDirection === "desc" ? -1 : 1),
            )
          : [...filtered].reverse();
        return {
          data: sorted.slice((page - 1) * perPage, page * perPage),
          meta: {
            page,
            perPage,
            total: filtered.length,
            lastPage: Math.max(1, Math.ceil(filtered.length / perPage)),
          },
        };
      },
      http: async () =>
        apiRequest<CylinderEvent[]>(queryPath(apiEndpointPath("cylinders.events"), query), {
          signal: options.signal,
        }),
    })();
  },
  async snapshot(options: { signal?: AbortSignal } = {}): Promise<ApiEnvelope<CylinderSnapshot>> {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          requireCylinderViewer(user);
          const records = dataStore
            .get()
            .cylinders.filter((cylinder) => canViewCylinder(user, cylinder));
          const summarize = (items: Cylinder[]): CylinderCounts => ({
            total: items.length,
            full: items.filter((item) => item.status === "full").length,
            inUse: items.filter((item) => item.status === "in_use").length,
            empty: items.filter((item) => item.status === "empty").length,
            awaitingRefill: items.filter((item) => item.status === "awaiting_refill").length,
            atSupplier: items.filter((item) => item.status === "at_supplier").length,
            outOfService: items.filter((item) => item.status === "out_of_service").length,
            testAlerts: items.filter(
              (item) =>
                item.testDue <= new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
            ).length,
          });
          const byGas: CylinderSnapshot["byGas"] = Object.fromEntries(
            [...new Set(records.map((item) => item.gasType))].map((gas) => [
              gas,
              summarize(records.filter((item) => item.gasType === gas)),
            ]),
          );
          return { data: { ...summarize(records), byGas } };
        }),
      http: async () =>
        apiRequest<CylinderSnapshot>(apiEndpointPath("cylinders.snapshot"), {
          signal: options.signal,
        }),
    })();
  },
  issue(input: CylinderMovementInput = {}, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const rows = dataStore
            .get()
            .cylinders.filter(
              (item) =>
                (!input.gasType || item.gasType === input.gasType) &&
                (!input.cylinderId || item.cylinderId === input.cylinderId),
            )
            .filter(
              (item) =>
                item.status === "full" &&
                item.testDue > new Date().toISOString().slice(0, 10) &&
                canViewCylinder(user, item),
            )
            .sort(
              (a, b) =>
                (a.lastFillDate ?? "").localeCompare(b.lastFillDate ?? "") ||
                a.id.localeCompare(b.id),
            );
          const cylinder = rows[0];
          requireCylinderMovement(user, "issue", cylinder);
          if (!cylinder) throw validationError({ cylinderId: "errors.cylinders.noIssueCandidate" });
          const destination = input.destination?.trim();
          if (!destination || destination.length > 120)
            throw validationError({ destination: "errors.validation" });
          return {
            data: commitCylinderMovement(
              user,
              cylinder,
              "issued",
              { status: "in_use", location: destination },
              input.notes,
            ),
          };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(apiEndpointPath("cylinders.issue"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  receive(input: CylinderMovementInput, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const cylinder = dataStore
            .get()
            .cylinders.find((item) => item.cylinderId === input.cylinderId);
          requireCylinderMovement(user, "receive", cylinder);
          if (!cylinder || !["empty", "awaiting_refill", "at_supplier"].includes(cylinder.status))
            throw validationError({ cylinderId: "errors.cylinders.cannotReceive" });
          return {
            data: commitCylinderMovement(
              user,
              cylinder,
              "received_full",
              {
                status: "full",
                location: "Central Store",
                lastFillDate: new Date().toISOString().slice(0, 10),
              },
              input.notes,
            ),
          };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(apiEndpointPath("cylinders.receive"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  sendForRefill(input: CylinderMovementInput, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const cylinder = dataStore
            .get()
            .cylinders.find((item) => item.cylinderId === input.cylinderId);
          requireCylinderMovement(user, "refill", cylinder);
          if (!cylinder || !["empty", "awaiting_refill"].includes(cylinder.status))
            throw validationError({ cylinderId: "errors.cylinders.cannotSendRefill" });
          return {
            data: commitCylinderMovement(
              user,
              cylinder,
              "sent_supplier",
              { status: "at_supplier", location: "Supplier" },
              input.notes,
            ),
          };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(apiEndpointPath("cylinders.sendRefill"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  returnEmpty(input: CylinderMovementInput, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const cylinder = dataStore
            .get()
            .cylinders.find((item) => item.cylinderId === input.cylinderId);
          requireCylinderMovement(user, "return", cylinder);
          if (!cylinder || cylinder.status !== "in_use")
            throw validationError({ cylinderId: "errors.cylinders.cannotReturn" });
          return {
            data: commitCylinderMovement(
              user,
              cylinder,
              "returned_empty",
              { status: "empty", location: "Central Store", ambulanceId: undefined },
              input.notes,
            ),
          };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(apiEndpointPath("cylinders.returnEmpty"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  markOutOfService(input: CylinderMovementInput, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const cylinder = dataStore
            .get()
            .cylinders.find((item) => item.cylinderId === input.cylinderId);
          requireCylinderMovement(user, "outOfService", cylinder);
          if (!cylinder || cylinder.status === "out_of_service")
            throw validationError({ cylinderId: "errors.cylinders.alreadyOutOfService" });
          return {
            data: commitCylinderMovement(
              user,
              cylinder,
              "out_of_service",
              { status: "out_of_service" },
              input.notes,
            ),
          };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(apiEndpointPath("cylinders.outOfService"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  undo(eventId: string, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const state = dataStore.get();
          const event = state.cylinderEvents.find((item) => item.id === eventId);
          const cylinder =
            event && state.cylinders.find((item) => item.cylinderId === event.cylinderId);
          requireCylinderMovement(user, "undo", cylinder);
          if (
            !event ||
            !cylinder ||
            event.type === "reversal" ||
            state.cylinderEvents.some(
              (item) => item.type === "reversal" && item.linkedEventId === event.id,
            )
          )
            throw validationError({ eventId: "errors.cylinders.cannotUndo" });
          const updated = {
            ...cylinder,
            status: event.previousStatus ?? (event.type === "issued" ? "full" : "empty"),
            location: event.previousLocation ?? event.from,
          };
          dataStore.set({
            ...state,
            cylinders: state.cylinders.map((item) => (item.id === cylinder.id ? updated : item)),
          });
          const reversal = appendCylinderEvent({
            cylinder: updated,
            type: "reversal",
            from: cylinder.location,
            to: updated.location,
            actor: user,
            linkedEventId: event.id,
            notes: "Reversed ledger event",
            previousStatus: cylinder.status,
            previousLocation: cylinder.location,
          });
          return { data: { cylinder: updated, event: reversal } };
        }),
      http: async () =>
        apiRequest<CylinderMovementResult>(
          apiEndpointPath("cylinders.reverse").replace("{eventId}", encodeId(eventId)),
          { method: "POST", body: {}, signal: options.signal },
        ),
    })();
  },
};

export type ReportSummary = Readonly<{
  assets: Asset[];
  departments: Array<Pick<Department, "id" | "name">>;
  workOrders: WorkOrder[];
  occurrences: MaintenanceOccurrence[];
  calibration: CalibrationRecord[];
  kpis: {
    equipmentAvailability: number;
    pmCompliance: number;
    calibrationCompliance: number;
    openWorkOrders: number;
  };
  costs?: Array<{ label: string; amountCents: number }>;
}>;

const reportSummarySchema = z
  .object({
    assets: z.array(
      basicRecordDtoSchema
        .extend({ departmentId: identifierSchema.optional(), operationalStatus: z.string() })
        .passthrough(),
    ),
    departments: z.array(z.object({ id: identifierSchema, name: stringField })),
    workOrders: z.array(basicRecordDtoSchema.extend({ status: z.string() }).passthrough()),
    occurrences: z.array(
      basicRecordDtoSchema
        .extend({ dueDate: z.string(), status: z.string(), assetId: identifierSchema })
        .passthrough(),
    ),
    calibration: z.array(
      basicRecordDtoSchema
        .extend({ dueDate: z.string(), result: z.string(), assetId: identifierSchema })
        .passthrough(),
    ),
    kpis: z.object({
      equipmentAvailability: z.number().min(0).max(100),
      pmCompliance: z.number().min(0).max(100),
      calibrationCompliance: z.number().min(0).max(100),
      openWorkOrders: z.number().int().nonnegative(),
    }),
    costs: z
      .array(z.object({ label: stringField, amountCents: z.number().int().nonnegative() }))
      .optional(),
  })
  .passthrough();
const reportQuerySchema = z
  .object({
    from: z.string().date().optional(),
    to: z.string().date().optional(),
    departmentId: identifierSchema.optional(),
    category: stringField.optional(),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to);

export const reportApi = {
  async summary(
    query: { from?: string; to?: string; departmentId?: string; category?: string } = {},
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<ReportSummary>> {
    const parsedQuery = reportQuerySchema.safeParse(query);
    if (!parsedQuery.success)
      throw validationError({
        from: "errors.validation",
        to: "errors.validation",
        departmentId: "errors.validation",
      });
    query = parsedQuery.data;
    return selectApiDriver({
      mock: async (): Promise<ApiEnvelope<ReportSummary>> =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!can(user.role, "reports.view"))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "You do not have permission to view reports.",
            });
          const data = dataStore.get();
          const assets = data.assets.filter(
            (item) =>
              (!query.departmentId || item.departmentId === query.departmentId) &&
              (!query.category || item.category === query.category) &&
              canAccessDepartment(user, item.departmentId),
          );
          const workOrders = data.workOrders.filter(
            (item) =>
              (!query.departmentId || item.departmentId === query.departmentId) &&
              (!query.from || item.createdAt >= query.from) &&
              (!query.to || item.createdAt <= query.to) &&
              (can(user.role, "workOrders.view") ||
                (item.departmentId ? canAccessDepartment(user, item.departmentId) : false)),
          );
          const occurrences = data.maintenanceOccurrences.filter(
            (item) =>
              (!query.from || item.dueDate >= query.from) &&
              (!query.to || item.dueDate <= query.to) &&
              assets.some((asset) => asset.id === item.assetId),
          );
          const calibration = data.calibrationRecords.filter(
            (item) =>
              (!query.from || item.dueDate >= query.from) &&
              (!query.to || item.dueDate <= query.to) &&
              assets.some((asset) => asset.id === item.assetId),
          );
          const costsAllowed = can(user.role, "reports.cost");
          return {
            data: {
              assets,
              departments: data.departments
                .filter((item) => assets.some((asset) => asset.departmentId === item.id))
                .map(({ id, name }) => ({ id, name })),
              workOrders,
              occurrences,
              calibration,
              kpis: {
                equipmentAvailability: assets.length
                  ? Math.round(
                      (assets.filter((item) =>
                        ["available", "in_use"].includes(item.operationalStatus),
                      ).length /
                        assets.length) *
                        100,
                    )
                  : 0,
                pmCompliance: occurrences.length
                  ? Math.round(
                      (occurrences.filter((item) => item.status === "completed").length /
                        occurrences.length) *
                        100,
                    )
                  : 0,
                calibrationCompliance: calibration.length
                  ? Math.round(
                      (calibration.filter((item) => item.result === "passed").length /
                        calibration.length) *
                        100,
                    )
                  : 0,
                openWorkOrders: workOrders.filter(
                  (item) => !["completed", "closed", "cancelled"].includes(item.status),
                ).length,
              },
              ...(costsAllowed ? { costs: [] } : {}),
            },
          };
        }),
      http: async () =>
        parseDto(
          apiEnvelopeSchema(reportSummarySchema),
          mapKeysToCamelCase(
            await apiRequest<unknown>(
              queryPath(apiEndpointPath("reports.summary"), {
                filters: Object.fromEntries(
                  Object.entries(query).filter(
                    (entry): entry is [string, string] => typeof entry[1] === "string",
                  ),
                ),
              }),
              { signal: options.signal },
            ),
          ),
        ) as unknown as ApiEnvelope<ReportSummary>,
    })();
  },
};

const readOnlyResourceError = () => {
  throw new ApiError({
    status: 405,
    code: "bad_request",
    messageKey: "errors.badRequest",
    message: "This resource is read-only.",
  });
};
const auditEventSchema = z
  .object({
    id: identifierSchema,
    actor: stringField,
    action: stringField,
    entity: stringField,
    timestamp: z.string(),
    actorId: identifierSchema.optional(),
    actorRole: z.string().optional(),
    recordId: identifierSchema.optional(),
    details: z.string().optional(),
  })
  .passthrough() as z.ZodType<AuditLog>;
const auditListSchema = apiListEnvelopeSchema(auditEventSchema);
export const auditApi = {
  async list(
    query: ApiListQuery = {},
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<AuditLog[]>> {
    return selectApiDriver({
      mock: async (): Promise<ApiEnvelope<AuditLog[]>> =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!["admin", "supervisor", "management"].includes(user.role))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "You do not have permission to view audit events.",
            });
          const data = dataStore
            .get()
            .auditLogs.filter(
              (entry) =>
                !query.search ||
                `${entry.actor} ${entry.action} ${entry.entity} ${entry.recordId ?? ""}`
                  .toLowerCase()
                  .includes(query.search.toLowerCase()),
            );
          const page = Math.max(1, Math.floor(query.page ?? 1));
          const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 25)));
          return {
            data: data.slice((page - 1) * perPage, page * perPage),
            meta: {
              page,
              perPage,
              total: data.length,
              lastPage: Math.max(1, Math.ceil(data.length / perPage)),
            },
          };
        }),
      http: async () =>
        parseDto(
          auditListSchema,
          mapKeysToCamelCase(
            await apiRequest<unknown>(queryPath(apiEndpointPath("audit.list"), query), {
              signal: options.signal,
            }),
          ),
        ),
    })();
  },
  create: readOnlyResourceError,
  update: readOnlyResourceError,
  remove: readOnlyResourceError,
};

export type AppNotification = Readonly<{
  id: string;
  userId: string;
  source: "contract_expiry" | "cylinder_test_due" | "low_stock" | "calibration_due";
  recordId: string;
  href: string;
  messageKey: string;
  createdAt: string;
  readAt?: string;
}>;
const notificationSchema = z
  .object({
    id: identifierSchema,
    userId: identifierSchema,
    source: z.enum(["contract_expiry", "cylinder_test_due", "low_stock", "calibration_due"]),
    recordId: identifierSchema,
    href: z.string().startsWith("/"),
    messageKey: z.string(),
    createdAt: z.string(),
    readAt: z.string().optional(),
  })
  .passthrough() as z.ZodType<AppNotification>;
const notificationListSchema = apiListEnvelopeSchema(notificationSchema);
const notificationCountSchema = apiEnvelopeSchema(
  z.object({ count: z.number().int().nonnegative() }),
);
const notificationSuccessSchema = apiEnvelopeSchema(z.object({ success: z.boolean() }));
const readNotifications = new Map<string, Set<string>>();
function activeNotifications(user: User): AppNotification[] {
  const data = dataStore.get();
  const generated = [
    ...data.contracts
      .filter(
        (item) =>
          item.status !== "expired" &&
          Date.parse(`${item.endDate}T23:59:59Z`) - Date.now() <= 90 * 86400000 &&
          Date.parse(`${item.endDate}T23:59:59Z`) >= Date.now(),
      )
      .map((item) => ({
        id: `contract:${item.id}`,
        source: "contract_expiry" as const,
        recordId: item.id,
        href: "/contracts",
        messageKey: "notifications.contractExpiry",
      })),
    ...data.cylinders
      .filter((item) => Date.parse(`${item.testDue}T23:59:59Z`) - Date.now() <= 30 * 86400000)
      .map((item) => ({
        id: `cylinder-test:${item.id}`,
        source: "cylinder_test_due" as const,
        recordId: item.id,
        href: "/cylinders",
        messageKey: "notifications.cylinderTestDue",
      })),
    ...data.parts
      .filter((item) => item.quantity - item.reserved <= item.minimum)
      .map((item) => ({
        id: `low-stock:${item.id}`,
        source: "low_stock" as const,
        recordId: item.id,
        href: "/inventory",
        messageKey: "notifications.lowStock",
      })),
    ...data.maintenanceOccurrences
      .filter((item) => item.status === "overdue")
      .map((item) => ({
        id: `maintenance:${item.id}`,
        source: "calibration_due" as const,
        recordId: item.id,
        href: "/maintenance",
        messageKey: "notifications.maintenanceDue",
      })),
  ];
  const readIds = readNotifications.get(user.id) ?? new Set<string>();
  return generated.map((item) => ({
    ...item,
    userId: user.id,
    createdAt: new Date().toISOString(),
    readAt: readIds.has(item.id) ? new Date().toISOString() : undefined,
  }));
}
export const notificationsApi = {
  async list(query: ApiListQuery = {}, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          const all = activeNotifications(user).filter(
            (item) => !query.filters?.unread || !item.readAt,
          );
          const page = Math.max(1, Math.floor(query.page ?? 1));
          const perPage = Math.min(100, Math.max(1, Math.floor(query.perPage ?? 25)));
          return {
            data: all.slice((page - 1) * perPage, page * perPage),
            meta: {
              page,
              perPage,
              total: all.length,
              lastPage: Math.max(1, Math.ceil(all.length / perPage)),
            },
          };
        }),
      http: async () =>
        parseDto(
          notificationListSchema,
          mapKeysToCamelCase(
            await apiRequest<unknown>(apiEndpointPath("notifications.list"), {
              signal: options.signal,
            }),
          ),
        ),
    })();
  },
  async unreadCount(options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => ({
          data: {
            count: activeNotifications(requireAuthenticatedUser()).filter((item) => !item.readAt)
              .length,
          },
        })),
      http: async () =>
        parseDto(
          notificationCountSchema,
          mapKeysToCamelCase(
            await apiRequest<unknown>(apiEndpointPath("notifications.count"), {
              signal: options.signal,
            }),
          ),
        ),
    })();
  },
  async markRead(id: string, options: { signal?: AbortSignal } = {}) {
    const parsedId = identifierSchema.safeParse(id);
    if (!parsedId.success) throw validationError({ id: "errors.validation" });
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          if (!activeNotifications(user).some((item) => item.id === id))
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "Notification not found.",
            });
          const ids = readNotifications.get(user.id) ?? new Set<string>();
          ids.add(id);
          readNotifications.set(user.id, ids);
          appendAuditLog(user, "mark_read", "notifications", id);
          return { data: { success: true } };
        }),
      http: async () =>
        parseDto(
          notificationSuccessSchema,
          mapKeysToCamelCase(
            await apiRequest<unknown>(
              apiEndpointPath("notifications.read").replace("{id}", encodeId(id)),
              { method: "POST", body: {}, signal: options.signal },
            ),
          ),
        ),
    })();
  },
  async markAllRead(options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, () => {
          const user = requireAuthenticatedUser();
          readNotifications.set(user.id, new Set(activeNotifications(user).map((item) => item.id)));
          appendAuditLog(user, "mark_all_read", "notifications");
          return { data: { success: true } };
        }),
      http: async () =>
        parseDto(
          notificationSuccessSchema,
          mapKeysToCamelCase(
            await apiRequest<unknown>(apiEndpointPath("notifications.readAll"), {
              method: "POST",
              body: {},
              signal: options.signal,
            }),
          ),
        ),
    })();
  },
};

export type UserCreateResult = Readonly<{ user: ManagedUser; temporaryPassword: string }>;
const managedUserInputSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    role: z.enum([
      "admin",
      "supervisor",
      "engineer",
      "technician",
      "department_user",
      "department_head",
      "ambulance",
      "storekeeper",
      "management",
    ]),
    departmentIds: z.array(identifierSchema).max(50),
  })
  .refine(
    (value) =>
      !["department_user", "department_head"].includes(value.role) ||
      value.departmentIds.length > 0,
    { path: ["departmentIds"], message: "errors.validation" },
  );
function generateTemporaryPassword() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return `Bio-${Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("")}9x!`;
}
function requireUserAdmin() {
  const user = requireAuthenticatedUser();
  if (user.role !== "admin")
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "User administration is forbidden.",
    });
  return user;
}

export const settingsApi = {
  async backup(options: { signal?: AbortSignal } = {}): Promise<ApiEnvelope<AppData>> {
    return selectApiDriver({
      mock: async (): Promise<ApiEnvelope<AppData>> =>
        mockCommand(options.signal, () => {
          const actor = requireUserAdmin();
          appendAuditLog(actor, "export", "backup");
          return { data: dataStore.get() };
        }),
      http: async () =>
        apiRequest<AppData>(apiEndpointPath("settings.backup"), { signal: options.signal }),
    })();
  },
};
function mapUserError(error: unknown): never {
  if (error instanceof ApiError) throw error;
  if (error instanceof AuthError && error.code === "permission-denied")
    throw new ApiError({
      status: 403,
      code: "forbidden",
      messageKey: "errors.forbidden",
      message: "This account operation is forbidden.",
    });
  if (error instanceof AuthError && error.code === "weak-password")
    throw validationError({ temporaryPassword: "users.temporaryPasswordPolicy" });
  if (error instanceof AuthError && error.code === "account-inactive")
    throw new ApiError({
      status: 404,
      code: "not_found",
      messageKey: "errors.notFound",
      message: "The account was not found.",
    });
  throw new ApiError({
    status: 500,
    code: "server",
    messageKey: "errors.server",
    message: "The account operation could not be completed.",
  });
}
async function getManagedUsers() {
  const users = await getAuthAdapter().listUsers?.();
  if (!users)
    throw new ApiError({
      status: 501,
      code: "server",
      messageKey: "errors.server",
      message: "User administration is unavailable.",
    });
  return users;
}
export const usersApi = {
  async list(query: ApiListQuery = {}, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, async () => {
          requireUserAdmin();
          let users = await getManagedUsers();
          if (query.search)
            users = users.filter((user) =>
              `${user.name} ${user.email} ${user.role}`
                .toLowerCase()
                .includes(query.search!.toLowerCase()),
            );
          if (query.filters?.role)
            users = users.filter((user) => user.role === query.filters!.role);
          if (query.filters?.active !== undefined)
            users = users.filter(
              (user) =>
                user.active ===
                (query.filters!.active === true || query.filters!.active === "true"),
            );
          return paginate(users, query);
        }),
      http: async () =>
        apiRequest<ManagedUser[]>(queryPath(apiEndpointPath("users.list"), query), {
          signal: options.signal,
        }),
    })();
  },
  async create(
    input: AuthUserInput,
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<UserCreateResult>> {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, async () => {
          const actor = requireUserAdmin();
          const parsed = managedUserInputSchema.safeParse(input);
          if (!parsed.success)
            throw validationError(
              Object.fromEntries(
                parsed.error.issues.map((issue) => [
                  String(issue.path[0] ?? "user"),
                  issue.message,
                ]),
              ),
            );
          const adapter = getAuthAdapter();
          const password = generateTemporaryPassword();
          try {
            if (!adapter.createUser)
              throw new ApiError({
                status: 501,
                code: "server",
                messageKey: "errors.server",
                message: "User creation is unavailable.",
              });
            await adapter.createUser(
              { ...parsed.data, email: parsed.data.email.toLowerCase() },
              password,
            );
            const created = (await getManagedUsers()).find(
              (item) => item.email.toLowerCase() === parsed.data.email.toLowerCase(),
            );
            if (!created)
              throw new ApiError({
                status: 500,
                code: "server",
                messageKey: "errors.server",
                message: "Created account could not be returned.",
              });
            appendAuditLog(
              actor,
              "create",
              "users",
              created.id,
              `Created account ${created.email}`,
            );
            return { data: { user: created, temporaryPassword: password } };
          } catch (error) {
            mapUserError(error);
          }
        }),
      http: async () =>
        apiRequest<UserCreateResult>(apiEndpointPath("users.create"), {
          method: "POST",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  async update(
    id: string,
    input: Partial<AuthUserInput> & { active?: boolean },
    options: { signal?: AbortSignal } = {},
  ) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, async () => {
          const actor = requireUserAdmin();
          const before = (await getManagedUsers()).find((item) => item.id === id);
          if (!before)
            throw new ApiError({
              status: 404,
              code: "not_found",
              messageKey: "errors.notFound",
              message: "The account was not found.",
            });
          if (id === actor.id && (input.role !== undefined || input.active === false))
            throw new ApiError({
              status: 403,
              code: "forbidden",
              messageKey: "errors.forbidden",
              message: "You cannot change your own administrator access.",
            });
          const otherAdmins = (await getManagedUsers()).filter(
            (item) => item.active && item.role === "admin" && item.id !== id,
          ).length;
          if (
            before.role === "admin" &&
            (input.active === false || (input.role !== undefined && input.role !== "admin")) &&
            otherAdmins === 0
          )
            throw new ApiError({
              status: 409,
              code: "conflict",
              messageKey: "errors.conflict",
              message: "The last active administrator cannot be removed.",
            });
          const adapter = getAuthAdapter();
          try {
            if (!adapter.updateUser)
              throw new ApiError({
                status: 501,
                code: "server",
                messageKey: "errors.server",
                message: "User update is unavailable.",
              });
            await adapter.updateUser(id, input);
            const updated = (await getManagedUsers()).find((item) => item.id === id);
            if (!updated)
              throw new ApiError({
                status: 404,
                code: "not_found",
                messageKey: "errors.notFound",
                message: "The account was not found.",
              });
            appendAuditLog(
              actor,
              input.active === undefined ? "update" : "status_change",
              "users",
              id,
              "Account settings updated",
            );
            return { data: updated };
          } catch (error) {
            mapUserError(error);
          }
        }),
      http: async () =>
        apiRequest<ManagedUser>(apiEndpointPath("users.update").replace("{id}", encodeId(id)), {
          method: "PATCH",
          body: input,
          signal: options.signal,
        }),
    })();
  },
  async unlock(id: string, options: { signal?: AbortSignal } = {}) {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, async () => {
          const actor = requireUserAdmin();
          const adapter = getAuthAdapter();
          try {
            if (!adapter.unlockUser)
              throw new ApiError({
                status: 501,
                code: "server",
                messageKey: "errors.server",
                message: "Account unlock is unavailable.",
              });
            await adapter.unlockUser(id);
            appendAuditLog(actor, "unlock", "users", id);
            return { data: { success: true } };
          } catch (error) {
            mapUserError(error);
          }
        }),
      http: async () =>
        apiRequest<{ success: boolean }>(
          apiEndpointPath("users.unlock").replace("{id}", encodeId(id)),
          { method: "POST", body: {}, signal: options.signal },
        ),
    })();
  },
  async resetPassword(
    id: string,
    options: { signal?: AbortSignal } = {},
  ): Promise<ApiEnvelope<UserCreateResult>> {
    return selectApiDriver({
      mock: async () =>
        mockCommand(options.signal, async () => {
          const actor = requireUserAdmin();
          const adapter = getAuthAdapter();
          const password = generateTemporaryPassword();
          try {
            if (!adapter.resetUserPassword)
              throw new ApiError({
                status: 501,
                code: "server",
                messageKey: "errors.server",
                message: "Password reset is unavailable.",
              });
            await adapter.resetUserPassword(id, password);
            const account = (await getManagedUsers()).find((item) => item.id === id);
            if (!account)
              throw new ApiError({
                status: 404,
                code: "not_found",
                messageKey: "errors.notFound",
                message: "The account was not found.",
              });
            appendAuditLog(actor, "password_reset", "users", id);
            return { data: { user: account, temporaryPassword: password } };
          } catch (error) {
            mapUserError(error);
          }
        }),
      http: async () =>
        apiRequest<UserCreateResult>(
          apiEndpointPath("users.resetPassword").replace("{id}", encodeId(id)),
          { method: "POST", body: {}, signal: options.signal },
        ),
    })();
  },
};
