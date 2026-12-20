# Authentication architecture

## Current mode

The app selects authentication with `NEXT_PUBLIC_AUTH_MODE=mock|http`; when unset it uses `mock`. Mock auth is for local demonstration only. It stores a minimal session (`userId`, `role`, `departmentIds`, `expiresAt`, `sessionId`) in browser storage and salted PBKDF2 password hashes in a separate mock account store. Passwords are never put in a session or audit entry. Browser storage and client-side authorization are not production security boundaries.

The mock adapter exclusively owns auth storage and cookies. The role is taken from the validated session; pages do not choose an identity. A small adapter-managed cookie marker lets the Next.js route proxy quickly distinguish a mock session, but it is forgeable and does not grant access by itself. The client AuthGate and service checks still validate the stored session and permission. In production, authorization must be enforced by Laravel on every protected API request.

## Session and password behavior

- Login accepts an email or username and returns one generic error for unknown, locked, inactive, and wrong-password accounts.
- Five failed attempts lock an account for 15 minutes. Admins can unlock accounts; the lock expires automatically.
- Password policy defaults to 10 characters with uppercase, lowercase, and digit requirements plus a small local common-password denylist. `NEXT_PUBLIC_PASSWORD_MIN_LENGTH` configures the minimum.
- Mock password hashes use Web Crypto PBKDF2/SHA-256 with an individual salt. Seeded account records store precomputed salted hashes, not plaintext passwords. A local demo-password fixture is kept in `lib/auth/demo-credentials.ts` for the gated login-page demo section and tests; it is shown in the UI only when `NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS=true` and must never be reused in production.
- Sessions expire after 30 minutes idle and 12 hours absolute by default. `NEXT_PUBLIC_AUTH_IDLE_MINUTES` and `NEXT_PUBLIC_AUTH_ABSOLUTE_HOURS` configure those limits. A warning is shown 60 seconds before idle expiry. Remember-me can extend non-privileged mock roles up to seven days.
- Password reset requests respond generically. In mock mode the generated one-time reset token lasts 30 minutes and is shown only in a development-only notice; it is entered on the reset form and is never placed in a URL. Reset tokens are single use.
- Deactivating an account invalidates its sessions. Admin account actions prevent self-deactivation/self-role changes and removal of the last active Admin.
- Logout clears auth state and app SWR caches while preserving the shared mock domain store. Cross-tab changes use BroadcastChannel and a storage-event fallback.

## Adapter and service boundary

Screens consume `useAuth()` for the user, loading/authenticated/unauthenticated status, login/logout, and permission checks. Protected data services resolve the user from the current adapter session inside the service layer; callers cannot pass a role or user to impersonate. Role/department permission checks remain at the service boundary. The mock adapter is not a substitute for server-side authorization.

The mock adapter can simulate a non-Admin role for demonstration only when both `NEXT_PUBLIC_DEMO_MODE=true` and `NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS=true`, and only from the Admin account. The effective identity is represented in the active mock session, the UI displays a persistent impersonation banner, and the operation is audit logged. Service checks run against that effective role/user.

Arabic auth screens use the locally bundled `@fontsource-variable/noto-sans-arabic` font so the UI does not rely on external font requests.

## Laravel Sanctum cutover

The `http` adapter is intentionally inactive and makes no requests. To complete production integration:

1. Configure a same-site Laravel API origin and Sanctum stateful domains, session cookie domain, and CORS credentials.
2. On login, request `GET /sanctum/csrf-cookie`, then send `POST /api/auth/login` with credentials included and an `X-XSRF-TOKEN` header copied from the XSRF-TOKEN cookie. Never read the HttpOnly `laravel_session` cookie in frontend code.
3. Use `GET /api/auth/me` for the server-authoritative user/session; use `POST /api/auth/logout`, `POST /api/auth/change-password`, `POST /api/auth/forgot-password`, and `POST /api/auth/reset-password` for the corresponding operations.
4. Laravel must enforce account status, throttling, department isolation, permissions, audit logging, password policy, session revocation, idle/absolute expiry, and all admin invariants. Do not trust localStorage, the proxy marker, or client permission checks.
5. Implement the HTTP adapter against those endpoints, preserve the `AuthAdapter` contract, then set `NEXT_PUBLIC_AUTH_MODE=http`. Keep all screen components unchanged.
6. Ensure deployed cookies are `HttpOnly`, `Secure`, and `SameSite` appropriate to the same-site deployment; validate CSRF and origin handling in integration tests before production use.

## Proxy and response headers

Next.js 16 uses root-level `proxy.ts` for the pre-render route check. It is only an early redirect convenience, not an authorization boundary. The app also has a client AuthGate and data/service-level checks. Public login, password recovery, reset and static assets must remain reachable without a session.

The response policy is same-origin only for external network destinations. Next.js hydration and the app's current visualizations may use inline bootstrapping or style attributes; CSP changes must be tested against actual routes and must not silently broaden network origins. The deployed CSP and baseline headers are configured in `next.config.mjs`.
