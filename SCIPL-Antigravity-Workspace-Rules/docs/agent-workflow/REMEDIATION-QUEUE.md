# Bounded Milestone Queue (Full-Stack Delivery)

**Current Authorised Scope:** **M0 + M1** (combined bounded development cycle; stop at combined M0/M1 Technical Lead review gate). Do not start M2 without explicit authorization.

## Active Milestones

- **M0 — Authentication, API integration and Super Admin foundation (AUTHORISED):**
  - Align central Axios API client (`src/core/api/client.ts`) with backend `ApiResponse<T>`, `PagedResult<T>`, and `BaseQueryParameters`.
  - Connect real backend auth endpoints (`/api/Auth/send-otp`, `/api/Auth/verify-otp`, `/api/Auth/refresh-token`, `/api/Auth/revoke-token`, `/api/Auth/me`, `/api/Auth/permissions`).
  - Enforce `SUPER_ADMIN` role and effective screen permissions for protected Masters navigation, screen entry, deep links, and actions.
- **M1 — Division, Department and Municipal Corporation Masters (AUTHORISED):**
  - Establish searchable, grouped Masters navigation hub inside existing app navigation (Organisation Masters active; unimplemented groups/modules not exposed as functional screens).
  - Build reusable master-management UI patterns (list, search, Active/Inactive/All filter, sort, pagination, create/edit forms/sheets, deactivate/delete confirmation) in English and Marathi.
  - Implement Division Master (`/api/Divisions`), Department Master (`/api/Departments`), and Municipal Corporation Master (`/api/MunicipalCorporations` with real Division parent lookup).

## Future Milestones (NOT AUTHORISED — Pending M0/M1 Review)

- **M2 — Roles, Screens and Role-Screen Permissions**
- **M3 — Task catalogues** (`WorkItemTypes`, `WorkPriorities`, `WorkSeverities`, `WorkStatuses`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`)
- **M4 — Users and access management**
- **M5 — Team member roles and team permissions**
- **M6 — Teams, team membership and projects**
- **M7 — Remaining system administration**

## Historical Unresolved Findings & Release Gates (Preserved)

- **Backend Security Hardening (External Dependency):** `DivisionsController`, `DepartmentsController`, and `MunicipalCorporationsController` currently use `[Authorize]` without explicit `[Authorize(Roles = "SUPER_ADMIN")]` / screen-permission enforcement in `DirectorDashboard-BackEnd`. Live privileged operations remain blocked/gated on backend hardening.
- **Physical Device & Platform Gates:** Physical Android biometric/haptic/audible voice verification and iOS Xcode build/device checks (Windows host) remain mandatory release gates.
- **Dependency Advisory:** `zod <4.6.6` high advisory (major-only upgrade `zod@4.6.7` deferred).
- **Historical Phases:** Phases 1, 2, 2A, 3 (prep), 4A–4D, 5, and 6 (i18n/Home baseline) are preserved as historical baseline in `STATUS.md` and `TECHNICAL-LEAD-HANDOVER.md`.
