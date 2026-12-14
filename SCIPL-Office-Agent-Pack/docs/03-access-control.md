# Access Control & Identity Model

## Implemented Backend Model (`DirectorDashboard-BackEnd`, rev `de0121a`)

- **Authentication:** `POST /api/Auth/send-otp` (`mobileNo`), `POST /api/Auth/verify-otp`, `POST /api/Auth/refresh-token`, `POST /api/Auth/revoke-token`, `GET /api/Auth/me` (`UserSummaryDto`), `GET /api/Auth/permissions` (`ScreenPermissionDto[]`).
- **Role & Screen Matrix:**
  - Corporate roles stored in `[dbo].[Roles]` (`RoleTier`, `RoleCode`, `RoleName`, `IsSystemRole`) assigned via `Users.PrimaryRoleId`.
  - Screen permissions stored in `[dbo].[RoleScreenPermissions]` (`CanView`, `CanCreate`, `CanEdit`, `CanDelete`, `CanExport`) joined to `[dbo].[Screens]`.
  - Task/Squad permissions stored in `[dbo].[TeamMemberRoles]` and `[dbo].[TeamRolePermissions]` (`TaskSubScreens`).
- **Frontend Guarding (M0/M1):** `RouteGuard.tsx` and `navigationRegistry.ts` enforce `isAuthorizedSuperAdmin` (`sessionSource === 'real'` + `SUPER_ADMIN` role + `masters.super_admin`). No mandatory workspace-switching screen exists.

## Open Findings Requiring Backend Confirmation

- **M1-F01 (Derived Administrative Capabilities):** `src/contracts/backendAuth.ts` currently derives `masters.*` create/edit/delete capabilities when `role === 'SUPER_ADMIN'`. Confirm whether this matches server policy; never treat frontend-derived strings as authoritative server grants.
- **M1-F02 (Organisation Identity Mapping):** `mapBackendUserToUnifiedProfile` currently maps `organisationId` from `user.activeCompanies?.[0] || user.sourceSystem || 'SCIPL'`. Confirm canonical account/company/organisation/scope mapping with the backend developer.
- **M1-F03 (Controller Hardening):** `DivisionsController`, `DepartmentsController`, and `MunicipalCorporationsController` currently use `[Authorize]` without `[Authorize(Roles = "SUPER_ADMIN")]` or screen-permission enforcement.
