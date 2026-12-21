# 04 — How data flows

These examples follow the functions that exist in the current source.
The normal path is page → hook → service → mock store, with permissions checked in the service.
Some features use static examples or have known gaps; those are called out below.

## (a) Login

`LoginPage.submit` in [app/login/page.tsx](../../app/login/page.tsx) calls `useAuth().login`. `AuthProvider.login` in [components/auth-provider.tsx](../../components/auth-provider.tsx) calls the selected adapter. `getAuthAdapter` in [lib/auth/index.ts](../../lib/auth/index.ts) chooses the mock adapter by default. `mockAuthAdapter.login` in [lib/auth/mock-adapter.ts](../../lib/auth/mock-adapter.ts) finds the account, verifies its password hash, tracks failed attempts, audits the result, and calls `createSession`. The account and session storage code is in the same adapter. The page then selects a safe return page or the role home using `isInternalPath` and `getRoleHome` in [lib/auth/service.ts](../../lib/auth/service.ts).

```mermaid
sequenceDiagram
    actor User
    participant Page as LoginPage.submit
    participant Hook as useAuth / AuthProvider
    participant Adapter as mockAuthAdapter.login
    participant Store as Browser auth storage
    User->>Page: Submit username and password
    Page->>Hook: login(credentials)
    Hook->>Adapter: adapter.login(credentials)
    Adapter->>Store: Read demo account and password hash
    Adapter->>Adapter: Verify password, lockout, and active status
    Adapter->>Store: Save session and audit outcome
    Adapter-->>Hook: Return AuthContext
    Hook-->>Page: Update auth state
    Page->>Page: getRoleHome or safe return path
    Page-->>User: Open the selected page
```

For HTTP auth mode, [lib/auth/http-adapter.ts](../../lib/auth/http-adapter.ts) currently fails closed; it does not contact Laravel. See [docs/AUTH.md](../AUTH.md).

## (b) Opening the work-orders list

`WorkOrdersPage` in [app/workOrders/page.tsx](../../app/workOrders/page.tsx) builds a key with `apiQueryKeys.workOrders.list` and calls `useFeatureQuery`. It runs three reads: `workOrdersApi.list`, `assetsApi.list`, and `departmentsApi.list`. In `lib/api/index.ts`, `workOrdersApi.list` requires an authenticated mock user and checks permission for deleted-only views; the generic list service also checks view permission and department scope. The page joins asset and department labels, then filters and sorts them for display.

```mermaid
sequenceDiagram
    participant Page as WorkOrdersPage
    participant Hook as useFeatureQuery
    participant Service as workOrdersApi.list
    participant Auth as requireAuthenticatedUser
    participant Store as dataStore
    Page->>Hook: Request work orders with list key
    Hook->>Service: Run query function
    Service->>Auth: Resolve current user
    Auth-->>Service: Return active mock user
    Service->>Service: Check view/deleted-view permission
    Service->>Store: Read scoped work orders
    Store-->>Service: Return records
    Service-->>Hook: Return list
    Hook-->>Page: Data and loading/error state
    Page->>Page: Join labels, filter, sort, render table
```

## (c) Creating a work order

The fuller creation path is the dialog on `/workOrders`. `WorkOrderDialog.submit` in [components/work-order-dialog.tsx](../../components/work-order-dialog.tsx) passes a draft to `saveOrder` in [app/workOrders/page.tsx](../../app/workOrders/page.tsx). `saveOrder` adds the number, creation date, and source, then calls `workOrdersApi.create`. The service checks the role, validates fields, checks department access and that the asset belongs to that department, then uses the generic service to add the record and audit entry. The mutation hook invalidates the work-order and dashboard caches.

```mermaid
sequenceDiagram
    actor User
    participant Dialog as WorkOrderDialog.submit
    participant Page as saveOrder
    participant Hook as useFeatureMutation
    participant Service as workOrdersApi.create
    participant Store as createMockService / dataStore
    User->>Dialog: Enter title, department, asset, due date
    Dialog->>Page: onSave(draft)
    Page->>Page: Add number, createdAt, source
    Page->>Hook: mutateAsync(full work order)
    Hook->>Service: create(input)
    Service->>Service: Check role, schema, department and asset
    Service->>Store: Insert record and append audit entry
    Store-->>Service: Created work order
    Service-->>Hook: Return created record
    Hook-->>Page: Invalidate work-order and dashboard queries
    Page-->>User: Show success and close dialog
```

**Important:** `NewWorkOrderPage` at [app/workOrders/new/page.tsx](../../app/workOrders/new/page.tsx) calls the same create service but sends only a title and generated metadata. `workOrderCreateSchema` in [lib/api/index.ts](../../lib/api/index.ts) requires `departmentId`, so this separate page is expected to receive a validation error. This is directly verifiable from those two files.

## (d) Completing and soft-deleting a work order

The row actions are in `WorkOrdersPage` in [app/workOrders/page.tsx](../../app/workOrders/page.tsx). `completeOrder` asks for confirmation and calls `workOrdersApi.complete`. That service checks permission, rejects terminal statuses, updates the status and completion metadata, and the generic update writes an audit entry. `deleteOrder` is a separate action. It calls `workOrdersApi.remove`, whose generic service sets `deletedAt` and `deletedBy` rather than removing the row. `workOrdersApi.list({ onlyDeleted: true })` provides the Deleted view for users with the delete permission.

```mermaid
sequenceDiagram
    actor User
    participant Page as WorkOrdersPage
    participant Hook as useFeatureMutation
    participant Service as workOrdersApi
    participant Store as dataStore
    User->>Page: Choose Complete
    Page->>Page: Check permission and confirm
    Page->>Hook: completeMutation(item.id)
    Hook->>Service: complete(id)
    Service->>Service: Check permission and current status
    Service->>Store: Set completed status, time, actor; audit
    Service-->>Page: Return updated row
    User->>Page: Choose Delete
    Page->>Hook: deleteMutation(item.id)
    Hook->>Service: remove(id)
    Service->>Store: Set deletedAt and deletedBy; audit
    Page->>Service: Later list({ onlyDeleted: true })
    Service-->>Page: Return soft-deleted row
```

Completion goes directly to `completed` in `workOrdersApi.complete` in [lib/api/index.ts](../../lib/api/index.ts). The `awaiting_verification` status exists in `WorkOrder`, but a complete/verify workflow is not implemented here.

## (e) Submitting an ambulance check

`startCheck` in [app/ambulances/page.tsx](../../app/ambulances/page.tsx) calls `logRunsApi.start`, then navigates to the check URL. The service uses the active mock user, checks permissions, reuses an existing same-day run or creates a run and item snapshots, and audits it. `AmbulanceCheckPage` in [app/ambulances/[id]/check/[runId]/page.tsx](../../app/ambulances/%5Bid%5D/check/%5BrunId%5D/page.tsx) saves item changes with `updateItem`. It requires answers and failure notes, calculates the overall result, and calls `submit`. The service checks those rules again, locks the submitted run, and audits the result.

```mermaid
sequenceDiagram
    actor Staff
    participant List as startCheck
    participant Log as logRunsApi.start
    participant Store as log memory store
    participant Form as AmbulanceCheckPage
    participant Submit as logRunsApi.updateItem / submit
    Staff->>List: Start check for ambulance
    List->>Log: start(ambulanceId)
    Log->>Log: Check user and permission; find or create today's run
    Log->>Store: Save run and checklist item snapshots; audit
    Log-->>List: Return run ID
    List->>Form: Navigate to /ambulances/id/check/runId
    Staff->>Form: Answer items and add failure notes
    Form->>Submit: updateItem(runId, itemId, changes)
    Submit->>Store: Save permitted answer; audit
    Staff->>Form: Submit check
    Form->>Submit: submit(result, notes, signature)
    Submit->>Submit: Recheck all answers and required notes
    Submit->>Store: Mark Completed and locked; audit
    Submit-->>Form: Return completed run
    Form-->>Staff: Show saved-check message
```

The check form's default signature comes from a hard-coded `currentUser` object in the page; the service uses the actual active mock session. The form does not itself reconcile the ambulance readiness status or create a work order. See [09](./09-things-to-know.md).

## (f) Issuing a gas cylinder

`CylindersPage.confirmMovement` in [app/cylinders/page.tsx](../../app/cylinders/page.tsx) calls `cylinderLedgerApi.issue`. In mock mode, `issue` in [lib/api/modules.ts](../../lib/api/modules.ts) finds an eligible full cylinder, verifies movement permission, validates the destination, updates status/location, appends a cylinder event, and adds an audit entry. The UI refreshes its cylinder, snapshot, and ledger queries after success.

```mermaid
sequenceDiagram
    actor Staff
    participant Page as CylindersPage.confirmMovement
    participant Hook as useFeatureMutation
    participant Service as cylinderLedgerApi.issue
    participant Store as dataStore
    Staff->>Page: Choose Issue and destination
    Page->>Hook: mutateAsync(issue input)
    Hook->>Service: issue(input)
    Service->>Service: Find eligible cylinder and check role
    Service->>Service: Validate destination
    Service->>Store: Set in_use/location
    Service->>Store: Append CylinderEvent and audit entry
    Service-->>Page: Return cylinder and event
    Page->>Page: Invalidate cylinder and dashboard queries
    Page-->>Staff: Show success and refreshed ledger
```

The service selects an eligible cylinder when no ID is supplied. The UI and service must both be considered when changing issue behavior.

## (g) Switching language and theme

The header controls are in `AppShellLayout` in [components/app-shell.tsx](../../components/app-shell.tsx). They call `setLanguage` and `setDark` from [lib/api/hooks.ts](../../lib/api/hooks.ts). Those hooks update the document, browser preference storage, cookie, and in-memory cached value. `RootLayout` in [app/layout.tsx](../../app/layout.tsx) reads the cookies on the next server render. Translation lookup uses `createTranslator` in [lib/i18n.ts](../../lib/i18n.ts); theme variables live in [app/globals.css](../../app/globals.css).

```mermaid
sequenceDiagram
    actor User
    participant Shell as AppShellLayout
    participant Hook as useAppLanguage / useAppTheme
    participant Browser as document, localStorage, cookie
    participant Copy as lib/i18n.ts / globals.css
    User->>Shell: Select Arabic or theme button
    Shell->>Hook: setLanguage(ar) or setDark(false)
    Hook->>Browser: Update lang/dir or dark class/data-theme
    Hook->>Browser: Save preference and cookie
    Hook-->>Shell: Update cached preference
    Shell->>Copy: Translate labels or apply CSS variables
    Copy-->>User: Render translated RTL or selected theme
```

Language and theme preferences are persisted in the browser. Business records are not persisted by `createMemoryStore`.

## (h) A hidden button and a blocked service call

`AssetsPage` in [app/assets/page.tsx](../../app/assets/page.tsx) renders the Add Asset button only when `canManage` is true. It calls `assetsApi.create` on save. That service is created by `createMockService` in [lib/api/index.ts](../../lib/api/index.ts), which calls `ensurePermission` and rejects create when the current user lacks `assets.manage`. The page check improves the interface; the service check blocks a direct call too.

```mermaid
sequenceDiagram
    actor User
    participant UI as AssetsPage
    participant Permission as can(role, assets.manage)
    participant Service as assetsApi.create
    participant Guard as ensurePermission
    User->>UI: Open asset register
    UI->>Permission: Check role for assets.manage
    alt Permission granted
        Permission-->>UI: true
        UI-->>User: Render Add Asset button
        User->>UI: Submit new asset
        UI->>Service: create(input)
        Service->>Guard: Check session role again
        Guard-->>Service: Allowed
    else Permission missing
        Permission-->>UI: false
        UI-->>User: Do not render Add Asset button
        User->>Service: Attempt direct create call
        Service->>Guard: Check session role
        Guard-->>User: Reject with permission error
    end
```

This is mock/client-side authorization, not a substitute for Laravel authorization. The current HTTP authentication adapter is not implemented.
