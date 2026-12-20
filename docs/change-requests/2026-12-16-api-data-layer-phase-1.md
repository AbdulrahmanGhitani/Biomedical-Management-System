# API data layer — Phase 1

## Approval

Approved by the user on 2026-12-16. This record covers Phase 1 only. Phases 2–4 remain gated and must not begin without separate user approval.

## Scope

- Typed API error/envelope/pagination/filter contracts, Zod DTO validation and mapping helpers, and environment-selected `mock|http` mode.
- HTTP fetch client with cookies, locale, request IDs, timeout/cancellation, GET-only network retry (maximum two retries), Retry-After metadata, and normalized redacted errors. No mutation retry.
- Mock driver wrapper with configurable simulated latency and failure rate, scoped service delegation, server-style filtering/sorting/pagination, and Laravel-shaped 422 validation failures.
- TanStack Query provider/defaults and module query-key factories, without migrating page consumers or removing SWR in this phase.
- Shared loading, empty, error/retry, inline error, offline, and conflict states; root and feature-segment loading boundaries.
- Paired EN/AR errors namespace messages, route-state audit document, and focused transport/retry/error/schema tests.

## Explicit exclusions

No feature-page/data-consumer migration; no changes to login, password recovery, account, auth provider, auth adapters, auth gate, or any authentication behavior; no work from Phases 2–4; no full app removal of SWR.

## Risks and validation

Shared root layout and service contracts can affect existing app behavior. Preserve current data services and auth behavior, and add the query provider without replacing existing hooks. Run targeted API tests plus `pnpm exec tsc --noEmit`, `pnpm run lint`, and `pnpm run build`. Commit only Phase 1 files. Update `docs/PROJECT_CONTEXT.md` and `docs/STATUS.md` with observed command outputs only. Stop after reporting the exact files and results and wait for approval before Phase 2.
