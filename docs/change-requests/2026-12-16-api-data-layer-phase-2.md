# Change request — API data layer Phase 2

## Approved scope

Migrate work orders, assets, departments, dashboard summary widgets, ambulances, and logs to TanStack Query hooks, with shareable URL filters, debounced search, Laravel-style 422 field-error mapping, and duplicate-submit protection. Preserve the Phase 1 API foundation, current access checks, and all authentication flows. Do not migrate Phase 3 modules.

## Implementation boundary

Feature reads and mutations should use query keys and cache invalidation. URL state is limited to page filters/search/sort; ephemeral form/modal state remains local. Errors should be normalized through the existing `ApiError` contract and presented through existing shared API state components. Avoid changing auth, unrelated modules, and the central mock service authorization policy.

## Verification gate

Run the Phase 2 targeted tests and the approved typecheck, lint, and build gate; run browser QA for the migrated flows. Record exact outcomes in `docs/STATUS.md` and `docs/PROJECT_CONTEXT.md`. Do not begin Phase 3 without a separate explicit approval.
