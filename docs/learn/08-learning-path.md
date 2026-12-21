# 08 — One-week learning path

Read a small group of files each day instead of trying to understand everything at once.
Follow one simple example from screen to data and back.
The exercises below only ask you to find and explain code; they do not change files.

| Day | Read | Small exercise |
|---|---|---|
| **1 — Get oriented** | [README.md](../../README.md), [package.json](../../package.json), [app/layout.tsx](../../app/layout.tsx), [app/globals.css](../../app/globals.css) | Find the page title, the three shared wrappers around children, and the light/dark color variables. Write down what each does in your own words. |
| **2 — Learn the page frame** | [components/app-shell.tsx](../../components/app-shell.tsx), [components/auth-gate.tsx](../../components/auth-gate.tsx), [lib/permissions.ts](../../lib/permissions.ts) | Find the “work orders” rail item. Which permission lets it appear? Find how an unauthenticated visitor is redirected. |
| **3 — Follow a read** | [app/workOrders/page.tsx](../../app/workOrders/page.tsx), [lib/api/query-hooks.ts](../../lib/api/query-hooks.ts), [lib/api/query-keys.ts](../../lib/api/query-keys.ts) | Trace `ordersQuery`: note its key, its query function, and where the result becomes a table row. |
| **4 — Follow a change** | [components/work-order-dialog.tsx](../../components/work-order-dialog.tsx), [app/workOrders/page.tsx](../../app/workOrders/page.tsx), [lib/api/index.ts](../../lib/api/index.ts) | Find where the Complete button is defined. Follow `completeOrder` to `workOrdersApi.complete`; identify where permission and audit checks happen. |
| **5 — Understand records and roles** | [lib/types.ts](../../lib/types.ts), [lib/permissions.ts](../../lib/permissions.ts), [lib/api/store.ts](../../lib/api/store.ts) | Find `WorkOrder`, list its statuses, then find one role that can update work orders and one that cannot. |
| **6 — Follow a real workflow** | [app/ambulances/page.tsx](../../app/ambulances/page.tsx), [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx), [lib/api/logs.ts](../../lib/api/logs.ts) | Find `startCheck`, the checklist answer-saving function, and the service code that locks a submitted run. |
| **7 — Learn boundaries and practice safely** | [lib/api/modules.ts](../../lib/api/modules.ts), [lib/api/http/client.ts](../../lib/api/http/client.ts), [docs/AUTH.md](../AUTH.md), [docs/STATUS.md](../STATUS.md), [tests/e2e/](../../tests/e2e) | Find one mock and one HTTP implementation for a service. Read one focused test. List one behavior not verified against a real Laravel server. |

## After the week

Choose a small text-only change first. For a behavior change, follow the path in [06-where-to-edit.md](./06-where-to-edit.md), check all callers in [05-related-files.md](./05-related-files.md), and read [docs/CHANGE_PROTOCOL.md](../CHANGE_PROTOCOL.md). Do not use demo role checks as production security.
