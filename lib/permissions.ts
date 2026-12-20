import type { PermissionMap, Role } from "./types";

export const permissions: PermissionMap = {
  admin: ["*"],
  supervisor: [
    "dashboard.view",
    "assets.view",
    "assets.manage",
    "workOrders.view",
    "workOrders.manage",
    "workOrders.delete",
    "departments.view",
    "departments.manage",
    "ambulances.view",
    "ambulances.check",
    "cylinders.view",
    "maintenance.view",
    "maintenance.manage",
    "inventory.view",
    "inventory.approve",
    "contracts.view",
    "contracts.manage",
    "reports.view",
    "settings.view",
    "logs.view",
    "logs.create",
    "logs.addendum",
    "logs.templates.manage",
    "logs.movement.approve",
    "logs.custom.manage",
  ],
  engineer: [
    "dashboard.view",
    "assets.view",
    "workOrders.view",
    "workOrders.manage",
    "departments.view",
    "ambulances.view",
    "ambulances.check",
    "cylinders.view",
    "maintenance.view",
    "maintenance.manage",
    "inventory.view",
    "contracts.view",
    "logs.view",
    "logs.create",
    "logs.movement.manage",
  ],
  technician: [
    "dashboard.view",
    "assets.view",
    "workOrders.view",
    "workOrders.update",
    "departments.own.view",
    "assets.view.own",
    "workOrders.own.view",
    "ambulances.view",
    "ambulances.check",
    "cylinders.view",
    "maintenance.view",
    "logs.view",
    "logs.create.assigned",
  ],
  department_user: [
    "portal.view",
    "workOrders.create",
    "workOrders.own.view",
    "assets.view.own",
    "departments.own.view",
    "logs.view.own",
    "logs.create.own",
  ],
  department_head: [
    "portal.view",
    "workOrders.create",
    "workOrders.own.view",
    "workOrders.own.approve",
    "assets.view.own",
    "departments.own.view",
    "logs.view.own",
    "logs.create.own",
    "logs.movement.approve.own",
  ],
  ambulance: [
    "dashboard.view",
    "ambulances.view",
    "ambulances.check",
    "cylinders.view",
    "logs.create.own",
    "logs.view.own",
  ],
  storekeeper: [
    "dashboard.view",
    "inventory.view",
    "inventory.manage",
    "cylinders.view",
    "cylinders.manage",
    "logs.view",
    "logs.stock.create",
  ],
  management: [
    "dashboard.view",
    "reports.view",
    "assets.view",
    "cylinders.view",
    "inventory.view",
    "contracts.view",
    "maintenance.view",
    "logs.view",
  ],
};

export function can(role: Role | null | undefined, permission: string) {
  return Boolean(
    role && (permissions[role].includes("*") || permissions[role].includes(permission)),
  );
}

export function canAny(role: Role | null | undefined, permissionNames: string[]) {
  return permissionNames.some((permission) => can(role, permission));
}

export const roleLabels: Record<Role, string> = {
  admin: "Administrator",
  supervisor: "Supervising Engineer",
  engineer: "Biomedical Engineer",
  technician: "Technician",
  department_user: "Department User",
  department_head: "Department Head",
  ambulance: "Ambulance Staff",
  storekeeper: "Storekeeper",
  management: "Read-only Management",
};

export const roleInitials: Record<Role, string> = {
  admin: "AD",
  supervisor: "SE",
  engineer: "BE",
  technician: "TC",
  department_user: "DU",
  department_head: "DH",
  ambulance: "AS",
  storekeeper: "SK",
  management: "RM",
};

export function roleCan(role: Role, permission: string) {
  return can(role, permission);
}

export type PermissionName = keyof typeof permissions;
