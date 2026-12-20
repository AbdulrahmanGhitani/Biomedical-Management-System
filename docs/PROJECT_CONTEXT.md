# Project Context

## Current checkout — API data migration Phase 3 (2026-12-16)

Phase 1 established typed API contracts, Zod DTO validation/mappers, mock/HTTP selection, transport, query defaults/keys, and shared states. Phase 2 moved dashboard, work orders, assets, departments, ambulances, and logs/checklists onto TanStack Query. Phase 3 adds service/query integrations for cylinders, requests, inventory, contracts/vendors, maintenance, reports, settings/users, notifications, and audit reads. The canonical endpoint source is `lib/api/contract-source.json`; `lib/api/contract-source.ts` derives runtime IDs and `docs/API-CONTRACT.md` is generated from that source. `lib/api/modules.ts` implements module services for mock and HTTP drivers.

Pages use module query/mutation hooks; query-backed filters/search use URL state and debounced search where implemented. Mutations validate inputs, avoid automatic write retries, invalidate scoped query keys, and write audit events in the mock service layer. The API error boundary handles request IDs, 401/403/404/409/422/429/network states. User management uses the users service and React Hook Form/Zod. The mock and client-side permissions are demo-only; they are not production authorization or durable backend storage. No Laravel server is included. `/logs/[slug]` remains a static record catalog.

Authentication flows were not rewritten. `components/auth-provider.tsx` adds only a listener that routes the HTTP client's `app:session-expired` event to the existing session refresh method; sign-in, credentials, session persistence, and auth storage keys are unchanged.

Phase 3 checks on 2026-12-16: `pnpm exec tsc --noEmit`, `pnpm run lint`, and `pnpm run build` passed; the build generated 27/27 static pages. `pnpm exec playwright test tests/e2e/api-contract.spec.ts tests/e2e/store-boundary.spec.ts --project=chromium` passed 18 tests. A wider Playwright run reported 50 passed / 44 failed because Chromium/WebKit executables are absent. `pnpm run i18n:check` reports 311 likely JSX literals across 92 files and remains a failed gate. Manual browser QA covered request submission/duplicate protection and Arabic RTL at 375px; the full 8-module state matrix, all-role UI/service matrix, 0.3 failure-rate/600ms scenarios, and live Laravel behaviors remain NOT RUN. See `docs/DATA-STATES.md` for the per-module acceptance ledger and grep evidence.

`components/query-provider.tsx` installs the global query defaults, `lib/api/query-keys.ts` defines stable module keys, and `components/api-states.tsx` supplies shared loading/empty/error/inline/offline/conflict primitives.

The app also includes the previously completed mock-first authentication milestone described below; the authentication flows remain demo-only until a real server-side Sanctum implementation is approved.

## Authentication milestone baseline (2026-11-30)

The app now adds mock-first auth over the Batch B biomedical management foundation. Auth contracts and adapters are under `lib/auth/`; the HTTP/Sanctum adapter is deliberately inactive and fails closed. `AuthProvider` and `AuthGate` centralize session state and route protection; `proxy.ts` performs only a cookie-presence precheck. Authenticated services resolve the actor from the adapter session rather than caller-selected roles. New routes include login, password recovery/reset, forced password change, account/session settings, and 401/403/404/500 states. Admin account operations, lockout, session revocation, audit events, reset tokens, and opt-in demo impersonation are supported. English/Arabic auth copy uses `lib/auth/copy.ts`; a local Noto Sans Arabic package keeps Arabic readable without runtime font requests.

Security boundary: the default mock stores auth data in browser storage and is for local demonstrations only. Its service checks are not server authorization. The HTTP adapter does not contact Laravel; a real deployment must implement and validate Sanctum server-side authorization before handling operational data.

Current verification: TypeScript, ESLint, and Next production build pass; 15 service-boundary tests pass. Auth UI journeys and desktop/mobile Arabic layout were manually verified with `agent-browser`. Playwright's auth UI tests could not launch because the browser executable is absent. The broader i18n check still reports 414 likely JSX literals across 49 files.

## Batch B implementation record — 2026-11-29 (historical)

The active primary checkout now contains the biomedical engineering management application imported from the supplied archive. Batch A's pnpm baseline, ESLint setup, ignore rules, and analytics removal remain in place. Batch B added a permissioned mock-service boundary, localStorage persistence and corruption recovery for shared records and checklist records, central role/department checks, Department Head, audit metadata, soft deletion, duplicate protection, idempotent checklist start, and a Deleted work-order filter. `AppShell`'s role selector persists the simulated current user and filters primary navigation. The role is a demo convenience only: there is no authentication, and browser storage/client checks must not be treated as a production security boundary.

Verification on 2026-11-29: `pnpm install` passed; `pnpm exec tsc --noEmit` passed; `pnpm run lint` passed; `pnpm run build` passed (Next.js skips build-time type validation through `next.config.mjs`, so the separate TypeScript check is authoritative); and `pnpm exec playwright test tests/e2e/store-boundary.spec.ts` passed all 8 focused service tests in both configured projects (16 executions). The role selector and ICU-versus-ER route flow were manually exercised with `agent-browser`. A separate Playwright UI-role test was not retained because its dev-server HMR WebSocket failed with `ERR_INVALID_HTTP_RESPONSE`; the equivalent browser interaction passed in `agent-browser`. Full i18n, complete module workflows, and remaining audits stay in later batches.

## Scope and source baseline

This document began as a static audit of the supplied `biomedical_managment_system` archive. That source is now imported into the active checkout; the findings below describe its pre-Batch B state unless marked as resolved. See `STATUS.md` for current implementation and check results. The intended product is an offline biomedical-engineering CMMS for a small-to-medium hospital: Next.js App Router, TypeScript, Tailwind and shadcn-style UI, with a future Laravel backend. The brief calls for no patient data, English/Arabic RTL, local persistence, central role/department enforcement, audit logs, immutable inspection runs, non-destructive work-order completion, and an event-ledger cylinder inventory. Batch B addresses shared-service persistence and authorization simulation; several module-specific workflows and some page-local collections remain prototype-only.

## Repository map and routes

| Route | Source | Purpose / notable data path |
|---|---|---|
| `/` | `app/page.tsx` | Dashboard/command center; aggregates seeded assets, work orders, ambulances and other mock data. |
| `/assets` | `app/assets/page.tsx` | Asset register. |
| `/assets/[id]` | `app/assets/[id]/page.tsx` | Asset details; no end-to-end transfer/decommission service was found. |
| `/workOrders` | `app/workOrders/page.tsx` | Work-order list, create UI and inline status controls. |
| `/workOrders/new` | `app/workOrders/new/page.tsx` | Separate work-order creation form. There is no `/workOrders/[id]` detail page in the archive. |
| `/departments` | `app/departments/page.tsx` | Department list. |
| `/departments/[id]` | `app/departments/[id]/page.tsx` | Department workspace/detail view. The page does not pass an authenticated user to the service. |
| `/ambulances` | `app/ambulances/page.tsx` | Ambulance list and daily-check entry point. |
| `/ambulances/[id]` | `app/ambulances/[id]/page.tsx` | Ambulance detail and history; also contains a shortcut/demo check path. |
| `/ambulances/[id]/check/[runId]` | `app/ambulances/[id]/check/[runId]/page.tsx` | Checklist run UI and submission result. |
| `/ambulances/logs` | `app/ambulances/logs/page.tsx` | Ambulance log history. |
| `/cylinders` | `app/cylinders/page.tsx` | Gas-cylinder register and local issue/receive/reversal interactions. |
| `/contracts` | `app/contracts/page.tsx` | Contracts and vendors. |
| `/maintenance` | `app/maintenance/page.tsx` | Maintenance plans/occurrences. |
| `/inventory` | `app/inventory/page.tsx` | Parts and stock interface. |
| `/requests` | `app/requests/page.tsx` | Department request portal. |
| `/reports` | `app/reports/page.tsx` | Reports and static/demo summaries. |
| `/settings` | `app/settings/page.tsx` | Settings page with Admin-only user management and other settings tabs. |
| `/account` | `app/account/page.tsx` | Profile, language/theme preferences, active-session list and revocation. |
| `/login` | `app/login/page.tsx` | Sign-in and role-specific landing. |
| `/forgot-password` | `app/forgot-password/page.tsx` | Generic password-reset request. |
| `/reset-password` | `app/reset-password/page.tsx` | One-time reset-token form; token is not in the URL. |
| `/change-password` | `app/change-password/page.tsx` | Current-password change and forced first-login change. |
| `/401`, `/403`, `/404`, `/500` | `app/{401,403,404,500}/page.tsx`, `app/not-found.tsx`, `app/error.tsx` | Access-denied and error states. |
| `/logs` | `app/logs/page.tsx` | Log/record catalogue. |
| `/logs/[slug]` | `app/logs/[slug]/page.tsx` | A record definition's history, rendered through `LogHistoryPage`. |
| `/dev/design-system` | `app/dev/design-system/page.tsx` | Design-system showcase. |

`app/layout.tsx` owns metadata, server-read theme/language cookies, and the global `AuthProvider`/`AuthGate`. Most feature pages wrap content in `AppShell`; the ambulance checklist is a focused standalone `<main>`. There are no separate route-group layouts or API route handlers in the inspected tree.

### Shared components and consumers

| Component | Primary consumers / dependency impact |
|---|---|
| `components/app-shell.tsx` (`AppShell`) | Shared chrome for nearly every module: navigation, session identity, language, theme, mobile menu, search and page frame. Changes can affect all routes. |
| `components/auth-provider.tsx` (`AuthProvider`, `useAuth`) | Global adapter-backed session lifecycle, auth actions, idle timers and cache synchronization. |
| `components/auth-gate.tsx` (`AuthGate`) | Protects routes after session validation and retains page state while handling expiry. |
| `components/session-expired-dialog.tsx`, `components/session-warning-dialog.tsx` | Accessible session expiry and keep-alive dialogs. |
| `components/user-management.tsx` (`UserManagement`) | Admin-only account creation, role/scope updates, status, unlock and password reset. |
| `components/ambulance-icon.tsx` | Ambulance list/detail/check visuals. Pure icon component. |
| `components/gas-cylinder-gauge.tsx` | `/cylinders`; receives `full`, `total`, `gas` as props and does not own/read cylinder data. `app/page.tsx` imports it but does not render it in the inspected source. |
| `components/log-history-page.tsx` (`LogHistoryPage`) | `/logs/[slug]` and ambulance log-history view; consumes `LogRun[]`. |
| `components/stat-card.tsx` (`StatCard`) | `/inventory` and `/contracts`; tone-to-color mapping is centralized inside this component. |
| `components/ui/button.tsx` | Shared action controls across feature pages. |
| `components/ui/card.tsx` | Shared cards and card subcomponents across feature pages. |
| `components/ui/badge.tsx` | Status/label badges across feature pages. |
| `components/ui/input.tsx` | Search and form controls across feature pages. |

The design-system route demonstrates some primitives but is not itself a backend or service boundary.

## Services and function signatures

There are two service modules under `lib/api`: `index.ts` for shared mock `AppData`, and `logs.ts` for checklist/log records. Both use `createPersistentStore` from `store.ts` and persist JSON under `biomed-data` and `biomed-logs`; the mock role is stored under `biomed-role`. No network/API server is called. These local stores and roles are demo-only, not a production database or authentication boundary.

### `lib/api/index.ts`

- `getMockData(user = getMockCurrentUser())` — returns a role- and department-filtered view of the persistent store. `getServerMockData()` supplies the server-side supervisor fallback; pages use `useAppData()` via SWR.
- `canAccessDepartment(user: User, departmentId: string): boolean` — checks a user's department/role scope.
- `createMockService<T extends { id: string; departmentId?: string }>(key: keyof AppData)` — returns the generic service below:
  - `list(user?: User): Promise<T[]>`
  - `get(id: string, user?: User): Promise<T | undefined>`
  - `create(input: Omit<T, 'id'>, user?: User): Promise<T>`
  - `update(id: string, input: Partial<Omit<T, 'id'>>, user?: User): Promise<T | undefined>`
  - `remove(id: string, user?: User): Promise<{ success: boolean }>`
- Instances exported: `assetsApi`, `departmentsApi`, `workOrdersApi`, `ambulancesApi`, `maintenancePlansApi`, `maintenanceOccurrencesApi`, `calibrationRecordsApi`.

The exported generic services now include `cylindersApi`; there are still no `assetMovementsApi`, `contractsApi`, `inventoryApi`, or `requestsApi`. `list(user, options)` supports `includeDeleted` and `onlyDeleted`; omitted users default to the persisted mock current user. Each service enforces role permissions and department scope. `remove` soft-deletes with actor/timestamp metadata, and successful create/update/status/delete operations append audit entries. Natural-key duplicates are rejected and no-op updates are not re-audited. Work-order status transitions are still not modeled as a dedicated state machine.

### `lib/api/logs.ts`

- `logTemplatesApi.list(): Promise<LogTemplate[]>`, `logTemplatesApi.get(id: string): Promise<LogTemplate | undefined>`.
- `logRunsApi.list(filters?: { templateId?: string; subjectId?: string; from?: string; to?: string }): Promise<LogRun[]>`.
- `logRunsApi.get(id: string): Promise<LogRun | undefined>` and `logRunsApi.items(runId: string): Promise<LogRunItem[]>`.
- `logRunsApi.start(templateId: string, ambulanceId: string, user: User, shift?: string): Promise<LogRun>`.
- `logRunsApi.updateItem(runId: string, itemId: string, input: Partial<LogRunItem>): Promise<LogRunItem | undefined>`.
- `logRunsApi.submit(id: string, input: Pick<LogRun, 'overallResult' | 'notes' | 'signatureName'>): Promise<LogRun | undefined>`.
- `logAddendaApi.list(runId: string): Promise<LogAddendum[]>`, `logAddendaApi.create(input: Omit<LogAddendum, 'id' | 'createdAt'>): Promise<LogAddendum>`.
- `generateDueRuns(date: string): number` and `closeOverdueRuns(date: string): number` are exported helpers, not a scheduler.

The log engine has its own persistent store and seed data; it is separate from the `AppData` store used by `index.ts`.

## Type inventory and consumers

All declarations below are in `lib/types.ts`. “Used by” lists the primary consumer area found in the source. Several types are scaffolding-only and do not currently have a matching UI/service implementation.

| Types | Primary consumer / status |
|---|---|
| `Role`, `PermissionMap` | `lib/permissions.ts`, role selection in `components/app-shell.tsx`. |
| `DepartmentRole` | Declared only; no separate department-role workflow found. |
| `AssetStatus`, `LifecycleStatus`, `Department`, `Asset` | Asset/department pages and `lib/api/index.ts` seed/service types. Lifecycle transitions are not implemented end-to-end. |
| `WorkOrder`, `Priority`, `WorkOrderStatus` | `lib/api/index.ts`, dashboard, work-order and department/reporting views. `WorkOrderStatus` is not a centralized transition policy. |
| `Ambulance` | Mock seed/service, ambulance pages and checklist flow. |
| `Cylinder` | Mock seed and cylinder screen; the screen currently defines its own local state. |
| `User`, `AuditLog`, `AppData` | Generic mock API and log/check data; successful service mutations and checklist/log actions append actor-attributed audit entries to `AppData.auditLogs`. |
| `MaintenancePlan`, `MaintenanceOccurrence`, `CalibrationRecord` | Mock service/seed and maintenance page. |
| `Vendor`, `Contract` | Contracts page/domain declarations; no corresponding generic API service. |
| `SparePart`, `StockMovement` | Inventory UI/domain declarations; no corresponding generic API service. |
| `ChecklistTemplate`, `ChecklistRun` | Declared scaffolding; current log engine uses `LogTemplate` and `LogRun` instead. |
| `Document`, `Location`, `AssetMovement`, `CylinderEvent`, `EquipmentModel` | Declared scaffolding; no completed service workflow found. `AssetMovement` and `CylinderEvent` are particularly relevant gaps for the stated audit/ledger requirements. |
| `Translation`, `Language`, `LocaleDirection`, `TranslationKey`, `Localized`, `TranslationLookup` | `lib/i18n.ts`, `lib/i18n/namespaces.ts` and shell language/RTL handling. `TranslationKey` in `types.ts` is not the inferred key union exported by `i18n.ts`. |
| `ColorTone`, `StatCardProps` | `components/stat-card.tsx`. |
| `ApiService<T>` | General API type declaration; the generic mock factory is implemented in `lib/api/index.ts`. |
| `NavItem`, `RoleOption`, `ModuleName`, `NavIcon`, `SidebarItem`, `AppShellProps` | Shell navigation/configuration and `AppShell` props. |
| `PageHeaderProps`, `TimelineItem`, `QRLabelProps`, `InputChange` | Declared UI contracts; no matching shared component/use found. |
| `EntityName`, `EntityMap`, `DashboardStats`, `Activity`, `TaskTab`, `ChartDatum`, `UserRole`, `Coverage`, `DateRange`, `AssetPickerProps`, `RoleGateProps`, `EmptyStateProps`, `FilterBarProps`, `FormStatus`, `AppContextValue`, `QueryParams`, `ApiFactory`, `ServiceEndpoint`, `ServiceDefinition`, `DataSource`, `PermissionKey`, `ButtonIntent`, `LocalStorageKey`, `AppConfig`, `NoPatientData`, `NoExternalRequests`, `BuildOrder`, `StatusTone`, `ReadonlyAppData`, `RestMethod`, `APIEndpoint`, `EndOfTypes` | Declared utility/contract types; no current consumer or dedicated implementation found in the inspected source. `EndOfTypes` is a marker. |
| `ExportFormat` | Export helper (`lib/export.ts`). |
| `LogSubjectType`, `LogFrequency`, `LogInputType`, `LogRunStatus`, `LogResult`, `LogItemResult`, `LogTemplateItem`, `LogTemplate`, `LogRun`, `LogRunItem`, `LogAddendum` | `lib/api/logs.ts`, ambulance checklist/history pages and `components/log-history-page.tsx`. |

## Permissions and navigation

`lib/permissions.ts` defines the role-permission map and `can`/`canAny`. Protected services resolve a validated session user through `lib/auth/service.ts`; caller-provided identities are ignored, module/action permissions are enforced, and department-owned rows are scoped. Work-order creation rejects cross-department submissions. Demo impersonation is available only to the Admin account when both `NEXT_PUBLIC_DEMO_MODE` and `NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS` are `true`; it is audited and must not be treated as production authentication. The default mock and its browser storage are for local demonstrations only. Checklist operations use the same session identity and enforce assigned/department scope, read-only management, immutable submitted runs, and addendum-only corrections.

The navigation rail is configured in `components/app-shell.tsx` and filtered through the current mock role's permissions. It links to dashboard, assets, work orders, departments, ambulances, cylinders, contracts, maintenance, inventory, logs and reports; settings is a permission-gated link to `/settings`. `activeRail` derives from the current pathname, so direct navigation updates the highlighted item. `/requests` and `/dev/design-system` remain outside the primary rail. The search field remains a basic input; no Ctrl-K command palette was found.

## i18n, design tokens, theme and sidebar state

- `lib/i18n.ts` provides English and Arabic strings plus `createTranslator(language)`. `lib/i18n/namespaces.ts` is a second namespace-shaped dictionary; the application does not consistently route all page copy through the translator. Feature pages and the log history UI contain English literals.
- The shell stores `bms.suez-language` in localStorage and a same-site cookie. `app/layout.tsx` reads the cookie before render to set root `lang` and `dir`; client preferences keep those attributes synchronized. Auth-facing strings have paired EN/AR copy, while older feature pages still contain hardcoded English literals.
- `app/globals.css` defines semantic CSS variables for surfaces, text, borders, primary/accent and sidebar in `:root` and `.dark`, then exposes them through Tailwind `@theme inline`. Keep component colors on these tokens. Arabic uses a locally bundled Noto Sans Arabic variable font; no runtime font host is required. Page/catalog code also uses default Tailwind colors directly, and amber appears as a status color despite the rule that it is reserved for the single accent.
- `app/layout.tsx` awaits the `bms.suez-theme` cookie and applies the `dark` class to `<html>` before its first render (dark is the default). `AppShell` toggles the class and writes the cookie/localStorage. Only light/dark are implemented; there is no System mode.
- The sidebar is a fixed-width desktop icon rail (88px) with a mobile overlay. `mobileOpen` initializes to `false`; there is no persisted open/collapsed state, desktop collapse control, or mobile bottom tab bar. The nav active key also initializes locally instead of following the route.

## Log engine, scheduler and seed data

`lib/api/logs.ts` seeds `LogTemplate[]`, `LogRun[]`, `LogRunItem[]` and addenda in the persistent `biomed-logs` store. `start()` is scoped to the current mock user and returns the already-started run for duplicate same-day requests; new runs and item snapshots are persisted. `updateItem()` checks permission and refuses edits to completed/locked runs. `submit()` validates all required answers/failure notes, writes result/signature/notes and locks the run; repeat submissions return the existing run. Mutations append audit entries. Critical failures still produce `Not ready`, non-critical failures `Ready with notes`, otherwise `Ready`.

There is still no recurring-run scheduler/cron. `generateDueRuns(date)` counts runs already scheduled for the date; `closeOverdueRuns(date)` is permission-gated, marks visible pending older runs `Missed`, and audits each transition, but no scheduler/caller was found. A failing check does not yet create a work order or update the ambulance's seeded readiness status. Completed checklists are immutable; authorized corrections use addenda.

`lib/api/index.ts` persists shared `AppData` (including a service-backed cylinder collection) under `biomed-data`; `lib/api/logs.ts` stores checklist/log records separately under `biomed-logs`. The `/cylinders` page still seeds a separate collection and keeps movement/undo state in React, so it can diverge from the shared store and dashboard summary; refresh loses those local changes. Separate work-order creation UIs remain at `/workOrders` and `/workOrders/new`, and ambulance readiness is not yet reconciled with checklist results.

## Dependency map and edit risk

### Five highest-risk files

1. `lib/types.ts` — shared domain and UI contracts; widening a union or changing a field can break services, forms, filters, status badges and list/detail pages.
2. `lib/api/index.ts` — shared seed and generic data-service behavior; changing it affects dashboard counts and multiple modules, scoping, IDs and persistence assumptions.
3. `lib/api/logs.ts` — run/item/addendum state machine used by ambulance checks and log history; affects compliance history, lock behavior, missed-run semantics and submissions.
4. `lib/permissions.ts` — central role-permission map; changes can silently widen or remove access. The service layer currently does not consistently consume it.
5. `components/app-shell.tsx` — global routing/navigation, role, language, theme and responsive frame; changes affect nearly every route.

`app/globals.css` is a close sixth because it defines all semantic surface/status tokens and locale fonts. `app/layout.tsx` is also cross-cutting due to metadata, document direction/theme and global auth providers.

### Impact edges

- `lib/types.ts` → API seed/services → dashboard and feature pages → forms, filters, status labels and E2E fixtures.
- `lib/api/index.ts` → dashboard and asset/work-order/department/ambulance/maintenance pages; list/get/update/remove behavior and user scoping.
- `lib/api/logs.ts` → ambulance list/detail/check routes, ambulance log route, `/logs` and `LogHistoryPage`.
- `lib/permissions.ts` → role definitions/labels in `AppShell` and any future service action gates.
- `components/app-shell.tsx` → nearly every page, language direction, active nav, theme controls and mobile navigation.
- `app/globals.css` → every route and shared component using semantic Tailwind classes.
- `lib/i18n.ts` → shell and any page using `createTranslator`; key union and both locale maps must stay aligned.
- `components/gas-cylinder-gauge.tsx` → cylinder page presentation; its data is passed by caller.
- `components/log-history-page.tsx` → log-history routes; keep `LogRun` props and row/status rendering aligned.
- `components/stat-card.tsx` → inventory and contracts summary visuals; preserve semantic tone behavior.

## Safe extension recipes

### Add a page

1. Add the App Router file under `app/<route>/page.tsx`; use the existing shell unless the route intentionally uses a focused flow.
2. Follow the existing module pattern: semantic tokens, shared primitives, responsive logical properties, and translated strings in both languages. No new raw colors or hardcoded labels.
3. Reuse an existing service; do not create page-only seed state for shared records. Pass the authenticated `User` to service methods and check `can()` at the action boundary as well as inside the service.
4. Add/adjust the shell rail entry only if it belongs in primary navigation; update module/permission keys and both locale maps together.
5. Add coverage for direct route loading, both themes, Arabic RTL, two roles and 375px mobile. Update the route/dependency notes after approval.

### Add a module

1. Define/extend domain types in `lib/types.ts` and the `AppData` collection if the module owns shared records.
2. Add a typed service in `lib/api/index.ts` with persistence, validation, department scoping, action-level permission checks and audit entries; avoid direct component mutation/localStorage.
3. Add list/detail/create workflows through a route and existing UI components; reuse shared `AppShell` and token-based components.
4. Connect navigation, permissions, bilingual keys, dashboard/report summaries and tests; verify every existing consumer of the changed type/service.

### Add a recurring log type

1. Add a `LogTemplate` with a stable subject/frequency, version and item IDs/critical flags.
2. Ensure due-run generation actually creates persistent `LogRun` records with immutable `LogRunItem` snapshots, and wire a scheduler/caller; the current helper only counts.
3. Require complete answers and notes for failures; on submit, lock the run; after submission, corrections must be addenda, never item mutation.
4. Define how failures affect readiness and work orders, and write audit entries. Verify history and missed-run views.

### Add a translation key

Add the same key and equivalent copy to both English and Arabic maps in `lib/i18n.ts`; preserve the inferred key typing. Use the translator in every UI consumer, including error/empty/status text. Update `lib/i18n/namespaces.ts` only if that namespace map is made an active source; currently it is a parallel structure. Check language switching and RTL, including `html[lang]`/direction.

### Add a color token

Add a semantic variable in both `:root` and `.dark` blocks of `app/globals.css`; expose it through `@theme inline` if it needs a Tailwind utility. Use that token in components/pages, never raw hex or default Tailwind palette colors. Keep amber as the single accent and do not reuse it for status semantics; status colors need their own approved tokens.

## Workflow traces

1. **Create/complete/verify work order:** `/workOrders` and `/workOrders/new` contain separate create interfaces and call the shared work-order API path; inline list status actions can update records and successful mutations are audited. Deletes are soft-deleted and can be listed with `onlyDeleted`. The mock service still has no transition policy, `/workOrders/[id]` detail page, or complete authorized engineer verification flow; `Complete → Awaiting verification → Return to service` remains incomplete.
2. **Critical ambulance-check failure:** `/ambulances` or the ambulance detail route starts a run through `logRunsApi.start` using the persisted mock role; `/ambulances/[id]/check/[runId]` captures answers, requires a comment for each failure, determines `Not ready` when a failed item is critical, then calls `logRunsApi.submit`, which persists and locks the run. The UI shows saved history. It does not create/link a work order or reconcile ambulance readiness; completed runs are immutable.
3. **Issue/receive cylinder and undo:** `/cylinders` computes counts from its local `items`; `commit()` changes a selected record and adds a local event. `sendRefill()` sets the local cylinder to awaiting refill. `undoLast()` restores the previous record and adds a reversal-shaped local event. This page remains React `useState`, not the persistent cylinder service or durable event ledger; refresh loses its changes.
4. **Transfer/decommission asset:** types/catalog mention asset movements/lifecycle, but no asset movement service or completed transfer/decommission UI workflow was found. `/assets` and `/assets/[id]` display/mock asset data only.
5. **Department user workspace:** `/departments/[id]` uses the persisted mock current user; the service filters departments and related rows by role/department and the UI renders a 403 state for an out-of-scope department. The role selector is not authentication, so this remains a demo boundary rather than production access control.
6. **Language/theme:** `AppShell` reads/writes language in localStorage and toggles theme class plus cookie/localStorage. The root layout reads theme cookie before render; language is read client-side after hydration. Sidebar open/collapse is not restored.

## Assumptions and browser-only verification

Assumptions: the attached archive is the intended source for this audit; demo seed values are illustrative; no backend, authentication provider or real hospital data source was supplied; the future Laravel boundary is not implemented in this archive. The archive's pre-existing `docs/QA-REPORT.md` and `docs/FIX-PLAN.md` were read, as requested, and `docs/change-requests/` was absent. Their prior test notes were not treated as current verification.

Batch B browser verification was performed with `agent-browser` on the ICU/ER role-isolation flow at a 1216×601 dark desktop viewport. A 375×812 capture confirmed horizontal overflow in the department tabs and top-bar role selector; this existing responsive issue is outside Batch B scope and remains for the later audit. The focused service suite covers persistence/reload, department scope, read-only management, duplicate prevention and audit behavior. Full browser coverage remains outstanding for keyboard/focus, contrast, Arabic RTL across all routes, theme transitions, server-side races, and remaining module workflows. The Playwright UI-role attempt was blocked by the existing development server's HMR WebSocket returning `ERR_INVALID_HTTP_RESPONSE`; it is recorded in `STATUS.md`.
