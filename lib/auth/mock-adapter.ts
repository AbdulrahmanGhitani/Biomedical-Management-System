import type { Role, User } from "../types";
import { validatePassword } from "./password-policy";
import { AuthError } from "./types";
import type {
  AuthAdapter,
  AuthContext,
  AuthSession,
  AuthUserInput,
  LoginCredentials,
  PasswordResetConfirmation,
  PasswordChangeInput,
  SessionSummary,
} from "./types";

const SESSION_KEY = "bms.suez-auth-session";
const ACCOUNTS_KEY = "bms.suez-auth-accounts";
const SESSIONS_KEY = "bms.suez-auth-sessions";
const ACTIVITY_KEY = "bms.suez-auth-activity";
const RESET_KEY = "bms.suez-auth-reset-tokens";
const IMPERSONATION_KEY = "bms.suez-auth-impersonation";
const CHANNEL_NAME = "bms.suez-auth-events";
const DEFAULT_ITERATIONS = 210_000;
const IDLE_MINUTES = Number(process.env.NEXT_PUBLIC_AUTH_IDLE_MINUTES) || 30;
const ABSOLUTE_HOURS = Number(process.env.NEXT_PUBLIC_AUTH_ABSOLUTE_HOURS) || 12;
const REMEMBER_DAYS = 7;
const LOCK_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const PRIVILEGED_ROLES = new Set<Role>(["admin", "supervisor", "engineer", "management"]);
const DEPARTMENT_IDS = new Set([
  "dept-icu",
  "dept-er",
  "dept-or",
  "dept-nicu",
  "dept-rad",
  "dept-lab",
  "dept-cardiology",
  "dept-dialysis",
]);

type AuthAccount = User & {
  salt: string;
  passwordHash: string;
  iterations: number;
  failedAttempts: number;
  lockedUntil?: number;
  forcePasswordChange: boolean;
};
type SessionRecord = { session: AuthSession; createdAt: string };
type ResetRecord = { userId: string; token: string; expiresAt: number; used: boolean };
type ImpersonationRecord = { originalSession: AuthSession; originalUserId: string };

const profileSeeds: User[] = [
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
    id: "user-icu-staff",
    name: "Nour Adel",
    email: "icu.staff@bms.suez.local",
    role: "department_user",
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

const demoHashes: Record<string, { salt: string; hash: string }> = {
  "demo-admin": {
    salt: "a31885c81a7fdc4f9570c02b2303b4fa",
    hash: "a1432bb1ae0b356fcedd1d630f06e7875d0218264e9d1ce09e6f049d05b59ea8",
  },
  "demo-supervisor": {
    salt: "6492d83f30d34b820880fec7161aac79",
    hash: "06568431fca432c4b3f0be85bc2ee4b42f753d0a4641fa9aca2c94bd2da1b7a3",
  },
  "demo-engineer": {
    salt: "622756e4ff3b312e8eb955c74e7a390e",
    hash: "3fe9b1396094eb51cbc3631b609465ca4a988e80c5b01edf816b69bb64d11d60",
  },
  "demo-technician": {
    salt: "33e604520742b60f356ab93ad5e13bab",
    hash: "ff471dd0ebadd501d4677062b6c3173ed04821b2b9befbbf54a3e83d131b52fc",
  },
  "user-icu-staff": {
    salt: "57238f64a6caea4db8bdef93fe154229",
    hash: "7e971738bb8b219d5302357785fa52162a72ca4c318424c95c48166376983e77",
  },
  "user-icu-head": {
    salt: "1a860b32f9a6b299c99abf52fa88e762",
    hash: "4f1dd005476e9064c322a49256eed94649276c424fff2fef4f72eed0dded679f",
  },
  "user-er-head": {
    salt: "58f04134489cf823beb997617f863c0b",
    hash: "664e285e584b877240e0d611d5e1ddc430b6fda8d8470baca562a795af4da81e",
  },
  "user-er-staff": {
    salt: "d24e4a41098231ab6ad1ca3e56774f6a",
    hash: "3ba3a929567382b4da208dc5bba518419a7ab32e6cf4f42b2bdbedc7ae411571",
  },
  "demo-ambulance": {
    salt: "9f0f66de4d090775ab3e26b9094c605b",
    hash: "090e32bedae5b18b08c3c165a5ca0c797e0b9f32623097d410548492e68c0e42",
  },
  "demo-storekeeper": {
    salt: "9fa7b1df48c356814d5a3da2b6b1e450",
    hash: "f00426dc3f8550f93d91fb2e813c07775b68ce67602ea5841edd4cbbf08e9a6f",
  },
  "demo-management": {
    salt: "7689288ad02ce58177094f8817379dba",
    hash: "82b5e0ea48650788589439629783dd83a898c0fd62a32cfda62b1c6bb4327892",
  },
};

const inMemory = new Map<string, string>();
const subscribers = new Set<() => void>();
let channel: BroadcastChannel | undefined;
let storageListenerInstalled = false;

function storage() {
  return typeof window === "undefined" ? null : window.localStorage;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = storage()?.getItem(key) ?? inMemory.get(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  const serialized = JSON.stringify(value);
  inMemory.set(key, serialized);
  try {
    storage()?.setItem(key, serialized);
  } catch {
    /* Keep this tab's mock usable when storage is unavailable. */
  }
}

function remove(key: string) {
  inMemory.delete(key);
  try {
    storage()?.removeItem(key);
  } catch {
    /* Keep this tab's mock usable when storage is unavailable. */
  }
}

function randomHex(bytes: number) {
  const values = new Uint8Array(bytes);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => value.toString(16).padStart(2, "0")).join("");
}

function getSeedAccounts(): AuthAccount[] {
  return profileSeeds.map((profile) => ({
    ...profile,
    salt: demoHashes[profile.id].salt,
    passwordHash: demoHashes[profile.id].hash,
    iterations: DEFAULT_ITERATIONS,
    failedAttempts: 0,
    forcePasswordChange: false,
  }));
}

function accounts() {
  const stored = read<unknown>(ACCOUNTS_KEY, null);
  if (
    Array.isArray(stored) &&
    stored.every(
      (account) =>
        account && typeof account.id === "string" && typeof account.passwordHash === "string",
    )
  )
    return stored as AuthAccount[];
  const seeded = getSeedAccounts();
  write(ACCOUNTS_KEY, seeded);
  return seeded;
}

function updateAccounts(next: AuthAccount[]) {
  write(ACCOUNTS_KEY, next);
}

function bytesFromHex(value: string) {
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index++)
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

async function deriveHash(password: string, salt: string, iterations = DEFAULT_ITERATIONS) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: bytesFromHex(salt), iterations, hash: "SHA-256" },
    material,
    256,
  );
  return Array.from(new Uint8Array(bits), (value) => value.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string) {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index++)
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  return difference === 0;
}

function publicProfile(account: AuthAccount): User {
  const {
    salt: _salt,
    passwordHash: _passwordHash,
    iterations: _iterations,
    failedAttempts: _failedAttempts,
    lockedUntil: _lockedUntil,
    forcePasswordChange: _forcePasswordChange,
    ...user
  } = account;
  return user;
}

function setPresenceCookie(enabled: boolean) {
  if (typeof document === "undefined") return;
  document.cookie = enabled
    ? "bms.suez-auth=1; Path=/; Max-Age=604800; SameSite=Lax; Secure"
    : "bms.suez-auth=; Path=/; Max-Age=0; SameSite=Lax; Secure";
}

function notify(message: {
  type: "login" | "logout" | "role-change" | "session-revoked";
  sessionId?: string;
}) {
  try {
    channel ??=
      typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(CHANNEL_NAME);
    channel?.postMessage(message);
  } catch {
    /* Storage events below remain the compatibility fallback. */
  }
  write("bms.suez-auth-event", { ...message, nonce: randomHex(8) });
  subscribers.forEach((listener) => listener());
}

function installCrossTabListeners() {
  if (storageListenerInstalled || typeof window === "undefined") return;
  storageListenerInstalled = true;
  try {
    channel ??=
      typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(CHANNEL_NAME);
    if (channel) channel.onmessage = () => subscribers.forEach((listener) => listener());
  } catch {
    channel = undefined;
  }
  window.addEventListener("storage", (event) => {
    if ([SESSION_KEY, SESSIONS_KEY, "bms.suez-auth-event"].includes(event.key ?? ""))
      subscribers.forEach((listener) => listener());
  });
}

async function writeAudit(action: string, user?: User, details?: string) {
  try {
    const { appendAuthAudit } = await import("../api/index");
    appendAuthAudit(action, user, details);
  } catch {
    /* Authentication must remain usable if audit storage is unavailable. */
  }
}

function sessionFromStorage() {
  return read<AuthSession | null>(SESSION_KEY, null);
}
function activeSessions() {
  return read<SessionRecord[]>(SESSIONS_KEY, []);
}
function activityMap() {
  return read<Record<string, number>>(ACTIVITY_KEY, {});
}
function saveSessions(records: SessionRecord[]) {
  write(SESSIONS_KEY, records);
}

function contextFor(
  session: AuthSession,
  account: AuthAccount,
  isImpersonating = Boolean(read<ImpersonationRecord | null>(IMPERSONATION_KEY, null)),
): AuthContext {
  const user: User = {
    ...publicProfile(account),
    role: session.role,
    departmentIds: [...session.departmentIds],
  };
  const lastActiveAt = activityMap()[session.sessionId] ?? Date.now();
  return {
    session,
    user,
    requiresPasswordChange: account.forcePasswordChange,
    isImpersonating,
    idleExpiresAt: new Date(lastActiveAt + IDLE_MINUTES * 60 * 1000).toISOString(),
  };
}

function clearCurrentSession(action: string, account?: User) {
  const session = sessionFromStorage();
  const impersonation = read<ImpersonationRecord | null>(IMPERSONATION_KEY, null);
  const endedSessionIds = new Set(
    [session?.sessionId, impersonation?.originalSession.sessionId].filter((id): id is string =>
      Boolean(id),
    ),
  );
  saveSessions(activeSessions().filter((record) => !endedSessionIds.has(record.session.sessionId)));
  write(
    ACTIVITY_KEY,
    Object.fromEntries(Object.entries(activityMap()).filter(([id]) => !endedSessionIds.has(id))),
  );
  remove(SESSION_KEY);
  remove(IMPERSONATION_KEY);
  setPresenceCookie(false);
  if (account) void writeAudit(action, account);
  notify({ type: "logout", sessionId: session?.sessionId });
}

async function createSession(account: AuthAccount, rememberMe = false): Promise<AuthContext> {
  const now = Date.now();
  const days = rememberMe && !PRIVILEGED_ROLES.has(account.role) ? REMEMBER_DAYS : 0;
  const lifetime = days ? days * 24 * 60 * 60 * 1000 : ABSOLUTE_HOURS * 60 * 60 * 1000;
  const session: AuthSession = {
    userId: account.id,
    role: account.role,
    departmentIds: [...account.departmentIds],
    expiresAt: new Date(now + lifetime).toISOString(),
    sessionId: randomHex(24),
  };
  write(SESSION_KEY, session);
  const otherSessions = activeSessions().filter(
    (record) => record.session.sessionId !== session.sessionId,
  );
  saveSessions([...otherSessions, { session, createdAt: new Date(now).toISOString() }]);
  write(ACTIVITY_KEY, { ...activityMap(), [session.sessionId]: now });
  setPresenceCookie(true);
  notify({ type: "login", sessionId: session.sessionId });
  return contextFor(session, account, false);
}

function readValidContext() {
  const session = sessionFromStorage();
  if (
    !session ||
    !session.userId ||
    !session.sessionId ||
    !Number.isFinite(Date.parse(session.expiresAt))
  )
    return null;
  const account = accounts().find((candidate) => candidate.id === session.userId);
  if (!account || !account.active) {
    clearCurrentSession("session_ended", account);
    return null;
  }
  const now = Date.now();
  const lastActiveAt = activityMap()[session.sessionId] ?? 0;
  if (Date.parse(session.expiresAt) <= now || now - lastActiveAt >= IDLE_MINUTES * 60 * 1000) {
    clearCurrentSession("session_expired", account);
    return null;
  }
  return contextFor(session, account);
}

async function getValidContext() {
  return readValidContext();
}

export function getMockSessionUser() {
  if (process.env.NEXT_PUBLIC_AUTH_MODE === "http") return null;
  return readValidContext()?.user ?? null;
}

async function updatePassword(
  account: AuthAccount,
  password: string,
  forcePasswordChange: boolean,
) {
  if (!validatePassword(password))
    throw new AuthError("weak-password", "Password does not meet policy.");
  const salt = randomHex(16);
  const passwordHash = await deriveHash(password, salt);
  const next = {
    ...account,
    salt,
    passwordHash,
    iterations: DEFAULT_ITERATIONS,
    failedAttempts: 0,
    lockedUntil: undefined,
    forcePasswordChange,
  };
  updateAccounts(accounts().map((candidate) => (candidate.id === account.id ? next : candidate)));
  return next;
}

async function syncAccountToDomain(account: User) {
  try {
    const { syncAuthUser } = await import("../api/index");
    syncAuthUser(account);
  } catch {
    /* Authentication profile remains authoritative for the mock. */
  }
}

export const mockAuthAdapter: AuthAdapter = {
  async login(credentials: LoginCredentials) {
    const list = accounts();
    const identifier = credentials.identifier.trim().toLowerCase();
    const account = list.find(
      (candidate) =>
        candidate.email.toLowerCase() === identifier || candidate.name.toLowerCase() === identifier,
    );
    if (!account) {
      await deriveHash(credentials.password, demoHashes["demo-admin"].salt);
      await writeAudit("login_failure", undefined, "Authentication rejected");
      throw new AuthError("invalid-credentials", "The email or password is incorrect.");
    }
    if (account.lockedUntil && account.lockedUntil > Date.now()) {
      await writeAudit("login_lockout", publicProfile(account), "Locked account login rejected");
      throw new AuthError("invalid-credentials", "The email or password is incorrect.");
    }
    if (account.lockedUntil && account.lockedUntil <= Date.now()) {
      account.failedAttempts = 0;
      account.lockedUntil = undefined;
    }
    const candidateHash = await deriveHash(credentials.password, account.salt, account.iterations);
    if (!constantTimeEqual(candidateHash, account.passwordHash)) {
      const failedAttempts = account.failedAttempts + 1;
      const lockedUntil =
        failedAttempts >= LOCK_ATTEMPTS ? Date.now() + LOCK_MINUTES * 60 * 1000 : undefined;
      const next = { ...account, failedAttempts: lockedUntil ? 0 : failedAttempts, lockedUntil };
      updateAccounts(list.map((candidate) => (candidate.id === account.id ? next : candidate)));
      await writeAudit(
        lockedUntil ? "login_lockout" : "login_failure",
        publicProfile(account),
        lockedUntil ? "Account locked after repeated failures" : "Authentication rejected",
      );
      throw new AuthError("invalid-credentials", "The email or password is incorrect.");
    }
    if (!account.active) {
      await writeAudit("login_failure", publicProfile(account), "Inactive account login rejected");
      throw new AuthError("invalid-credentials", "The email or password is incorrect.");
    }
    const clean = { ...account, failedAttempts: 0, lockedUntil: undefined };
    updateAccounts(list.map((candidate) => (candidate.id === account.id ? clean : candidate)));
    await writeAudit("login_success", publicProfile(account));
    return createSession(clean, Boolean(credentials.rememberMe));
  },

  async logout() {
    const session = sessionFromStorage();
    const account = session
      ? accounts().find((candidate) => candidate.id === session.userId)
      : undefined;
    if (account) await writeAudit("logout", publicProfile(account));
    clearCurrentSession("logout", undefined);
  },

  async getSession() {
    return getValidContext();
  },
  async refresh() {
    return getValidContext();
  },

  async changePassword({ currentPassword, newPassword }: PasswordChangeInput) {
    const context = await getValidContext();
    if (!context) throw new AuthError("session-expired");
    const account = accounts().find((candidate) => candidate.id === context.session.userId);
    if (!account) throw new AuthError("session-expired");
    const currentHash = await deriveHash(currentPassword, account.salt, account.iterations);
    if (!constantTimeEqual(currentHash, account.passwordHash))
      throw new AuthError("password-mismatch");
    const updated = await updatePassword(account, newPassword, false);
    await syncAccountToDomain(publicProfile(updated));
    await writeAudit("password_change", context.user);
    await this.refresh();
  },

  async requestPasswordReset(identifier: string) {
    const list = accounts();
    const normalized = identifier.trim().toLowerCase();
    const account = list.find(
      (candidate) =>
        candidate.email.toLowerCase() === normalized || candidate.name.toLowerCase() === normalized,
    );
    let developmentToken: string | undefined;
    if (account?.active) {
      developmentToken = randomHex(24);
      const records = read<ResetRecord[]>(RESET_KEY, []).filter(
        (record) => !record.used && record.expiresAt > Date.now(),
      );
      write(RESET_KEY, [
        ...records,
        {
          userId: account.id,
          token: developmentToken,
          expiresAt: Date.now() + 30 * 60 * 1000,
          used: false,
        },
      ]);
      await writeAudit("password_reset_requested", publicProfile(account));
    } else {
      await writeAudit("password_reset_requested", undefined, "Generic password reset request");
    }
    return {
      accepted: true as const,
      developmentToken: process.env.NODE_ENV !== "production" ? developmentToken : undefined,
    };
  },

  async confirmPasswordReset({ token, newPassword }: PasswordResetConfirmation) {
    const records = read<ResetRecord[]>(RESET_KEY, []);
    const recordIndex = records.findIndex(
      (record) => !record.used && record.token === token && record.expiresAt > Date.now(),
    );
    if (recordIndex < 0) throw new AuthError("invalid-reset-token");
    const record = records[recordIndex];
    const account = accounts().find((candidate) => candidate.id === record.userId);
    if (!account || !account.active) throw new AuthError("invalid-reset-token");
    const updated = await updatePassword(account, newPassword, false);
    records[recordIndex] = { ...record, used: true };
    write(RESET_KEY, records);
    const sessions = activeSessions();
    saveSessions(sessions.filter((session) => session.session.userId !== account.id));
    if (sessionFromStorage()?.userId === account.id)
      clearCurrentSession("password_reset_confirmed", publicProfile(updated));
    await syncAccountToDomain(publicProfile(updated));
    await writeAudit("password_reset_confirmed", publicProfile(updated));
  },

  async listSessions(): Promise<SessionSummary[]> {
    const context = await getValidContext();
    if (!context) throw new AuthError("session-expired");
    const sessions = activeSessions().filter((record) => record.session.userId === context.user.id);
    return sessions.map((record) => ({
      ...record.session,
      createdAt: record.createdAt,
      current: record.session.sessionId === context.session.sessionId,
    }));
  },

  async revokeSession(sessionId: string) {
    const context = await getValidContext();
    if (!context) throw new AuthError("session-expired");
    if (sessionId === context.session.sessionId) return this.logout();
    const sessions = activeSessions();
    const target = sessions.find(
      (record) =>
        record.session.sessionId === sessionId && record.session.userId === context.user.id,
    );
    if (!target) return;
    saveSessions(sessions.filter((record) => record.session.sessionId !== sessionId));
    write(
      ACTIVITY_KEY,
      Object.fromEntries(Object.entries(activityMap()).filter(([key]) => key !== sessionId)),
    );
    notify({ type: "session-revoked", sessionId });
    await writeAudit("session_revoked", context.user);
  },

  async touch() {
    const session = sessionFromStorage();
    if (session) write(ACTIVITY_KEY, { ...activityMap(), [session.sessionId]: Date.now() });
  },

  async impersonateRole(role: Role) {
    const context = await getValidContext();
    if (
      !context ||
      context.user.role !== "admin" ||
      context.isImpersonating ||
      process.env.NEXT_PUBLIC_DEMO_MODE !== "true" ||
      process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS !== "true"
    )
      throw new AuthError("permission-denied");
    const account = accounts().find((candidate) => candidate.role === role && candidate.active);
    if (!account) throw new AuthError("account-inactive");
    write(IMPERSONATION_KEY, {
      originalSession: context.session,
      originalUserId: context.user.id,
    } satisfies ImpersonationRecord);
    const impersonated = await createSession(account, false);
    await writeAudit("role_impersonation", context.user, `Impersonated role: ${role}`);
    return { ...impersonated, isImpersonating: true };
  },

  async stopImpersonating() {
    const impersonation = read<ImpersonationRecord | null>(IMPERSONATION_KEY, null);
    if (!impersonation) throw new AuthError("permission-denied");
    const account = accounts().find((candidate) => candidate.id === impersonation.originalUserId);
    if (!account?.active || Date.parse(impersonation.originalSession.expiresAt) <= Date.now()) {
      clearCurrentSession("session_expired", account);
      throw new AuthError("session-expired");
    }
    const simulatedSessionId = sessionFromStorage()?.sessionId;
    write(SESSION_KEY, impersonation.originalSession);
    remove(IMPERSONATION_KEY);
    const sessionsToRemove = new Set(
      [simulatedSessionId, impersonation.originalSession.sessionId].filter((id): id is string =>
        Boolean(id),
      ),
    );
    const sessions = activeSessions().filter(
      (record) => !sessionsToRemove.has(record.session.sessionId),
    );
    saveSessions([
      ...sessions,
      { session: impersonation.originalSession, createdAt: new Date().toISOString() },
    ]);
    write(ACTIVITY_KEY, {
      ...activityMap(),
      [impersonation.originalSession.sessionId]: Date.now(),
    });
    setPresenceCookie(true);
    notify({ type: "role-change", sessionId: impersonation.originalSession.sessionId });
    return contextFor(impersonation.originalSession, account, false);
  },

  async listUsers() {
    const context = await getValidContext();
    if (!context || context.user.role !== "admin" || context.isImpersonating)
      throw new AuthError("permission-denied");
    return accounts().map((account) => ({
      ...publicProfile(account),
      failedAttempts: account.failedAttempts,
      lockedUntil:
        account.lockedUntil && account.lockedUntil > Date.now()
          ? new Date(account.lockedUntil).toISOString()
          : undefined,
      forcePasswordChange: account.forcePasswordChange,
    }));
  },

  async createUser(input: AuthUserInput, temporaryPassword: string) {
    const context = await getValidContext();
    if (!context || context.user.role !== "admin" || context.isImpersonating)
      throw new AuthError("permission-denied");
    if (!validatePassword(temporaryPassword)) throw new AuthError("weak-password");
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const assignedDepartments = [...new Set(input.departmentIds)];
    if (
      !name ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      assignedDepartments.some((id) => !DEPARTMENT_IDS.has(id))
    )
      throw new Error("Enter a valid name, email, and department assignment.");
    if (
      ["department_user", "department_head"].includes(input.role) &&
      assignedDepartments.length === 0
    )
      throw new Error("Department accounts require at least one department.");
    if (accounts().some((account) => account.email.toLowerCase() === email))
      throw new AuthError("invalid-credentials", "A user with this email already exists.");
    const salt = randomHex(16);
    const passwordHash = await deriveHash(temporaryPassword, salt);
    const user: AuthAccount = {
      ...input,
      name,
      email,
      departmentIds: assignedDepartments,
      id: `user-${randomHex(8)}`,
      active: true,
      salt,
      passwordHash,
      iterations: DEFAULT_ITERATIONS,
      failedAttempts: 0,
      forcePasswordChange: true,
    };
    updateAccounts([...accounts(), user]);
    await syncAccountToDomain(publicProfile(user));
    await writeAudit("user_created", context.user, `Created account ${user.id}`);
    return publicProfile(user);
  },

  async updateUser(userId: string, input: Partial<AuthUserInput> & { active?: boolean }) {
    const context = await getValidContext();
    if (!context || context.user.role !== "admin" || context.isImpersonating)
      throw new AuthError("permission-denied");
    if (userId === context.user.id && (input.role !== undefined || input.active === false))
      throw new AuthError("permission-denied");
    const list = accounts();
    const target = list.find((account) => account.id === userId);
    if (!target) throw new AuthError("account-inactive");
    const email = input.email?.trim().toLowerCase();
    const departmentIds = input.departmentIds
      ? [...new Set(input.departmentIds)]
      : target.departmentIds;
    const role = input.role ?? target.role;
    if (
      email &&
      list.some((account) => account.id !== userId && account.email.toLowerCase() === email)
    )
      throw new AuthError("invalid-credentials", "A user with this email already exists.");
    if (input.name !== undefined && !input.name.trim()) throw new Error("Name cannot be empty.");
    if (
      departmentIds.some((id) => !DEPARTMENT_IDS.has(id)) ||
      (["department_user", "department_head"].includes(role) && departmentIds.length === 0)
    )
      throw new Error("Choose at least one valid department for this role.");
    if (
      target.role === "admin" &&
      (input.active === false || (input.role !== undefined && input.role !== "admin")) &&
      list.filter((account) => account.active && account.role === "admin").length <= 1
    )
      throw new AuthError("permission-denied", "The last active administrator cannot be removed.");
    const updated = {
      ...target,
      ...input,
      name: input.name?.trim() ?? target.name,
      email: email ?? target.email,
      role,
      departmentIds,
    };
    updateAccounts(list.map((account) => (account.id === userId ? updated : account)));
    const identityChanged =
      role !== target.role || departmentIds.join("|") !== target.departmentIds.join("|");
    if ((updated.active !== target.active && !updated.active) || identityChanged) {
      const sessions = activeSessions();
      const ended = sessions.filter((record) => record.session.userId === userId);
      saveSessions(sessions.filter((record) => record.session.userId !== userId));
      if (sessionFromStorage()?.userId === userId)
        clearCurrentSession(
          !updated.active ? "account_deactivated" : "account_scope_changed",
          publicProfile(updated),
        );
      ended.forEach((record) =>
        notify({ type: "session-revoked", sessionId: record.session.sessionId }),
      );
    }
    await syncAccountToDomain(publicProfile(updated));
    await writeAudit(
      input.active !== undefined && input.active !== target.active
        ? "user_status_changed"
        : "user_updated",
      context.user,
      `Updated account ${userId}`,
    );
    return publicProfile(updated);
  },

  async unlockUser(userId: string) {
    const context = await getValidContext();
    if (!context || context.user.role !== "admin" || context.isImpersonating)
      throw new AuthError("permission-denied");
    const list = accounts();
    const target = list.find((account) => account.id === userId);
    if (!target) throw new AuthError("account-inactive");
    updateAccounts(
      list.map((account) =>
        account.id === userId ? { ...account, failedAttempts: 0, lockedUntil: undefined } : account,
      ),
    );
    await writeAudit("account_unlocked", context.user, `Unlocked account ${userId}`);
  },

  async resetUserPassword(userId: string, temporaryPassword: string) {
    const context = await getValidContext();
    if (!context || context.user.role !== "admin" || context.isImpersonating)
      throw new AuthError("permission-denied");
    if (!validatePassword(temporaryPassword)) throw new AuthError("weak-password");
    const account = accounts().find((candidate) => candidate.id === userId);
    if (!account) throw new AuthError("account-inactive");
    const updated = await updatePassword(account, temporaryPassword, true);
    const sessions = activeSessions();
    saveSessions(sessions.filter((record) => record.session.userId !== userId));
    if (sessionFromStorage()?.userId === userId)
      clearCurrentSession("password_reset_admin", publicProfile(updated));
    await syncAccountToDomain(publicProfile(updated));
    await writeAudit("user_password_reset", context.user, `Reset password for account ${userId}`);
  },

  subscribe(listener) {
    installCrossTabListeners();
    subscribers.add(listener);
    return () => subscribers.delete(listener);
  },
};

export function getMockSeedProfiles() {
  return profileSeeds.map((profile) => ({ ...profile }));
}
