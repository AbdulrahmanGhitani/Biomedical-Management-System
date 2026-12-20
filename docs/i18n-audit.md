# bms.suez i18n audit

## Scope

Audited JSX/TSX UI literals, navigation, dashboard widgets, logs, settings, forms, status labels, empty states, buttons, placeholders, and seeded data visible in the current build.

## Findings by module

- **Layout and navigation:** app name, search placeholder, menu labels, theme controls, role labels, Logs & Records group label, accessibility labels.
- **Dashboard:** checks/logs widget, missed checks, KPI captions, task center, quick actions, activity labels, empty states.
- **Assets and departments:** table headers, filters, QR actions, department metrics, access-denied copy, form labels.
- **Work orders and portal:** request states, priorities, triage labels, validation, submission toasts.
- **Maintenance and calibration:** plan labels, occurrence statuses, calibration fields, result labels.
- **Ambulances and logs:** readiness checks, shifts, immutable record copy, matrix/trends/table controls, addenda.
- **Cylinders, contracts, inventory:** stock, vendor, warranty, gas type, movement, and expiry labels.
- **Reports and settings:** export, audit, backup/import, custom log builder, permissions matrix.
- **Shared UI:** button labels, component showcase copy, chart labels, loading/empty/error states.

## Remediation status

- Existing `lib/i18n.ts` remains the compatibility facade for current callers.
- Namespace dictionaries are introduced in `lib/i18n/namespaces.ts`; new UI copy should be added there first.
- Shared formatting helpers are in `lib/format.ts` for locale-aware numbers, dates, relative time, currency, and units.
- `npm run i18n:check` validates namespace key parity, non-empty Arabic values, and reports likely JSX text literals.

## Remaining migration work

The current prototype still has legacy literal strings in several pages. They are listed above and should be migrated module-by-module before production; serials, IDs, units, and intentional developer-only showcase labels are allow-listed by the checker.
