# Backend Architecture (`DirectorDashboard-BackEnd`, rev `de0121a`)

## Solution Structure

- `TaskApp.Core`: Domain entities (`Division`, `Department`, `MunicipalCorporation`, `Role`, `Screen`, `RoleScreenPermission`, `User`, `Team`, `WorkItem`, etc.), external read-only entities (`ExternalDepartment`, etc.), `IBaseEntity`, custom exceptions (`BadRequestException`, `NotFoundException`, `ValidationException`), `IRepository<TEntity, TKey>`, `IUnitOfWork`.
- `TaskApp.Application`: `BaseCommonCrudService<TEntity, TDto, TCreateDto, TUpdateDto, TQueryParams, TKey>`, `AuthService` (partial: `Login`, `Permissions`, `Tokens`), Masters services (`DivisionService`, `DepartmentService`, `MunicipalCorporationService`), RBAC & Task services, AutoMapper profiles, `ApiResponse<T>`, `PagedResult<T>`, `BaseQueryParameters`.
- `TaskApp.Infrastructure`: `ApplicationDbContext` (`TaskAppDb`), external read-only `ScplApplicationDbContext` (`payroll_db`) and `SsplApplicationDbContext` (`sspl_16102026`), JWT token generator, OTP / WhatsApp notification services.
- `TaskApp.Api`: Thin controllers (`[Route("api/[controller]")]`) using `CrudControllerExtensions`, JWT Bearer authentication, `GlobalExceptionHandlingMiddleware`, Swagger/OpenAPI.
- `TaskApp.Worker`: Background worker host.

## Wire Envelope & Serialization

- ASP.NET Core `System.Text.Json` serializes DTOs using **camelCase**:
  - `ApiResponse<T>`: `{ success, statusCode, message, data, errors, timestamp }`
  - `PagedResult<T>`: `{ items, totalCount, pageNumber, pageSize, totalPages, hasPreviousPage, hasNextPage }`
  - `BaseQueryParameters`: `pageNumber`, `pageSize` (max 100, default 10), `searchTerm`, `sortBy`, `sortDescending`, `isActive` (C# default `true`; send `isActive=''` for all records).

## Security & Open Dependencies

- `AuthController` exposes `/api/Auth/send-otp`, `/api/Auth/verify-otp`, `/api/Auth/refresh-token`, `/api/Auth/revoke-token`, `/api/Auth/me`, and `/api/Auth/permissions`.
- **Pending Hardening (`M1-F03`):** `DivisionsController`, `DepartmentsController`, and `MunicipalCorporationsController` currently use `[Authorize]` without `[Authorize(Roles = "SUPER_ADMIN")]` or screen-permission enforcement. Frontend Super Admin guards are active, and live privileged integration remains gated on backend hardening.
