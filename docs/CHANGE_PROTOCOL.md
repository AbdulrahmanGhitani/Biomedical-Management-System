# Change Protocol

This protocol applies to every future code or behavior edit. The current Phase 0 deliverable is documentation-only; no application behavior has been changed.

## Before each edit

1. Restate the request in my own words and list assumptions.
2. List every file I expect to touch and every file that depends on them, using `PROJECT_CONTEXT.md`'s dependency map.
3. State what could break and what validation will cover it.
4. Wait for explicit approval before editing if the change touches a high-risk file, a shared type, a service signature, permissions, or a shared component.
5. Before a behavior change, check whether `docs/change-requests/` exists. If it does not, create it then and record the approved request; do not create it merely for this read-only audit.

## During the edit

- Change only what the approved request requires; preserve unrelated and pre-existing work.
- Reuse existing components and services rather than introducing duplicates.
- Do not add hardcoded UI strings, raw colors, or physical left/right CSS properties.
- Add English and Arabic translation keys together and verify RTL behavior.
- Check permissions in the service layer, not only in the UI.
- Write audit-log entries for each create, update, delete, and status change.
- Preserve run snapshots/locks and addenda-only corrections; preserve work orders using cancel-with-reason or authorized soft-delete, and the specified engineer verification path.
- Derive gas-cylinder totals from records and ledger events; undo must append a reversal event.

## After the edit

1. Run `npx tsc --noEmit`, lint, build, and the relevant Playwright tests. Report the exact command/output; never claim an unavailable or unrun check passed. If checks fail, report them and do not silently fix beyond the approved scope.
2. Test as at least two roles, in Arabic RTL, in both themes, at 375px. Check other pages using the changed component/service.
3. Update `docs/PROJECT_CONTEXT.md` and `docs/STATUS.md` to reflect the change and validation.
4. List exactly which files changed. Do not report a step as done unless it was actually run and its output is available.
5. Stop and wait for the user's next confirmation before beginning another edit.
