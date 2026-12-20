# Approved change request — API data layer Phase 3

## Request

Continue the API-backed data migration from the supplied archive, limited to the Phase 3 module set: cylinder records and ledger, requests, inventory, contracts, maintenance, reports, users, notifications, and audit. Preserve the existing authentication flow and the Phase 1/2 behavior.

## Approval and assumptions

The user approved the Phase 3 plan in the conversation before implementation. Work remains isolated to `archive-extracted` on branch `v0/phase3-api-migration`. The local mock driver remains the demo/backward-compatible path; no live Laravel server is available, so server-side authorization and real Sanctum behavior cannot be verified in this phase.

## Planned files and dependencies

- `lib/api/contract-source.json`, `contract-source.ts`, `contracts.ts`, `modules.ts`: single contract source, derived module/endpoint types, route constants, service adapter paths. Dependents include the API query hooks and migrated feature pages.
- `app/cylinders`, `app/requests`, `app/inventory`, `app/contracts`, `app/maintenance`, `app/reports`, `app/settings`, `components/notification-center.tsx`, and shared API state/conflict components: route queries, mutations, invalidation, loading/empty/error and conflict UX.
- `tests/e2e/api-contract.spec.ts` and relevant existing API/service tests: route metadata/service-reference parity, validation, retries, permissions, and mock-vs-HTTP seams.
- `scripts/generate-api-contract.mjs`, `docs/API-CONTRACT.md`, `docs/SWITCHING-TO-LARAVEL.md`, `docs/DATA-STATES.md`, `docs/PROJECT_CONTEXT.md`, `docs/STATUS.md`: generated handoff, migration checklist, route audit, and evidence.
- `next.config.mjs` only if necessary to align report-only CSP `connect-src` with the configured API origin.

## Risks and validation

Main risks are path/DTO drift, optimistic concurrency or idempotency regressions, stale dashboard summaries after mutation, authorization bypass in mock handlers, lost query state, and unlocalized errors. Validate with TypeScript, ESLint, generated-doc determinism, focused Playwright API/service tests, failure-rate acceptance where feasible, plus an Arabic/RTL browser check. Report tests against a real Laravel server as NOT RUN if no server is configured. Do not change credential/login behavior or claim client-side checks provide production authorization.
