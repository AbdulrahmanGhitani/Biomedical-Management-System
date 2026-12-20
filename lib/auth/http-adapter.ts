import { AuthError } from "./types";
import type { AuthAdapter } from "./types";

/**
 * Laravel Sanctum SPA-cookie contract (intentionally inactive):
 * 1. GET /sanctum/csrf-cookie with credentials: include.
 * 2. Read the XSRF-TOKEN cookie only to copy it into the X-XSRF-TOKEN request
 *    header; never read or expose the HttpOnly laravel_session cookie.
 * 3. POST /api/auth/login, GET /api/auth/me, POST /api/auth/logout,
 *    POST /api/auth/change-password, POST /api/auth/forgot-password, and
 *    POST /api/auth/reset-password use credentials: include and JSON bodies.
 * 4. Laravel owns session creation, cookie flags (HttpOnly, Secure,
 *    SameSite), throttling, password hashing, session expiry, and authorization.
 *
 * No request is made by this stub: until the Laravel origin and endpoints are
 * deliberately configured, methods fail closed rather than contacting a host.
 */
function notConfigured(): never {
  throw new AuthError("not-configured", "HTTP authentication is not configured.");
}

export const httpAuthAdapter: AuthAdapter = {
  async login() {
    return notConfigured();
  },
  async logout() {
    return notConfigured();
  },
  async getSession() {
    return null;
  },
  async refresh() {
    return null;
  },
  async changePassword() {
    return notConfigured();
  },
  async requestPasswordReset() {
    return notConfigured();
  },
  async confirmPasswordReset() {
    return notConfigured();
  },
};
