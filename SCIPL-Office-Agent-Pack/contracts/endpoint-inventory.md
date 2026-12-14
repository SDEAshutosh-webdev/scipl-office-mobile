# Endpoint Inventory (`DirectorDashboard-BackEnd`, rev `de0121a`)

## M0 — Authentication & Permissions (Aligned in Frontend)

| Method | Route | Controller | Request / Response DTO | Notes |
|---|---|---|---|---|
| `POST` | `/api/Auth/send-otp` | `AuthController` | `SendOtpRequestDto` (`mobileNo`) -> `ApiResponse<SendOtpResponseDto>` | `[AllowAnonymous]` |
| `POST` | `/api/Auth/verify-otp` | `AuthController` | `VerifyOtpRequestDto` (`mobileNo`, `otp`, `deviceUuid?`, `appVersion?`) -> `ApiResponse<LoginResponseDto>` | `[AllowAnonymous]` |
| `POST` | `/api/Auth/refresh-token` | `AuthController` | `RefreshTokenRequestDto` (`refreshToken`) -> `ApiResponse<LoginResponseDto>` | `[AllowAnonymous]` |
| `POST` | `/api/Auth/revoke-token` | `AuthController` | `RevokeTokenRequestDto` (`refreshToken`) -> `ApiResponse` | `[AllowAnonymous]` |
| `GET` | `/api/Auth/me` | `AuthController` | `ApiResponse<UserSummaryDto>` | `[Authorize]` |
| `GET` | `/api/Auth/permissions` | `AuthController` | `ApiResponse<List<ScreenPermissionDto>>` | `[Authorize]` |

## M1 — Organisation Masters (Aligned in Frontend; Backend Role Hardening Pending)

| Method | Route | Controller | DTOs | Notes |
|---|---|---|---|---|
| `GET` | `/api/Divisions` | `DivisionsController` | `BaseQueryParameters` -> `ApiResponse<PagedResult<DivisionDto>>` | `[Authorize]` (`SUPER_ADMIN` hardening pending) |
| `GET` | `/api/Divisions/{id}` | `DivisionsController` | `ApiResponse<DivisionDto>` | |
| `POST` | `/api/Divisions` | `DivisionsController` | `CreateDivisionDto` -> `ApiResponse<DivisionDto>` | Unique `Code` |
| `PUT` | `/api/Divisions/{id}` | `DivisionsController` | `UpdateDivisionDto` -> `ApiResponse<DivisionDto>` | Supports `isActive` toggle |
| `DELETE` | `/api/Divisions/{id}` | `DivisionsController` | `ApiResponse<object>` | Soft/dependency delete |
| `GET` | `/api/Departments` | `DepartmentsController` | `BaseQueryParameters` -> `ApiResponse<PagedResult<DepartmentDto>>` | Independent master (no division FK) |
| `GET` | `/api/Departments/{id}` | `DepartmentsController` | `ApiResponse<DepartmentDto>` | |
| `POST` | `/api/Departments` | `DepartmentsController` | `CreateDepartmentDto` -> `ApiResponse<DepartmentDto>` | Unique `Code` |
| `PUT` | `/api/Departments/{id}` | `DepartmentsController` | `UpdateDepartmentDto` -> `ApiResponse<DepartmentDto>` | |
| `DELETE` | `/api/Departments/{id}` | `DepartmentsController` | `ApiResponse<object>` | |
| `GET` | `/api/MunicipalCorporations` | `MunicipalCorporationsController` | `MunicipalCorporationQueryParams` (`divisionId?`) -> `ApiResponse<PagedResult<MunicipalCorporationDto>>` | |
| `GET` | `/api/MunicipalCorporations/{id}` | `MunicipalCorporationsController` | `ApiResponse<MunicipalCorporationDto>` | |
| `POST` | `/api/MunicipalCorporations` | `MunicipalCorporationsController` | `CreateMunicipalCorporationDto` -> `ApiResponse<MunicipalCorporationDto>` | Unique `ShortCode`, FK `DivisionId` |
| `PUT` | `/api/MunicipalCorporations/{id}` | `MunicipalCorporationsController` | `UpdateMunicipalCorporationDto` -> `ApiResponse<MunicipalCorporationDto>` | |
| `DELETE` | `/api/MunicipalCorporations/{id}` | `MunicipalCorporationsController` | `ApiResponse<object>` | |

## M2–M7 — Additional Backend Controllers (Frontend Alignment Pending)

- **M2 (RBAC):** `RolesController` (`/api/Roles`), `ScreensController` (`/api/Screens`), `RoleScreenPermissionsController` (`/api/RoleScreenPermissions`).
- **M3 (Task Catalogues):** `WorkItemTypesController`, `WorkPrioritiesController`, `WorkSeveritiesController`, `WorkStatusesController`, `WorkDependencyTypesController`, `WorkHistoryChangeTypesController`.
- **M4 (Users):** `UsersController` (`/api/Users`).
- **M5 (Team RBAC):** `TeamMemberRolesController` (`/api/TeamMemberRoles`), `TaskRbacController` (`/api/task-rbac`).
- **M6 (Teams & Projects):** `TeamsController` (`/api/Teams`), `WorkProjectsController` (`/api/WorkProjects`), `WorkItemsController` (`/api/WorkItems`).
