# Bounded Milestone Queue (Full-Stack Delivery)

**Current Authorised Scope:** **M7 — System Configuration & Dynamic Adaptive Navigation Dock — IMPLEMENTED — Pending Technical Lead Acceptance**. M0–M3, Development Stabilisation, M5, M6 & UX V3.2 accepted; **M4 (Admin User Management) permanently removed from scope** by Product Owner (employee info is read-only from Payroll).

## Completed / Submitted Milestones

- **M0 & M1:** Confirmed complete by Product Owner (2026-12-14).
- **M2 — Roles, Screens and Role-Screen Permissions + Gate A Corrections:** Implemented (`RoleMasterScreen`, `ScreenMasterScreen`, `RoleScreenPermissionsScreen`, execution-time auth guard, dirty-edit preservation, changed-row submission, Zod runtime validation).
- **Gate A0 — Live API Session Persistence & Cold-Start Startup:** Implemented (`StartupRecoveryScreen`, `RootNavigator` startup/recovery routing, controlled `restoreSession` + `refreshAccessToken` rotation, 14 regression tests).
- **M3 — Task Configuration Masters:** Implemented (`WorkStatuses`, `WorkItemTypes`, `WorkPriorities`, `WorkSeverities`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`, Masters Hub activation, EN/MR parity, operational catalog query invalidation).

- **M5 — Team Roles & Permissions:** Accepted for continued development (`TeamMemberRoleMasterScreen`, `TeamRolePermissionsScreen`).
- **M6 — Teams, Members & Projects Integration (Pending Acceptance):** `TeamListScreen`, `TeamDetailScreen`, `TeamFormSheet`, `TeamRosterSection`, `TeamMemberAssignSheet`, `TeamMemberRoleSheet`, `AssignableUserPickerSheet`, `ProjectListScreen`, `ProjectDetailScreen`, `ProjectFormSheet`, `ProjectStatusSheet`, account-scoped query keys, EN/MR parity, 12 new M6 unit/component tests (`35/35` suites, `233/233` tests PASS).

## Scope Decision & Future Milestones

- **M4 — Users and Access Management (REMOVED FROM SCOPE):** Product Owner confirmed employee information is read-only and sourced from the existing Payroll integration.
- **M7 — System Configuration & Dynamic Adaptive Navigation Dock (Pending Acceptance):** Backend-driven `ScreenPermissionDto` navigation (`navigationRegistry.ts`, `routeCapabilities.ts`, `useAuthorizedNavigation.ts`), centralized scroll-aware auto-collapsible mobile dock (`dockVisibility.ts`, `AdaptiveDockBar.tsx`, `dockItemButton.tsx`, `dockOverflowSheet.tsx`), adaptive desktop sidebar (`DesktopSidebar.tsx`, `sidebarNavItem.tsx`), account+company scoped preferences (`preferences.service.ts`, `NavigationPreferencesSection.tsx`), `TeamsTab`/`ProjectsTab`/`MastersTab` navigators, EN/MR parity, and 9 new M7 unit/component regression tests (`m7-dynamic-adaptive-dock.test.tsx`). No remaining undocumented System Configuration endpoints in `API-READINESS-REGISTER.md` (operational `WorkItems/catalogs` deferred to Task Management).

## Outstanding Backend RBAC Security & Lifecycle Defects (Reported Separately)

1. **`DashboardController.cs` (Line 18):** `private int CurrentUserId => int.TryParse(currentUser.UserId, out var id) ? id : 1;` falls back to user ID `1` instead of fail-closed `currentUser.GetRequiredUserId()`.
2. **`TeamMemberRolesController.cs` (Line 18):** Uses class-level `[Authorize]` without `[Authorize(Policy = AuthPolicies.AdminOrSuperAdmin)]` or `SuperAdminOnly` on `POST`/`PUT`/`DELETE`, permitting any authenticated user at the backend endpoint level.
3. **`TaskRbacService.Evaluation.cs` (Lines 45–55):** `GetEffectivePermissionsAsync` filters `TeamMember` by `m.IsActive && !m.MarkedForDeletion` without filtering out inactive or deleted `TeamMemberRole` records (`m.MemberRole.IsActive && !m.MemberRole.MarkedForDeletion`), allowing deactivated team roles to continue granting effective task permissions.
4. **`TeamsController.cs` (Lines 20, 38–39):** Uses class-level `[Authorize]` without role/resource authorization on `POST`/`PUT`/`DELETE` or member mutations, and `GetCurrentUserId()` falls back to user ID `1` (`int.TryParse(_currentUserService.UserId, out var id) ? id : 1`).
5. **`WorkProjectsController.cs` (Line 19):** Uses class-level `[Authorize]` without role/resource authorization on `POST`/`PUT`/`DELETE` mutations.
6. **`TeamService.cs` & `TeamMappingProfile.cs`:** `UpdateTeamDto.Status` (`ACTIVE`/`ARCHIVED`) is not mapped to `Team.IsActive` in `BeforeUpdateAsync` or `TeamMappingProfile`, so `PUT /api/Teams/{id}` does not persist archive/activate status changes.

## Historical Unresolved Findings & Release Gates (Preserved)

- **Backend Security Hardening (`3b5714e`):** Verified `18/18` `SecurityAndAuthorizationTests` & `OrganizationMastersReadinessTests` PASS on `DirectorDashboard-BackEnd` `feature/v1` (`AdminOrSuperAdmin` on Masters, `SuperAdminOnly` on RBAC, fail-closed `GetRequiredUserId()`). Live HTTP E2E against a running SQL-backed server awaits `API_BASE_URL`.
- **Physical Device & Platform Gates:** Physical Android biometric/haptic/audible voice verification and iOS Xcode build/device checks (Windows host) remain mandatory release gates.
- **Dependency Advisory:** `zod <4.6.6` high advisory (major-only upgrade `zod@4.6.7` deferred).
- **Historical Phases:** Phases 1, 2, 2A, 3 (prep), 4A–4D, 5, and 6 (i18n/Home baseline) are preserved as historical baseline in `STATUS.md` and `TECHNICAL-LEAD-HANDOVER.md`.
