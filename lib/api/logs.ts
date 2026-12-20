import type { LogAddendum, LogRun, LogRunItem, LogTemplate, User } from "../types";
import { can, canAny } from "../permissions";
import { appendAuditLog, getMockCurrentUser, requireAuthenticatedUser } from "./index";
import { createMemoryStore } from "./store";

const today = new Date().toISOString().slice(0, 10);
const templates: LogTemplate[] = [
  {
    id: "tpl-amb-daily",
    name: "Ambulance Daily Readiness",
    subjectType: "ambulance",
    frequency: "daily",
    shifts: ["once"],
    version: 1,
    active: true,
    items: [
      {
        id: "oxygen-pressure",
        category: "Safety",
        label: { en: "Oxygen cylinder pressure", ar: "ضغط أسطوانة الأكسجين" },
        inputType: "number",
        unit: "bar",
        minValue: 100,
        maxValue: 200,
        isCritical: true,
        requiredOnFail: "comment",
      },
      {
        id: "battery-level",
        category: "Vehicle",
        label: { en: "Battery level", ar: "مستوى البطارية" },
        inputType: "number",
        unit: "%",
        minValue: 70,
        maxValue: 100,
        isCritical: false,
      },
      {
        id: "defibrillator",
        category: "Clinical",
        label: { en: "Defibrillator ready", ar: "جاهزية مزيل الرجفان" },
        inputType: "passFail",
        isCritical: true,
        requiredOnFail: "comment",
      },
    ],
  },
  {
    id: "tpl-icu-round",
    name: "ICU Equipment Readiness",
    subjectType: "department",
    frequency: "daily",
    shifts: ["morning"],
    version: 1,
    active: true,
    items: [
      {
        id: "crash-cart",
        category: "Emergency",
        label: { en: "Crash cart check", ar: "فحص عربة الطوارئ" },
        inputType: "passFail",
        isCritical: true,
        requiredOnFail: "comment",
      },
      {
        id: "ventilator",
        category: "Equipment",
        label: { en: "Ventilator readiness", ar: "جاهزية جهاز التنفس" },
        inputType: "passFail",
        isCritical: true,
        requiredOnFail: "comment",
      },
    ],
  },
];

const runs: LogRun[] = Array.from({ length: 14 }, (_, index) => {
  const ambulance = `amb-0${(index % 4) + 1}`;
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - Math.floor(index / 2));
  const scheduledDate = date.toISOString().slice(0, 10);
  const failed = index === 3;
  return {
    id: `run-amb-${index + 1}`,
    templateId: "tpl-amb-daily",
    templateVersion: 1,
    subjectType: "ambulance",
    subjectId: ambulance,
    scheduledDate,
    shift: "once",
    status: index === 6 ? "Missed" : index === 4 ? "Late" : "Completed",
    startedAt: `${scheduledDate}T07:30:00Z`,
    submittedAt: index === 6 ? undefined : `${scheduledDate}T07:45:00Z`,
    performedBy: index % 2 ? "Ahmed Hassan" : "Abdulrahman Saad",
    overallResult: failed ? "Not ready" : index === 4 ? "Ready with notes" : "Ready",
    notes: failed ? "Defibrillator battery requires service." : "",
    signatureName: index === 6 ? undefined : "Abdulrahman Saad",
    lockedAt: index === 6 ? undefined : `${scheduledDate}T07:45:00Z`,
    linkedWorkOrderIds: failed ? ["wo-amb-003"] : [],
  };
});
runs.push({
  id: "run-icu-01",
  templateId: "tpl-icu-round",
  templateVersion: 1,
  subjectType: "department",
  subjectId: "dept-icu",
  scheduledDate: today,
  shift: "morning",
  status: "Pending",
  performedBy: "",
  overallResult: undefined,
  notes: "",
  linkedWorkOrderIds: [],
});

const items: LogRunItem[] = runs.flatMap(
  (run) =>
    templates
      .find((template) => template.id === run.templateId)
      ?.items.map((item) => ({
        runId: run.id,
        itemId: item.id,
        labelSnapshot: item.label,
        categorySnapshot: item.category,
        result:
          run.status === "Missed"
            ? "Not checked"
            : item.isCritical && run.overallResult === "Not ready"
              ? "Fail"
              : "Pass",
        numericValue:
          item.inputType === "number" ? (item.id === "oxygen-pressure" ? 145 : 92) : undefined,
        comment: run.overallResult === "Not ready" ? "Requires follow-up" : undefined,
      })) ?? [],
);
const initialState = { templates, runs, items, addenda: [] as LogAddendum[] };
type LogStoreState = typeof initialState;

function isLogStoreState(value: unknown): value is LogStoreState {
  if (!value || typeof value !== "object") return false;
  const state = value as Record<string, unknown>;
  if (!["templates", "runs", "items", "addenda"].every((key) => Array.isArray(state[key])))
    return false;
  const templates = state.templates as Array<Record<string, unknown>>;
  const runs = state.runs as Array<Record<string, unknown>>;
  const items = state.items as Array<Record<string, unknown>>;
  const addenda = state.addenda as Array<Record<string, unknown>>;
  return (
    templates.every(
      (template) =>
        typeof template.id === "string" &&
        typeof template.name === "string" &&
        Array.isArray(template.items),
    ) &&
    runs.every(
      (run) =>
        typeof run.id === "string" &&
        typeof run.templateId === "string" &&
        typeof run.subjectId === "string" &&
        typeof run.scheduledDate === "string",
    ) &&
    items.every((item) => typeof item.runId === "string" && typeof item.itemId === "string") &&
    addenda.every(
      (addendum) =>
        typeof addendum.runId === "string" &&
        typeof addendum.reason === "string" &&
        typeof addendum.addedAt === "string",
    )
  );
}

const logStore = createMemoryStore<LogStoreState>(initialState);
const canReadLogs = (user: User) => canAny(user.role, ["logs.view", "logs.view.own"]);

function canSeeRun(user: User, run: LogRun) {
  if (can(user.role, "logs.view")) return true;
  if (user.role === "ambulance")
    return run.subjectType === "ambulance" && run.subjectId === user.ambulanceId;
  if (run.performedBy === user.name) return true;
  return run.subjectType === "department" && user.departmentIds.includes(run.subjectId);
}

function canEditRun(user: User, run: LogRun) {
  if (
    user.role === "management" ||
    !canAny(user.role, [
      "logs.create",
      "logs.create.assigned",
      "logs.create.own",
      "ambulances.check",
    ])
  )
    return false;
  if (user.role === "ambulance")
    return run.subjectType === "ambulance" && run.subjectId === user.ambulanceId;
  if (run.subjectType === "department" && user.departmentIds.length)
    return user.departmentIds.includes(run.subjectId);
  return can(user.role, "logs.create") || run.performedBy === user.name;
}

function requireLogRead(user: User) {
  if (!canReadLogs(user)) throw new Error("Permission denied: view logs");
}

function accessibleRuns(user: User, state = logStore.get()) {
  requireLogRead(user);
  return state.runs.filter((run) => canSeeRun(user, run));
}

export const logTemplatesApi = {
  async list() {
    const user = requireAuthenticatedUser();
    requireLogRead(user);
    return logStore.get().templates.filter((template) => template.active);
  },
  async get(id: string) {
    const user = requireAuthenticatedUser();
    requireLogRead(user);
    return logStore.get().templates.find((template) => template.id === id);
  },
};

export const logRunsApi = {
  async list(filters?: { templateId?: string; subjectId?: string; from?: string; to?: string }) {
    const user = requireAuthenticatedUser();
    return accessibleRuns(user).filter(
      (run) =>
        (!filters?.templateId || run.templateId === filters.templateId) &&
        (!filters?.subjectId || run.subjectId === filters.subjectId) &&
        (!filters?.from || run.scheduledDate >= filters.from) &&
        (!filters?.to || run.scheduledDate <= filters.to),
    );
  },
  async get(id: string) {
    const user = requireAuthenticatedUser();
    return accessibleRuns(user).find((run) => run.id === id);
  },
  async items(runId: string) {
    const user = requireAuthenticatedUser();
    const run = accessibleRuns(user).find((item) => item.id === runId);
    if (!run) return [];
    return logStore.get().items.filter((item) => item.runId === runId);
  },
  async start(ambulanceId: string, shift = "once") {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["ambulances.check", "logs.create", "logs.create.own"]))
      throw new Error("Permission denied: start checklist");
    if (user.role === "ambulance" && user.ambulanceId !== ambulanceId)
      throw new Error("Ambulance access denied");
    const state = logStore.get();
    const existing = state.runs.find(
      (run) => run.subjectId === ambulanceId && run.scheduledDate === today && run.shift === shift,
    );
    if (existing) {
      if (existing.status === "Missed") throw new Error("This scheduled check is already closed");
      if (existing.startedAt || existing.lockedAt) return existing;
      const nextRun = {
        ...existing,
        startedAt: new Date().toISOString(),
        status: "In progress" as const,
        performedBy: user.name,
      };
      logStore.set({
        ...state,
        runs: state.runs.map((run) => (run.id === existing.id ? nextRun : run)),
      });
      appendAuditLog(user, "status_change", "logRuns", existing.id, "Checklist started");
      return nextRun;
    }
    const template = state.templates.find(
      (item) => item.subjectType === "ambulance" && item.active,
    );
    if (!template) throw new Error("No active ambulance checklist is configured");
    const id = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const run: LogRun = {
      id,
      templateId: template.id,
      templateVersion: template.version,
      subjectType: "ambulance",
      subjectId: ambulanceId,
      scheduledDate: today,
      shift,
      status: "In progress",
      startedAt: new Date().toISOString(),
      performedBy: user.name,
      notes: "",
      linkedWorkOrderIds: [],
    };
    const runItems = template.items.map((item) => ({
      runId: id,
      itemId: item.id,
      labelSnapshot: item.label,
      categorySnapshot: item.category,
      result: "Not checked" as const,
    }));
    logStore.set({ ...state, runs: [...state.runs, run], items: [...state.items, ...runItems] });
    appendAuditLog(user, "create", "logRuns", id, `Started ${template.name}`);
    return run;
  },
  async updateItem(runId: string, itemId: string, input: Partial<LogRunItem>) {
    const user = requireAuthenticatedUser();
    const state = logStore.get();
    const run = state.runs.find((item) => item.id === runId);
    if (!run || !canSeeRun(user, run)) return undefined;
    if (!canEditRun(user, run)) throw new Error("Permission denied: update checklist");
    if (run.lockedAt || run.status === "Completed")
      throw new Error("Submitted checklist records are immutable");
    const current = state.items.find((item) => item.runId === runId && item.itemId === itemId);
    if (!current) return undefined;
    const allowed = [
      "result",
      "numericValue",
      "textValue",
      "expiryDate",
      "comment",
      "photoUrl",
    ] as const;
    const changes = Object.fromEntries(
      allowed.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]),
    );
    const updated = { ...current, ...changes };
    logStore.set({
      ...state,
      items: state.items.map((item) =>
        item.runId === runId && item.itemId === itemId ? updated : item,
      ),
    });
    appendAuditLog(user, "update", "logRunItems", runId, `Updated checklist item ${itemId}`);
    return updated;
  },
  async submit(id: string, input: Pick<LogRun, "overallResult" | "notes" | "signatureName">) {
    const user = requireAuthenticatedUser();
    const state = logStore.get();
    const run = state.runs.find((item) => item.id === id);
    if (!run || !canSeeRun(user, run)) return undefined;
    if (!canEditRun(user, run)) throw new Error("Permission denied: submit checklist");
    if (run.lockedAt || run.status === "Completed") return run;
    const template = state.templates.find((item) => item.id === run.templateId);
    const runItems = state.items.filter((item) => item.runId === id);
    const incomplete = runItems.some((item) => item.result === "Not checked");
    const missingFailureNote = runItems.some((item) => {
      const templateItem = template?.items.find((candidate) => candidate.id === item.itemId);
      return (
        item.result === "Fail" && Boolean(templateItem?.requiredOnFail) && !item.comment?.trim()
      );
    });
    if (incomplete || missingFailureNote)
      throw new Error(
        "Complete every checklist item and add required failure notes before submitting",
      );
    const timestamp = new Date().toISOString();
    const updated: LogRun = {
      ...run,
      ...input,
      status: "Completed",
      submittedAt: timestamp,
      lockedAt: timestamp,
    };
    logStore.set({ ...state, runs: state.runs.map((item) => (item.id === id ? updated : item)) });
    appendAuditLog(
      user,
      "status_change",
      "logRuns",
      id,
      `Checklist submitted: ${input.overallResult ?? "result not recorded"}`,
    );
    return updated;
  },
};

export const logAddendaApi = {
  async list(runId: string) {
    const user = requireAuthenticatedUser();
    const run = accessibleRuns(user).find((item) => item.id === runId);
    return run ? logStore.get().addenda.filter((item) => item.runId === runId) : [];
  },
  async create(input: Omit<LogAddendum, "addedAt">) {
    const user = requireAuthenticatedUser();
    if (!can(user.role, "logs.addendum")) throw new Error("Permission denied: addendum");
    if (!input.reason.trim()) throw new Error("An addendum reason is required");
    const state = logStore.get();
    const run = state.runs.find((item) => item.id === input.runId);
    if (!run || !run.lockedAt) throw new Error("Addenda are only allowed for submitted records");
    const entry: LogAddendum = { ...input, addedBy: user.name, addedAt: new Date().toISOString() };
    logStore.set({ ...state, addenda: [...state.addenda, entry] });
    appendAuditLog(user, "create", "logAddenda", input.runId, "Added correction addendum");
    return entry;
  },
};

export function generateDueRuns(date: string) {
  const user = getMockCurrentUser();
  return user && canReadLogs(user)
    ? logStore.get().runs.filter((run) => run.scheduledDate === date && canSeeRun(user, run)).length
    : 0;
}

export function closeOverdueRuns(date: string) {
  const user = requireAuthenticatedUser();
  if (!canAny(user.role, ["logs.create", "logs.create.assigned"]))
    throw new Error("Permission denied: close overdue checks");
  const state = logStore.get();
  const overdue = state.runs.filter(
    (run) => run.scheduledDate < date && run.status === "Pending" && canSeeRun(user, run),
  );
  if (!overdue.length) return state.runs.filter((run) => run.status === "Missed").length;
  const ids = new Set(overdue.map((run) => run.id));
  logStore.set({
    ...state,
    runs: state.runs.map((run) => (ids.has(run.id) ? { ...run, status: "Missed" as const } : run)),
  });
  overdue.forEach((run) =>
    appendAuditLog(user, "status_change", "logRuns", run.id, "Marked missed after schedule close"),
  );
  return logStore.get().runs.filter((run) => run.status === "Missed").length;
}

export function getLogRunItems() {
  const visibleIds = new Set(getLogRuns().map((run) => run.id));
  return logStore.get().items.filter((item) => visibleIds.has(item.runId));
}
export function getLogTemplates() {
  const user = getMockCurrentUser();
  return user && canReadLogs(user)
    ? logStore.get().templates.filter((template) => template.active)
    : [];
}
export function getLogRuns() {
  const user = getMockCurrentUser();
  return user && canReadLogs(user) ? logStore.get().runs.filter((run) => canSeeRun(user, run)) : [];
}
export function getLogAddenda() {
  const visibleIds = new Set(getLogRuns().map((run) => run.id));
  return logStore.get().addenda.filter((item) => visibleIds.has(item.runId));
}
export function getLogSubjectName(subjectId: string) {
  return subjectId.startsWith("amb-")
    ? `Ambulance ${subjectId.slice(-2)}`
    : subjectId === "dept-icu"
      ? "Intensive Care Unit"
      : subjectId;
}
export function getLogCompliance(runList: LogRun[]) {
  const completed = runList.filter((run) => run.status === "Completed" || run.status === "Late");
  return runList.length ? Math.round((completed.length / runList.length) * 100) : 0;
}
export type { LogRun, LogRunItem, LogTemplate, LogAddendum };
