# Batch A — Offline and baseline

Status: Approved by the user before implementation.

## Scope

- Remove Vercel Analytics and its package dependency.
- Add ESLint flat config and `npm run lint` script.
- Extend `.gitignore` for coverage and Playwright outputs.
- Install project dependencies and run TypeScript, lint, production build, and dev smoke checks.
- Update project context/status with exact results. Do not begin Batch B.

## Files changed

`.gitignore`, `app/layout.tsx`, `docs/PROJECT_CONTEXT.md`, `docs/STATUS.md`, `docs/change-requests/2026-11-29-batch-a-offline-baseline.md`, `eslint.config.mjs`, `package.json`, `pnpm-lock.yaml`.

## Validation

- `npm install`: failed (exit 1) under npm 11.13.0 / Node 24.16.0 with `Cannot read properties of null (reading 'matches')` from npm Arborist `Link.matches`; no package-lock was produced.
- `pnpm install`: passed (exit 0), using the declared pnpm 12.3.4 manager; resolved 246, added 246, removed 26.
- `npx tsc --noEmit`: passed (exit 0).
- `npm run lint`: passed (exit 0), no findings.
- `npm run build`: passed (exit 0), routes `/` and `/_not-found` generated. Build reports type validation skipped by `next.config.mjs`; standalone tsc passed.
- Development smoke test against the already-running service: HTTP 200 and expected starter content found.
- Runtime source scan: no Analytics import, fetch, XHR, or WebSocket in app/components/lib; only URL-form match is the SVG XML namespace. No Playwright/test configuration or suite exists.

## Scope boundary

Only Batch A was performed. Stop here and wait for approval before Batch B.
