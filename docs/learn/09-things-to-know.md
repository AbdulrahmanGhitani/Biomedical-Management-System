# 09 — Things to know

This section separates implemented demo behavior from real production behavior.
The dated project status is useful, but it is not a guarantee that every route works today.
No commands were run for this read-only guide.

## Mock-only and backend boundaries

- No Laravel server or database exists in this checkout. `README.md` describes a future Laravel replacement; the HTTP contract lives in [lib/api/contract-source.json](../../lib/api/contract-source.json) and [docs/API-CONTRACT.md](../API-CONTRACT.md).
- The default data mode is `mock` in [lib/api/mode.ts](../../lib/api/mode.ts). Several newer services in [lib/api/modules.ts](../../lib/api/modules.ts) have HTTP and mock implementations, but older services in [lib/api/index.ts](../../lib/api/index.ts) remain mock-only.
- `createMemoryStore` in [lib/api/store.ts](../../lib/api/store.ts) stores business records in JavaScript memory. The related test in [tests/e2e/store-boundary.spec.ts](../../tests/e2e/store-boundary.spec.ts) explicitly checks that business data is not persisted to browser storage. Reloading/restarting resets business changes to seed values.
- Mock authentication is different: `mockAuthAdapter` in [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts) stores demo account/session state in browser storage when available. That storage and client checks are not a secure production boundary.
- `httpAuthAdapter` in [lib/auth/http-adapter.ts](../../lib/auth/http-adapter.ts) makes no request and fails closed for auth actions. The route check in [proxy.ts](../../proxy.ts) only checks for a cookie marker. A real server must validate the user, role, permissions, and department scope for every protected request.

## Known gaps and risky behavior

| What to know | Evidence and impact |
|---|---|
| `/workOrders/new` is missing a required department field. | `NewWorkOrderPage` in [app/workOrders/new/page.tsx](../../app/workOrders/new/page.tsx) submits no `departmentId`, while `workOrderCreateSchema` in [lib/api/index.ts](../../lib/api/index.ts) requires one. The dialog on `/workOrders` is the more complete path. |
| Completion does not implement a verification stage. | `workOrdersApi.complete` in [lib/api/index.ts](../../lib/api/index.ts) changes status directly to `completed`; `awaiting_verification` exists in [lib/types.ts](../../lib/types.ts), but no follow-up verification action is wired in the work-order page. |
| Checklist checks do not update ambulance readiness or create a new work order on failure. | `logRunsApi.submit` in [lib/api/logs.ts](../../lib/api/logs.ts) saves and locks a run. It does not update `ambulancesApi` or create a work order. |
| The checklist page has a fixed example signature name. | `currentUser` and the initial `signature` value are declared in [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx). The service still resolves the actual user, but the displayed default may not match that person. |
| Some settings controls are prototypes. | In [app/settings/page.tsx](../../app/settings/page.tsx), master-data “Manage” buttons have no action, the custom log builder uses an alert, and import continuation is disabled. Do not assume these controls save data. |
| Some visible controls are not wired. | The Create record button in [app/logs/page.tsx](../../app/logs/page.tsx) has no click handler. The app-shell QR control in [components/app-shell.tsx](../../components/app-shell.tsx) is also rendered without an action. |
| The static log detail is not live record storage. | `RecordHistoryRoute` in [app/logs/[slug]/page.tsx](../../app/logs/%5Bslug%5D/page.tsx) calls `getRecordRows` in [lib/records-catalog.ts](../../lib/records-catalog.ts); these are example catalog rows. |
| English/Arabic migration is incomplete. | The dated [docs/STATUS.md](../STATUS.md) records that `pnpm run i18n:check` found 311 likely JSX literals on 2026-12-16. The checker is [scripts/i18n-check.mjs](../../scripts/i18n-check.mjs). |
| Hospital/app names disagree. | `metadata.title` in [app/layout.tsx](../../app/layout.tsx) names Suez Military Hospital, while visible sign-in copy in [lib/auth/copy.ts](../../lib/auth/copy.ts) and [lib/i18n.ts](../../lib/i18n.ts) includes Al-Swais wording. |
| Some old docs describe an earlier implementation. | [docs/PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md) has historical sections. It includes claims about local persistence that differ from current `createMemoryStore` in [lib/api/store.ts](../../lib/api/store.ts). Prefer current code and dated status evidence. |

## High-risk files

Think twice before changing these shared files:

1. [lib/types.ts](../../lib/types.ts) — types are imported throughout forms, services, tables, and reports.
2. [lib/permissions.ts](../../lib/permissions.ts) — one change can widen or remove access across pages and services.
3. [lib/api/index.ts](../../lib/api/index.ts) — seed data, mock permissions, work-order lifecycle, soft delete, and audit.
4. [lib/api/modules.ts](../../lib/api/modules.ts) — module schemas, mock/HTTP selection, stock/cylinder events, and user/report APIs.
5. [lib/api/logs.ts](../../lib/api/logs.ts) — checklist creation, edit rules, submission locks, and addenda.
6. [components/app-shell.tsx](../../components/app-shell.tsx) and [app/layout.tsx](../../app/layout.tsx) — global navigation, language/theme, auth, and page wrappers.
7. [lib/i18n.ts](../../lib/i18n.ts) and [app/globals.css](../../app/globals.css) — broad effects on copy, RTL, and colors.

## Running and checking the app

The repository documents Node.js 20.18.1 or newer in [README.md](../../README.md) and uses pnpm. These commands are instructions, not commands run for this guide:

| Goal | Command |
|---|---|
| Install dependencies | `pnpm install` |
| Start development server | `pnpm dev` |
| Build production output | `pnpm build` |
| Start built app | `pnpm start` |
| Lint | `pnpm run lint` |
| Type-check | `pnpm exec tsc --noEmit` |
| Run bilingual/literal checker | `pnpm run i18n:check` |
| Run all Playwright tests | `pnpm run test:e2e` |
| Run one focused service/API group | `pnpm exec playwright test tests/e2e/api-contract.spec.ts tests/e2e/store-boundary.spec.ts --project=chromium` |

`playwright.config.ts` starts a local dev server if one is not already running and writes a report under `qa/playwright-report/` plus test artifacts. `pnpm run api:contract` invokes [scripts/generate-api-contract.mjs](../../scripts/generate-api-contract.mjs) and changes [docs/API-CONTRACT.md](../API-CONTRACT.md), so do not run it during a read-only review.

## What the repository last recorded

[docs/STATUS.md](../STATUS.md) records results dated 2026-12-16: TypeScript, lint, and build passed; the focused API-contract and store-boundary set passed 18 tests; a broader Playwright run had 50 passed and 44 failed because browser executables were missing; and the translation checker reported 311 likely JSX literals. Those are historical results from that date, not a fresh run. The same file says the full module/role acceptance matrix and real Laravel behaviors were not run.

For this request, build, lint, and test commands were not executed because the instruction was read-only and those tools can create output files.
