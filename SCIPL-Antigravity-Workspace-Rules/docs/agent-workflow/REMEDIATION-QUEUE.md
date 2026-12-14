# Bounded Milestone Queue (Full-Stack Delivery)

**Current Authorised Scope:** **Single API Configuration Audit & Auth Closure (`SCIPL-OFFICE-AUTH-VERIFIED`) — IMPLEMENTED — Pending Review**. M3 Task Configuration Masters implemented (functional acceptance pending); M0/M1 confirmed complete; M2 accepted as development checkpoint. **M4 is PAUSED** pending Technical Lead acceptance.

## Completed / Submitted Milestones

- **M0 & M1:** Confirmed complete by Product Owner (2026-12-14).
- **M2 — Roles, Screens and Role-Screen Permissions + Gate A Corrections:** Implemented (`RoleMasterScreen`, `ScreenMasterScreen`, `RoleScreenPermissionsScreen`, execution-time auth guard, dirty-edit preservation, changed-row submission, Zod runtime validation).
- **Gate A0 — Live API Session Persistence & Cold-Start Startup:** Implemented (`StartupRecoveryScreen`, `RootNavigator` startup/recovery routing, controlled `restoreSession` + `refreshAccessToken` rotation, 14 regression tests).
- **M3 — Task Configuration Masters:** Implemented (`WorkStatuses`, `WorkItemTypes`, `WorkPriorities`, `WorkSeverities`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`, Masters Hub activation, EN/MR parity, operational catalog query invalidation).

## Future Milestones (NOT AUTHORISED — Pending M3 Review)

- **M2 — Roles, Screens and Role-Screen Permissions**
- **M3 — Task catalogues** (`WorkItemTypes`, `WorkPriorities`, `WorkSeverities`, `WorkStatuses`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`)
- **M4 — Users and access management**
- **M5 — Team member roles and team permissions**
- **M6 — Teams, team membership and projects**
- **M7 — Remaining system administration**

## Historical Unresolved Findings & Release Gates (Preserved)

- **Backend Security Hardening (`3b5714e`):** Verified `18/18` `SecurityAndAuthorizationTests` & `OrganizationMastersReadinessTests` PASS on `DirectorDashboard-BackEnd` `feature/v1` (`AdminOrSuperAdmin` on Masters, `SuperAdminOnly` on RBAC, fail-closed `GetRequiredUserId()`). Live HTTP E2E against a running SQL-backed server awaits `API_BASE_URL`.
- **Physical Device & Platform Gates:** Physical Android biometric/haptic/audible voice verification and iOS Xcode build/device checks (Windows host) remain mandatory release gates.
- **Dependency Advisory:** `zod <4.6.6` high advisory (major-only upgrade `zod@4.6.7` deferred).
- **Historical Phases:** Phases 1, 2, 2A, 3 (prep), 4A–4D, 5, and 6 (i18n/Home baseline) are preserved as historical baseline in `STATUS.md` and `TECHNICAL-LEAD-HANDOVER.md`.
