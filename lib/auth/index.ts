import type { AuthAdapter } from "./types";
import { httpAuthAdapter } from "./http-adapter";
import { mockAuthAdapter } from "./mock-adapter";

export type AuthMode = "mock" | "http";

export function getAuthMode(): AuthMode {
  return process.env.NEXT_PUBLIC_AUTH_MODE === "http" ? "http" : "mock";
}

export function getAuthAdapter(): AuthAdapter {
  return getAuthMode() === "http" ? httpAuthAdapter : mockAuthAdapter;
}

export * from "./types";
export { getPasswordPolicy, getPasswordStrength, validatePassword } from "./password-policy";
