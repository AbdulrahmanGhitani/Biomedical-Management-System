import { AuthError } from "./types";
import type { AuthContext } from "./types";
import { getAuthAdapter } from "./index";
import { can } from "../permissions";
import type { Role, User } from "../types";

export async function requireAuthContext(): Promise<AuthContext> {
  const context = await getAuthAdapter().getSession();
  if (!context) throw new AuthError("session-expired", "A valid session is required.");
  if (!context.user.active) throw new AuthError("account-inactive", "This account is inactive.");
  return context;
}

export async function requireSessionUser(): Promise<User> {
  return (await requireAuthContext()).user;
}

export async function requirePermission(permission: string): Promise<User> {
  const user = await requireSessionUser();
  if (!can(user.role, permission)) throw new AuthError("permission-denied", "Permission denied.");
  return user;
}

export function canUser(user: User | null | undefined, permission: string) {
  return Boolean(user && user.active && can(user.role, permission));
}

export function isInternalPath(path: string | null | undefined): path is string {
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return false;
  try {
    const parsed = new URL(path, "https://bms.suez.invalid");
    const containsSensitiveKey = [...parsed.searchParams.keys()].some((key) =>
      /(token|session|secret|password|credential)/i.test(key),
    );
    return (
      parsed.origin === "https://bms.suez.invalid" &&
      parsed.pathname.startsWith("/") &&
      !containsSensitiveKey
    );
  } catch {
    return false;
  }
}

export function getRoleHome(role: Role, departmentIds: string[] = []) {
  if (role === "department_user" || role === "department_head")
    return departmentIds[0] ? `/departments/${encodeURIComponent(departmentIds[0])}` : "/requests";
  if (role === "ambulance") return "/ambulances";
  if (role === "storekeeper") return "/inventory";
  if (role === "technician") return "/workOrders";
  return "/";
}
