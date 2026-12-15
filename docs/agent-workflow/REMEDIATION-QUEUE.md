# Bounded Milestone Queue (Full-Stack Delivery)

**Current Authorised Scope:** **M9 — Task Execution & Workflow Lifecycle — IMPLEMENTED — Pending Technical Lead Acceptance**. M0–M8, Stabilisation, UX V3.2, and M7 completed; **M4 (Admin User Management) permanently removed from scope**.

## Completed / Submitted Milestones

- **M0 & M1:** Confirmed complete by Product Owner (2026-12-14).
- **M2 — Roles, Screens and Role-Screen Permissions + Gate A Corrections:** Implemented (`RoleMasterScreen`, `ScreenMasterScreen`, `RoleScreenPermissionsScreen`, execution-time auth guard, dirty-edit preservation, changed-row submission, Zod runtime validation).
- **Gate A0 — Live API Session Persistence & Cold-Start Startup:** Implemented (`StartupRecoveryScreen`, `RootNavigator` startup/recovery routing, controlled `restoreSession` + `refreshAccessToken` rotation, 14 regression tests).
- **M3 — Task Configuration Masters:** Implemented (`WorkStatuses`, `WorkItemTypes`, `WorkPriorities`, `WorkSeverities`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`, Masters Hub activation, EN/MR parity, operational catalog query invalidation).

- **M5 — Team Roles & Permissions:** Accepted for continued development (`TeamMemberRoleMasterScreen`, `TeamRolePermissionsScreen`).
- **M6 — Teams, Members & Projects Integration (Pending Acceptance):** `TeamListScreen`, `TeamDetailScreen`, `TeamFormSheet`, `TeamRosterSection`, `TeamMemberAssignSheet`, `TeamMemberRoleSheet`, `AssignableUserPickerSheet`, `ProjectListScreen`, `ProjectDetailScreen`, `ProjectFormSheet`, `ProjectStatusSheet`, account-scoped query keys, EN/MR parity, 12 new M6 unit/component tests (`35/35` suites, `233/233` tests PASS).

## Scope Decision & Future Milestones

- **M4 — Users and Access Management (REMOVED FROM SCOPE):** Product Owner confirmed employee information is read-only and sourced from the existing Payroll integration.
- **M9 — Task Execution & Workflow Lifecycle (Pending Acceptance):** Integrated live M9 Swagger contracts (`workItemWorkflow.ts`, `workItems.repository.ts`, `useWorkItems.ts`, `taskActionResolver.ts`, `useTaskQuickActionsController.ts`, `WorkItemProgressSheet.tsx`, `WorkItemWorkflowSheet.tsx`, fail-closed `AssignableUserPickerSheet.tsx`, `TaskListScreen.tsx`, `TaskDetailScreen.tsx`, EN/MR parity, **45/45** Jest suites / **292/292** tests PASS). Blocked backend transitions (`Hold`, `Resume`, `Cancel`, status-preserving `Reassign`) remain gated off.

## Outstanding Backend RBAC Security & Lifecycle Defects (Reported Separately)

1. **`DashboardController.cs` (Line 18):** `private int CurrentUserId => int.TryParse(currentUser.UserId, out var id) ? id : 1;` falls back to user ID `1` instead of fail-closed `currentUser.GetRequiredUserId()`.
2. **`TeamMemberRolesController.cs` (Line 18):** Uses class-level `[Authorize]` without `[Authorize(Policy = AuthPolicies.AdminOrSuperAdmin)]` or `SuperAdminOnly` on `POST`/`PUT`/`DELETE`, permitting any authenticated user at the backend endpoint level.
3. **`TaskRbacService.Evaluation.cs` (Lines 45–55):** `GetEffectivePermissionsAsync` filters `TeamMember` by `m.IsActive && !m.MarkedForDeletion` without filtering out inactive or deleted `TeamMemberRole` records (`m.MemberRole.IsActive && !m.MemberRole.MarkedForDeletion`), allowing deactivated team roles to continue granting effective task permissions.
4. **`TeamsController.cs` (Lines 20, 38–39):** Uses class-level `[Authorize]` without role/resource authorization on `POST`/`PUT`/`DELETE` or member mutations, and `GetCurrentUserId()` falls back to user ID `1` (`int.TryParse(_currentUserService.UserId, out var id) ? id : 1`).
5. **`WorkProjectsController.cs` (Line 19):** Uses class-level `[Authorize]` without role/resource authorization on `POST`/`PUT`/`DELETE` mutations.
6. **`TeamService.cs` & `TeamMappingProfile.cs`:** `UpdateTeamDto.Status` (`ACTIVE`/`ARCHIVED`) is not mapped to `Team.IsActive` in `BeforeUpdateAsync` or `TeamMappingProfile`, so `PUT /api/Teams/{id}` does not persist archive/activate status changes.
7. **`WorkItemsController` (`GET /api/WorkItems`, `POST /api/WorkItems`, `POST /api/WorkItems/{id}/dependencies`):** Server-side `SortBy` ordering, `Idempotency-Key` support, and full transitive dependency cycle validation require backend verification; affected frontend sorting options are disabled until verified.
8. **`WorkItemsController` & `WorkItemService` (Identity Fallback & Resource Authorization):** `GetCurrentUserId` fallback to user ID `1` on missing/invalid claims and missing resource-level authorization checks on `WorkItems` endpoints (`GET`/`PUT`/`DELETE`/`assign-lead`/`start`/checklists/dependencies/comments) remain outstanding backend security defects.

## Historical Unresolved Findings & Release Gates (Preserved)

- **Backend Security Hardening (`3b5714e`):** Verified `18/18` `SecurityAndAuthorizationTests` & `OrganizationMastersReadinessTests` PASS on `DirectorDashboard-BackEnd` `feature/v1` (`AdminOrSuperAdmin` on Masters, `SuperAdminOnly` on RBAC, fail-closed `GetRequiredUserId()`). Live HTTP E2E against a running SQL-backed server awaits `API_BASE_URL`.
- **Physical Device & Platform Gates:** Physical Android biometric/haptic/audible voice verification and iOS Xcode build/device checks (Windows host) remain mandatory release gates.
- **Dependency Advisory:** `zod <4.6.6` high advisory (major-only upgrade `zod@4.6.7` deferred).
- **Historical Phases:** Phases 1, 2, 2A, 3 (prep), 4A–4D, 5, and 6 (i18n/Home baseline) are preserved as historical baseline in `STATUS.md` and `TECHNICAL-LEAD-HANDOVER.md`.
