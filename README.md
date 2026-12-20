# bms.suez Biomedical Command Center

A responsive biomedical engineering management UI for hospital equipment, maintenance, ambulance readiness, gas cylinders, contracts, inventory, reports, and settings.

## Run locally

Requires Node.js 20.18.1 or newer.

```bash
pnpm install
pnpm dev
```

The app is designed for an isolated hospital network. It uses local mock data and browser persistence; it does not call external APIs, load remote fonts, or store patient data.

## Routes

- `/` — Command Center dashboard
- `/assets` and `/assets/:id` — equipment registry and mobile asset view
- `/departments` — department directory
- `/workOrders` — corrective work orders
- `/requests` — simplified service request portal
- `/maintenance` — PM and calibration schedules
- `/ambulances` — ambulance readiness
- `/cylinders` — gas cylinder network
- `/contracts` — contracts and vendors
- `/inventory` — equipment store and spare parts
- `/reports` — operational reports
- `/settings` — users, master data, templates, and audit tools

## Architecture

- `app/` contains App Router pages.
- `components/app-shell.tsx` provides navigation, language, theme, role preview, and the mobile bottom bar.
- `components/ui/` contains reusable shadcn-style primitives.
- `components/stat-card.tsx` contains the shared KPI card.
- `lib/types.ts` is the shared TypeScript contract for all domain entities.
- `lib/permissions.ts` centralizes role permissions.
- `lib/i18n.ts` contains the English and Arabic translation dictionaries and RTL-aware translator.
- `lib/api/index.ts` is the mock service boundary.

## Replacing the mock API with Laravel

Keep the service signatures consumed by pages and replace the implementation in `lib/api/index.ts` with `fetch` calls. Use the following REST resources:

| Service                 | Endpoints                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| Assets                  | `GET/POST /api/assets`, `GET/PATCH/DELETE /api/assets/:id`                                   |
| Departments             | `GET/POST /api/departments`, `GET/PATCH/DELETE /api/departments/:id`                         |
| Work orders             | `GET/POST /api/work-orders`, `GET/PATCH/DELETE /api/work-orders/:id`                         |
| Ambulances              | `GET/POST /api/ambulances`, `GET/PATCH/DELETE /api/ambulances/:id`                           |
| Cylinders               | `GET/POST /api/cylinders`, `GET/PATCH/DELETE /api/cylinders/:id`                             |
| Vendors                 | `GET/POST /api/vendors`, `GET/PATCH/DELETE /api/vendors/:id`                                 |
| Contracts               | `GET/POST /api/contracts`, `GET/PATCH/DELETE /api/contracts/:id`                             |
| Maintenance plans       | `GET/POST /api/maintenance-plans`, `GET/PATCH/DELETE /api/maintenance-plans/:id`             |
| Maintenance occurrences | `GET/POST /api/maintenance-occurrences`, `GET/PATCH/DELETE /api/maintenance-occurrences/:id` |
| Calibration records     | `GET/POST /api/calibration-records`, `GET/PATCH/DELETE /api/calibration-records/:id`         |
| Spare parts             | `GET/POST /api/spare-parts`, `GET/PATCH/DELETE /api/spare-parts/:id`                         |
| Stock movements         | `GET/POST /api/stock-movements`, `GET/PATCH/DELETE /api/stock-movements/:id`                 |
| Audit logs              | `GET /api/audit-logs`                                                                        |

Use `PATCH` for partial updates, return JSON with consistent validation errors, and preserve the existing `id` fields. Asset deletion should map to a Laravel decommission transition, not a destructive delete.

## Domain types

`lib/types.ts` defines: `Asset`, `EquipmentModel`, `Department`, `Location`, `AssetMovement`, `WorkOrder`, `MaintenancePlan`, `MaintenanceOccurrence`, `ChecklistTemplate`, `ChecklistRun`, `CalibrationRecord`, `Vendor`, `Contract`, `SparePart`, `StockMovement`, `Ambulance`, `Cylinder`, `CylinderEvent`, `Document`, `User`, `Role`, and `AuditLog`.

The Laravel schema should mirror these entities with foreign keys for asset, department, vendor, contract, maintenance plan, work order, and user relationships. Store lifecycle and operational statuses separately. Store movement, audit, checklist, calibration, stock, and cylinder events as append-only history tables.

## Product rules

- No patient data is collected or persisted.
- Status badges always include text, not color alone.
- Arabic switches the shell to RTL.
- Asset removal is represented as decommissioning so history remains available.
- Keep all user-facing copy in the translation dictionaries when adding new screens.
- Keep API access behind `lib/api/` so Laravel can replace the mock layer without rewriting UI components.

## Internationalization conventions

- Add new user-facing copy to `lib/i18n/namespaces.ts` as an English/Arabic pair, then expose a compatibility key in `lib/i18n.ts` only when an existing caller needs it.
- Use `lib/format.ts` for numbers, dates, relative time, EGP currency, and units. Do not format values by hand in components.
- Run `npm run i18n:check` before review. It checks bilingual key parity and reports JSX literals for migration.
- Keep new colors as semantic CSS variables in `app/globals.css`; components must use semantic tokens rather than raw hex or default palette classes.
- Use `lib/export.ts` for UTF-8 BOM CSV exports and `docs/glossary.md` for biomedical Arabic terminology.
- Print/PDF/QR surfaces must use the `.no-print` utility and remain white with black text in both themes.
- RTL QA: test `/ar/...` or the Arabic switch at 375px and desktop; use logical properties and wrap IDs, serials, URLs, and emails in `<bdi dir="ltr">`.
- Contrast audit: `grep -RInE "#[0-9A-Fa-f]{3,8}|(blue|green|amber|red|purple|violet)-[0-9]+" app components lib --include='*.tsx' --include='*.ts'` should return no component color usage.

## Verification checklist

Test each route at a 375px mobile viewport and at desktop width. Verify the language switcher, dark mode, mobile navigation, role preview, asset QR route, work-order actions, and all empty/error states before connecting the Laravel backend.

### Record log endpoints

- `GET /api/log-runs?templateId=&subjectId=&from=&to=` lists immutable records.
- `POST /api/log-runs` creates an in-progress run; `POST /api/log-runs/{id}/submit` locks it.
- `POST /api/log-runs/{id}/addenda` appends a correction with a mandatory reason.
- Record uniqueness: `templateId + subjectId + scheduledDate + shift`.
- Logs & Records routes use the shared history table, matrix, trends, KPI, and export pattern.

### Department isolation test list

- Log in as `icu.staff@bms.suez.local` and open `/departments/dept-icu`; confirm the private workspace is visible.
- Open `/departments/dept-er` directly; confirm the 403 access-denied page is shown.
- Load department-scoped assets and work orders through the mock services with the ICU user; confirm ER records are excluded.
- Log in as a biomedical engineer or supervisor and confirm both ICU and ER workspaces are available.
- Confirm a department user lands on their department workspace and only sees My Department, Request Service, My Requests, and Department Logs in navigation.

## License

Internal hospital operations software.
