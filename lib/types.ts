export type Role =
  | "admin"
  | "supervisor"
  | "engineer"
  | "technician"
  | "department_user"
  | "department_head"
  | "ambulance"
  | "storekeeper"
  | "management";
export type DepartmentRole = "department_user" | "department_head";

export type AssetStatus =
  | "available"
  | "in_use"
  | "restricted"
  | "under_maintenance"
  | "out_of_service"
  | "quarantined"
  | "loaned_out";
export type LifecycleStatus =
  "received" | "commissioned" | "active" | "pending_decommission" | "decommissioned" | "disposed";
export interface Department {
  id: string;
  name: string;
  nameAr: string;
  building: string;
  floor: string;
  head: string;
  phone: string;
}
export interface Asset {
  id: string;
  assetTag: string;
  name: string;
  nameAr: string;
  category: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  departmentId: string;
  room: string;
  riskClass: "life_support" | "high" | "medium" | "low";
  lifecycleStatus: LifecycleStatus;
  operationalStatus: AssetStatus;
  warrantyEnd?: string;
  nextPmDue?: string;
  commissionedAt?: string;
  deletedAt?: string;
  deletedBy?: string;
  deleteReason?: string;
}
export interface WorkOrder {
  id: string;
  number: string;
  title: string;
  assetId?: string;
  departmentId?: string;
  priority: "low" | "medium" | "high" | "critical";
  status:
    | "submitted"
    | "triaged"
    | "assigned"
    | "in_progress"
    | "awaiting_parts"
    | "awaiting_verification"
    | "completed"
    | "closed"
    | "cancelled"
    | "reopened";
  assignee?: string;
  dueDate: string;
  createdAt: string;
  source: string;
  notes?: string;
  completedAt?: string;
  completedBy?: string;
  deletedAt?: string;
  deletedBy?: string;
}
export type WorkOrderDraft = Pick<
  WorkOrder,
  "title" | "priority" | "status" | "dueDate" | "departmentId"
> &
  Partial<Pick<WorkOrder, "assetId" | "assignee" | "notes">>;
export interface Ambulance {
  id: string;
  identifier: string;
  plate: string;
  model: string;
  station: string;
  status: "ready" | "ready_notes" | "not_ready" | "out_of_service";
  checkFrequency: "daily" | "per-shift";
  lastCheck?: string;
}
export interface Cylinder {
  id: string;
  cylinderId: string;
  gasType: string;
  size: number;
  status: "full" | "in_use" | "empty" | "awaiting_refill" | "at_supplier" | "out_of_service";
  location: string;
  testDue: string;
  lastFillDate?: string;
  owner?: string;
  serial?: string;
  hydrostaticExpiry?: string;
  valveCondition?: string;
  notes?: string;
  minimumStock?: number;
  ambulanceId?: string;
}
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  departmentIds: string[];
  isHead?: boolean;
  active: boolean;
  ambulanceId?: string;
}
export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  entity: string;
  timestamp: string;
  actorId?: string;
  actorRole?: Role;
  recordId?: string;
  details?: string;
}
export interface AppData {
  departments: Department[];
  assets: Asset[];
  assetMovements: AssetMovement[];
  workOrders: WorkOrder[];
  ambulances: Ambulance[];
  cylinders: Cylinder[];
  cylinderEvents: CylinderEvent[];
  vendors: Vendor[];
  contracts: Contract[];
  parts: SparePart[];
  stockMovements: StockMovement[];
  purchaseRequests: PurchaseRequest[];
  notifications: Notification[];
  users: User[];
  auditLogs: AuditLog[];
  maintenancePlans: MaintenancePlan[];
  maintenanceOccurrences: MaintenanceOccurrence[];
  calibrationRecords: CalibrationRecord[];
}
export interface MaintenancePlan {
  id: string;
  name: string;
  category: string;
  intervalDays: number;
  active: boolean;
}
export interface MaintenanceOccurrence {
  id: string;
  planId: string;
  assetId: string;
  dueDate: string;
  status: "scheduled" | "due_soon" | "overdue" | "completed";
}
export interface CalibrationRecord {
  id: string;
  assetId: string;
  date: string;
  dueDate: string;
  result: "passed" | "failed";
}
export interface Vendor {
  id: string;
  name: string;
  type: string;
  contact: string;
  phone: string;
  rating: number;
}
export interface Contract {
  id: string;
  reference: string;
  vendorId: string;
  startDate: string;
  endDate: string;
  status: "active" | "expiring" | "expired";
  type: string;
  scope: string;
  costCents?: number;
}
export interface SparePart {
  id: string;
  code: string;
  name: string;
  quantity: number;
  reserved: number;
  minimum: number;
  unit: string;
  location: string;
  category: string;
}
export interface StockMovement {
  id: string;
  partId: string;
  type: "received" | "issued" | "reserved" | "released" | "adjusted";
  quantity: number;
  date: string;
  reason: string;
  actorId?: string;
  workOrderId?: string;
}
export interface PurchaseRequest {
  id: string;
  partId: string;
  quantity: number;
  status: "pending" | "approved" | "rejected";
  requestedBy: string;
  approvedBy?: string;
  createdAt: string;
}
export interface Notification {
  id: string;
  userId: string;
  source:
    "contract_expiry" | "calibration_due" | "cylinder_test_due" | "low_stock" | "missed_check";
  recordId: string;
  messageKey: string;
  href: string;
  createdAt: string;
  readAt?: string;
  resolvedAt?: string;
}
export interface CylinderEvent {
  id: string;
  cylinderId: string;
  type:
    "issued" | "returned_empty" | "sent_supplier" | "received_full" | "out_of_service" | "reversal";
  date: string;
  from: string;
  to: string;
  actor: string;
  gasType: string;
  notes?: string;
  linkedEventId?: string;
}
export interface Notification {
  id: string;
  userId: string;
  source:
    "contract_expiry" | "calibration_due" | "cylinder_test_due" | "low_stock" | "missed_check";
  recordId: string;
  messageKey: string;
  href: string;
  createdAt: string;
  readAt?: string;
}
export interface ChecklistTemplate {
  id: string;
  name: string;
  items: string[];
}
export interface ChecklistRun {
  id: string;
  templateId: string;
  completedAt?: string;
  status: "pending" | "passed" | "failed";
}
export interface Document {
  id: string;
  name: string;
  type: string;
  url?: string;
}
export interface Location {
  id: string;
  building: string;
  floor: string;
  departmentId: string;
  room: string;
}
export interface AssetMovement {
  id: string;
  assetId: string;
  fromDepartmentId: string;
  fromRoom: string;
  toDepartmentId: string;
  toRoom: string;
  date: string;
  reason: string;
  requestedBy: string;
  approvedBy?: string;
  receivedBy?: string;
  status: "completed";
}
export interface CylinderEvent {
  id: string;
  cylinderId: string;
  type:
    "issued" | "returned_empty" | "sent_supplier" | "received_full" | "out_of_service" | "reversal";
  date: string;
  from: string;
  to: string;
  actor: string;
  gasType: string;
  notes?: string;
  linkedEventId?: string;
  previousStatus?: Cylinder["status"];
  previousLocation?: string;
}
export type EquipmentModel = { id: string; name: string; manufacturer: string; category: string };
export type PermissionMap = Record<Role, string[]>;
export type Translation = Record<string, string>;
export type Language = "en" | "ar";
export type LocaleDirection = "ltr" | "rtl";
export type ColorTone = "blue" | "green" | "amber" | "red" | "gray";
export type ApiListOptions = { includeDeleted?: boolean; onlyDeleted?: boolean };
export type ApiService<T extends { id: string; departmentId?: string }> = {
  list: (options?: ApiListOptions) => Promise<T[]>;
  get: (id: string) => Promise<T | undefined>;
  create: (input: Omit<T, "id">) => Promise<T>;
  update: (id: string, input: Partial<Omit<T, "id">>) => Promise<T | undefined>;
  remove: (id: string) => Promise<{ success: boolean }>;
};
export type TranslationKey = string;
export type NavItem = { label: TranslationKey; href: string; icon: string };
export type StatCardProps = {
  label: string;
  value: string | number;
  detail?: string;
  tone?: ColorTone;
  icon?: React.ReactNode;
  href?: string;
};
export type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
};
export type TimelineItem = {
  title: string;
  description?: string;
  date: string;
  actor?: string;
  tone?: ColorTone;
};
export type QRLabelProps = { value: string; title: string; subtitle?: string };
export type InputChange = React.ChangeEvent<HTMLInputElement>;
export type EntityName = keyof AppData;
export type EntityMap = AppData;
export type RoleOption = { value: Role; label: string };
export type DashboardStats = {
  outOfService: number;
  openWorkOrders: number;
  overdueTasks: number;
  pmDue: number;
  calibrations: number;
  expiringContracts: number;
  lowStock: number;
  ambulancesNotReady: number;
};
export type Activity = { id: string; title: string; detail: string; time: string; tone: ColorTone };
export type TaskTab = "my" | "today" | "overdue" | "urgent" | "all";
export type ChartDatum = { label: string; value: number };
export type TranslationLookup = (key: TranslationKey) => string;
export type UserRole = Role;
export type Priority = WorkOrder["priority"];
export type WorkOrderStatus = WorkOrder["status"];
export type Coverage = { type: "contract" | "warranty" | "none"; label: string };
export type DateRange = { from?: string; to?: string };
export type AssetPickerProps = { assets: Asset[]; value?: string; onChange: (id: string) => void };
export type RoleGateProps = { role: Role; permission: string; children: React.ReactNode };
export type EmptyStateProps = {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
};
export type FilterBarProps = { children: React.ReactNode };
export type FormStatus = "idle" | "loading" | "success" | "error";
export type AppContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  role: Role;
  setRole: (role: Role) => void;
  t: TranslationLookup;
  direction: LocaleDirection;
};
export type AppShellProps = { children: React.ReactNode };
export type QueryParams = Record<string, string | number | boolean | undefined>;
export type ApiFactory = <T extends { id: string }>(key: EntityName) => ApiService<T>;
export type ServiceEndpoint = {
  list: string;
  get: string;
  create: string;
  update: string;
  remove: string;
};
export type ServiceDefinition = { resource: string; endpoints: ServiceEndpoint };
export type DataSource = "mock" | "laravel";
export type ExportFormat = "csv" | "json";
export type PermissionKey = string;
export type ModuleName =
  | "dashboard"
  | "assets"
  | "workOrders"
  | "departments"
  | "ambulances"
  | "cylinders"
  | "contracts"
  | "maintenance"
  | "inventory"
  | "logs"
  | "reports"
  | "settings";
export type ButtonIntent = "primary" | "secondary" | "danger";
export type LocalStorageKey = "biomed-data" | "biomed-logs" | "biomed-language" | "biomed-theme";
export type AppConfig = { hospital: string; dataSource: DataSource };
export type NoPatientData = false;
export type NoExternalRequests = true;
export type BuildOrder = 1 | 2 | 3 | 4 | 5 | 6;
export type StatusTone = ColorTone;
export type NavIcon = React.ComponentType<{ className?: string }>;
export type SidebarItem = NavItem & { iconComponent?: NavIcon };
export type ReadonlyAppData = Readonly<AppData>;
export type Localized = { en: string; ar: string };
export type RestMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type APIEndpoint = { method: RestMethod; path: string };
export type LogSubjectType = "ambulance" | "department" | "asset" | "cylinderStore" | "custom";
export type LogFrequency = "daily" | "per-shift" | "weekly" | "monthly" | "custom";
export type LogInputType = "passFail" | "number" | "text" | "date" | "photo";
export type LogRunStatus = "Pending" | "In progress" | "Completed" | "Late" | "Missed";
export type LogResult = "Ready" | "Ready with notes" | "Not ready" | "Passed" | "Failed";
export type LogItemResult = "Pass" | "Fail" | "N/A" | "Not checked";
export interface LogTemplateItem {
  id: string;
  category: string;
  label: Localized;
  inputType: LogInputType;
  unit?: string;
  minValue?: number;
  maxValue?: number;
  isCritical: boolean;
  requiredOnFail?: "comment" | "photo" | "comment/photo";
}
export interface LogTemplate {
  id: string;
  name: string;
  subjectType: LogSubjectType;
  frequency: LogFrequency;
  shifts: string[];
  items: LogTemplateItem[];
  version: number;
  active: boolean;
}
export interface LogRun {
  id: string;
  templateId: string;
  templateVersion: number;
  subjectType: LogSubjectType;
  subjectId: string;
  scheduledDate: string;
  shift: string;
  status: LogRunStatus;
  startedAt?: string;
  submittedAt?: string;
  performedBy: string;
  overallResult?: LogResult;
  notes: string;
  signatureName?: string;
  lockedAt?: string;
  linkedWorkOrderIds: string[];
}
export interface LogRunItem {
  runId: string;
  itemId: string;
  labelSnapshot: Localized;
  categorySnapshot: string;
  result: LogItemResult;
  numericValue?: number;
  textValue?: string;
  expiryDate?: string;
  comment?: string;
  photoUrl?: string;
}
export interface LogAddendum {
  runId: string;
  text: string;
  reason: string;
  addedBy: string;
  addedAt: string;
}
export type EndOfTypes = true;
