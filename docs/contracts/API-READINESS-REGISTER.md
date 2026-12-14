# SCIPL Office — API Readiness & Integration Inventory

**Updated:** 2026-12-14  
**Authority:** `DirectorDashboard-BackEnd` (`de0121a`) & `DirectorDashboard-Database` (`fabd638`)

## M0 & M1 Integrated Contracts (Active)

| Domain | Backend Endpoints | Frontend Consumer | DTOs / Envelope | Integration Status | Notes |
|---|---|---|---|---|---|
| **Auth & Session (M0)** | `POST /api/Auth/send-otp`, `POST /api/Auth/verify-otp`, `POST /api/Auth/refresh-token`, `POST /api/Auth/revoke-token`, `GET /api/Auth/me`, `GET /api/Auth/permissions` | `auth.repository.ts`, `useAuth.ts`, `LoginScreen.tsx`, `session.service.ts` | `ApiResponse<T>`, `SendOtpRequestDto`, `VerifyOtpRequestDto`, `LoginResponseDto`, `UserSummaryDto`, `ScreenPermissionDto[]` | `ALIGNED (Live Backend BLOCKED)` | Dev mock login isolated in `devMockLogin.dev.ts`; never grants real Super Admin writes |
| **Division Master (M1)** | `GET /api/Divisions`, `GET /api/Divisions/{id}`, `POST /api/Divisions`, `PUT /api/Divisions/{id}`, `DELETE /api/Divisions/{id}` | `masters.repository.ts`, `useMasters.ts`, `DivisionMasterScreen.tsx` | `ApiResponse<PagedResult<DivisionDto>>`, `CreateDivisionDto`, `UpdateDivisionDto` | `ALIGNED (Live Backend BLOCKED)` | Backend `[Authorize(Roles = "SUPER_ADMIN")]` hardening pending |
| **Department Master (M1)** | `GET /api/Departments`, `GET /api/Departments/{id}`, `POST /api/Departments`, `PUT /api/Departments/{id}`, `DELETE /api/Departments/{id}` | `masters.repository.ts`, `useMasters.ts`, `DepartmentMasterScreen.tsx` | `ApiResponse<PagedResult<DepartmentDto>>`, `CreateDepartmentDto`, `UpdateDepartmentDto` | `ALIGNED (Live Backend BLOCKED)` | Independent master; no division dependency |
| **Municipal Corporation Master (M1)** | `GET /api/MunicipalCorporations`, `GET /api/MunicipalCorporations/{id}`, `POST /api/MunicipalCorporations`, `PUT /api/MunicipalCorporations/{id}`, `DELETE /api/MunicipalCorporations/{id}` | `masters.repository.ts`, `useMasters.ts`, `MunicipalCorporationMasterScreen.tsx` | `ApiResponse<PagedResult<MunicipalCorporationDto>>`, `MunicipalCorporationQueryParams`, `CreateMunicipalCorporationDto`, `UpdateMunicipalCorporationDto` | `ALIGNED (Live Backend BLOCKED)` | Uses real `GET /api/Divisions` for parent selection & filtering |

## Other Existing Frontend Domains (Pending Milestone Alignment)

| Domain | Frontend Consumer | Status |
|---|---|---|
| **Dashboard / Finance / Analytics** | `dashboard.repository.ts`, `finance.repository.ts`, `analytics.repository.ts` | Pending backend alignment |
| **Tasks / Teams / Projects / Attendance** | `task.repository.ts`, `team.repository.ts`, `project.repository.ts`, `attendance.repository.ts` | Pending M3–M6 backend alignment |
| **RBAC / Users / Roles / Screens** | `admin.repository.ts` | Planned in M2 & M4 |
