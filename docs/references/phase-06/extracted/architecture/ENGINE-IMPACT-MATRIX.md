# Engine Impact Matrix (18 Affected Areas)

| # | Engine / Area | Classification | Rationale & Action |
|---|---|---|---|
| 1 | Authentication & Session Restoration | **ADAPT** | Remove `WorkspaceSelectScreen` gate; unify mock, real, and biometric restoration into one post-restore lifecycle (fixes **P5-F02**). |
| 2 | Secure Storage & Biometrics | **KEEP** | Keychain/Keystore adapter and `BiometricPrompt`/`LocalAuthentication` remain unchanged; replace `ACTIVE_WORKSPACE_ID` key with `ACTIVE_ORG_ID`. |
| 3 | App Lock | **KEEP** | `lockInstanceId` and privacy shield (`FLAG_SECURE` / iOS shield) are org/account-scoped, unaffected by filters. |
| 4 | Roles & Authorisation | **REPLACE** | Replace flat `workspaces[].capabilities` with `ScopedRoleAssignment[]` + `can(cap, scopeType, scopeId)` helper. |
| 5 | Navigation & Route Guards | **ADAPT** | Remove mandatory `WorkspaceSelect` route; keep capability-based route guards and deep-link validation. |
| 6 | Dashboard & KPIs | **ADAPT** | Single unified `/dashboard/home` with contextual filter params (`divisionId`, `teamId`, `projectId`, `period`). |
| 7 | Task Management | **ADAPT** | Replace `workspaceGeneration` check on filter change with `sessionGeneration` + `permissionGeneration`; pass scope context on mutations. |
| 8 | Employees, Divisions, Teams & Projects | **ADAPT** | Query keys use `organisationId` + normalized filters; no workspace-switching reset. |
| 9 | Attendance | **KEEP** | Already employee/date-range scoped; adapt query key prefix from `workspace` to `org`. |
| 10 | TanStack Query Caching | **ADAPT** | Change `queryKeys.all(workspaceId)` to `queryKeys.org(organisationId, accountId)`; keep cancellation on logout/account switch. |
| 11 | Voice & Attachments | **ADAPT** | Keep native engines; fix **P5-F01** fail-closed durable URI check before `cleanupAbandonedFiles()`. |
| 12 | SQLite & Local Drafts | **ADAPT** | Non-destructive migration: retain `workspace_id` column populated with `organisationId`, add optional `scope_type`/`scope_id`. |
| 13 | Offline Outbox | **ADAPT** | Fix **P5-F03**: count eligible `Failed` items in `pendingCount`, schedule retry timers on recovery/reconnect, fence by `sessionGeneration`. |
| 14 | Notification Registration & Deep Links | **ADAPT** | Validate deep-link target against `organisationId` and scoped capabilities before navigation. |
| 15 | Realtime Subscriptions | **ADAPT** | Connect SignalR to `org:{organisationId}` + `user:{employeeId}` groups instead of `workspace:{workspaceId}`. |
| 16 | API Transport & Repositories | **ADAPT** | Replace `x-workspace-id` header with `x-organisation-id` (pending Phase 6A contract). |
| 17 | Development Mocks | **ADAPT** | Update `mockFixtures.ts` and `mockTransport.ts` to return unified org + multi-role/multi-scope user profile. |
| 18 | Automated Tests | **ADAPT** | Update existing 184 tests for unified org model + add 13 mandatory regression scenarios. |
