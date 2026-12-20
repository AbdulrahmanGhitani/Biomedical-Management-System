# QA Fix Plan

Apply these batches in order. Each prompt is intentionally scoped to one implementation session.

## Batch 1 — Restore a runnable build and quality gates

> Repair the Tailwind/Next build failure caused by the `@tailwindcss/node` CommonJS import of ESM `magic-string`. Upgrade Next.js from 16.4.0 to the latest security-fixed compatible release and reconcile Tailwind/PostCSS versions without changing application behavior. Add a real `lint` script using the repository's chosen lint tool. Run `npm install`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and `npm run i18n:check`. Acceptance: dev and production builds render `/` with HTTP 200; no critical/high audit finding remains for direct runtime dependencies; all commands have explicit results.

## Batch 2 — Enforce service-layer permissions, soft deletion, persistence, and audit

> Refactor `lib/api` behind a typed service boundary. Require the caller/user for every protected read and mutation, enforce `lib/permissions.ts` in the service layer, correctly scope department entities, add the missing Department Head role, persist domain state in localStorage with corruption recovery, replace destructive removal with status/soft-delete transitions, and append an audit-log entry for every create/update/delete/status change. Add focused tests for ICU-versus-ER isolation, management read-only behavior, duplicate mutation protection, and reload persistence. Acceptance: forbidden direct service calls reject; deleted work orders remain queryable in a Deleted filter; audit entries contain actor/action/timestamp; malformed localStorage does not crash the app.

## Batch 3 — Repair shell navigation and control wiring

> Replace the icon rail with the required single-level collapsible sidebar while preserving responsive mobile behavior. Filter navigation by the central permission map, persist role/language/theme safely before paint, implement command palette, QR, notifications, settings, collapse, and focus-managed mobile drawer behavior. Replace hardcoded aria labels with translation keys. Replace nested native anchors with `next/link`. Add tests for keyboard focus, Escape, role visibility, internal navigation, and no-op controls. Acceptance: every visible interactive control has a state/navigation effect and every forbidden module is unavailable by URL and service call.

## Batch 4 — Complete i18n, semantic design tokens, and status presentation

> Move all user-facing JSX text, placeholders, titles, aria labels, toast/error text, and enum labels into bilingual dictionaries. Remove default Tailwind palette/status classes, raw component hex colors, amber status usage, card shadows, and non-logical left/right utilities; use semantic tokens and shared status components. Add Arabic/English coverage tests for every route at 375px and desktop. Acceptance: `npm run i18n:check` reports zero likely JSX literals and no key parity errors; status meaning is conveyed by text and semantic tokens; no forbidden color/utility grep matches remain in app/components/lib.

## Batch 5 — Implement real domain workflows and export behavior

> Complete work-order, asset, ambulance log, cylinder, maintenance, contracts, inventory, reports, notifications, and task workflows against the mock service boundary. Preserve immutable log snapshots, addenda-only corrections, scheduler idempotency, soft deletion, stock ledger invariants, CSV UTF-8 BOM/current-language headers, print views, and linked audit records. Add focused Playwright tests for create/edit/cancel/complete/reload and the cross-module flows in the product specification. Acceptance: every documented create/read/edit/status/soft-delete flow is executable and reload-stable; counts agree across dashboard and destination pages.

## Batch 6 — Accessibility, security, and performance verification

> Add axe-core checks, keyboard-only coverage, screen-reader labels, 44px touch targets, reduced-motion assertions, XSS-safe rendering, CSV formula escaping, URL tampering tests, upload validation, print redaction checks, Lighthouse runs, and seeded large-data performance tests. Fix only findings reproduced by those tests. Acceptance: no WCAG AA violations in key routes, no external requests under blocked-network mode, no XSS execution, no hidden-field leakage in print/export, and no interaction over 200ms in the seeded scenarios.
