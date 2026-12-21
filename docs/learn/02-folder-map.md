# 02 — Folder map

This map names the source folders and the files most useful for safe edits.
App Router files define pages and page states; `lib/` holds shared rules and data access.
There is no separate `locales/` or `styles/` folder in this checkout.

## Repository tree

The links below open source files from this document.

```text
repository/
├── app/                         URL pages and route-level loading/error states
├── components/                  Shared screen parts
├── docs/                        Existing project notes and generated API contract
│   └── learn/                   This beginner guide
├── lib/                         Types, permissions, translations, services, and helpers
├── public/                      Images and icons served as static files
├── qa/                          Existing Playwright HTML report
├── scripts/                     Documentation/check scripts
├── tests/e2e/                   Playwright browser and service tests
├── .next/, node_modules/        Generated build output and installed packages; do not edit
└── root config files            Package scripts, compiler, lint, Next, CSS, and test config
```

## `app/` — pages and route behavior

| File | What it is; when you would edit it |
|---|---|
| [app/layout.tsx](../../app/layout.tsx) | Root layout, metadata, theme/language cookies, and global providers; edit for app-wide setup or document title. |
| [app/page.tsx](../../app/page.tsx) | Dashboard page (`Page`); edit its cards and dashboard data display. |
| [app/globals.css](../../app/globals.css) | Global style rules, theme variables, Arabic font, and print rules; edit for shared colors or global styling. |
| [app/account/page.tsx](../../app/account/page.tsx) | Signed-in profile, preference, and session screen. |
| [app/login/page.tsx](../../app/login/page.tsx) | Sign-in form and post-login destination. |
| [app/forgot-password/page.tsx](../../app/forgot-password/page.tsx) | Password-reset request screen. |
| [app/reset-password/page.tsx](../../app/reset-password/page.tsx) | One-time reset-token and new-password screen. |
| [app/change-password/page.tsx](../../app/change-password/page.tsx) | Signed-in password-change screen. |
| [app/assets/page.tsx](../../app/assets/page.tsx) | Asset register, filters, add/edit/delete forms, and export. |
| [app/assets/[id]/page.tsx](../../app/assets/%5Bid%5D/page.tsx) | Asset detail route; edit for one asset's detail view. |
| [app/assets/loading.tsx](../../app/assets/loading.tsx) | Asset-route loading screen. |
| [app/assets/error.tsx](../../app/assets/error.tsx) | Asset-route error recovery. |
| [app/assets/not-found.tsx](../../app/assets/not-found.tsx) | Asset-route not-found state. |
| [app/departments/page.tsx](../../app/departments/page.tsx) | Department directory and creation UI. |
| [app/departments/[id]/page.tsx](../../app/departments/%5Bid%5D/page.tsx) | Department detail route; passes the ID to `DepartmentWorkspace`. |
| [app/departments/loading.tsx](../../app/departments/loading.tsx) | Department-route loading screen. |
| [app/departments/error.tsx](../../app/departments/error.tsx) | Department-route error recovery. |
| [app/departments/not-found.tsx](../../app/departments/not-found.tsx) | Department-route not-found state. |
| [app/workOrders/page.tsx](../../app/workOrders/page.tsx) | Work-order list, filters, actions, and dialog creation/editing. |
| [app/workOrders/new/page.tsx](../../app/workOrders/new/page.tsx) | Separate simple work-order form; see the required-department warning in [09](./09-things-to-know.md). |
| [app/workOrders/loading.tsx](../../app/workOrders/loading.tsx) | Work-order-route loading screen. |
| [app/workOrders/error.tsx](../../app/workOrders/error.tsx) | Work-order-route error recovery. |
| [app/workOrders/not-found.tsx](../../app/workOrders/not-found.tsx) | Work-order-route not-found state. |
| [app/requests/page.tsx](../../app/requests/page.tsx) | Service request form and request list. |
| [app/requests/loading.tsx](../../app/requests/loading.tsx) | Request-route loading screen. |
| [app/requests/error.tsx](../../app/requests/error.tsx) | Request-route error recovery. |
| [app/requests/not-found.tsx](../../app/requests/not-found.tsx) | Request-route not-found state. |
| [app/maintenance/page.tsx](../../app/maintenance/page.tsx) | Maintenance schedule, plans, calibration, and completion actions. |
| [app/maintenance/loading.tsx](../../app/maintenance/loading.tsx) | Maintenance-route loading screen. |
| [app/maintenance/error.tsx](../../app/maintenance/error.tsx) | Maintenance-route error recovery. |
| [app/maintenance/not-found.tsx](../../app/maintenance/not-found.tsx) | Maintenance-route not-found state. |
| [app/ambulances/page.tsx](../../app/ambulances/page.tsx) | Ambulance list and the action that starts a readiness check. |
| [app/ambulances/[id]/page.tsx](../../app/ambulances/%5Bid%5D/page.tsx) | One ambulance's details and history. |
| [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx) | Readiness checklist form and submit action. |
| [app/ambulances/loading.tsx](../../app/ambulances/loading.tsx) | Ambulance-route loading screen. |
| [app/ambulances/error.tsx](../../app/ambulances/error.tsx) | Ambulance-route error recovery. |
| [app/ambulances/not-found.tsx](../../app/ambulances/not-found.tsx) | Ambulance-route not-found state. |
| [app/cylinders/page.tsx](../../app/cylinders/page.tsx) | Cylinder register, issue/receive controls, and ledger history. |
| [app/cylinders/loading.tsx](../../app/cylinders/loading.tsx) | Cylinder-route loading screen. |
| [app/cylinders/error.tsx](../../app/cylinders/error.tsx) | Cylinder-route error recovery. |
| [app/cylinders/not-found.tsx](../../app/cylinders/not-found.tsx) | Cylinder-route not-found state. |
| [app/contracts/page.tsx](../../app/contracts/page.tsx) | Contracts and vendors screen. |
| [app/contracts/loading.tsx](../../app/contracts/loading.tsx) | Contracts-route loading screen. |
| [app/contracts/error.tsx](../../app/contracts/error.tsx) | Contracts-route error recovery. |
| [app/contracts/not-found.tsx](../../app/contracts/not-found.tsx) | Contracts-route not-found state. |
| [app/inventory/page.tsx](../../app/inventory/page.tsx) | Parts, stock movements, and purchase requests. |
| [app/inventory/loading.tsx](../../app/inventory/loading.tsx) | Inventory-route loading screen. |
| [app/inventory/error.tsx](../../app/inventory/error.tsx) | Inventory-route error recovery. |
| [app/inventory/not-found.tsx](../../app/inventory/not-found.tsx) | Inventory-route not-found state. |
| [app/reports/page.tsx](../../app/reports/page.tsx) | Report summary and export. |
| [app/reports/loading.tsx](../../app/reports/loading.tsx) | Reports-route loading screen. |
| [app/reports/error.tsx](../../app/reports/error.tsx) | Reports-route error recovery. |
| [app/reports/not-found.tsx](../../app/reports/not-found.tsx) | Reports-route not-found state. |
| [app/settings/page.tsx](../../app/settings/page.tsx) | User, permissions, master-data, audit, custom-log, and backup tabs. |
| [app/settings/loading.tsx](../../app/settings/loading.tsx) | Settings-route loading screen. |
| [app/settings/error.tsx](../../app/settings/error.tsx) | Settings-route error recovery. |
| [app/settings/not-found.tsx](../../app/settings/not-found.tsx) | Settings-route not-found state. |
| [app/logs/page.tsx](../../app/logs/page.tsx) | Log/record catalogue and summary counts. |
| [app/logs/[slug]/page.tsx](../../app/logs/%5Bslug%5D/page.tsx) | Static catalog history route for one log slug. |
| [app/logs/loading.tsx](../../app/logs/loading.tsx) | Logs-route loading screen. |
| [app/logs/error.tsx](../../app/logs/error.tsx) | Logs-route error recovery. |
| [app/logs/not-found.tsx](../../app/logs/not-found.tsx) | Logs-route not-found state. |
| [app/dev/design-system/page.tsx](../../app/dev/design-system/page.tsx) | Developer showcase of shared visual components. |
| [app/401/page.tsx](../../app/401/page.tsx) | Explicit unauthorized page. |
| [app/403/page.tsx](../../app/403/page.tsx) | Explicit forbidden page. |
| [app/404/page.tsx](../../app/404/page.tsx) | Explicit not-found page. |
| [app/500/page.tsx](../../app/500/page.tsx) | Explicit server-error page. |
| [app/loading.tsx](../../app/loading.tsx) | Root-route loading boundary. |
| [app/not-found.tsx](../../app/not-found.tsx) | Fallback for an unknown URL. |
| [app/error.tsx](../../app/error.tsx) | Shared route error boundary; not a URL page. |
| [app/global-error.tsx](../../app/global-error.tsx) | Last-resort root error boundary; not a URL page. |

There is no `app/ambulances/logs/page.tsx` in the current tree. Older route notes mention `/ambulances/logs`, but do not treat it as a current page.

## `components/` — shared screen parts

| File | What it is; when you would edit it |
|---|---|
| [components/app-shell.tsx](../../components/app-shell.tsx) | Main navigation, theme/language controls, and shared page frame; high impact across routes. |
| [components/auth-provider.tsx](../../components/auth-provider.tsx) | Shared sign-in state and auth actions. |
| [components/auth-gate.tsx](../../components/auth-gate.tsx) | Redirects unauthenticated users away from protected pages. |
| [components/query-provider.tsx](../../components/query-provider.tsx) | Sets shared React Query behavior. |
| [components/api-states.tsx](../../components/api-states.tsx) | Shared loading, empty, retry, offline, and conflict displays. |
| [components/api-conflict-handler.tsx](../../components/api-conflict-handler.tsx) | Displays an API write-conflict dialog. |
| [components/route-boundaries.tsx](../../components/route-boundaries.tsx) | Reusable route error and not-found UI. |
| [components/error-status.tsx](../../components/error-status.tsx) | Shared 401/403/404/500 status display. |
| [components/localized-content.tsx](../../components/localized-content.tsx) | Translates selected legacy visible text. |
| [components/assets-table.tsx](../../components/assets-table.tsx) | Reusable asset table; edit its columns and row actions here. |
| [components/work-order-dialog.tsx](../../components/work-order-dialog.tsx) | Work-order create/edit form fields. |
| [components/department-workspace.tsx](../../components/department-workspace.tsx) | Department detail workspace and scoped data. |
| [components/ambulance-icon.tsx](../../components/ambulance-icon.tsx) | Reusable ambulance illustration. |
| [components/gas-cylinder-gauge.tsx](../../components/gas-cylinder-gauge.tsx) | Cylinder fullness gauge. |
| [components/log-history-page.tsx](../../components/log-history-page.tsx) | Shared check/log history table, matrix, and charts. |
| [components/notification-center.tsx](../../components/notification-center.tsx) | Header notification menu. |
| [components/session-expired-dialog.tsx](../../components/session-expired-dialog.tsx) | Session-expiry sign-in prompt. |
| [components/session-warning-dialog.tsx](../../components/session-warning-dialog.tsx) | Idle-expiry warning. |
| [components/demo-credentials.tsx](../../components/demo-credentials.tsx) | Optional demo account list on the sign-in screen. |
| [components/stat-card.tsx](../../components/stat-card.tsx) | Reusable statistic card used by module pages. |
| [components/user-management.tsx](../../components/user-management.tsx) | Admin user-management panel. |
| [components/ui/button.tsx](../../components/ui/button.tsx) | Shared button primitive and variants. |
| [components/ui/card.tsx](../../components/ui/card.tsx) | Shared card and card-section primitives. |
| [components/ui/input.tsx](../../components/ui/input.tsx) | Shared input primitive. |
| [components/ui/badge.tsx](../../components/ui/badge.tsx) | Shared badge primitive. |

## `lib/` — rules, services, and helpers

| File or folder | What it is; when you would edit it |
|---|---|
| [lib/types.ts](../../lib/types.ts) | Shared business and UI types; high impact when changing a field or status. |
| [lib/permissions.ts](../../lib/permissions.ts) | Role-to-permission map and `can` helpers; high impact. |
| [lib/i18n.ts](../../lib/i18n.ts) | Main English/Arabic dictionary, `createTranslator`, and compatibility translation helper. |
| [lib/i18n/namespaces.ts](../../lib/i18n/namespaces.ts) | Secondary grouped translation dictionary; check its callers before assuming it powers a page. |
| [lib/format.ts](../../lib/format.ts) | Locale-aware number, date, currency, and unit formatting. |
| [lib/export.ts](../../lib/export.ts) | CSV cell escaping and browser download helper. |
| [lib/utils.ts](../../lib/utils.ts) | Shared class-name merging helper `cn`. |
| [lib/records-catalog.ts](../../lib/records-catalog.ts) | Static log catalog and example history rows. |
| [lib/api/index.ts](../../lib/api/index.ts) | Seed records, in-memory store, and older/mock services; high impact. |
| [lib/api/store.ts](../../lib/api/store.ts) | In-memory store helper and `AppData` shape check. |
| [lib/api/hooks.ts](../../lib/api/hooks.ts) | Language, theme, online-status, and legacy app-data hooks. |
| [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) | Shared data read/write hooks, URL filters, and debounced values. |
| [lib/api/query-keys.ts](../../lib/api/query-keys.ts) | Stable cache keys for pages and modules. |
| [lib/api/modules.ts](../../lib/api/modules.ts) | Newer mock/HTTP services for requests, cylinders, inventory, and other modules; high impact. |
| [lib/api/contracts.ts](../../lib/api/contracts.ts) | API response, request, permission-error, and pagination types. |
| [lib/api/contract-source.json](../../lib/api/contract-source.json) | Machine-readable planned HTTP endpoint contract. |
| [lib/api/contract-source.ts](../../lib/api/contract-source.ts) | Typed helpers derived from the endpoint contract. |
| [lib/api/schemas.ts](../../lib/api/schemas.ts) | Shared Zod DTO and request validation. |
| [lib/api/mappers.ts](../../lib/api/mappers.ts) | Converts API key/date shapes and validates response objects. |
| [lib/api/http/client.ts](../../lib/api/http/client.ts) | HTTP transport used by module services in HTTP mode. |
| [lib/api/mock-driver.ts](../../lib/api/mock-driver.ts) | Mock service wrapper and mock validation errors. |
| [lib/api/driver-selector.ts](../../lib/api/driver-selector.ts) | Chooses mock or HTTP implementation. |
| [lib/api/mode.ts](../../lib/api/mode.ts) | Reads API mode, base URL, and mock simulation settings. |
| [lib/api/asset-defaults.ts](../../lib/api/asset-defaults.ts) | Asset form defaults and date helper. |
| [lib/api/logs.ts](../../lib/api/logs.ts) | Mock checklist, run, item, and addendum services; high impact. |
| [lib/auth/](../../lib/auth) | Authentication contracts, adapters, password rules, and role-home logic. |
| [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts) | Demo accounts, browser-backed auth state, and mock sign-in. |
| [lib/auth/http-adapter.ts](../../lib/auth/http-adapter.ts) | Inactive Laravel auth adapter; currently fails closed. |
| [lib/auth/service.ts](../../lib/auth/service.ts) | Session, permission, and safe-return-path helpers. |
| [lib/auth/types.ts](../../lib/auth/types.ts) | Shared auth request/session/adapter types. |
| [lib/auth/copy.ts](../../lib/auth/copy.ts) | English/Arabic sign-in, password, account, and role labels. |
| [lib/auth/password-policy.ts](../../lib/auth/password-policy.ts) | Password length, strength, and validation rules. |
| [lib/auth/demo-credentials.ts](../../lib/auth/demo-credentials.ts) | Demo password fixture imported by demo UI/tests; do not use as a real password. |

## Other folders and root files

| Path | What it is; when you would edit it |
|---|---|
| [README.md](../../README.md) | Project overview and run instructions (the file is at the repository root). |
| [docs/API-CONTRACT.md](../API-CONTRACT.md) | Generated future Laravel API handoff; regenerate from its JSON source, do not hand-edit. |
| [docs/AUTH.md](../AUTH.md) | Mock authentication behavior and Laravel cutover notes. |
| [docs/DATA-STATES.md](../DATA-STATES.md) | Route loading/error/empty-state audit and its dated test ledger. |
| [docs/PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md) | Architecture, history, routes, and older implementation notes; compare claims with current source. |
| [docs/STATUS.md](../STATUS.md) | Dated build/test status and known verification gaps. |
| [docs/SWITCHING-TO-LARAVEL.md](../SWITCHING-TO-LARAVEL.md) | Backend cutover checklist. |
| [docs/glossary.md](../glossary.md) | Existing English-to-Arabic biomedical terms. |
| [docs/i18n-audit.md](../i18n-audit.md) | Translation cleanup notes. |
| [docs/FIX-PLAN.md](../FIX-PLAN.md) | Historical planned work batches; not proof that every item is done. |
| [docs/CHANGE_PROTOCOL.md](../CHANGE_PROTOCOL.md) | Repository's own checklist for future behavior edits. |
| [docs/QA-REPORT.md](../QA-REPORT.md) | Earlier QA report; dated findings may not match the current code. |
| [docs/change-requests/](../change-requests) | Historical approval and scope records for completed batches. |
| [public/](../../public) | Static logos and placeholder images; edit only when replacing those visual assets. |
| [scripts/i18n-check.mjs](../../scripts/i18n-check.mjs) | Read-only bilingual/literal checker. |
| [scripts/generate-api-contract.mjs](../../scripts/generate-api-contract.mjs) | Regenerates `docs/API-CONTRACT.md`; running it changes that file. |
| [tests/e2e/](../../tests/e2e) | Playwright browser and API-boundary tests. |
| [qa/playwright-report/index.html](../../qa/playwright-report/index.html) | Existing generated browser-test report, not application source. |
| [package.json](../../package.json) | Project name, dependencies, and commands. |
| [pnpm-lock.yaml](../../pnpm-lock.yaml) | Locked dependency versions for pnpm. |
| [package-lock.json](../../package-lock.json) | npm lockfile also present; the project documents pnpm as its package manager. |
| [pnpm-workspace.yaml](../../pnpm-workspace.yaml) | pnpm workspace/package install settings. |
| [tsconfig.json](../../tsconfig.json) | TypeScript compiler settings and `@/` import alias. |
| [next.config.mjs](../../next.config.mjs) | Next.js response headers and security policy. |
| [eslint.config.mjs](../../eslint.config.mjs) | ESLint rules and ignored generated folders. |
| [postcss.config.mjs](../../postcss.config.mjs) | Tailwind PostCSS plugin setup. |
| [playwright.config.ts](../../playwright.config.ts) | Browser projects, local web server, and report output. |
| [components.json](../../components.json) | shadcn component generator settings and aliases. |
| [proxy.ts](../../proxy.ts) | Early sign-in redirect check based on a cookie marker; not the final permission check. |
| [.gitignore](../../.gitignore) | Files Git should ignore. |
| [next-env.d.ts](../../next-env.d.ts) | Next.js-generated TypeScript declarations; normally generated, not manually edited. |

The repository root also contains `.next/`, `node_modules/`, `test-results/`, and `tsconfig.tsbuildinfo`. These are generated, installed, or test-output files rather than features to edit. `app/globals.css` is the styling source; there is no standalone styles folder.
