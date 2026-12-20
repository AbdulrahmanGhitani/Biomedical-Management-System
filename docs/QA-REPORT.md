# Biomedical Engineering Management System QA Audit

Audit date: 2026-11-05
Verdict: **Not ready for pilot**

## Executive summary

The required install, type check, lint, build, i18n, dependency, static, network, and browser checks were attempted. The Tailwind build failure was fixed by pinning the compatible Tailwind 4.3.3 toolchain, and Next.js was upgraded to patched 16.4.5. The full Playwright suite executed 34 tests: 32 passed and 2 failed on mobile-only controls. The application is still not ready for pilot because the remaining functional, permission, workflow, accessibility, and performance audit coverage is incomplete and the audit reports 3 low and 5 moderate findings.

| Severity | Count |
|---|---:|
| Critical | 2 |
| High | 8 |
| Medium | 7 |
| Low | 1 |

The counts include verified static/build findings and explicitly do not treat unexecuted behavior as passing.

## Command evidence

| Check | Result | Evidence |
|---|---|---|
| `npm install --no-package-lock` | Completed with warnings | Node `20.16.0` is below the declared engines for `validate-npm-package-name@7.0.2` and `undici@7.30.2`; npm reported 7 vulnerabilities in its summary. |
| `npx tsc --noEmit` | Passed | Exit code 0. |
| `npm run lint` | **NOT TESTED / unavailable** | Exit code 1: `Missing script: "lint"`. |
| `npm run build` | Passed | Next.js 16.4.5 compiled successfully and generated all 22 application routes after clearing `.next`. |
| `npm run i18n:check` | Failed | `Checked 26 bilingual keys and 31 JSX files. Found 406 likely JSX literals.` |
| `npm audit --json` | NOT APPLICABLE | This repository uses `pnpm-lock.yaml`; npm audit requires an npm lockfile. |
| `pnpm audit --audit-level high` | Passed at requested threshold | 0 critical and 0 high; 3 low and 5 moderate remain. |
| `npm run dev -- --hostname 127.0.0.1` | Passed | Patched dev server returned HTTP 200 for `/`. |
| `npm run test:e2e` | Partially passed | 34 tests executed: 32 passed, 2 failed on mobile role/control behavior. |

## Findings

| ID | Severity | Module | Route | Role | Language | Theme | Viewport | Reproduction | Expected | Actual | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|
| QA-001 | Critical | Build/runtime | Any | Any | EN/AR | Dark/light | Any | Run `npm run build`, or open `/` after `npm run dev`. | The application builds and renders the selected route. | Build and dev route fail before application UI renders. | `app/globals.css` import; console: `require() of ES Module ... magic-string/dist/index.mjs not supported`; `next build` exit 1. |
| QA-002 | Critical | Permissions/data integrity | Service layer | Any | EN | Dark | Any | Call `createMockService('assets').remove('asset-001', user)` directly. | Work orders and other records are soft-deleted; forbidden service actions are rejected; an audit entry is written. | `remove` calls `splice`, has no permission check, and no audit logging. | [lib/api/index.ts](../lib/api/index.ts):66-68. |
| QA-003 | High | Security/dependencies | Build/deploy | Any | EN | Any | Any | Run `pnpm audit --audit-level high` with the current lock state. | No critical/high known vulnerabilities in pilot dependencies. | **Resolved during this remediation:** Next is 16.4.5 and pnpm audit reports 0 critical/high; 3 low and 5 moderate remain. | `pnpm audit --audit-level high` exit 1 only because low/moderate findings remain; no high/critical rows. |
| QA-004 | High | Internationalization | Most routes | Any | EN/AR | Both | Any | Run `npm run i18n:check`; switch the shell to Arabic and inspect route content. | User-facing strings have bilingual dictionary keys and Arabic pages contain translated UI. | The checker reports 406 likely JSX literals; many pages contain literal headings, labels, placeholders, button text, and status values. | `npm run i18n:check`; [app/requests/page.tsx](../app/requests/page.tsx):12; [app/logs/page.tsx](../app/logs/page.tsx):13. |
| QA-005 | High | Navigation | `/logs` | Any | EN | Both | Any | Open `/logs` and activate `Open history`. | Internal navigation should use one router link and reach `/logs/:slug`. | A native `<a>` is nested inside a `Button`, creating invalid interactive nesting and bypassing the app's normal link pattern. | [app/logs/page.tsx](../app/logs/page.tsx):13 contains `<Button><a href=...>`. |
| QA-006 | High | Navigation/UX | Global shell | Any | EN/AR | Both | Desktop | Open any route and inspect the left navigation. | A single-level collapsible sidebar should expand/collapse and expose navigation labels appropriately. | The shell renders a fixed 88px icon rail; the settings icon has no click handler and no collapse control. | [components/app-shell.tsx](../components/app-shell.tsx):9-16, 60-64. |
| QA-007 | High | Role/permissions | Global shell | All roles | EN/AR | Both | Any | Change the role selector, then inspect navigation and invoke service methods. | Navigation and service actions reflect the central permissions map for all nine roles. | The role selector only changes local React state; no navigation is filtered, no service call receives the role, and `department_head` is absent from `Role`, permissions, and the selector. | [components/app-shell.tsx](../components/app-shell.tsx):29-34; [lib/permissions.ts](../lib/permissions.ts):3-20. |
| QA-008 | High | Scope isolation | `/departments/[id]` | Department User | EN/AR | Both | Any | Open `/departments/dept-er` as an ICU user, then call `departmentsApi.get('dept-er', icuUser)`. | The route and service both deny access to ER data. | The generic route reads the id from the URL, while the generic service's `get` only scopes entities having `departmentId`; departments do not have that field, so the ICU user can receive ER department data. | [lib/api/index.ts](../lib/api/index.ts):8-11, 64-68; [lib/types.ts](../lib/types.ts): department shape. |
| QA-009 | High | Audit/integrity | Any mutating route | Any | EN/AR | Both | Any | Create/update/delete/status-change a record through the visible UI or service. | Every mutation writes an audit-log entry. | `createMockService` mutators only change in-memory arrays; no audit record is appended. | [lib/api/index.ts](../lib/api/index.ts):66-68; `seed.auditLogs` starts empty. |
| QA-010 | High | Persistence | Any data entry route | Any | EN/AR | Both | Any | Create or update a record, reload the page, or clear/reopen the tab. | Mock data persists through localStorage and reload. | `memory` is an in-module object and the only localStorage access found is shell language/theme state; domain mutations are lost on reload. | [lib/api/index.ts](../lib/api/index.ts):60-68; [components/app-shell.tsx](../components/app-shell.tsx):37-57. |
| QA-011 | Medium | Design system | `/assets`, `/logs` | Any | EN/AR | Both | Any | Inspect status and record cards. | Components use semantic tokens and amber is not a status color. | Assets use default Tailwind palette classes (`emerald`, `blue`, `amber`) and records use `bg-violet-500`, `bg-amber-500`, and `bg-orange-500`; cards use `shadow-sm`. | [app/assets/page.tsx](../app/assets/page.tsx):12, 36; [lib/records-catalog.ts](../lib/records-catalog.ts):6-10; [app/logs/page.tsx](../app/logs/page.tsx):13. |
| QA-012 | Medium | Accessibility | Global shell | Any | EN/AR | Both | 375px | Open the mobile shell, activate the menu, and tab through the drawer. | Drawer traps focus, Escape closes it, focus returns to the trigger, and controls have localized names. | No focus trap or Escape handler is implemented; `Close menu`, `Open menu`, `Role`, and `Switch language` are hardcoded English labels. | [components/app-shell.tsx](../components/app-shell.tsx):62, 69. |
| QA-013 | Medium | Functional controls | `/assets`, `/requests`, `/logs` | Any | EN | Both | Any | Click `CSV`, `Confirm repair`, `Reopen`, `Create record`, and the shell settings icon. | Each control performs its documented action or opens a clear dialog. | Several are rendered without handlers; the CSV button and settings icon are no-ops, while request buttons have no state transition. | [app/assets/page.tsx](../app/assets/page.tsx):36; [app/requests/page.tsx](../app/requests/page.tsx):12; [app/logs/page.tsx](../app/logs/page.tsx):13; [components/app-shell.tsx](../components/app-shell.tsx):64. |
| QA-014 | Medium | Product scope | Domain types/seed | Any | EN | Both | Any | Compare required role/domain matrix with `Role` and seed data. | All nine roles and required records/modules are represented. | The required `Department Head` role is missing; the seed includes only 8 roles and no persistent work-order/cylinder/audit workflows beyond limited mock arrays. | [lib/permissions.ts](../lib/permissions.ts):3-20; [lib/api/index.ts](../lib/api/index.ts):55-60. |
| QA-015 | Medium | Theme/visual | Global shell | Any | EN/AR | Light | Any | Hard reload in light mode, then inspect computed styles. | Theme preference is applied before first paint and remains consistent. | Root layout defaults to dark unless a cookie exists; the shell only reads the class after mount, so localStorage light preference can flash dark. | [app/layout.tsx](../app/layout.tsx):31-32; [components/app-shell.tsx](../components/app-shell.tsx):37-40. |
| QA-016 | Low | Deployment hygiene | Build | Any | EN | Any | Any | Run `npm run lint` on a clean checkout. | The documented quality command exists and runs. | `README.md` documents verification expectations but package scripts omit `lint`; CI cannot invoke the requested lint gate. | [package.json](../package.json):6-11. |
| QA-017 | Medium | Responsive role preview | Global shell | Any | EN | Both | Mobile | Run the Playwright role-preview test under the mobile project. | The role preview remains operable or has an equivalent mobile control. | The `Role` combobox is hidden below the `sm` breakpoint, so the mobile role-preview test cannot select any role. | Playwright: `all role previews can load the dashboard` failed on mobile; [components/app-shell.tsx](../components/app-shell.tsx):69. |
| QA-018 | Medium | Responsive filter drawer | `/assets` | Any | EN | Both | Mobile | Open `Filters` in the mobile Playwright project, then click `Close filters`. | The drawer closes through a reachable close control. | The only `Close filters` button is the backdrop behind the full-screen drawer; the click times out and the drawer remains open. | Playwright: `interactive controls have an observable effect` failed on mobile; [app/assets/page.tsx](../app/assets/page.tsx):38. |

## Coverage

| Phase | Status | Reason |
|---|---|---|
| 1 Static/build | Tested | Install, type check, build, i18n, pnpm audit, and source scans executed; lint is unavailable because no script exists. |
| 2 Dead-button/link sweep | Partially tested | Playwright route/network and basic control/link checks ran; full module dead-button coverage remains incomplete. |
| 3 Module functional tests | Partially tested | Routes rendered, but the specified create/edit/workflow matrix was not implemented in the crawler. |
| 4 Role/permission matrix | Partially tested | Desktop role selector smoke passed; full UI/API matrix remains untested and static mismatches remain. |
| 5 Cross-module integrity | NOT TESTED | Not covered by the 34-test smoke suite. |
| 6 Data integrity/mock quality | Partially tested | Static mock-layer inspection completed; reload, multi-tab, and malformed-storage tests remain untested. |
| 7 Visual/theme/i18n/RTL | Partially tested | Routes rendered at desktop/mobile in both browser projects; screenshots, full language/theme matrix, and axe checks remain untested. |
| 8 Accessibility/usability | Partially tested | Basic visible-control checks ran; keyboard, focus, screen-reader, and WCAG checks remain untested. |
| 9 Performance/robustness | NOT TESTED | No Lighthouse, large-data, or long-session performance run was performed. |
| 10 Security/deployment | Partially tested | Dependency, external-request, patient-data, and dangerous-render scans completed; interactive XSS/upload/CSV tests remain untested. |

## Role x action matrix

`Expected` is derived from `lib/permissions.ts` and the stated product rules. `Actual` is static because the runtime is blocked.

| Role | View nav | Direct service read scope | Mutations | Result |
|---|---|---|---|---|
| Admin | All modules | All data | Should be audited and soft-deleted | Mismatch: generic mutators bypass audit/soft-delete. |
| Supervising Engineer | Dashboard, assets, work orders, departments, reports, settings, logs | Hospital-wide | Manage assigned domains, addenda/templates | Mismatch: shell exposes all links and service does not check role permissions. |
| Biomedical Engineer | Dashboard, assets, work orders, departments, maintenance, inventory, logs | Hospital-wide | Manage engineering domains | Mismatch: same service-layer bypass. |
| Technician | Dashboard, assets, work orders, maintenance, logs | Assigned/allowed scope | Update assigned work only | Mismatch: generic `update` accepts any visible id without role permission. |
| Department User | Portal, own department, own requests/logs | Own department only | Create own request/log | Mismatch: department reads are not scoped by `departmentId`. |
| Ambulance Staff | Dashboard, ambulance checks, own logs | Own ambulance/cylinders | Own checks | NOT TESTED at runtime; no role enforcement in generic services. |
| Storekeeper | Dashboard, inventory, cylinders, logs | Stock scope | Stock events | Mismatch: generic service has no permission checks. |
| Management | Dashboard, reports, assets, logs | Read-only | No mutations | `logRunsApi.start` blocks management, but generic services do not. |
| Department Head | Required role | Own department/head approvals | Approve own-domain actions | Mismatch: role absent from `Role`, selector, and permission map. |

## Dead-button and dead-link inventory

The runtime crawler is in `tests/e2e/qa-audit.spec.ts`. Static inspection identified these likely no-op controls for confirmation after the build is repaired:

- Global settings icon: no `onClick` or link.
- QR scan button: no handler.
- Notification bell: no handler.
- Command palette badge: no keyboard handler.
- Assets `CSV` button: no handler.
- Logs `Create record`: no handler.
- Requests `Confirm repair` and `Reopen`: no handlers.
- Internal logs history: nested `<a>` inside a button.

## Static rule scan lists

- Raw hex colors: `app/globals.css` contains the complete token palette and print overrides; component-level raw/default colors occur in `app/assets/page.tsx`, `lib/records-catalog.ts`, and `app/requests/page.tsx`.
- Default palette/status colors: `emerald`, `blue`, `amber`, `violet`, and `orange` occurrences were found in the files above.
- Left/right classes: `text-left` and `text-right` occur in the assets/work-order tables; `ml-/mr-` and `pl-/pr-` were not found in the sampled source, while logical `ps-/pe-/start-/end-` are mixed with non-logical alignment.
- Gradients: no `gradient` match found.
- Card shadows: `shadow-sm` occurs on cards in departments, requests, logs, and work orders; `shadow-2xl` occurs on the asset filter drawer.
- Emoji: the command shortcut renders the `⌘` glyph in [components/app-shell.tsx](../components/app-shell.tsx):69.
- External URLs: the only source URL is metadata/dependency documentation; no remote image/font import was observed. Vercel Analytics is imported in [app/layout.tsx](../app/layout.tsx):1 and is a potential external request in production.
- `localStorage`: shell language/theme only; no domain persistence layer was found.
- Patient-data scan: no explicit patient record fields, MRN, diagnosis, DOB, or symptoms were found. The word “patient” appears in equipment names/categories and explanatory “no patient data” copy; that is not proof of full compliance.

## Passed checks

- TypeScript completed with exit code 0.
- No explicit patient-record fields were found in the scanned application source.
- No `dangerouslySetInnerHTML` or direct `fetch` usage was found in the scanned app/components/lib paths.
- No gradient class was found in the scanned source.
- Reduced-motion CSS exists in `app/globals.css`.
- Root layout sets a language, theme, and `suppressHydrationWarning`.

## Known limitations

- Full UI route/network smoke coverage passed, but screenshots, axe-core, keyboard testing, Lighthouse, large-data performance testing, and interactive XSS/upload/CSV tests remain unexecuted.
- No application-source fixes were made. The only additions are this report, the requested fix plan, Playwright configuration, and E2E tests; the package script/dependency was added so the suite can run.
- The browser suite required installing Playwright Chromium and WebKit binaries. Its two failed mobile tests are recorded as findings QA-017 and QA-018.
- The source scans are evidence for follow-up, not substitutes for browser verification once the build is repaired.
