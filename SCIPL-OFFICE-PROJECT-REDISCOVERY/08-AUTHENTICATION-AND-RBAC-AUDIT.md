# 08 — Authentication and RBAC Audit

## 1. Unified Employee Session & Identity Separation

- **Contract (`src/contracts/unifiedProfile.ts`):** `unifiedUserProfileSchema` (Zod) enforces separate `accountId`, `employeeId`, `organisationId`, `roleAssignments: ScopedRoleAssignment[]`, `memberships: OrganisationalMemberships`, `effectiveCapabilities: string[]`, and `permissionVersion`.
- **Single Account / Employee Session (`src/engines/session/session.service.ts`):**
  - `activateSession` rejects `mock_` tokens (`isSyntheticMockToken`), validates profile via `validateUnifiedUserProfile`, invalidates prior session (`invalidateSessionImmediate`), persists tokens and session metadata separately in `secureStorage`, enrolls biometric gate, and sets `apiClient` token & `x-organisation-id`.
  - `restoreSession` reads tokens + session data, validates against `GET /me` (`accountId`, `employeeId`, `organisationId` mismatch fails closed).
  - `replaceProfile` bumps `permissionGeneration` and clears TanStack Query cache (`queryClient.removeQueries()`) when any capability or scoped assignment is revoked.

## 2. Multiple Memberships & Effective Permission Union

- **Memberships:** `OrganisationalMemberships` supports `divisionIds: string[]`, `teamIds: string[]`, and `projectIds: string[]` simultaneously.
- **Authorization (`src/core/auth/authorization.ts`):**
  - `hasAnyCapability(assignments, capability, organisationId)` computes the union across all `roleAssignments` for UI visibility (`canSee`).
  - `canAccessResource(assignments, capability, context)` (`canAccess`) enforces exact `organisationId` match and `scopeType` / `scopeId` match (with `organisation`-scoped assignments covering child scopes), never flattening division/team/project permissions into global access.

## 3. Legacy Workspace-Selection Audit

- **Runtime:** **No workspace selection or role switching UI exists.** `WorkspaceSelect` route, `onSwitchWorkspace` button, and `x-workspace-id` HTTP headers were removed.
- **Historical Metadata Remaining:**
  - `src/core/storage/secureStorage.ts:8-9`: `KEYS.WORKSPACES` and `KEYS.ACTIVE_WORKSPACE_ID` remain in the key map for legacy cleanup.
  - `src/engines/offline/offline.migrations.ts`: SQLite v5 retains `workspace_id` alongside `organisation_id` + `is_legacy` for non-destructive quarantine of pre-v6 drafts.
  - `src/engines/realtime/realtime.service.ts:16,25`: `IRealtimeTransportProvider.connect` parameter is still named `workspaceId` (receives `organisationId` from `RootNavigator.tsx:27`).

## 4. Protected Navigation & Adaptive Dock Pill

- **Adaptive Dock (`src/navigation/AdaptiveDockBar.tsx`, `navigationRegistry.ts`):**
  - Computes union of authorised destinations (`HomeTab`, `TasksTab`, `AttendanceTab`, `PeopleTab`, `AlertsTab`, `CompareTab`, `TrendsTab`, `ProfileTab`), caps primary slots at `MAX_PRIMARY_DOCK_SLOTS = 5` with a `More` overflow sheet, and navigates to `safeFallbackRoute` if the active tab's capability is revoked.
- **Route Guard (`src/navigation/RouteGuard.tsx`):** Independent route-level capability check (`canAccessRoute`) that fails closed for unknown routes.

## 5. Critical Defect Found in `devMockLogin.dev.ts`

- `src/features/auth/devMockLogin.dev.ts:37-80` grants **singular** capability strings (`task.view`, `task.create`, `task.assign`, `division.view`, `employee.view`, `analytics.view`) while `navigationRegistry.ts` and `HomeScreen.tsx` check **plural** strings (`tasks.view`, `tasks.assign`, `divisions.view`, `employees.view`, `analytics.compare`, `analytics.trends`, `finance.view`).
- Consequently, even in `__DEV__` with `ENABLE_DEV_MOCK_LOGIN=true`, the dev MD user is denied `TasksTab`, `PeopleTab`, `CompareTab`, `TrendsTab`, and `DivisionDetail`.
