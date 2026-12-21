# 03 — Pages and routes

Each row below corresponds to a current `page.tsx` under `app/`.
Most protected pages also pass through the global `AuthGate` and `AppShell`.
No Laravel endpoint is running in this repository.

**Route** means the URL a user opens. A folder name such as `[id]` means that part of the URL changes for each record.

## Page map

| URL | Page file and render function | Main components, hooks, and data services |
|---|---|---|
| `/` | [app/page.tsx](../../app/page.tsx) — `Page` | `AppShell`, `useFeatureQuery`; `assetsApi`, `workOrdersApi`, `ambulancesApi`, `cylinderLedgerApi`, `logRunsApi`. |
| `/account` | [app/account/page.tsx](../../app/account/page.tsx) — `AccountPage` | `AppShell`, `useAuth`, `useAppLanguage`, `useAppTheme`, SWR; auth adapter session methods. |
| `/assets` | [app/assets/page.tsx](../../app/assets/page.tsx) — `AssetsPage` | `AssetTable`, `useFeatureQuery`, `useFeatureMutation`, `useUrlSearchParam`; `assetsApi`, `departmentsApi`, `maintenancePlansApi`. |
| `/assets/[id]` | [app/assets/[id]/page.tsx](../../app/assets/%5Bid%5D/page.tsx) — `AssetDetailPage` | `AppShell`, `useAuth`, query/mutation hooks; `assetsApi`, `departmentsApi`, `assetMovementsApi`. |
| `/departments` | [app/departments/page.tsx](../../app/departments/page.tsx) — `DepartmentsPage` | `AppShell`, query/mutation hooks; `departmentsApi`, `assetsApi`. |
| `/departments/[id]` | [app/departments/[id]/page.tsx](../../app/departments/%5Bid%5D/page.tsx) — `DepartmentDetailPage` | Renders `DepartmentWorkspace`; that component uses query hooks and `departmentsApi`, `assetsApi`, `workOrdersApi`. |
| `/workOrders` | [app/workOrders/page.tsx](../../app/workOrders/page.tsx) — `WorkOrdersPage` | `AppShell`, `WorkOrderDialog`, `useAuth`, `useFeatureQuery`, `useFeatureMutation`; `workOrdersApi`, `assetsApi`, `departmentsApi`. |
| `/workOrders/new` | [app/workOrders/new/page.tsx](../../app/workOrders/new/page.tsx) — `NewWorkOrderPage` | `AppShell`, `useFeatureMutation`; `workOrdersApi`. Its form currently omits a department required by the service schema; see [09](./09-things-to-know.md). |
| `/requests` | [app/requests/page.tsx](../../app/requests/page.tsx) — `ServiceRequestPortal` | `AppShell`, React Hook Form/Zod, query/mutation hooks; `requestsApi`, `assetsApi`. |
| `/maintenance` | [app/maintenance/page.tsx](../../app/maintenance/page.tsx) — `MaintenancePage` | `AppShell`, React Hook Form/Zod, query/mutation hooks; maintenance plan/occurrence/calibration services, `maintenanceApi`, `assetsApi`, `workOrdersApi`. |
| `/ambulances` | [app/ambulances/page.tsx](../../app/ambulances/page.tsx) — `AmbulancesPage` | `AppShell`, `AmbulanceIcon`, query/mutation hooks; `ambulancesApi`, `logRunsApi`. |
| `/ambulances/[id]` | [app/ambulances/[id]/page.tsx](../../app/ambulances/%5Bid%5D/page.tsx) — `AmbulanceDetailPage` | `AppShell`, `AmbulanceIcon`, `LogHistoryPage`; `ambulancesApi`, `logRunsApi`. |
| `/ambulances/[id]/check/[runId]` | [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx) — `AmbulanceCheckPage` | `AmbulanceIcon`, query/mutation hooks; `ambulancesApi`, `logRunsApi`, `logTemplatesApi`. This page uses its own `<main>` instead of `AppShell`. |
| `/cylinders` | [app/cylinders/page.tsx](../../app/cylinders/page.tsx) — `CylindersPage` | `AppShell`, `GasCylinderGauge`, query/mutation hooks; `cylinderRecordsApi`, `cylinderLedgerApi`. |
| `/contracts` | [app/contracts/page.tsx](../../app/contracts/page.tsx) — `ContractsPage` | `AppShell`, `StatCard`, React Hook Form/Zod, query/mutation hooks; `contractsModuleApi`, `vendorsModuleApi`, `assetsApi`. |
| `/inventory` | [app/inventory/page.tsx](../../app/inventory/page.tsx) — `InventoryPage` | `AppShell`, `StatCard`, React Hook Form/Zod, query/mutation hooks; `partsModuleApi`, `inventoryApi`, `stockMovementsApi`, `purchaseRequestsApi`. |
| `/reports` | [app/reports/page.tsx](../../app/reports/page.tsx) — `ReportsPage` | `AppShell`, query hook; `reportApi`, `exportCsv`. |
| `/settings` | [app/settings/page.tsx](../../app/settings/page.tsx) — `SettingsPage` | `AppShell`, `UserManagement`, query hook; `auditApi`, `settingsApi`, `exportCsv`. |
| `/logs` | [app/logs/page.tsx](../../app/logs/page.tsx) — `LogsPage` | `AppShell`, query hook; `recordLogDefinitions`, `logRunsApi`. |
| `/logs/[slug]` | [app/logs/[slug]/page.tsx](../../app/logs/%5Bslug%5D/page.tsx) — `RecordHistoryRoute` | `AppShell`, `LogHistoryPage`; `getRecordLog` and `getRecordRows` in `lib/records-catalog.ts`. The rows are catalog examples, not a live service query. |
| `/login` | [app/login/page.tsx](../../app/login/page.tsx) — `LoginPage` | `DemoCredentials`, `useAuth`, `useAppLanguage`; auth adapter through `AuthProvider`, `getRoleHome`. |
| `/forgot-password` | [app/forgot-password/page.tsx](../../app/forgot-password/page.tsx) — `ForgotPasswordPage` | Shared UI primitives, `getAuthAdapter`, `authCopy`, `useAppLanguage`. |
| `/reset-password` | [app/reset-password/page.tsx](../../app/reset-password/page.tsx) — `ResetPasswordPage` | Shared UI primitives, `getAuthAdapter`, password-policy helpers, `authCopy`. |
| `/change-password` | [app/change-password/page.tsx](../../app/change-password/page.tsx) — `ChangePasswordPage` | Shared UI primitives, `useAuth`, password-policy helpers, `getRoleHome`. |
| `/401` | [app/401/page.tsx](../../app/401/page.tsx) — `UnauthorizedPage` | `ErrorStatus`. |
| `/403` | [app/403/page.tsx](../../app/403/page.tsx) — `ForbiddenPage` | `ErrorStatus`. |
| `/404` | [app/404/page.tsx](../../app/404/page.tsx) — `NotFoundRoutePage` | `ErrorStatus`. |
| `/500` | [app/500/page.tsx](../../app/500/page.tsx) — `ServerErrorRoutePage` | `ErrorStatus`. |
| `/dev/design-system` | [app/dev/design-system/page.tsx](../../app/dev/design-system/page.tsx) — `DesignSystemPage` | UI primitives, `LocalizedContent`, `useAppLanguage`; no business-data service. |

There is no page file for `/ambulances/logs` in the current tree. The route table above is based on present `page.tsx` files, not older route lists in [docs/PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md) or [docs/DATA-STATES.md](../DATA-STATES.md).

## Shared handling around these pages

- `RootLayout` in [app/layout.tsx](../../app/layout.tsx) wraps the app in `QueryProvider`, `AuthProvider`, localized content, and `AuthGate`.
- `AuthGate` in [components/auth-gate.tsx](../../components/auth-gate.tsx) redirects unauthenticated users and handles forced password changes.
- `proxy` in [proxy.ts](../../proxy.ts) is an early cookie-presence redirect only. It does not replace the authentication adapter or service permission checks.
- Feature folders provide `loading.tsx`, `error.tsx`, and `not-found.tsx` where listed in [02-folder-map.md](./02-folder-map.md). These are boundaries, not extra page URLs.
