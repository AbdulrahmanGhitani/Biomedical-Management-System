import { z } from "zod";
import type {
  AppData,
  Ambulance,
  Asset,
  AssetMovement,
  CalibrationRecord,
  Contract,
  Cylinder,
  CylinderEvent,
  Department,
  MaintenanceOccurrence,
  MaintenancePlan,
  Role,
  SparePart,
  StockMovement,
  User,
  Vendor,
  WorkOrder,
} from "../types";
import { can, canAny } from "../permissions";
import { AuthError } from "../auth/types";
import { getMockSessionUser } from "../auth/mock-adapter";
import { createMemoryStore } from "./store";
import { ApiError } from "./contracts";

const unrestrictedRoles: Role[] = ["admin", "supervisor", "engineer", "management"];
const servicePermissions: Record<
  ServiceEntity,
  Record<"view" | "create" | "update" | "delete", string[]>
> = {
  assets: {
    view: ["assets.view", "assets.view.own"],
    create: ["assets.manage"],
    update: ["assets.manage"],
    delete: ["assets.delete"],
  },
  departments: {
    view: ["departments.view", "departments.own.view"],
    create: ["departments.manage"],
    update: ["departments.manage"],
    delete: ["departments.delete"],
  },
  workOrders: {
    view: ["workOrders.view", "workOrders.own.view"],
    create: ["workOrders.manage", "workOrders.create"],
    update: ["workOrders.manage", "workOrders.update"],
    delete: ["workOrders.delete"],
  },
  ambulances: {
    view: ["ambulances.view"],
    create: ["ambulances.manage"],
    update: ["ambulances.manage", "ambulances.check"],
    delete: ["ambulances.delete"],
  },
  cylinders: {
    view: ["cylinders.view"],
    create: ["cylinders.admin"],
    update: ["cylinders.admin"],
    delete: ["cylinders.admin"],
  },
  vendors: {
    view: ["contracts.view"],
    create: ["contracts.manage"],
    update: ["contracts.manage"],
    delete: ["contracts.manage"],
  },
  contracts: {
    view: ["contracts.view"],
    create: ["contracts.manage"],
    update: ["contracts.manage"],
    delete: ["contracts.manage"],
  },
  parts: {
    view: ["inventory.view"],
    create: ["inventory.manage"],
    update: ["inventory.manage"],
    delete: ["inventory.manage"],
  },
  maintenancePlans: {
    view: ["maintenance.view"],
    create: ["maintenance.manage"],
    update: ["maintenance.manage"],
    delete: ["maintenance.delete"],
  },
  maintenanceOccurrences: {
    view: ["maintenance.view"],
    create: ["maintenance.manage"],
    update: ["maintenance.manage"],
    delete: ["maintenance.delete"],
  },
  calibrationRecords: {
    view: ["maintenance.view"],
    create: ["maintenance.manage"],
    update: ["maintenance.manage"],
    delete: ["maintenance.delete"],
  },
};

export function canAccessDepartment(user: User, departmentId: string) {
  return unrestrictedRoles.includes(user.role) || user.departmentIds.includes(departmentId);
}
function permits(
  user: User,
  entity: ServiceEntity,
  action: "view" | "create" | "update" | "delete",
) {
  const required = servicePermissions[entity][action];
  return canAny(user.role, required);
}
function departmentFor(item: { departmentId?: string; assetId?: string }, data: AppData) {
  if (item.departmentId) return item.departmentId;
  if (item.assetId) return data.assets.find((asset) => asset.id === item.assetId)?.departmentId;
  return undefined;
}
function canSeeItem(
  user: User,
  key: string,
  item: { id: string; departmentId?: string; assetId?: string; ambulanceId?: string },
  data: AppData,
) {
  if (key === "departments") return canAccessDepartment(user, item.id);
  if (key === "ambulances" && user.role === "ambulance") return item.id === user.ambulanceId;
  if (key === "cylinders" && user.role === "ambulance")
    return item.ambulanceId === user.ambulanceId;
  if (["cylinders", "maintenancePlans", "vendors", "contracts", "parts"].includes(key)) return true;
  const departmentId = departmentFor(item, data);
  if (departmentId) return canAccessDepartment(user, departmentId);
  return unrestrictedRoles.includes(user.role);
}

const departments: Department[] = [
  {
    id: "dept-icu",
    name: "Intensive Care Unit",
    nameAr: "العناية المركزة",
    building: "Main Hospital",
    floor: "3",
    head: "Dr. Hany Ibrahim",
    phone: "02 2458 3110",
  },
  {
    id: "dept-er",
    name: "Emergency Department",
    nameAr: "قسم الطوارئ",
    building: "Main Hospital",
    floor: "G",
    head: "Dr. Salma Youssef",
    phone: "02 2458 3100",
  },
  {
    id: "dept-or",
    name: "Operating Rooms",
    nameAr: "غرف العمليات",
    building: "Surgical Wing",
    floor: "2",
    head: "Dr. Karim Adel",
    phone: "02 2458 3220",
  },
  {
    id: "dept-nicu",
    name: "NICU",
    nameAr: "رعاية حديثي الولادة",
    building: "Women & Children",
    floor: "2",
    head: "Dr. Mona Fathy",
    phone: "02 2458 3312",
  },
  {
    id: "dept-rad",
    name: "Radiology",
    nameAr: "الأشعة",
    building: "Diagnostic Center",
    floor: "1",
    head: "Dr. Omar Tarek",
    phone: "02 2458 3400",
  },
  {
    id: "dept-lab",
    name: "Laboratory",
    nameAr: "المعمل",
    building: "Diagnostic Center",
    floor: "G",
    head: "Dr. Dina Ashraf",
    phone: "02 2458 3410",
  },
  {
    id: "dept-cardiology",
    name: "Cardiology",
    nameAr: "القلب",
    building: "Main Hospital",
    floor: "4",
    head: "Dr. Sherif Nabil",
    phone: "02 2458 3510",
  },
  {
    id: "dept-dialysis",
    name: "Dialysis",
    nameAr: "الغسيل الكلوي",
    building: "Main Hospital",
    floor: "1",
    head: "Dr. Amr Hassan",
    phone: "02 2458 3610",
  },
];
const assets: Asset[] = [
  {
    id: "asset-001",
    assetTag: "BIO-ICU-001",
    name: "Intensive Care Ventilator",
    nameAr: "جهاز تنفس صناعي",
    category: "Ventilator",
    manufacturer: "Dräger",
    model: "Evita V500",
    serialNumber: "EV5-88421",
    departmentId: "dept-icu",
    room: "ICU-03",
    riskClass: "life_support",
    lifecycleStatus: "active",
    operationalStatus: "in_use",
    warrantyEnd: "2027-04-18",
    nextPmDue: "2026-10-20",
  },
  {
    id: "asset-002",
    assetTag: "BIO-ER-014",
    name: "Patient Monitor",
    nameAr: "جهاز مراقبة المريض",
    category: "Patient Monitor",
    manufacturer: "Philips",
    model: "IntelliVue MX450",
    serialNumber: "MX-220491",
    departmentId: "dept-er",
    room: "Resus Bay 2",
    riskClass: "high",
    lifecycleStatus: "active",
    operationalStatus: "under_maintenance",
    warrantyEnd: "2026-11-02",
    nextPmDue: "2026-11-08",
  },
  {
    id: "asset-003",
    assetTag: "BIO-OR-008",
    name: "Anesthesia Workstation",
    nameAr: "جهاز تخدير",
    category: "Anesthesia",
    manufacturer: "GE Healthcare",
    model: "Aisys CS2",
    serialNumber: "AIC-771920",
    departmentId: "dept-or",
    room: "OR 4",
    riskClass: "life_support",
    lifecycleStatus: "active",
    operationalStatus: "available",
    warrantyEnd: "2028-02-14",
    nextPmDue: "2026-12-11",
  },
  {
    id: "asset-004",
    assetTag: "BIO-NICU-006",
    name: "Neonatal Incubator",
    nameAr: "حضانة أطفال",
    category: "Incubator",
    manufacturer: "Atom",
    model: "V-850",
    serialNumber: "AT-991204",
    departmentId: "dept-nicu",
    room: "NICU 2",
    riskClass: "high",
    lifecycleStatus: "active",
    operationalStatus: "out_of_service",
    warrantyEnd: "2026-09-30",
    nextPmDue: "2026-10-17",
  },
  {
    id: "asset-005",
    assetTag: "BIO-CAR-003",
    name: "12-lead ECG Machine",
    nameAr: "جهاز رسم قلب",
    category: "ECG",
    manufacturer: "Schiller",
    model: "AT-102",
    serialNumber: "SCH-440812",
    departmentId: "dept-cardiology",
    room: "Cardio Lab 1",
    riskClass: "medium",
    lifecycleStatus: "active",
    operationalStatus: "available",
    nextPmDue: "2027-01-12",
  },
];
const workOrders: WorkOrder[] = [
  {
    id: "wo-001",
    number: "WO-2026-0142",
    title: "Ventilator high pressure alarm",
    assetId: "asset-001",
    departmentId: "dept-icu",
    priority: "critical",
    status: "in_progress",
    assignee: "Ahmed Hassan",
    dueDate: "2026-10-15",
    createdAt: "2026-10-14",
    source: "Doctor request",
  },
  {
    id: "wo-002",
    number: "WO-2026-0141",
    title: "Monitor battery replacement",
    assetId: "asset-002",
    departmentId: "dept-er",
    priority: "high",
    status: "awaiting_parts",
    assignee: "Abdulrahman Saad",
    dueDate: "2026-10-16",
    createdAt: "2026-10-13",
    source: "Technician",
  },
  {
    id: "wo-003",
    number: "WO-2026-0138",
    title: "Neonatal incubator not heating",
    assetId: "asset-004",
    departmentId: "dept-nicu",
    priority: "critical",
    status: "submitted",
    dueDate: "2026-10-15",
    createdAt: "2026-10-15",
    source: "Doctor request",
  },
  {
    id: "wo-004",
    number: "WO-2026-0136",
    title: "Quarterly PM — anesthesia workstation",
    assetId: "asset-003",
    departmentId: "dept-or",
    priority: "medium",
    status: "completed",
    assignee: "Omar Khaled",
    dueDate: "2026-10-14",
    createdAt: "2026-10-10",
    source: "Scheduled PM",
  },
];
const ambulances: Ambulance[] = [
  {
    id: "amb-01",
    identifier: "Ambulance 01",
    plate: "س ن ب 421",
    model: "Toyota Hiace 2023",
    station: "Main Gate",
    status: "ready",
    checkFrequency: "daily",
    lastCheck: "2026-10-15",
  },
  {
    id: "amb-02",
    identifier: "Ambulance 02",
    plate: "س ن ب 422",
    model: "Mercedes Sprinter 2022",
    station: "Main Gate",
    status: "ready_notes",
    checkFrequency: "per-shift",
    lastCheck: "2026-10-15",
  },
  {
    id: "amb-03",
    identifier: "Ambulance 03",
    plate: "س ن ب 423",
    model: "Toyota Hiace 2021",
    station: "West Station",
    status: "not_ready",
    checkFrequency: "daily",
    lastCheck: "2026-10-14",
  },
  {
    id: "amb-04",
    identifier: "Ambulance 04",
    plate: "س ن ب 424",
    model: "Fiat Ducato 2020",
    station: "West Station",
    status: "ready",
    checkFrequency: "daily",
    lastCheck: "2026-10-15",
  },
];
const maintenancePlans: MaintenancePlan[] = [
  {
    id: "plan-01",
    name: "Ventilator quarterly PM",
    category: "Ventilator",
    intervalDays: 90,
    active: true,
  },
  {
    id: "plan-02",
    name: "Patient monitor electrical safety",
    category: "Patient Monitor",
    intervalDays: 180,
    active: true,
  },
];
const maintenanceOccurrences: MaintenanceOccurrence[] = [
  {
    id: "occ-01",
    planId: "plan-01",
    assetId: "asset-001",
    dueDate: "2026-10-15",
    status: "due_soon",
  },
  {
    id: "occ-02",
    planId: "plan-02",
    assetId: "asset-002",
    dueDate: "2026-10-12",
    status: "overdue",
  },
  {
    id: "occ-03",
    planId: "plan-01",
    assetId: "asset-003",
    dueDate: "2026-10-14",
    status: "completed",
  },
];
const calibrationRecords: CalibrationRecord[] = [];
const users: User[] = [
  {
    id: "demo-admin",
    name: "Demo Administrator",
    email: "admin@bms.suez.local",
    role: "admin",
    departmentIds: [],
    active: true,
  },
  {
    id: "demo-supervisor",
    name: "Abdulrahman Saad",
    email: "supervisor@bms.suez.local",
    role: "supervisor",
    departmentIds: [],
    active: true,
  },
  {
    id: "demo-engineer",
    name: "Ahmed Hassan",
    email: "engineer@bms.suez.local",
    role: "engineer",
    departmentIds: [],
    active: true,
  },
  {
    id: "demo-technician",
    name: "Omar Khaled",
    email: "technician@bms.suez.local",
    role: "technician",
    departmentIds: ["dept-icu"],
    active: true,
  },
  {
    id: "user-icu-head",
    name: "Dr. Hany Ibrahim",
    email: "icu.head@bms.suez.local",
    role: "department_head",
    departmentIds: ["dept-icu"],
    isHead: true,
    active: true,
  },
  {
    id: "user-icu-staff",
    name: "Nour Adel",
    email: "icu.staff@bms.suez.local",
    role: "department_user",
    departmentIds: ["dept-icu"],
    active: true,
  },
  {
    id: "user-er-head",
    name: "Dr. Salma Youssef",
    email: "er.head@bms.suez.local",
    role: "department_head",
    departmentIds: ["dept-er"],
    isHead: true,
    active: true,
  },
  {
    id: "user-er-staff",
    name: "Youssef Ali",
    email: "er.staff@bms.suez.local",
    role: "department_user",
    departmentIds: ["dept-er"],
    active: true,
  },
  {
    id: "demo-ambulance",
    name: "Ambulance Staff",
    email: "ambulance@bms.suez.local",
    role: "ambulance",
    departmentIds: [],
    active: true,
    ambulanceId: "amb-01",
  },
  {
    id: "demo-storekeeper",
    name: "Storekeeper",
    email: "storekeeper@bms.suez.local",
    role: "storekeeper",
    departmentIds: [],
    active: true,
  },
  {
    id: "demo-management",
    name: "Read-only Management",
    email: "management@bms.suez.local",
    role: "management",
    departmentIds: [],
    active: true,
  },
];
const cylinders: Cylinder[] = [
  ...Array.from({ length: 24 }, (_, index): Cylinder => ({
    id: `cyl-o2-${index + 1}`,
    cylinderId: `O2-${String(41 + index).padStart(4, "0")}`,
    gasType: "Oxygen",
    size: 40,
    status: index < 18 ? "full" : index < 21 ? "in_use" : index < 23 ? "empty" : "awaiting_refill",
    location:
      index < 18
        ? "Central Store"
        : index < 21
          ? ["ICU", "Emergency", "Ambulance 01"][index - 18]
          : "Central Store",
    testDue: index === 23 ? "2026-09-01" : "2027-02-14",
    hydrostaticExpiry: index === 23 ? "2026-09-01" : "2027-02-14",
    lastFillDate: "2026-10-12",
    owner: "bms.suez",
    serial: `SN-O2-${index + 1}`,
    minimumStock: 4,
    ambulanceId: index === 20 ? "amb-01" : undefined,
  })),
  {
    id: "n2o-1",
    cylinderId: "N2O-0018",
    gasType: "Nitrous oxide",
    size: 20,
    status: "full",
    location: "Central Store",
    testDue: "2027-01-16",
    minimumStock: 1,
  },
  {
    id: "co2-1",
    cylinderId: "CO2-0007",
    gasType: "Carbon dioxide",
    size: 10,
    status: "in_use",
    location: "Laboratory",
    testDue: "2027-04-10",
    minimumStock: 1,
  },
  {
    id: "air-1",
    cylinderId: "AIR-0092",
    gasType: "Medical air",
    size: 40,
    status: "full",
    location: "Operating Rooms",
    testDue: "2027-05-19",
    minimumStock: 2,
  },
  {
    id: "n-1",
    cylinderId: "N-0031",
    gasType: "Nitrogen",
    size: 40,
    status: "empty",
    location: "Central Store",
    testDue: "2026-10-28",
    minimumStock: 1,
  },
];
const cylinderEvents: CylinderEvent[] = [
  {
    id: "evt-1",
    cylinderId: "O2-0061",
    type: "issued",
    date: "2026-10-19T10:45:00.000Z",
    from: "Central Store",
    to: "Ambulance 01",
    actor: "Abdulrahman Saad",
    gasType: "Oxygen",
  },
];
const vendors: Vendor[] = [
  {
    id: "vendor-nile",
    name: "Nile Medical Technologies",
    type: "Service provider",
    contact: "Mahmoud El-Sayed",
    phone: "02 2458 7780",
    rating: 4.8,
  },
  {
    id: "vendor-philips",
    name: "Philips Egypt",
    type: "Manufacturer",
    contact: "Hesham Fouad",
    phone: "02 2528 1200",
    rating: 4.5,
  },
  {
    id: "vendor-alfa",
    name: "Alfa Scientific Supplies",
    type: "Supplier",
    contact: "Rania Ahmed",
    phone: "02 3341 9022",
    rating: 4.2,
  },
  {
    id: "vendor-ge",
    name: "GE Healthcare",
    type: "Manufacturer",
    contact: "Service Desk",
    phone: "02 2528 1000",
    rating: 4.4,
  },
];
const contracts: Contract[] = [
  {
    id: "contract-014",
    reference: "CON-2026-014",
    vendorId: "vendor-nile",
    startDate: "2026-01-01",
    endDate: "2027-01-15",
    status: "expiring",
    type: "Full service",
    scope: "Ventilators, monitors, and critical care equipment",
    costCents: 1250000,
  },
  {
    id: "contract-009",
    reference: "CON-2026-009",
    vendorId: "vendor-philips",
    startDate: "2026-06-01",
    endDate: "2027-05-31",
    status: "active",
    type: "PM only",
    scope: "Patient monitoring equipment",
    costCents: 840000,
  },
  {
    id: "warranty-044",
    reference: "WAR-2025-044",
    vendorId: "vendor-ge",
    startDate: "2025-10-10",
    endDate: "2026-10-09",
    status: "expired",
    type: "Warranty extension",
    scope: "Operating room anesthesia workstations",
    costCents: 0,
  },
];
const parts: SparePart[] = [
  {
    id: "part-bat-mx450",
    code: "BAT-MX450",
    name: "Patient monitor battery",
    quantity: 4,
    reserved: 1,
    minimum: 6,
    unit: "each",
    location: "Cabinet A-03",
    category: "Batteries",
  },
  {
    id: "part-ecg-paper",
    code: "ECG-PAPER-A4",
    name: "ECG thermal paper",
    quantity: 18,
    reserved: 0,
    minimum: 10,
    unit: "rolls",
    location: "Shelf B-01",
    category: "Consumables",
  },
  {
    id: "part-vnt-filter",
    code: "VNT-FLT-500",
    name: "Ventilator breathing filter",
    quantity: 12,
    reserved: 2,
    minimum: 8,
    unit: "each",
    location: "Cabinet A-07",
    category: "Filters",
  },
  {
    id: "part-inf-door",
    code: "INF-DOOR-01",
    name: "Infusion pump door latch",
    quantity: 2,
    reserved: 0,
    minimum: 4,
    unit: "each",
    location: "Drawer C-02",
    category: "Mechanical",
  },
  {
    id: "part-def-pad",
    code: "DEF-PAD-AD",
    name: "Adult defibrillator pads",
    quantity: 9,
    reserved: 1,
    minimum: 6,
    unit: "pairs",
    location: "Shelf B-08",
    category: "Accessories",
  },
];
const stockMovements: StockMovement[] = [];

const seed: AppData = {
  departments,
  assets,
  assetMovements: [
    {
      id: "move-001",
      assetId: "asset-001",
      fromDepartmentId: "dept-er",
      fromRoom: "Resus Bay 1",
      toDepartmentId: "dept-icu",
      toRoom: "ICU-03",
      date: "2026-10-04T09:20:00.000Z",
      reason: "Clinical capacity request",
      requestedBy: "Demo Supervisor",
      approvedBy: "Biomedical Engineering",
      receivedBy: "ICU charge nurse",
      status: "completed",
    },
    {
      id: "move-002",
      assetId: "asset-001",
      fromDepartmentId: "dept-icu",
      fromRoom: "ICU-02",
      toDepartmentId: "dept-icu",
      toRoom: "ICU-03",
      date: "2026-10-11T13:45:00.000Z",
      reason: "Room reallocation",
      requestedBy: "Demo Supervisor",
      approvedBy: "Biomedical Engineering",
      receivedBy: "ICU charge nurse",
      status: "completed",
    },
    {
      id: "move-003",
      assetId: "asset-002",
      fromDepartmentId: "dept-er",
      fromRoom: "Triage",
      toDepartmentId: "dept-er",
      toRoom: "Resus Bay 2",
      date: "2026-10-07T11:00:00.000Z",
      reason: "Equipment rotation",
      requestedBy: "Demo Supervisor",
      approvedBy: "Biomedical Engineering",
      receivedBy: "ER charge nurse",
      status: "completed",
    },
  ],
  workOrders,
  ambulances,
  cylinders,
  cylinderEvents,
  vendors,
  contracts,
  parts,
  stockMovements,
  purchaseRequests: [],
  notifications: [],
  users,
  auditLogs: [],
  maintenancePlans,
  maintenanceOccurrences,
  calibrationRecords,
};
const dataStore = createMemoryStore(seed);

export type ListOptions = { includeDeleted?: boolean; onlyDeleted?: boolean };
export type AssetListOptions = ListOptions & { departmentId?: string; maintenanceOnly?: boolean };
export type ServiceEntity =
  | "assets"
  | "departments"
  | "workOrders"
  | "ambulances"
  | "cylinders"
  | "vendors"
  | "contracts"
  | "parts"
  | "maintenancePlans"
  | "maintenanceOccurrences"
  | "calibrationRecords";
type SoftDeletable = { deletedAt?: string; deletedBy?: string };
type ServiceRecord = {
  id: string;
  departmentId?: string;
  assetId?: string;
  ambulanceId?: string;
} & SoftDeletable;

export function getMockCurrentUser() {
  return getMockSessionUser();
}

export function requireAuthenticatedUser(): User {
  const user = getMockCurrentUser();
  if (!user) throw new AuthError("session-expired", "A valid session is required.");
  return user;
}

export function subscribeMockState(listener: () => void) {
  return dataStore.subscribe(listener);
}

function filterDataForUser(data: AppData, user: User): AppData {
  const visible = <T extends ServiceRecord>(
    key: ServiceEntity,
    collection: T[],
    permissionSet = servicePermissions[key].view,
  ) => {
    if (!canAny(user.role, permissionSet)) return [];
    return collection.filter((item) => !item.deletedAt && canSeeItem(user, key, item, data));
  };
  const canSeeAudit = can(user.role, "logs.view") || can(user.role, "settings.view");
  return {
    ...data,
    departments: visible("departments", data.departments),
    assets: visible("assets", data.assets),
    assetMovements: data.assetMovements.filter((movement) =>
      visible("assets", data.assets).some((asset) => asset.id === movement.assetId),
    ),
    workOrders: visible("workOrders", data.workOrders),
    ambulances: visible("ambulances", data.ambulances),
    cylinders: visible("cylinders", data.cylinders),
    cylinderEvents:
      user.role === "ambulance"
        ? data.cylinderEvents.filter((event) =>
            data.cylinders.some(
              (cylinder) =>
                cylinder.cylinderId === event.cylinderId &&
                cylinder.ambulanceId === user.ambulanceId,
            ),
          )
        : data.cylinderEvents,
    vendors: visible("vendors", data.vendors),
    contracts: visible("contracts", data.contracts),
    parts: visible("parts", data.parts),
    stockMovements: can(user.role, "inventory.view") ? data.stockMovements : [],
    purchaseRequests: can(user.role, "inventory.view") ? data.purchaseRequests : [],
    notifications: data.notifications.filter((item) => item.userId === user.id && !item.resolvedAt),
    maintenancePlans: visible("maintenancePlans", data.maintenancePlans),
    maintenanceOccurrences: visible("maintenanceOccurrences", data.maintenanceOccurrences),
    calibrationRecords: visible("calibrationRecords", data.calibrationRecords),
    users: can(user.role, "settings.view") ? data.users : [],
    auditLogs: canSeeAudit
      ? data.auditLogs.filter((entry) => can(user.role, "logs.view") || entry.actorId === user.id)
      : [],
  };
}

function emptyData(): AppData {
  const data = dataStore.get();
  return {
    ...data,
    departments: [],
    assets: [],
    assetMovements: [],
    workOrders: [],
    ambulances: [],
    cylinders: [],
    cylinderEvents: [],
    vendors: [],
    contracts: [],
    parts: [],
    stockMovements: [],
    purchaseRequests: [],
    notifications: [],
    users: [],
    auditLogs: [],
    maintenancePlans: [],
    maintenanceOccurrences: [],
    calibrationRecords: [],
  };
}

export function getMockData() {
  const user = getMockCurrentUser();
  return user ? filterDataForUser(dataStore.get(), user) : emptyData();
}

export function getServerMockData() {
  return emptyData();
}

export function appendAuditLog(
  actor: User,
  action: string,
  entity: string,
  recordId?: string,
  details?: string,
) {
  const data = dataStore.get();
  const entry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    actor: actor.name,
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entity,
    recordId,
    details,
    timestamp: new Date().toISOString(),
  };
  dataStore.set({ ...data, auditLogs: [...data.auditLogs, entry] });
  return entry;
}

export function appendAuthAudit(action: string, actor?: User, details?: string) {
  const data = dataStore.get();
  const entry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    actor: actor?.name ?? "Authentication system",
    actorId: actor?.id,
    actorRole: actor?.role,
    action,
    entity: "authentication",
    details,
    timestamp: new Date().toISOString(),
  };
  dataStore.set({ ...data, auditLogs: [...data.auditLogs, entry] });
  return entry;
}

export function syncAuthUser(user: User) {
  const data = dataStore.get();
  const exists = data.users.some((candidate) => candidate.id === user.id);
  const users = exists
    ? data.users.map((candidate) => (candidate.id === user.id ? user : candidate))
    : [...data.users, user];
  dataStore.set({ ...data, users });
}

function ensurePermission(
  user: User,
  key: ServiceEntity,
  action: "view" | "create" | "update" | "delete",
) {
  if (!permits(user, key, action)) throw new Error(`Permission denied: ${action} ${key}`);
}

function hasDuplicate(key: ServiceEntity, input: Record<string, unknown>, items: ServiceRecord[]) {
  const normalized = (value: unknown) =>
    typeof value === "string" ? value.trim().toLocaleLowerCase() : value;
  const fieldByKey: Partial<Record<ServiceEntity, string>> = {
    assets: "assetTag",
    departments: "name",
    workOrders: "number",
    ambulances: "identifier",
    cylinders: "cylinderId",
    vendors: "name",
    contracts: "reference",
    parts: "code",
    maintenancePlans: "name",
  };
  const field = fieldByKey[key];
  if (
    field &&
    input[field] !== undefined &&
    items.some(
      (item) =>
        normalized((item as unknown as Record<string, unknown>)[field]) ===
        normalized(input[field]),
    )
  )
    return true;
  if (key === "maintenanceOccurrences")
    return items.some((item) => {
      const candidate = item as unknown as Record<string, unknown>;
      return (
        candidate.planId === input.planId &&
        candidate.assetId === input.assetId &&
        candidate.dueDate === input.dueDate
      );
    });
  if (key === "calibrationRecords")
    return items.some((item) => {
      const candidate = item as unknown as Record<string, unknown>;
      return (
        candidate.assetId === input.assetId &&
        candidate.date === input.date &&
        candidate.dueDate === input.dueDate
      );
    });
  return false;
}

export function createMockService<T extends { id: string; departmentId?: string }>(
  key: ServiceEntity,
) {
  const rows = (data: AppData) =>
    data[key] as unknown as (T & SoftDeletable & { assetId?: string })[];
  const scopedRows = (data: AppData, user: User, options: ListOptions = {}) => {
    ensurePermission(user, key, "view");
    return rows(data).filter((item) => {
      const isDeleted = Boolean(item.deletedAt);
      if (options.onlyDeleted && !isDeleted) return false;
      if (!options.includeDeleted && !options.onlyDeleted && isDeleted) return false;
      return canSeeItem(user, key, item, data);
    });
  };
  const commit = (
    nextData: AppData,
    actor: User,
    action: string,
    recordId: string,
    fields?: string[],
  ) => {
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      actor: actor.name,
      actorId: actor.id,
      actorRole: actor.role,
      action,
      entity: key,
      recordId,
      details: fields?.length ? `Fields: ${fields.join(", ")}` : undefined,
      timestamp: new Date().toISOString(),
    };
    dataStore.set({ ...nextData, auditLogs: [...nextData.auditLogs, entry] });
  };

  return {
    async list(options: ListOptions = {}) {
      const user = requireAuthenticatedUser();
      return [...scopedRows(dataStore.get(), user, options)];
    },
    async get(id: string) {
      const user = requireAuthenticatedUser();
      return scopedRows(dataStore.get(), user).find((item) => item.id === id);
    },
    async create(input: Omit<T, "id">) {
      const user = requireAuthenticatedUser();
      ensurePermission(user, key, "create");
      const data = dataStore.get();
      const inputRecord = input as unknown as Record<string, unknown>;
      if (key === "parts") {
        const quantity = Number(inputRecord.quantity);
        const reserved = Number(inputRecord.reserved ?? 0);
        const minimum = Number(inputRecord.minimum);
        if (
          !Number.isInteger(quantity) ||
          !Number.isInteger(reserved) ||
          !Number.isInteger(minimum) ||
          quantity < 0 ||
          reserved < 0 ||
          reserved > quantity ||
          minimum < 0
        )
          throw new Error("Invalid inventory balance");
      }
      const departmentId =
        typeof inputRecord.departmentId === "string" ? inputRecord.departmentId : undefined;
      if (departmentId && !canAccessDepartment(user, departmentId))
        throw new Error("Department access denied");
      if (
        ["department_user", "department_head"].includes(user.role) &&
        key === "workOrders" &&
        (!departmentId || !user.departmentIds.includes(departmentId))
      )
        throw new Error("Department access denied");
      const list = rows(data);
      if (hasDuplicate(key, inputRecord, list)) throw new Error(`Duplicate ${key} record`);
      if (
        key === "assets" &&
        typeof inputRecord.serialNumber === "string" &&
        data.assets.some(
          (asset) =>
            asset.serialNumber.trim().toLowerCase() ===
              (inputRecord.serialNumber as string).trim().toLowerCase() && !asset.deletedAt,
        )
      )
        throw new ApiError({
          status: 422,
          code: "validation",
          messageKey: "errors.validation",
          message: "Serial number already exists.",
          fieldErrors: { serialNumber: ["assetDuplicateSerial"] },
        });
      const id = `${key}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item = { ...input, id } as T;
      const nextList = [...list, item as T & SoftDeletable & { assetId?: string }];
      commit({ ...data, [key]: nextList } as AppData, user, "create", id, Object.keys(inputRecord));
      return item;
    },
    async update(id: string, input: Partial<Omit<T, "id">>) {
      const user = requireAuthenticatedUser();
      ensurePermission(user, key, "update");
      const data = dataStore.get();
      const list = rows(data);
      const current = scopedRows(data, user).find((item) => item.id === id);
      if (!current) return undefined;
      const inputRecord = input as unknown as Record<string, unknown>;
      if (key === "parts" && ("quantity" in inputRecord || "reserved" in inputRecord))
        throw new Error("Inventory quantities must be changed through the stock ledger");
      const nextItem = { ...current, ...inputRecord, id: current.id };
      if (key === "parts") {
        const part = nextItem as unknown as { quantity: number; reserved: number; minimum: number };
        if (
          part.quantity < 0 ||
          part.reserved < 0 ||
          part.reserved > part.quantity ||
          part.minimum < 0
        )
          throw new Error("Invalid inventory balance");
      }
      if (nextItem.departmentId && !canAccessDepartment(user, nextItem.departmentId))
        throw new Error("Department access denied");
      const nextList = list.map((item) => (item.id === id ? nextItem : item));
      const changedFields = Object.keys(inputRecord).filter(
        (field) => (current as unknown as Record<string, unknown>)[field] !== inputRecord[field],
      );
      if (changedFields.length === 0) return current;
      const action = changedFields.includes("status") ? "status_change" : "update";
      commit({ ...data, [key]: nextList } as AppData, user, action, id, changedFields);
      return nextItem as T;
    },
    async remove(id: string) {
      const user = requireAuthenticatedUser();
      ensurePermission(user, key, "delete");
      const data = dataStore.get();
      const list = rows(data);
      const current = scopedRows(data, user).find((item) => item.id === id);
      if (!current) return { success: false };
      const deletedAt = new Date().toISOString();
      const nextList = list.map((item) =>
        item.id === id ? { ...item, deletedAt, deletedBy: user.id } : item,
      );
      commit({ ...data, [key]: nextList } as AppData, user, "delete", id, ["deletedAt"]);
      return { success: true };
    },
  };
}

const genericAssetsApi = createMockService<Asset>("assets");
const assetUpdateSchema = z
  .object({
    assetTag: z.string().trim().min(1).max(80).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    nameAr: z.string().trim().min(1).max(200).optional(),
    category: z.string().trim().min(1).max(120).optional(),
    manufacturer: z.string().trim().min(1).max(120).optional(),
    model: z.string().trim().min(1).max(120).optional(),
    serialNumber: z.string().trim().min(1).max(120).optional(),
    departmentId: z.string().trim().min(1).max(128).optional(),
    room: z.string().trim().min(1).max(120).optional(),
    riskClass: z.enum(["life_support", "high", "medium", "low"]).optional(),
    lifecycleStatus: z
      .enum([
        "received",
        "commissioned",
        "active",
        "pending_decommission",
        "decommissioned",
        "disposed",
      ])
      .optional(),
    operationalStatus: z
      .enum([
        "available",
        "in_use",
        "restricted",
        "under_maintenance",
        "out_of_service",
        "quarantined",
        "loaned_out",
      ])
      .optional(),
    warrantyEnd: z.string().date().optional(),
    nextPmDue: z.string().date().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Enter at least one field to update.",
  });
export const assetsApi = {
  ...genericAssetsApi,
  async list(options: AssetListOptions = {}) {
    const user = requireAuthenticatedUser();
    if (
      (options.onlyDeleted || options.includeDeleted) &&
      !canAny(user.role, ["assets.delete", "assets.manage"])
    )
      throw new Error("Permission denied: view deleted assets");
    const data = dataStore.get();
    const assets = await genericAssetsApi.list(options);
    const departmentScoped = options.departmentId
      ? assets.filter((asset) => asset.departmentId === options.departmentId)
      : assets;
    if (!options.maintenanceOnly) return departmentScoped;
    const openAssetIds = new Set(
      data.workOrders
        .filter(
          (order) =>
            !order.deletedAt &&
            !["completed", "closed", "cancelled"].includes(order.status) &&
            canSeeItem(user, "workOrders", order, data),
        )
        .map((order) => order.assetId)
        .filter((assetId): assetId is string => Boolean(assetId)),
    );
    return departmentScoped.filter(
      (asset) => asset.operationalStatus === "under_maintenance" || openAssetIds.has(asset.id),
    );
  },
  async remove(_id: string) {
    throw new Error("Use softDelete with a required reason");
  },
  async update(id: string, input: Partial<Omit<Asset, "id">>) {
    const user = requireAuthenticatedUser();
    if (!can(user.role, "assets.manage")) throw new Error("Permission denied: update assets");
    const parsed = assetUpdateSchema.safeParse(input);
    if (!parsed.success)
      throw new ApiError({
        status: 422,
        code: "validation",
        messageKey: "errors.validation",
        message: "Asset validation failed.",
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [String(issue.path[0] ?? "asset"), [issue.message]]),
        ),
      });
    const current = await genericAssetsApi.get(id);
    if (!current || current.lifecycleStatus === "decommissioned" || current.deletedAt)
      throw new Error("This asset is not editable");
    const data = dataStore.get();
    if (
      parsed.data.serialNumber &&
      data.assets.some(
        (item) =>
          item.id !== id &&
          item.serialNumber.trim().toLowerCase() ===
            parsed.data.serialNumber?.trim().toLowerCase() &&
          !item.deletedAt,
      )
    )
      throw new ApiError({
        status: 422,
        code: "validation",
        messageKey: "errors.validation",
        message: "Serial number already exists.",
        fieldErrors: { serialNumber: ["assetDuplicateSerial"] },
      });
    return genericAssetsApi.update(id, parsed.data);
  },
  async logExport(assetIds: string[]) {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["assets.view", "assets.view.own"]))
      throw new Error("Permission denied: export assets");
    const visibleIds = new Set((await genericAssetsApi.list()).map((item) => item.id));
    if (assetIds.some((id) => !visibleIds.has(id)))
      throw new Error("Asset export includes unavailable records");
    appendAuditLog(user, "export", "assets", undefined, `CSV export: ${assetIds.length} asset(s)`);
  },
  async softDelete(id: string, reason: string) {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["assets.delete", "assets.manage"]))
      throw new Error("Permission denied: delete assets");
    const normalizedReason = reason.trim();
    if (!normalizedReason || normalizedReason.length > 500)
      throw new ApiError({
        status: 422,
        code: "validation",
        messageKey: "errors.validation",
        message: "A deletion reason is required.",
        fieldErrors: { reason: ["A deletion reason is required."] },
      });
    const data = dataStore.get();
    const current = data.assets.find((item) => item.id === id && !item.deletedAt);
    if (!current || !canAccessDepartment(user, current.departmentId)) return { success: false };
    const openWorkOrder = data.workOrders.some(
      (order) =>
        order.assetId === id &&
        !order.deletedAt &&
        !["completed", "closed", "cancelled"].includes(order.status),
    );
    if (openWorkOrder)
      throw new ApiError({
        status: 409,
        code: "conflict",
        messageKey: "assets.deleteBlocked",
        message: "Asset has open work orders.",
      });
    dataStore.set({
      ...data,
      assets: data.assets.map((item) =>
        item.id === id
          ? {
              ...item,
              deletedAt: new Date().toISOString(),
              deletedBy: user.id,
              deleteReason: normalizedReason,
            }
          : item,
      ),
    });
    appendAuditLog(user, "delete", "assets", id, normalizedReason);
    return { success: true };
  },
};
export const assetMovementsApi = {
  async list(
    assetId: string,
    page = 1,
    perPage = 10,
  ): Promise<{ data: AssetMovement[]; total: number; page: number; perPage: number }> {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["assets.view", "assets.view.own"]))
      throw new Error("Permission denied: view asset movements");
    const state = dataStore.get();
    const asset = state.assets.find(
      (item) => item.id === assetId && canAccessDepartment(user, item.departmentId),
    );
    if (!asset) throw new Error("Asset not found");
    const rows = state.assetMovements
      .filter((item) => item.assetId === assetId)
      .sort((a, b) => b.date.localeCompare(a.date));
    const safePage = Math.max(1, Math.floor(page));
    const safePerPage = Math.min(50, Math.max(1, Math.floor(perPage)));
    return {
      data: rows.slice((safePage - 1) * safePerPage, safePage * safePerPage),
      total: rows.length,
      page: safePage,
      perPage: safePerPage,
    };
  },
  async transfer(
    user: User,
    input: {
      assetId: string;
      toDepartmentId: string;
      toRoom: string;
      reason: string;
      receivedBy: string;
    },
  ): Promise<AssetMovement> {
    const actor = requireAuthenticatedUser();
    if (actor.id !== user.id || !can(actor.role, "assets.manage"))
      throw new Error("Permission denied: transfer assets");
    const parsed = z
      .object({
        assetId: z.string().min(1),
        toDepartmentId: z.string().min(1),
        toRoom: z.string().trim().min(1).max(120),
        reason: z.string().trim().min(1).max(500),
        receivedBy: z.string().trim().min(1).max(120),
      })
      .strict()
      .safeParse(input);
    if (!parsed.success)
      throw new ApiError({
        status: 422,
        code: "validation",
        messageKey: "errors.validation",
        message: "Movement validation failed.",
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [
            String(issue.path[0] ?? "movement"),
            [issue.message],
          ]),
        ),
      });
    const state = dataStore.get();
    const asset = state.assets.find((item) => item.id === parsed.data.assetId && !item.deletedAt);
    if (
      !asset ||
      !canAccessDepartment(actor, asset.departmentId) ||
      !canAccessDepartment(actor, parsed.data.toDepartmentId)
    )
      throw new Error("Department access denied");
    if (!state.departments.some((item) => item.id === parsed.data.toDepartmentId))
      throw new Error("Destination department not found");
    const movement: AssetMovement = {
      id: `move-${crypto.randomUUID()}`,
      assetId: asset.id,
      fromDepartmentId: asset.departmentId,
      fromRoom: asset.room,
      toDepartmentId: parsed.data.toDepartmentId,
      toRoom: parsed.data.toRoom,
      date: new Date().toISOString(),
      reason: parsed.data.reason,
      requestedBy: actor.name,
      approvedBy: actor.name,
      receivedBy: parsed.data.receivedBy,
      status: "completed",
    };
    dataStore.set({
      ...state,
      assets: state.assets.map((item) =>
        item.id === asset.id
          ? { ...item, departmentId: parsed.data.toDepartmentId, room: parsed.data.toRoom }
          : item,
      ),
      assetMovements: [...state.assetMovements, movement],
      auditLogs: [
        ...state.auditLogs,
        {
          id: `audit-${crypto.randomUUID()}`,
          actor: actor.name,
          actorId: actor.id,
          actorRole: actor.role,
          action: "transfer",
          entity: "assets",
          recordId: asset.id,
          details: parsed.data.reason,
          timestamp: movement.date,
        },
      ],
    });
    return movement;
  },
};
export const departmentsApi = createMockService<Department>("departments");
const genericWorkOrdersApi = createMockService<WorkOrder>("workOrders");
const workOrderUpdateSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, { message: "Enter a description of at least 3 characters." })
      .max(500, { message: "Enter a description of at least 3 characters." })
      .optional(),
    assetId: z.string().trim().min(1).max(128).optional(),
    departmentId: z
      .string()
      .trim()
      .min(1, { message: "Select a valid department." })
      .max(128, { message: "Select a valid department." })
      .optional(),
    priority: z.enum(["low", "medium", "high", "critical"]).optional(),
    assignee: z
      .string()
      .trim()
      .max(120, { message: "Assignee must be 120 characters or fewer." })
      .optional(),
    dueDate: z.string().date({ message: "Enter a valid due date." }).optional(),
    notes: z
      .string()
      .trim()
      .max(2000, { message: "Notes must be 2000 characters or fewer." })
      .optional(),
    status: z
      .enum([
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
      ])
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Enter at least one field to update.",
  });
const workOrderCreateSchema = z
  .object({
    number: z.string().trim().min(1, { message: "Select a valid work-order number." }).max(80),
    title: z
      .string()
      .trim()
      .min(3, { message: "Enter a description of at least 3 characters." })
      .max(500, { message: "Enter a description of at least 3 characters." }),
    assetId: z
      .string()
      .trim()
      .min(1, { message: "Select a valid asset." })
      .max(128, { message: "Select a valid asset." })
      .optional(),
    departmentId: z
      .string()
      .trim()
      .min(1, { message: "Select a valid department." })
      .max(128, { message: "Select a valid department." }),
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
    assignee: z
      .string()
      .trim()
      .max(120, { message: "Assignee must be 120 characters or fewer." })
      .optional(),
    dueDate: z.string().date({ message: "Enter a valid due date." }),
    createdAt: z.string().date({ message: "Select a valid creation date." }),
    source: z.string().trim().min(1, { message: "Select a valid source." }).max(120),
    notes: z
      .string()
      .trim()
      .max(2000, { message: "Notes must be 2000 characters or fewer." })
      .optional(),
  })
  .strict();
function workOrderValidationError(error: z.ZodError): never {
  const fields = Object.fromEntries(
    error.issues.map((issue) => [String(issue.path[0] ?? "workOrder"), [issue.message]]),
  );
  throw new ApiError({
    status: 422,
    code: "validation",
    messageKey: "errors.validation",
    message: "Work order validation failed.",
    fieldErrors: fields,
  });
}
export const workOrdersApi = {
  ...genericWorkOrdersApi,
  async list(options: ListOptions = {}) {
    const user = requireAuthenticatedUser();
    if ((options.onlyDeleted || options.includeDeleted) && !can(user.role, "workOrders.delete"))
      throw new Error("Permission denied: view deleted work orders");
    return genericWorkOrdersApi.list(options);
  },
  async create(input: Omit<WorkOrder, "id">) {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["workOrders.create", "workOrders.manage"]))
      throw new ApiError({
        status: 403,
        code: "forbidden",
        messageKey: "errors.forbidden",
        message: "Permission denied: work-order creation is forbidden.",
      });
    const parsed = workOrderCreateSchema.safeParse(input);
    if (!parsed.success) return workOrderValidationError(parsed.error);
    const state = dataStore.get();
    const department = state.departments.find((item) => item.id === parsed.data.departmentId);
    if (!department || !canAccessDepartment(user, parsed.data.departmentId))
      throw new Error("Department access denied");
    if (parsed.data.assetId) {
      const asset = state.assets.find((item) => item.id === parsed.data.assetId);
      if (!asset || asset.departmentId !== parsed.data.departmentId)
        throw new Error("Asset must belong to the selected department");
    }
    const record =
      parsed.data.status === "completed"
        ? { ...parsed.data, completedAt: new Date().toISOString(), completedBy: user.id }
        : parsed.data;
    return genericWorkOrdersApi.create(record);
  },
  async update(id: string, input: Partial<Omit<WorkOrder, "id">>) {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["workOrders.manage", "workOrders.update"]))
      throw new ApiError({
        status: 403,
        code: "forbidden",
        messageKey: "errors.forbidden",
        message: "Work-order updates are forbidden.",
      });
    const parsed = workOrderUpdateSchema.safeParse(input);
    if (!parsed.success) return workOrderValidationError(parsed.error);
    if (
      "completedAt" in input ||
      "completedBy" in input ||
      "deletedAt" in input ||
      "deletedBy" in input
    )
      throw new Error("Work-order lifecycle fields are managed by dedicated service methods");
    const current = await genericWorkOrdersApi.get(id);
    if (!current) return undefined;
    if (current.deletedAt) throw new Error("This work order is not editable");
    if (
      parsed.data.status &&
      parsed.data.status !== current.status &&
      !can(user.role, "workOrders.manage")
    )
      throw new Error("Permission denied: transition work order");
    const nextDepartment = parsed.data.departmentId ?? current.departmentId;
    if (!nextDepartment || !canAccessDepartment(user, nextDepartment))
      throw new Error("Department access denied");
    const nextAssetId = "assetId" in parsed.data ? parsed.data.assetId : current.assetId;
    if (nextAssetId) {
      const asset = dataStore.get().assets.find((item) => item.id === nextAssetId);
      if (!asset || asset.departmentId !== nextDepartment)
        throw new Error("Asset must belong to the selected department");
    }
    const update =
      parsed.data.status === "completed" && current.status !== "completed"
        ? { ...parsed.data, completedAt: new Date().toISOString(), completedBy: user.id }
        : parsed.data;
    return genericWorkOrdersApi.update(id, update);
  },
  async complete(id: string) {
    const user = requireAuthenticatedUser();
    if (!canAny(user.role, ["workOrders.manage", "workOrders.update"]))
      throw new Error("Permission denied: complete work order");
    const current = await genericWorkOrdersApi.get(id);
    if (!current || current.deletedAt) throw new Error("Work order not found");
    if (["completed", "closed", "cancelled"].includes(current.status))
      throw new Error("This work order cannot be completed from its current state");
    return genericWorkOrdersApi.update(id, {
      status: "completed",
      completedAt: new Date().toISOString(),
      completedBy: user.id,
    });
  },
  async remove(id: string) {
    const current = await genericWorkOrdersApi.get(id);
    if (!current) return { success: false };
    return genericWorkOrdersApi.remove(id);
  },
};
export const ambulancesApi = createMockService<Ambulance>("ambulances");
export const cylindersApi = createMockService<Cylinder>("cylinders");
export const vendorsApi = createMockService<Vendor>("vendors");
export const contractsApi = createMockService<Contract>("contracts");
export const partsApi = createMockService<SparePart>("parts");
export const maintenancePlansApi = createMockService<MaintenancePlan>("maintenancePlans");
export const maintenanceOccurrencesApi =
  createMockService<MaintenanceOccurrence>("maintenanceOccurrences");
export const calibrationRecordsApi = createMockService<CalibrationRecord>("calibrationRecords");

export { dataStore };
