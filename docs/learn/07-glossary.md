# 07 — Glossary

This glossary explains the project's common software and hospital-operations words.
The English/Arabic glossary already in the repository is [docs/glossary.md](../glossary.md).
Definitions below describe how the words are used in this source tree.

## Software words

| Word | Plain meaning in this project |
|---|---|
| **App Router** | Next.js's way of turning folders and `page.tsx` files under [app/](../../app) into URLs. |
| **API** | A defined way for the app to ask another program for data. `lib/api/` contains the mock boundary and future HTTP client. |
| **Audit log** | A dated record of who did an action and on which record. Mock entries are written through `appendAuditLog` in [lib/api/index.ts](../../lib/api/index.ts); they are not tamper-proof server records. |
| **Backend** | The server-side program and database that would store real records. No Laravel backend is present here. |
| **Cache** | A temporary copy of data kept so the app can reuse it without immediately reading it again. The query provider is [components/query-provider.tsx](../../components/query-provider.tsx). |
| **Component** | A reusable piece of the screen, such as a button or table. Shared examples are in [components/](../../components). |
| **Cookie** | A small browser value sent with web requests. [app/layout.tsx](../../app/layout.tsx) reads theme/language cookies; the auth adapter also uses a marker cookie. |
| **DTO** | “Data transfer object”: the expected shape of data crossing an API boundary. Validation helpers are in [lib/api/schemas.ts](../../lib/api/schemas.ts). |
| **Hook** | A React helper function, usually named with `use`, that shares state or data behavior. Examples: `useFeatureQuery` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts) and `useAuth` in [components/auth-provider.tsx](../../components/auth-provider.tsx). |
| **HTTP** | The standard request/response protocol used by browsers and web servers. The client is [lib/api/http/client.ts](../../lib/api/http/client.ts). |
| **Idempotency key** | A request label intended to stop the same create action from being applied twice. Request creation accepts one in `requestsApi.submit` in [lib/api/modules.ts](../../lib/api/modules.ts); the current mock is not a permanent distributed guarantee. |
| **Locale** | A language/region choice used for text and formatting. The app supports English and Arabic in [lib/i18n.ts](../../lib/i18n.ts) and [lib/format.ts](../../lib/format.ts). |
| **Mock** | A demonstration substitute for a real backend or real account system. Mock business records are created in [lib/api/index.ts](../../lib/api/index.ts). |
| **Mutation** | A request that changes data, such as creating or completing a work order. `useFeatureMutation` is in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts). |
| **Permission** | A named action allowed for a role, such as `assets.manage`. The map is `permissions` in [lib/permissions.ts](../../lib/permissions.ts). |
| **Provider** | A wrapper component that makes shared state/tools available below it. `RootLayout` uses `QueryProvider` and `AuthProvider` in [app/layout.tsx](../../app/layout.tsx). |
| **Query** | A read of data. A page uses `useFeatureQuery` in [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts). |
| **RBAC** | “Role-based access control”: deciding what someone can do from their role. This project maps roles to permissions in [lib/permissions.ts](../../lib/permissions.ts). |
| **Route** | A URL in the app, such as `/workOrders`. Its page file is under [app/](../../app). |
| **RTL / LTR** | Right-to-left / left-to-right text layout. The root document direction is set in `RootLayout` in [app/layout.tsx](../../app/layout.tsx). Arabic uses RTL. |
| **Schema** | A written rule for which fields and values are valid. Zod schemas appear in pages and service files such as [lib/api/index.ts](../../lib/api/index.ts). |
| **Service** | Functions between a page and stored data. Services check permissions and apply rules; examples are in [lib/api/index.ts](../../lib/api/index.ts) and [lib/api/modules.ts](../../lib/api/modules.ts). |
| **Soft delete** | Hiding a record without erasing it. `createMockService.remove` in [lib/api/index.ts](../../lib/api/index.ts) sets `deletedAt` and `deletedBy`. |
| **Token** | A string used to prove/authorize one particular operation. In this app, reset tokens are one-time values in [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts); never confuse them with a role permission name. |
| **TypeScript type** | A rule describing what fields a value should have. Shared business types are in [lib/types.ts](../../lib/types.ts). |
| **UI** | “User interface”: the visible screens and controls. |
| **Zod** | A library used here to check that form or API data has valid fields and values. |

## Project abbreviations

| Short form | Plain meaning |
|---|---|
| **API** | Application programming interface; a defined way for code to exchange data. |
| **CSV** | Comma-separated values; a simple spreadsheet-like text file. CSV export is in [lib/export.ts](../../lib/export.ts). |
| **EGP** | Egyptian pound, used by `formatCurrency` in [lib/format.ts](../../lib/format.ts). |
| **JSON** | A common text format for structured data, used in mock data, HTTP responses, and backups. |
| **PM** | Preventive maintenance: planned checks or service done before equipment breaks. The maintenance page is [app/maintenance/page.tsx](../../app/maintenance/page.tsx). |
| **UI** | User interface: what a person sees and operates. |
| **URL** | The address of a page or API request. |
| **UX** | User experience: how understandable and usable the app feels. |
| **HTTP** | Hypertext Transfer Protocol; the request/response protocol for web data. |
| **RBAC** | Role-based access control; see the software words above. |
| **RTL / LTR** | Right-to-left / left-to-right writing direction; Arabic uses RTL. |

## Biomedical and operations terms

| Term | Plain meaning |
|---|---|
| **Asset** | A tracked device or piece of equipment. Its fields are in `Asset` in [lib/types.ts](../../lib/types.ts). |
| **Calibration** | Comparing or adjusting a measuring device so its readings meet an accepted standard. The record type is `CalibrationRecord` in [lib/types.ts](../../lib/types.ts). |
| **Cylinder** | A tracked gas container, such as an oxygen cylinder. Status and movement records are `Cylinder` and `CylinderEvent` in [lib/types.ts](../../lib/types.ts). |
| **Department scope** | The department records a user is allowed to see or change. `canAccessDepartment` in [lib/api/index.ts](../../lib/api/index.ts) checks this for mock services. |
| **Ledger** | A dated history of changes, rather than only the current balance/status. Cylinder events are stored and listed through `cylinderLedgerApi` in [lib/api/modules.ts](../../lib/api/modules.ts). |
| **Maintenance occurrence** | One scheduled instance of maintenance for a particular asset and due date. Type: `MaintenanceOccurrence` in [lib/types.ts](../../lib/types.ts). |
| **Preventive maintenance (PM)** | Planned servicing/checking intended to reduce breakdowns; represented by maintenance plans and occurrences. |
| **Soft delete** | See software words: hide a row but retain it for history and deleted-record views. |
| **Vendor** | A supplier or service company. Type: `Vendor` in [lib/types.ts](../../lib/types.ts). |
| **Work order** | A tracked job/request for a biomedical team to inspect or repair equipment. Type: `WorkOrder` in [lib/types.ts](../../lib/types.ts). |
| **Work-order status** | The stage of that job, such as submitted, assigned, awaiting parts, completed, or closed. Values are in `WorkOrder.status` in [lib/types.ts](../../lib/types.ts). |
| **Readiness check** | A recorded inspection to decide whether an ambulance or equipment is ready for use. The current ambulance flow is in [lib/api/logs.ts](../../lib/api/logs.ts) and [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx). |
| **Checklist run** | One dated attempt to complete a checklist. The current service type is `LogRun` in [lib/types.ts](../../lib/types.ts). |
| **Addendum** | A dated explanation or correction added after a submitted checklist has been locked. `logAddendaApi.create` is in [lib/api/logs.ts](../../lib/api/logs.ts). |
| **Out of service** | A status meaning the item is not currently available for normal use. Cylinder and asset status values are in [lib/types.ts](../../lib/types.ts). |
| **Audit log** | See software words: an actor/action/time record. Mock logs are not an official server audit trail. |

The project also keeps preferred English/Arabic biomedical translations in [docs/glossary.md](../glossary.md).
