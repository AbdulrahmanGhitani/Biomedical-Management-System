# Batch B — Service boundary, persistence, and audit

## Approval

Approved by the user on 2026-11-29 before edits to shared services, permissions, types, and shell state.

## Scope

- Treat the existing role selector as a **mock current user** because this application has no authentication. Persist that demo role and use it as the default actor for service reads and mutations; this is not an authentication or production security boundary.
- Add the missing Department Head role and department-scoped demo profile.
- Enforce central role permissions and department visibility in shared mock services, including log/check APIs.
- Persist shared records and checklist records in browser localStorage, recover safely from malformed storage, and synchronize shared views through SWR.
- Audit creates, updates, status changes, soft deletes, and checklist mutations with actor, action, timestamp, entity, and record metadata.
- Replace destructive service removal with soft deletion and expose deleted work orders through an administrator-only Deleted view.
- Prevent duplicate natural-key records and make scheduled checklist start idempotent; keep submitted checklist items immutable.
- Add focused service-boundary tests for department isolation, Department Head role availability, management read-only access, selector-derived actors, duplicate protection, audited status changes, deleted-record queries, and persistence/corruption recovery.

## Out of scope

- Real authentication, server-side authorization, a backend database, and guarantees against browser developer-tools tampering.
- Full sidebar redesign, command palette, complete i18n migration, cylinder ledger workflows, and remaining product workflow/accessibility audits. These remain separate batches in `docs/FIX-PLAN.md`.
