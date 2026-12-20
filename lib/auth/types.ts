import type { Role, User } from "../types";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthSession {
  userId: string;
  role: Role;
  departmentIds: string[];
  expiresAt: string;
  sessionId: string;
}

export interface AuthContext {
  session: AuthSession;
  user: User;
  requiresPasswordChange: boolean;
  isImpersonating: boolean;
  idleExpiresAt: string;
}

export interface LoginCredentials {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

export interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
}

export interface PasswordResetRequest {
  accepted: true;
  developmentToken?: string;
}

export interface PasswordResetConfirmation {
  token: string;
  newPassword: string;
}

export interface SessionSummary extends AuthSession {
  createdAt: string;
  current: boolean;
}

export interface AuthUserInput {
  name: string;
  email: string;
  role: Role;
  departmentIds: string[];
}

export interface ManagedUser extends User {
  failedAttempts: number;
  lockedUntil?: string;
  forcePasswordChange: boolean;
}

export interface AuthAdapter {
  login(credentials: LoginCredentials): Promise<AuthContext>;
  logout(): Promise<void>;
  getSession(): Promise<AuthContext | null>;
  refresh(): Promise<AuthContext | null>;
  changePassword(input: PasswordChangeInput): Promise<void>;
  requestPasswordReset(identifier: string): Promise<PasswordResetRequest>;
  confirmPasswordReset(input: PasswordResetConfirmation): Promise<void>;
  listSessions?(): Promise<SessionSummary[]>;
  revokeSession?(sessionId: string): Promise<void>;
  impersonateRole?(role: Role): Promise<AuthContext>;
  stopImpersonating?(): Promise<AuthContext>;
  listUsers?(): Promise<ManagedUser[]>;
  createUser?(input: AuthUserInput, temporaryPassword: string): Promise<User>;
  updateUser?(userId: string, input: Partial<AuthUserInput> & { active?: boolean }): Promise<User>;
  unlockUser?(userId: string): Promise<void>;
  resetUserPassword?(userId: string, temporaryPassword: string): Promise<void>;
  subscribe?(listener: () => void): () => void;
  touch?(): Promise<void>;
}

export class AuthError extends Error {
  constructor(
    readonly code:
      | "invalid-credentials"
      | "locked"
      | "inactive"
      | "weak-password"
      | "password-mismatch"
      | "session-expired"
      | "permission-denied"
      | "not-configured"
      | "invalid-reset-token"
      | "account-inactive",
    message: string = code,
  ) {
    super(message);
    this.name = "AuthError";
  }
}
