# 01 — Big picture

This app helps hospital teams keep biomedical equipment and operations organized.
It has pages for assets, maintenance, work orders, ambulances, cylinders, stock, and records.
Its data and sign-in are mock implementations; no Laravel server is included.

## What it does

The project is a web application built with Next.js, TypeScript, Tailwind CSS, and React. The root setup is in [package.json](../../package.json), [app/layout.tsx](../../app/layout.tsx), and [app/globals.css](../../app/globals.css). The user-facing title says “Suez Military Hospital” in `metadata` in [app/layout.tsx](../../app/layout.tsx), but the sign-in copy uses “Al-Swais” in [lib/i18n.ts](../../lib/i18n.ts) and [lib/auth/copy.ts](../../lib/auth/copy.ts). That name mismatch is real and should be resolved deliberately.

The screens are for biomedical engineers and supervisors, technicians, department staff and heads, ambulance staff, storekeepers, management, and administrators. These roles are declared by `Role` in [lib/types.ts](../../lib/types.ts), seeded as demo accounts in `profileSeeds` in [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts), and assigned permissions in `permissions` in [lib/permissions.ts](../../lib/permissions.ts).

Main areas:

- Dashboard: operational summary in `Page` in [app/page.tsx](../../app/page.tsx).
- Equipment and departments: lists and detail pages in [app/assets/](../../app/assets) and [app/departments/](../../app/departments).
- Work requests and work orders: [app/requests/page.tsx](../../app/requests/page.tsx) and [app/workOrders/page.tsx](../../app/workOrders/page.tsx).
- Maintenance, calibration, ambulances, and checks: [app/maintenance/page.tsx](../../app/maintenance/page.tsx) and [app/ambulances/](../../app/ambulances).
- Cylinders, contracts, inventory, reports, and settings: [app/cylinders/page.tsx](../../app/cylinders/page.tsx), [app/contracts/page.tsx](../../app/contracts/page.tsx), [app/inventory/page.tsx](../../app/inventory/page.tsx), [app/reports/page.tsx](../../app/reports/page.tsx), and [app/settings/page.tsx](../../app/settings/page.tsx).
- Log records and history: [app/logs/](../../app/logs) and [lib/api/logs.ts](../../lib/api/logs.ts).

## A few words in plain English

- **Route:** a web address, such as `/assets`.
- **Hook:** a React helper function that a page calls to reuse data or screen behavior.
- **Query:** a request to read data, usually a list or one record.
- **Service:** functions that apply the app's rules when reading or changing data.
- **Provider:** a wrapper that makes shared state or tools available to its child pages.
- **Token:** a short value used for a particular purpose. Here, reset tokens are one-time password-reset values; permission names such as `assets.manage` are not password tokens.

## How a normal page gets data

Most feature pages follow this path. The most direct example is `WorkOrdersPage` in [app/workOrders/page.tsx](../../app/workOrders/page.tsx).

1. A page chooses what to show and calls a hook such as `useFeatureQuery`.
2. The hook in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) runs the page's read function and tracks loading, data, and errors.
3. The page calls a service such as `workOrdersApi.list` from [lib/api/index.ts](../../lib/api/index.ts), or a module service such as `cylinderLedgerApi` from [lib/api/modules.ts](../../lib/api/modules.ts).
4. A module service selects its `mock` or `http` implementation through `selectApiDriver` in [lib/api/driver-selector.ts](../../lib/api/driver-selector.ts). The default mode is `mock`, as set in [lib/api/mode.ts](../../lib/api/mode.ts).
5. Mock business records live in `dataStore`, created by `createMemoryStore` in [lib/api/index.ts](../../lib/api/index.ts) and [lib/api/store.ts](../../lib/api/store.ts). Checklist records use a separate memory store in [lib/api/logs.ts](../../lib/api/logs.ts). These stores are not a database and reset when the running app is restarted or the page is fully reloaded.
6. On success, the page displays the result. `useFeatureMutation` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) refreshes related cached lists after a change.

The `http` option in [lib/api/modules.ts](../../lib/api/modules.ts) can send requests through [lib/api/http/client.ts](../../lib/api/http/client.ts), but this repository contains no Laravel server. The older `workOrdersApi` in [lib/api/index.ts](../../lib/api/index.ts) is mock-only. Do not assume every page can switch to HTTP by changing one setting.

```mermaid
flowchart TD
    P["Page in app/"]
    H["Hook: useFeatureQuery / useFeatureMutation"]
    S["Service: checks rules, reads or changes records"]
    D{"Selected data driver"}
    M["Mock data in memory"]
    T["HTTP client and planned Laravel API"]
    Q["Page renders result or error"]
    R["Permission check before protected service action"]
    A["Audit entry after successful mock change"]

    P --> H --> S --> D
    D -->|mock| M
    D -->|http| T
    M --> Q
    T --> Q
    S --> R
    S -->|successful mock mutation| A
```

The diagram is the common pattern, not a rule for every page. For example, `RecordHistoryRoute` in [app/logs/[slug]/page.tsx](../../app/logs/[slug]/page.tsx) reads a static catalog, and login uses the authentication adapter rather than the business-data services.

## Where permissions and audit logs happen

The screen often hides or disables an action using `can` or `canAny` from [lib/permissions.ts](../../lib/permissions.ts). For example, `AssetsPage` in [app/assets/page.tsx](../../app/assets/page.tsx) only renders its Add button when `canManage` is true.

The mock service checks again. `createMockService` in [lib/api/index.ts](../../lib/api/index.ts) calls `ensurePermission` before create, update, and delete. The cylinder ledger checks movement permissions in `requireCylinderMovement` in [lib/api/modules.ts](../../lib/api/modules.ts). This second check matters because hiding a button is only a screen behavior.

Successful mock changes append audit entries. The generic service's `commit` in [lib/api/index.ts](../../lib/api/index.ts) adds the actor, action, record, and time. Cylinder events are recorded by `appendCylinderEvent` in [lib/api/modules.ts](../../lib/api/modules.ts), which also calls `appendAuditLog`. Authentication actions use `appendAuthAudit` in [lib/api/index.ts](../../lib/api/index.ts), called from [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts).

These are client-side demo checks, not production security. A real Laravel server must check permissions and department scope itself. The inactive authentication adapter is in [lib/auth/http-adapter.ts](../../lib/auth/http-adapter.ts).

## Shared setup

`RootLayout` in [app/layout.tsx](../../app/layout.tsx) sets the document title, language direction, and initial theme. It wraps pages in `QueryProvider`, `AuthProvider`, localized content, and `AuthGate`. `AppShell` in [components/app-shell.tsx](../../components/app-shell.tsx) supplies the navigation and page frame. English/Arabic copy is primarily in [lib/i18n.ts](../../lib/i18n.ts); theme colors are CSS variables in [app/globals.css](../../app/globals.css).
