# Status Audit

## Current application — API data migration Phase 3 (2026-12-16)

Phase 3 migrates cylinders, requests, inventory, contracts/vendors, maintenance, reports, settings/users, notifications, and audit reads onto the shared API/query boundary. It adds module services for mock and HTTP drivers, a canonical endpoint source with generated contract documentation/parity tests, DTO validation and ID guards, query/mutation hooks, settings/user management integration, route recovery boundaries, request-scoped error states, notification/audit panels, and export/input hardening. Authentication flows were not rewritten; `components/auth-provider.tsx` only bridges the existing session refresh to the API's `app:session-expired` event. The mock and client-side permissions remain demo-only and are not durable production storage or server authorization.

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | Passed, exit 0; no diagnostics. |
| `pnpm run lint` | Passed, exit 0; output: `$ eslint .`. |
| `pnpm run build` | Passed, exit 0; Next.js 16.4.6 compiled, TypeScript completed, 27/27 static pages generated. |
| `pnpm exec playwright test tests/e2e/api-contract.spec.ts tests/e2e/store-boundary.spec.ts --project=chromium` | Passed, 18 tests (3 API contract + 15 store-boundary). This is focused contract/service coverage, not the full module acceptance matrix. |
| `pnpm run test:e2e -- --project=chromium` | 50 passed, 44 failed across 94 tests. Browser-based cases could not launch because Playwright Chromium/WebKit executables are absent; no browser binaries were installed. |
| `pnpm run i18n:check` | Failed, exit 1: checked 41 bilingual keys and 92 JSX files; reported 311 likely JSX literals. The repo-wide zero-literal gate remains open. |
| `agent-browser` request-flow QA | Passed manually on `/requests`: submitted a request, observed success feedback and a single row after rapid duplicate submission; Arabic RTL success copy was checked at 375px, including the in-app light-theme toggle. Video/report are attached to this task. |
| Full per-module acceptance matrix | **NOT RUN**. The 8 modules × 7 states, 8-role UI/service permission matrix, 0.3 injected-failure and 600ms latency cases, and live Laravel behaviors are not verified. See `docs/DATA-STATES.md`. |

The full suite was not considered green: the 44 failures are browser-launch blockers, while the focused 18-test contract/service suite passed. The request-flow browser check is a demo/mock UI check; it does not establish server persistence, production RBAC, or a real Laravel integration.

## Current application — API foundation Phase 1 (2026-12-16)

Phase 1 is complete on branch `v0/batch-a-offline-baseline`. It establishes typed API contracts, Zod validation/mappers, mock/HTTP mode selection, an HTTP transport client, a configurable mock resource wrapper, TanStack Query defaults and query keys, shared API state components, root/feature loading boundaries, paired EN/AR error keys, and the route-state audit in `docs/DATA-STATES.md`. This phase does not migrate page-level feature data, remove SWR, implement actual Laravel endpoints, or change authentication flows. The local mock and client-side permission checks remain demo-only, not production authorization.

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | Passed, exit 0; no diagnostics. |
| `pnpm run lint` | Passed, exit 0; output: `$ eslint .`. |
| `pnpm run build` | Passed, exit 0; Next.js 16.4.6 compiled, TypeScript completed, and 27/27 static pages generated. |
| `pnpm exec playwright test tests/e2e/api-foundation.spec.ts tests/e2e/store-boundary.spec.ts --project=chromium` | Passed, 22 tests: 7 API foundation tests and 15 existing service-boundary tests. |
| Browser smoke | Passed passively at `http://localhost:3000`: unauthenticated `/` redirected to `/login?returnTo=%2F`, login page snapshot/screenshot captured, HMR connected; no application console error observed. No protected route or auth flow was exercised. |

The preview service is healthy on port 3000. Arabic/RTL, 375px layout, both themes, and role-scope UI checks were **NOT RUN** in Phase 1 because no feature pages were migrated; these remain later-phase acceptance checks.

## Current application — API data migration Phase 2 (2026-12-16)

Phase 2 migrates dashboard summary data, work orders, assets, departments, ambulances, and checklist/log views onto the TanStack Query foundation. The migrated pages now use query/mutation hooks and cache invalidation, URL-backed search/filter/sort state where applicable, debounced search, loading/error states, validation-field messages on work-order creation, and pending-state duplicate-submit guards. Authentication flows and Phase 3 modules were not changed. SWR remains in use outside the Phase 2 modules; the local mock services remain demo-only and are not production authorization or a Laravel backend.

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | Passed, exit 0; no diagnostics. |
| `pnpm run lint` | Passed, exit 0; output: `$ eslint .`. |
| `pnpm run build` | Passed, exit 0; Next.js 16.4.6 compiled, TypeScript completed, and 27/27 static pages generated. |
| `pnpm exec playwright test tests/e2e/api-foundation.spec.ts tests/e2e/store-boundary.spec.ts --project=chromium` | Passed, 22 tests: 7 API foundation tests and 15 service-boundary tests. This suite is regression coverage; it does not automate the Phase 2 page interactions. |
| Browser QA | Passed manually with `agent-browser` at `http://localhost:3000/workOrders?q=ventilator&priority=all&sort=asc`, desktop 1216×601, dark mode: changing search updated the URL and retained the matching work order; applying Critical updated the URL and retained the row. A 20.8-second QA video and timeline report were captured. |

A focused Playwright page test was attempted but removed after its test-only session bootstrap failed to establish the protected route; this was a harness failure, not a source assertion. The real browser flow above was exercised successfully. No auth implementation was changed in Phase 2. Phase 3 is now documented in the current section above.

## Authentication milestone baseline (2026-11-30)

The biomedical-management app now has a mock-first authentication boundary with a typed, inactive Laravel Sanctum adapter seam; sign-in, password recovery/reset, forced password changes, account/session settings, and admin account controls; session-derived service authorization, lockout, expiration, audit records, and gated demo role simulation. Auth UI supports English and Arabic/RTL, including a bundled Noto Sans Arabic font. The mock is for local demonstration only: browser storage and client-side checks are not production security controls, and the HTTP adapter makes no requests until implemented against Laravel.

| Check | Result |
|---|---|
| `pnpm exec tsc --noEmit` | Passed, exit 0. |
| `pnpm run lint` | Passed, exit 0. |
| `pnpm run build` | Passed, exit 0; Next.js 16.4.6 compiled, ran TypeScript validation, and generated the App Router manifest successfully. Build-time type checking is enabled. |
| `pnpm exec playwright test tests/e2e/store-boundary.spec.ts --project=chromium` | Passed, 15 service-boundary tests, including department scoping, forged actor rejection, admin protections, lockout/unlock, one-time reset, safe redirects, and both demo flags. |
| Auth browser flows | Manually verified with `agent-browser`: protected-route redirect/return, sign-in/out, reset request/token not in URL, reset + re-login, forced password change, role landing, account/admin screens, and Arabic RTL at desktop 1216×601 and mobile 375×667. |
| Playwright auth UI suite | Not completed: the workspace lacks the Playwright Chromium executable. The Playwright browser launch failed; no browser package was installed. |
| `pnpm run i18n:check` | Fails with 414 likely JSX literals across 49 files. Auth-facing copy is paired EN/AR; the broader legacy feature-page literal migration remains outstanding. |

The preview service is running on port 3000. A local restart recipe is saved; the shared environment blueprint could not be stored because this chat has no linked Vercel project. Keep all demo-mode limitations explicit before production use.

## Batch B implementation record — 2026-11-29 (historical)

The primary checkout now contains the biomedical engineering management application imported from the supplied archive. Batch A's pnpm/ESLint baseline and analytics removal were preserved. Batch B adds a typed permissioned mock-service boundary, department scoping, a Department Head role, a persisted mock-current-user role selector, localStorage-backed domain and checklist stores with malformed-data recovery, audit entries, soft deletion, duplicate protection, idempotent checklist starts, and work-order Deleted filtering. The role selector is a demo identity only; it is not authentication and must not protect production data or patient information.

| Check | Result |
|---|---|
| `pnpm install` | Passed, exit 0; updated `pnpm-lock.yaml` and installed the archived UI dependencies, SWR, and Playwright. |
| `pnpm exec tsc --noEmit` | Passed, exit 0. |
| `pnpm run lint` | Passed, exit 0; ESLint reported no findings. A concurrent lint/test run once raced with Playwright removing `test-results`; the standalone rerun passed. |
| `pnpm run build` | Passed, exit 0; Next.js 16.4.6 compiled and generated all 22 routes. The project's `next.config.mjs` skips build-time type validation, so the separate TypeScript check is the type result. |
| `pnpm exec playwright test tests/e2e/store-boundary.spec.ts` | Passed, 8 focused service tests in both configured projects (16 executions); covers ICU/ER scope, Department Head, management read-only, selector-derived actor, duplicate prevention, audited status change, soft-delete query/reload persistence, and malformed storage recovery. |
| Browser role flow | Passed manually with `agent-browser`: selecting Department User on `/departments/dept-icu` persisted `biomed-role`, filtered the shell, and after role rehydration a direct `/departments/dept-er` route displayed the 403 state. |
| Mobile layout check | Captured at 375×812; the department page tabs and top-bar role selector overflow horizontally. This pre-existing responsive issue is outside Batch B scope and remains for the later audit. |
| Full browser suite / automated role UI test | Not completed. The attempted Playwright UI test could not reliably hydrate against the existing dev server: its HMR WebSocket returned `ERR_INVALID_HTTP_RESPONSE`; the service-layer suite and `agent-browser` UI flow passed. |
| `pnpm run i18n:check` | Not run in Batch B; full literal migration remains Batch 4 scope. |

Known Batch B boundaries: authorization is client-side demo enforcement only; cylinders and some other module-local workflows remain page-local and are still scheduled for later batches. Do not treat localStorage or the mock role selector as a real security boundary.

## Batch A baseline — 2026-11-29

The active repository checkout is the minimal v0 starter rather than the biomedical source tree documented in the historical archive audit below. Batch A removed Vercel Analytics, added a lint script and ESLint flat config, extended `.gitignore`, and refreshed the pnpm lockfile. The attempted `npm install` failed with npm 11.13.0 / Node 24.16.0: `Cannot read properties of null (reading 'matches')` from npm Arborist `Link.matches`; it exited 1 and produced no `package-lock.json`. The project's declared package manager was pnpm, so `pnpm install` was used as the targeted recovery and completed successfully (pnpm 12.3.4; resolved 246 packages, added 246, removed 26; exit 0).

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Passed, exit 0; no diagnostics. |
| `npm run lint` | Passed, exit 0; `eslint .` reported no findings. |
| `npm run build` | Passed, exit 0; compiled successfully and prerendered `/` and `/_not-found`. Next.js explicitly skipped build-time type validation due to `typescript.ignoreBuildErrors` in `next.config.mjs`; the separate TypeScript check passed. |
| Dev smoke: `curl --fail --silent --show-error --output /tmp/batch-a-dev-smoke.html --write-out 'HTTP %{http_code}\n' http://localhost:3000` plus expected-text assertion | Passed, HTTP 200 and `Expected page content found`. Reused the existing healthy development service. |
| Playwright / project test suite | Not available: no test script, Playwright config, or test files were found. |
| Runtime network-source scan | No analytics import, fetch, XHR or WebSocket found under `app`, `components`, `lib`; only URL-shaped match was the SVG namespace in `app/page.tsx`. This source scan is not a browser network trace. |

The historical audit below remains scoped to the supplied biomedical archive and is not a claim that those modules exist in the active checkout.

Scope: static review of the supplied `biomedical_managment_system` archive. The files below are relative to that archive. “Present” means implemented in source; it does **not** mean runtime-verified in this turn. The archive had no `node_modules`, so no compile, build, server or browser result could be confirmed.

## A. Complete and working in source (runtime not re-verified)

- Root layout reads `bms.suez-theme` and applies the dark class to `<html>` before render; this is the strongest no-flash path present (`app/layout.tsx:42-46`). Theme is only light/dark, not System.
- A role-permission map and `can(role, permission)` helper exist (`lib/permissions.ts:14-34`). The existence of the map should not be mistaken for page/service enforcement; see lists B and C.
- The checklist model has templates, run/item snapshots, result calculation, submit metadata, and a `lockedAt` field. The submit method records `Completed`, `submittedAt` and `lockedAt` (`lib/api/logs.ts:47-50`). Locking is incomplete because `updateItem` does not check it.
- App Router source exists for dashboard, assets, work orders, departments, ambulances, cylinders, contracts, maintenance, inventory, requests, reports, settings and logs. Availability here is based on the source tree, not a successful live run.

## B. Partial, broken, incomplete or with dead controls

- **Work-order verification is incomplete.** There are separate create surfaces at `app/workOrders/page.tsx` and `app/workOrders/new/page.tsx`; the archive has no `/workOrders/[id]` detail route. The required authorized transition `Complete → Awaiting verification → Return to service` is not implemented as an end-to-end workflow. Generic service updates do not validate transitions (`lib/api/index.ts:63-70`).
- **Work orders can be hard-deleted and are unaudited.** The generic `remove` implementation removes an item from the in-memory collection; the service methods do not append audit-log entries (`lib/api/index.ts:63-70`). This conflicts with cancel-with-reason/admin-soft-delete and audit requirements.
- **Ambulance check is a demo path, not role-bound.** The checklist route creates a fixed supervisor object (`app/ambulances/[id]/check/[runId]/page.tsx:11`). Critical failure produces “Not ready” and locks the run (`app/ambulances/[id]/check/[runId]/page.tsx:16,19`; `lib/api/logs.ts:50`), but it does not create/link a work order or update ambulance readiness. `updateItem` has no locked-run guard (`lib/api/logs.ts:47`).
- **There is no running recurrence scheduler.** `generateDueRuns(date)` only counts existing runs; `closeOverdueRuns(date)` only marks pending older runs missed, and no caller was found (`lib/api/logs.ts:53-54`).
- **Cylinder issue/receive/reversal is page-local.** The page creates its own 24-cylinder Oxygen array and holds both records and events in React state (`app/cylinders/page.tsx:18,39,46-47`). Counts are derived in that page (`:50-51`), and interactions are local (`:58-69`); refresh loses them. `undoLast()` adds a reversal-shaped event locally, not to a durable/shared ledger (`:68`).
- **Asset movement/decommission is only a data concept.** `AssetMovement` exists as a type (`lib/types.ts:25`), but no movement service is among the exported generic services (`lib/api/index.ts:72-78`) and no complete transfer/decommission flow was found.
- **Department isolation is optional and caller-dependent.** Scope helpers filter only if a `User` is passed (`lib/api/index.ts:5-10,63-78`); the shell role is client state, and the demo checklist hard-codes a user. No authenticated department-user path was verified.
- **Settings navigation is dead.** The shell settings icon has no handler (`components/app-shell.tsx:64`), even though `/settings` exists.
- **The advertised command palette is absent.** The shell renders a search field, but no Ctrl-K handler/palette was found (`components/app-shell.tsx:69`).
- **Navigation state is not restored.** `mobileOpen` is initialized to `false`, the desktop rail is fixed-width, and no persisted collapsed state or mobile bottom tab bar exists (`components/app-shell.tsx:30,60-69`).
- **Cylinder counts are duplicated.** Dashboard mock data and the cylinder page's local 18/24 seed can diverge; the gauge only renders caller-provided props (`app/cylinders/page.tsx:18,39,50-51,74`; `components/gas-cylinder-gauge.tsx:8,23`; `lib/api/index.ts` seed/service).
- **Language is not complete on first paint.** Shell language is loaded in a client effect (`components/app-shell.tsx:37`), so saved Arabic cannot be selected on the server render. The root document language is fixed to English (`app/layout.tsx:45`).

## C. Violations of the stated project rules

- **Runtime network is not strictly offline:** production layout includes Vercel Analytics (`app/layout.tsx:1,48`).
- **Zero hardcoded UI strings / complete English-Arabic coverage is not met:** the request page and checklist/history screens contain literal English copy (`app/requests/page.tsx:12`; `app/ambulances/[id]/check/[runId]/page.tsx:16,19,21-22`; `components/log-history-page.tsx:28-29`). The shell translator does not cover all feature pages (`lib/i18n.ts`; `lib/i18n/namespaces.ts`).
- **Local persistence requirement is not met:** central data is module-memory, not localStorage persistence (`lib/api/index.ts:63-78`). UI-only cylinder changes are component state (`app/cylinders/page.tsx:39,46-47`). The shell is the only direct localStorage area found (`components/app-shell.tsx:37,49,56`), and that storage is for preference keys, not the shared business records.
- **Permissions are not enforced consistently in the service layer:** `can()` is defined centrally (`lib/permissions.ts:14-34`), but generic services rely on an optional `user` and department scope, not `can()` action checks (`lib/api/index.ts:5-10,63-78`). Service calls without a user can read/update unscoped records.
- **Audit-on-every-mutation is not met:** generic create/update/remove paths mutate arrays without adding an `AuditLog` (`lib/api/index.ts:63-70`); cylinder events are local and not audited (`app/cylinders/page.tsx:58-69`).
- **Submitted log immutability is incomplete:** submit sets `lockedAt`, but `updateItem` still updates an item without checking that lock (`lib/api/logs.ts:47-50`).
- **Work-order retention/verification rules are not met:** generic `remove` physically deletes; no cancel-reason/admin-soft-delete or authorized engineer verification service flow is present (`lib/api/index.ts:63-70`; no `app/workOrders/[id]/page.tsx`).
- **Cylinder source-of-truth/ledger rule is not met:** `/cylinders` seeds records separately from `AppData` and stores both events and undo in local state (`app/cylinders/page.tsx:18,39,46-47,58-69`).
- **The prescribed single collapsible sidebar/top-bar command palette/mobile bottom bar is not met:** fixed icon rail/mobile overlay, no collapse persistence/bottom bar, and no Ctrl-K palette (`components/app-shell.tsx:30,60-69`).
- **Light/Dark/System is incomplete:** System mode is absent; only light/dark are written by the theme toggle (`components/app-shell.tsx:49-50`).
- **Semantic palette rules are bypassed:** data presentation uses Tailwind defaults including emerald, amber and indigo (`lib/records-catalog.ts:5,7,12`; dashboard uses `bg-emerald-500` at `app/page.tsx:44`). Amber is also used as a status color (`lib/records-catalog.ts:7`).
- **No-shadows rule is bypassed:** work-order table uses `shadow-sm` (`app/workOrders/page.tsx:48`); the cylinder notice uses `shadow-lg` (`app/cylinders/page.tsx:78`).
- **No left/right CSS rule:** a scan of `.ts`, `.tsx` and `.css` sources found no `left-`, `right-`, `ml-`, `mr-`, `pl-`, `pr-`, `border-l-` or `border-r-` utility matches. This rule was not identified as violated in the scan.

## Verification results (read-only attempts)

| Command | Result |
|---|---|
| `npm_config_offline=true npx --no-install tsc --noEmit` | **Blocked, exit 1.** `node_modules` is absent; npm refused to fetch the missing package and reported `npx canceled due to missing packages and no YES option: ["tsc@2.0.4"]`. No TypeScript diagnostics were produced. The no-install guard was used to honor the no-package-install rule. |
| `npm run lint` | **Blocked, exit 1.** `Missing script: "lint"` in the archive's `package.json`. |
| `npm run build` | **Blocked, exit 127.** Script invoked `next build`; shell reported `next: command not found`. |
| `timeout 15s npm run dev -- --hostname 127.0.0.1` | **Blocked, exit 127.** Script invoked `next dev`; shell reported `next: command not found`. No server started and no HTTP/browser smoke result exists. |

No dependencies were installed and no failure was “fixed.” Existing `docs/QA-REPORT.md` and `docs/FIX-PLAN.md` and other pre-existing working-tree changes in the supplied archive were left untouched. The archive's `docs/change-requests/` directory was absent at inspection; create it only when an approved behavior change needs a request record.
