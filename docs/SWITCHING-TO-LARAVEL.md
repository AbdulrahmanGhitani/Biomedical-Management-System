# Switching to the Laravel API

This checklist describes the client cutover only. The HTTP transport uses credentialed requests and Sanctum-compatible CSRF headers, but the app's existing authentication adapter remains unchanged in Phase 3; a real Laravel session/login flow must be approved and implemented separately before production use.

## Cutover checklist

1. **Configure the app URL.** Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` to the HTTPS Laravel API origin, without a trailing slash. `NEXT_PUBLIC_API_BASE_URL` is intentionally public; never put credentials, signing keys, or server secrets in any `NEXT_PUBLIC_` variable. Leave `NEXT_PUBLIC_API_MODE=mock` for local demonstrations.
2. **Configure CORS.** Allow only the exact deployed web origins. Set `Access-Control-Allow-Credentials: true`, allow the required methods and `Accept`, `Content-Type`, `X-XSRF-TOKEN`, `X-Request-Id`, `Idempotency-Key`, and `If-Match` headers, and return `Vary: Origin`. Do not combine credentialed requests with wildcard origins.
3. **Configure Sanctum and cookies.** Add the app host to Laravel Sanctum's stateful domains. Use HTTPS, a shared registrable cookie domain only when both hosts are under it, `Secure`, `SameSite=Lax` (or stricter where possible), and an `HttpOnly` session cookie. Keep the readable `XSRF-TOKEN` cookie available to the browser so the client can send `X-XSRF-TOKEN` on unsafe requests. Set the exact session and CSRF cookie domains; do not broaden them to unrelated subdomains.
4. **Initialize CSRF.** Before the first state-changing request, call `GET /sanctum/csrf-cookie` with credentials included. Then send the decoded `XSRF-TOKEN` value as `X-XSRF-TOKEN`. The current transport sends credentials and the CSRF header when the cookie exists; wiring a real login/session adapter is a separate approved change.
5. **Implement the contract.** Match `docs/API-CONTRACT.md`, including JSON envelopes, validation errors, pagination metadata, allowlisted sorting/filtering, idempotency behavior, optimistic concurrency, server-side permissions, resource ownership/department scope, and audit writes. Client-side permission checks are UX only and never replace Laravel authorization policies.
6. **Run the contract suite in both modes.** Run the existing `tests/e2e/api-foundation.spec.ts` and `tests/e2e/store-boundary.spec.ts` with the mock driver, then run the same behavioral contract tests against an isolated Laravel stub/server with `NEXT_PUBLIC_API_MODE=http`. Cover 401, 403, 404, 409, 422, 429, server/network failures, CSRF, retries, idempotency, and response DTO validation before directing traffic to production.
7. **Cut over gradually.** Keep the mock driver available for demos and offline development until each endpoint passes the contract suite. Then remove or disable mock mode only in a separate approved migration, update environment values for each deployment environment, and observe request IDs and server-side audit events during rollout.

## Service-to-endpoint map

All Phase 3 HTTP paths resolve from `lib/api/contract-source.json`; service implementations and mock parity live in `lib/api/modules.ts`.

| Service function | HTTP route(s) |
|---|---|
| `requestsApi.list/get/create/update/remove` | `GET /requests`, `GET/PATCH/DELETE /requests/{id}`; `requestsApi.submit` uses `POST /requests`; `confirm` and `reopen` use their action routes |
| `vendorsModuleApi` | `GET/POST /vendors`, `GET/PATCH/DELETE /vendors/{id}` |
| `contractsModuleApi` | `GET/POST /contracts`, `GET/PATCH/DELETE /contracts/{id}`, `GET /contracts/coverage?assetId=…` |
| `partsModuleApi` | `GET/POST /inventory/parts`, `GET/PATCH/DELETE /inventory/parts/{id}` |
| `stockMovementsApi.list` | `GET /inventory/movements` |
| `purchaseRequestsApi.list/create/approve` | `GET/POST /inventory/purchase-requests`, `POST /inventory/purchase-requests/{id}/approve` |
| `inventoryApi.receive/issue/reserve/release` | `POST /inventory/receive`, `/inventory/issue`, `/inventory/reserve`, `/inventory/release` |
| `cylinderRecordsApi` | `GET/POST /cylinders`, `GET/PATCH/DELETE /cylinders/{id}` |
| `cylinderLedgerApi.events/snapshot/issue/receive/sendRefill/returnEmpty/outOfService/reverse` | `GET /cylinders/events`, `GET /cylinders/snapshot`, cylinder movement routes, and `POST /cylinders/events/{eventId}/reverse` |
| `maintenancePlansModuleApi` | `GET/POST /maintenance/plans`, `GET/PATCH/DELETE /maintenance/plans/{id}` |
| `maintenanceOccurrencesModuleApi` | `GET/POST /maintenance/occurrences`, `GET/PATCH/DELETE /maintenance/occurrences/{id}` |
| `maintenanceApi.completeOccurrence` | `POST /maintenance/occurrences/{id}/complete` |
| `calibrationRecordsModuleApi` | `GET/POST /maintenance/calibrations`, `GET/PATCH/DELETE /maintenance/calibrations/{id}` |
| `reportApi.summary` | `GET /reports/summary` |
| `auditApi.list` | `GET /audit` |
| `notificationsApi.list/unreadCount/markRead/markAllRead` | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{id}/read`, `POST /notifications/read-all` |
| `settingsApi.backup` | `GET /settings/backup` |
| `usersApi.list/create/update/unlock/resetPassword` | `GET/POST /users`, `PATCH /users/{id}`, `POST /users/{id}/unlock`, `POST /users/{id}/reset-password` |

The HTTP surface for baseline modules that remain outside the Phase 3 module-service migration is not represented by this table; consult their existing API service files before migrating them. The dashboard summary is currently not implemented in the module API; its proposed payload is recorded in the generated API contract and must not be treated as an available server endpoint.
