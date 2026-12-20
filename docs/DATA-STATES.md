# Route data-state audit

Status reflects the current Phase 3 branch, including the shared App Router boundaries and the feature-page query states. `Yes` means implemented; `Partial` means a shared route boundary exists but the route lacks one of the richer feature-level states; `N/A` means the route does not load business data. These checks describe client UX only: the Laravel server must enforce authorization and record-level scope.

| Route | Loading | Empty | Error / Retry | Forbidden | Not found |
|---|---|---|---|---|---|
| `/` | Yes — dashboard loading state | Partial — zero/empty values, no per-widget empty copy | Partial — dashboard-level error with retry; widgets retain cached values | Yes — AuthGate and API error handling | Yes — root not-found boundary |
| `/assets` | Yes — route skeleton | Yes — list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/assets/[id]` | Yes — route skeleton | N/A | Yes — detail error and retry | Yes — AuthGate/API handling | Partial — module not-found plus missing-record handling |
| `/departments` | Yes — route skeleton | Yes — list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/departments/[id]` | Yes — route skeleton | N/A | Yes — query error and retry | Yes — AuthGate/API handling | Partial — module not-found plus missing-record handling |
| `/workOrders` | Yes — route skeleton | Yes — list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/workOrders/new` | Yes — inherited route boundary | N/A | Yes — form/API error state | Yes — API permission errors | Yes — parent not-found boundary |
| `/ambulances` | Yes — route skeleton | Yes — list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/ambulances/[id]` | Yes — inherited route skeleton | N/A | Yes — query error and retry | Yes — API 403 handling | Yes — parent not-found boundary |
| `/ambulances/[id]/check/[runId]` | Yes — inherited route skeleton | N/A | Yes — save/query error handling | Yes — API 403 handling | Partial — parent not-found; invalid run behavior remains feature-owned |
| `/ambulances/logs` | Yes — inherited route skeleton | Yes — history empty state | Yes — query error and retry | Yes — API 403 handling | Yes — parent not-found boundary |
| `/logs` | Yes — route skeleton | Yes — list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/logs/[slug]` | N/A — static record catalog | N/A | Partial — route boundary only | N/A | Yes — module not-found boundary |
| `/requests` | Yes — route skeleton | Yes — request list empty state | Yes — query error and mutation feedback | Yes — explicit 403 state | Yes — module not-found boundary |
| `/inventory` | Yes — route skeleton | Yes — inventory empty state | Yes — query error and retry | Yes — explicit 403 state | Yes — module not-found boundary |
| `/contracts` | Yes — route skeleton | Yes — contracts empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/maintenance` | Yes — route skeleton | Yes — schedule empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/cylinders` | Yes — route skeleton | Yes — ledger/list empty state | Yes — query error and retry | Yes — API 403 handling | Yes — module not-found boundary |
| `/reports` | Yes — route skeleton | Yes — report empty state | Yes — query error and retry | Yes — reports permission state | Yes — module not-found boundary |
| `/settings` | Yes — route skeleton | Yes — users/audit empty state | Yes — query error and retry for remote panels | Yes — admin/role gate and API 403 handling | Yes — module not-found boundary |
| `/account` | Yes — root route boundary | N/A | Partial — form-level feedback | Yes — AuthGate | Yes — root not-found boundary |
| `/login` | N/A — no remote business query | N/A | Yes — translated form feedback | N/A | Yes — root not-found boundary |
| `/forgot-password` | N/A | N/A | Yes — translated form feedback | N/A | Yes — root not-found boundary |
| `/reset-password` | N/A | N/A | Yes — translated form feedback | N/A | Yes — root not-found boundary |
| `/change-password` | N/A | N/A | Yes — translated form feedback | N/A | Yes — root not-found boundary |
| `/401`, `/403`, `/404`, `/500` | N/A | N/A | N/A — these are explicit state pages | Yes — 403 page | Yes — 404 page |
| `/dev/design-system` | N/A | N/A | Partial — route boundary only | N/A | Yes — root not-found boundary |

## Phase 3 acceptance verification ledger (2026-12-16)

`PASSED` means an executable scenario was observed; code presence alone does not count. The exact user-requested module/state matrix was not fully run, so unverified cells remain `NOT RUN` even where a UI or service implementation exists.

| Module | Loading | Empty | Error + retry | Forbidden | Not found | 422 validation | Success |
|---|---|---|---|---|---|---|---|
| Cylinders | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Requests | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | PASSED — manual `/requests` submission; success row/message observed and rapid duplicate submit left one matching record |
| Inventory | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Contracts and vendors | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Maintenance | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Reports | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Settings/users | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Notifications and audit | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

**Reasons / limits:** Loading and empty states were not forced for each module. Error/retry was not exercised with `NEXT_PUBLIC_MOCK_FAILURE_RATE=0.3` or 600ms latency. Module-specific 403, missing-ID, and server 422 cases were not invoked from both UI and services. The role matrix across Admin, Supervising Engineer, Biomedical Engineer, Technician, Department User/Head, Ambulance Staff, Storekeeper, and Management was not run. The existing focused service suite passed 15 boundary tests covering selected cases (department scope, read-only management, technician restrictions, forged actor rejection, audit/duplicate behavior, and auth safeguards), but it does not establish the requested exhaustive per-module/action matrix. No Laravel server exists in this workspace; production authorization, persistence, idempotency across process restarts, and server-generated errors remain unverified.

### Grep evidence (2026-12-16)

| Search scope / pattern | Observed output |
|---|---|
| `Grep` in `app` and `components`: `\bfetch\s*\(|from\s+["'][^"']*lib/api/(mock-driver|index|http/client)` | No matches found in either directory. |
| `Grep` in `app`: `useSWR|SWRConfig|from ["']swr["']` | Only `app/account/page.tsx` uses SWR for managed auth sessions (`auth-managed-sessions`); no migrated business feature page matched. |
| `Grep` in `lib`: `localStorage|sessionStorage` | `lib/api/hooks.ts` reads/writes `bms.suez-language` and `bms.suez-theme`; `lib/auth/mock-adapter.ts` uses localStorage for auth keys `bms.suez-auth-session`, `bms.suez-auth-accounts`, `bms.suez-auth-sessions`, `bms.suez-auth-activity`, `bms.suez-auth-reset-tokens`, and `bms.suez-auth-impersonation`. No business-record key matched. |
| `Grep` in `app`: `https?://` | No matches found. |
| `pnpm run i18n:check` | Failed, exit 1: “Checked 41 bilingual keys and 92 JSX files. Found 311 likely JSX literals.” Repo-wide hardcoded-copy cleanup remains incomplete. |

## Shared behaviors

- Root and major feature segments have `loading.tsx`, `error.tsx`, and `not-found.tsx` boundaries. Detail and nested routes inherit their nearest feature boundary; the global error boundary displays a safe recovery UI without a stack trace.
- Feature query failures should render localized `ErrorState`/`InlineError` components and offer retry for reads. Mutations are not retried automatically; form errors remain attached to the relevant form.
- The dashboard queries assets, work orders, ambulances, cylinder snapshot, and check runs separately. The current dashboard keeps usable query data when a sibling query fails, but its error summary is page-level rather than a separate inline error beside every widget.
- Session expiry is handled by `AuthGate`; `OfflineBanner` is in the app shell; 409 conflicts are surfaced by the global API conflict handler. A 429 exposes `retryAfterMs` through `ApiError` for UI feedback.
- No UI component directly accesses local storage or calls `fetch`. Browser storage is limited to language/theme preferences in `lib/api/hooks.ts` and the explicitly demo-only auth adapter in `lib/auth/mock-adapter.ts`; API request code is in the transport/service layer.
- Local component state remains for transient presentation and form state (open dialogs, selected tabs, drafts, filters). Feature records and remote lists are read through API hooks/services. The legacy mock driver remains a demo fixture and is not production persistence.

## Known follow-up gaps

- The dashboard needs independent inline empty/error treatment for each widget, not only a page-level sibling-query summary.
- Dynamic detail routes use module-level not-found boundaries; individual invalid/missing record behavior should be verified with a live API response for each backend module.
- The account and static log-detail routes have route-level recovery but no dedicated query-level retry because they are not fully part of the Phase 3 remote-module migration.
- Acceptance scenarios requiring a live Laravel/Sanctum server, real RBAC, true offline cache behavior, and persistent duplicate-submit prevention remain unverified without that backend. Client/mock checks are not a substitute.
