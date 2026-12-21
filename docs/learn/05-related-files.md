# 05 — Related files and change risk

Shared files have many callers, so a small change can affect several pages.
“High risk” means check all named callers and the focused tests before changing it.
This list reflects imports and services in the current checkout, not older architecture notes.

## Shared components

| Component | Main users | What can break |
|---|---|---|
| **[AppShell](../../components/app-shell.tsx) — HIGH** | `AuthGate` in [components/auth-gate.tsx](../../components/auth-gate.tsx); all pages using `AppShell`, including dashboard, assets, work orders, departments, ambulances, cylinders, requests, maintenance, inventory, contracts, reports, settings, account, and logs. | Navigation, role filtering, responsive frame, language/theme changes, and notifications across many routes. |
| **[AuthProvider / useAuth](../../components/auth-provider.tsx) — HIGH** | Root [app/layout.tsx](../../app/layout.tsx); sign-in, account, settings/user management, work orders, assets, departments, and protected services via the auth adapter. | Login state, session expiry, cache clearing, and service identity. |
| [AuthGate](../../components/auth-gate.tsx) | Root layout; all protected pages. | Redirects, forced password-change flow, or visibility of protected content. |
| [QueryProvider](../../components/query-provider.tsx) | Root layout. | Cache lifetime, retries, and behavior of all React Query pages. |
| [ApiStates](../../components/api-states.tsx) | Loading/empty/error UI across feature pages; conflict handler and offline banner. | Loading and error recovery in many features. |
| [ApiConflictHandler](../../components/api-conflict-handler.tsx) | `AppShell`. | Global display of HTTP 409 conflicts. |
| [RouteErrorBoundary / RouteNotFoundBoundary](../../components/route-boundaries.tsx) | Route error and not-found files. | Shared recovery display on feature routes. |
| [ErrorStatus](../../components/error-status.tsx) | 401/403/404/500 pages and error boundaries. | Error navigation and recovery links. |
| [LocalizedContent](../../components/localized-content.tsx) | Root layout, `AppShell`, work-order dialog, and legacy copy. | Translation of wrapped text and document-language consistency. |
| [AssetTable](../../components/assets-table.tsx) | Asset register and `DepartmentWorkspace`. | Asset table columns, edit/delete actions, links, and department display. |
| [WorkOrderDialog](../../components/work-order-dialog.tsx) | `WorkOrdersPage`. | Work-order form values and required department/asset relationship. |
| [DepartmentWorkspace](../../components/department-workspace.tsx) | `/departments/[id]`. | Department data, local scope and access-denied display. |
| [AmbulanceIcon](../../components/ambulance-icon.tsx) | Ambulance list, detail, and check pages. | Shared ambulance icon appearance only. |
| [GasCylinderGauge](../../components/gas-cylinder-gauge.tsx) | Dashboard and cylinder page. | Gauge display, not source data or ledger behavior. |
| [LogHistoryPage](../../components/log-history-page.tsx) | `/logs/[slug]` and ambulance detail history. | Shared history props and display. |
| [NotificationCenter](../../components/notification-center.tsx) | `AppShell`. | Header notification list, unread count, and mark-read actions. |
| [SessionExpiredDialog](../../components/session-expired-dialog.tsx) | `AuthGate`. | Expired-session recovery. |
| [SessionWarningDialog](../../components/session-warning-dialog.tsx) | `AuthGate`. | Idle-expiry warning and keep-alive action. |
| [DemoCredentials](../../components/demo-credentials.tsx) | `/login`. | Demo accounts shown on the login screen. |
| [StatCard](../../components/stat-card.tsx) | Contracts, inventory, and maintenance pages. | Shared statistic appearance and tone mapping. |
| [UserManagement](../../components/user-management.tsx) | Settings page. | Admin user list, forms, and account actions. |
| [Button](../../components/ui/button.tsx) | Most screens. | Shared control behavior, variants, and size styling. |
| [Card](../../components/ui/card.tsx) | Most feature pages. | Shared card layout and subcomponents. |
| [Input](../../components/ui/input.tsx) | Login, forms, search fields, settings, and other pages. | Shared input behavior and styling. |
| [Badge](../../components/ui/badge.tsx) | Status and label displays across pages. | Shared status/label appearance. |

## Shared hooks and data helpers

| Hook/helper | Main users | What can break |
|---|---|---|
| `useFeatureQuery` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) | Dashboard and most migrated module pages. | Query loading, caching, and returned data shape. |
| `useFeatureMutation` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) | Create/update/complete/delete actions across module pages. | Duplicate in-flight protection and cache invalidation after writes. |
| `useUrlSearchParam` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) | Work orders, assets, requests, inventory, cylinders, logs, and user management. | Shareable URL filters and browser back/forward behavior. |
| `useDebouncedValue` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) | Search boxes in work orders, assets, requests, cylinders, logs, departments, and user management. | Search delay and number of reads. |
| `useAppLanguage` in [lib/api/hooks.ts](../../lib/api/hooks.ts) | App shell, auth, and many pages/components. | Language, document `lang`/`dir`, and persistence. |
| `useAppTheme` in [lib/api/hooks.ts](../../lib/api/hooks.ts) | App shell and account page. | Theme class, theme cookie, and initial preference. |
| `useOnlineStatus` in [lib/api/hooks.ts](../../lib/api/hooks.ts) | App shell. | Offline banner accuracy. |
| `useAppData` in [lib/api/hooks.ts](../../lib/api/hooks.ts) | Legacy app-data consumers, where imported. | Legacy SWR read and fallback behavior. |
| `useAuth` in [components/auth-provider.tsx](../../components/auth-provider.tsx) | Login, account, work orders, assets, department UI, and settings/user management. | Session identity and available auth actions. |
| `createTranslator` / `translateUiCopy` in [lib/i18n.ts](../../lib/i18n.ts) | Shell, pages, dialogs, status text, and errors. | Translation key names and English/Arabic parity. |
| `can` / `canAny` in [lib/permissions.ts](../../lib/permissions.ts) | Shell navigation, forms, and buttons; service checks also use `can`. | Which roles can see or perform an action. |

## Services and shared data boundaries

| Service or file | Main callers | What can break |
|---|---|---|
| **[lib/api/index.ts — HIGH](../../lib/api/index.ts)** | Dashboard, assets, asset detail, departments, work orders, ambulances, maintenance, auth audit, and supporting pages. | Seed shape, permissions, department filtering, work-order lifecycle, soft-delete, audit behavior, and API method signatures. |
| **[lib/api/modules.ts — HIGH](../../lib/api/modules.ts)** | Cylinders, requests, contracts, inventory, maintenance, reports, notifications, settings, and users. | Mock/HTTP selection, request contracts, validations, stock movements, cylinder ledger, audit, and response envelopes. |
| **[lib/api/logs.ts — HIGH](../../lib/api/logs.ts)** | Ambulance list/detail/check, `/logs`, history components, and dashboard. | Run creation, answer rules, immutable submission, permissions, and audit history. |
| [lib/api/store.ts](../../lib/api/store.ts) | `lib/api/index.ts` and `lib/api/logs.ts`. | Memory-store behavior and `AppData` validation. |
| [lib/api/query-keys.ts](../../lib/api/query-keys.ts) | Query hooks and feature pages. | Cache invalidation may miss a changed list if key shape changes. |
| [lib/api/contracts.ts](../../lib/api/contracts.ts) | HTTP client, module services, and pages handling `ApiError`. | Data envelope, pagination, status codes, and field-error shapes. |
| [lib/api/http/client.ts](../../lib/api/http/client.ts) | HTTP branches in `lib/api/modules.ts`. | Request headers, timeout, retry, error mapping, and credentials. |
| [lib/api/contract-source.json](../../lib/api/contract-source.json) | Contract type generation and endpoint helpers. | Planned endpoint IDs/paths; regenerate generated docs and run API contract tests after changes. |
| [lib/api/schemas.ts](../../lib/api/schemas.ts) | Module service input/output validation. | Accepted IDs, DTO fields, and error messages. |
| [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts) | `AuthProvider`, auth pages, and user-management flows. | Demo accounts, browser session, lockout, reset behavior, and audit. |
| [lib/auth/http-adapter.ts](../../lib/auth/http-adapter.ts) | Auth adapter selector. | Current deliberately inactive HTTP auth behavior. |
| **[lib/permissions.ts — HIGH](../../lib/permissions.ts)** | App shell, feature actions, mock services, and logs. | Role access across navigation and service calls. |
| **[lib/types.ts — HIGH](../../lib/types.ts)** | Most pages, services, forms, and components. | Changing a shared field or union can cause type errors or mismatch validation/UI mappings. |
| [lib/auth/types.ts](../../lib/auth/types.ts) | Auth adapters/provider and user-management component. | Auth session and adapter method contracts. |
| [lib/format.ts](../../lib/format.ts) | Asset, maintenance, inventory, reports, and history displays. | Locale/date/currency output. |
| [lib/export.ts](../../lib/export.ts) | Reports, settings, and history exports. | CSV escaping, filename, and language output. |
| [lib/records-catalog.ts](../../lib/records-catalog.ts) | `/logs` and `/logs/[slug]`. | Static catalog labels and sample record history. |

## Shared type inventory

Types in [lib/types.ts](../../lib/types.ts) are widely imported; check the listed consumers before changing them. Types not currently used by a feature have “scaffolding” noted rather than an invented workflow.

| Type(s) | Main consumers | Change risk |
|---|---|---|
| `Role`, `DepartmentRole`, `UserRole`, `RoleOption` | `lib/permissions.ts`, `lib/auth/*`, `components/app-shell.tsx`, `components/user-management.tsx` | HIGH: role additions affect account seeds, labels, permissions, and UI. `DepartmentRole` is a declared alias. |
| `PermissionMap`, `PermissionKey` | `lib/permissions.ts`, `lib/api/index.ts`, `lib/api/logs.ts` | HIGH: permission map shape and service checks must stay aligned. |
| `Department`, `Asset`, `AssetStatus`, `LifecycleStatus` | Department/asset pages, `AssetTable`, `lib/api/index.ts`, reports and maintenance | HIGH: forms, filters, details, and validation use these fields/statuses. |
| `WorkOrder`, `WorkOrderDraft`, `Priority`, `WorkOrderStatus` | Work-order page/dialog, requests, maintenance, dashboard, department workspace, services | HIGH: table labels, schema, create/update, and status values must match. |
| `Ambulance` | Ambulance pages, checklist route, dashboard, and mock services | HIGH: list/detail and check relationships. |
| `Cylinder`, `CylinderEvent` | Cylinder page, ledger services, dashboard, and mock data | HIGH: status, movement, counts, and event history must stay aligned. |
| `User`, `AuditLog`, `AppData` | Auth adapter, generic services, audit/settings, mock store | HIGH: shared data shape and actor attribution. |
| `MaintenancePlan`, `MaintenanceOccurrence`, `CalibrationRecord` | Maintenance page, module services, asset page | HIGH: form fields/status and service DTOs. |
| `Vendor`, `Contract`, `SparePart`, `StockMovement`, `PurchaseRequest`, `Notification` | Contracts, inventory, notifications, and module services | HIGH when changing because form and API schemas also validate these objects. |
| `ChecklistTemplate`, `ChecklistRun` | Declared in `lib/types.ts`; current log engine uses `LogTemplate`/`LogRun` instead | Scaffolding; do not assume these power the current ambulance check. |
| `Document`, `Location`, `AssetMovement`, `EquipmentModel` | `lib/types.ts`; some movement use in asset detail; otherwise limited/declared | Mixed: `AssetMovement` is used by asset history; several are scaffolding. |
| `LogTemplateItem`, `LogTemplate`, `LogRun`, `LogRunItem`, `LogAddendum`, `LogSubjectType`, `LogFrequency`, `LogInputType`, `LogRunStatus`, `LogResult`, `LogItemResult` | `lib/api/logs.ts`, ambulance check, log history, dashboard | HIGH: templates, answer values, locking, and history depend on these shapes. |
| `Language`, `LocaleDirection`, `Translation`, `Localized`, `TranslationLookup`, `TranslationKey` | `lib/i18n.ts`, language hooks, localized components, pages | HIGH: translation key inference and RTL choice. |
| `ColorTone`, `StatusTone`, `StatCardProps`, `ChartDatum`, `Activity`, `DashboardStats`, `TaskTab` | Stat cards and dashboard/reporting UI | Check consumers; some are declared contracts rather than active data models. |
| `ApiService`, `ApiFactory`, `EntityName`, `EntityMap`, `ReadonlyAppData`, `ApiListOptions`, `QueryParams`, `ServiceEndpoint`, `ServiceDefinition`, `APIEndpoint`, `RestMethod`, `DataSource`, `ModuleName`, `BuildOrder`, `LocalStorageKey`, `AppConfig`, `NoPatientData`, `NoExternalRequests`, `ExportFormat`, `Coverage`, `DateRange` | Mostly `lib/types.ts`, API helpers, or export code | Many are shared declarations or scaffolding; search their importers before changing. |
| `NavItem`, `SidebarItem`, `NavIcon`, `AppShellProps`, `PageHeaderProps`, `TimelineItem`, `QRLabelProps`, `InputChange`, `AssetPickerProps`, `RoleGateProps`, `EmptyStateProps`, `FilterBarProps`, `FormStatus`, `AppContextValue`, `ButtonIntent` | Shell/components or declarations in `lib/types.ts` | UI contracts; several have no current component consumer. |
| `ApiMode`, `ApiEnvelope`, `ApiListQuery`, `ApiPageMeta`, `ApiError`, `ApiErrorCode`, `ApiErrorOptions`, `ApiFieldErrors`, `ApiResourceService`, `ApiSortDirection`, `ApiFilters` | `lib/api/contracts.ts`, `modules.ts`, HTTP client, migrated pages | HIGH: all HTTP/mock module callers rely on stable request/response shapes. |
| `AuthStatus`, `AuthSession`, `AuthContext`, `LoginCredentials`, `PasswordChangeInput`, `PasswordResetRequest`, `PasswordResetConfirmation`, `SessionSummary`, `AuthUserInput`, `ManagedUser`, `AuthAdapter` | `lib/auth/types.ts`, auth adapters, provider, auth pages, user management | HIGH: shared adapter interface and auth forms. |
| `ServiceRequestInput`, `MaintenanceCompletion`, `InventoryTransactionInput`, `InventoryTransactionResult`, `CylinderMovementInput`, `CylinderMovementResult`, `CylinderCounts`, `CylinderSnapshot`, `ReportSummary`, `AppNotification`, `UserCreateResult` | Exported by [lib/api/modules.ts](../../lib/api/modules.ts); used by request, maintenance, inventory, cylinder, report, notification, and user pages | HIGH within the matching module; update service schemas and screens together. |
| `RecordLogDefinition` | [lib/records-catalog.ts](../../lib/records-catalog.ts), `/logs` | Static catalogue shape and history lookup. |
| `Digits`, `DateMode` | [lib/format.ts](../../lib/format.ts) | Formatting options used by date/number callers. |
| `NamespaceName`, `NamespaceKey` | [lib/i18n/namespaces.ts](../../lib/i18n/namespaces.ts) | Applies only to consumers that import the secondary namespace dictionary. |

`lib/types.ts` contains repeated/overlapping declarations for some log and notification concepts. When editing one, check the exact declaration and TypeScript consumers rather than copying an older list from [docs/PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md).
