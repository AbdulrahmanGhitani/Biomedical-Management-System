# Approved change request — Authentication system

## Request and assumptions

Implement the approved mock-first authentication/session system with an inactive Laravel Sanctum adapter seam, bilingual login/recovery/account/admin flows, route and service protection, audit logging, and security headers. The local mock is a demonstration only; production authorization remains Laravel's responsibility. Authentication state and cookies are accessed only by the auth adapter. The HTTP adapter stays offline/inactive until explicitly implemented against the documented Laravel endpoints.

Use the currently installed Next.js 16 `proxy.ts` convention. Keep user/session data minimal, passwords/hashes out of session/audit entries, and redirect targets limited to safe internal paths. Protect protected routes with a proxy pre-check, client AuthGate, and service-layer session/permission checks. Continue to respect the documented token, bilingual RTL, semantic color, no-patient-data, and audit requirements.

## Expected files and dependencies

New files: `lib/auth/{types,mock-adapter,http-adapter,index,service,password-policy}.ts`, `components/{auth-provider,auth-gate,session-expired-dialog}.tsx`, `proxy.ts`, auth/account/error route pages, `docs/AUTH.md`, and focused auth Playwright tests.

Expected existing changes: `lib/types.ts`, `lib/permissions.ts`, `lib/api/{index,logs,hooks}.ts`, `components/app-shell.tsx`, `app/layout.tsx`, `app/settings/page.tsx`, `app/departments/[id]/page.tsx`, `app/workOrders/page.tsx`, `lib/i18n.ts`, `next.config.mjs`, `tests/e2e/store-boundary.spec.ts`, `docs/PROJECT_CONTEXT.md`, and `docs/STATUS.md`.

High-risk: shared types, data/log service identity defaults and signatures, the central permission map, global AppShell, root layout/proxy/security headers, and Admin user operations. Dependents include all routes rendering AppShell or calling the shared/log APIs, plus existing Playwright identity fixtures.

## Risk and validation

Potential breakage includes service callers that currently rely on a default supervisor, cross-route loading/hydration, department isolation, session expiry/multi-tab state, CSP blocking Next hydration or inline chart/layout styles, and last-Admin/self-deactivation edge cases. Validate with service-boundary tests, Playwright auth flows, English and Arabic at mobile width and both themes, then run `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm run build`, `pnpm run i18n:check`, and relevant E2E suites. Record exact outcomes in `docs/STATUS.md`; do not claim mock storage is production-secure or that unrun checks passed.

## Approval

Approved by the user in chat on 2026-11-30. Implementation may begin within this scope; any substantial scope change requires a new approval.
