# API Contracts (`DirectorDashboard-BackEnd`, rev `de0121a`)

Current API contracts are defined by `DirectorDashboard-BackEnd/src/Presentation/TaskApp.Api/Controllers/` and `DirectorDashboard-BackEnd/src/TaskApp.Application/DTOs/`.

- **Wire Format:** `ApiResponse<T>` and `PagedResult<T>` in camelCase JSON.
- **Pagination:** Page-based (`pageNumber`, `pageSize`, `totalCount`, `totalPages`, `hasPreviousPage`, `hasNextPage`). Do not fabricate cursor pagination for these endpoints.
- **Filtering:** `BaseQueryParameters` (`searchTerm`, `sortBy`, `sortDescending`, `isActive`). Note that `IsActive` defaults to `true` in C# when omitted; pass `isActive=''` to query all records.
- **Historical Archive:** The November 2026 `openapi-draft.json`, `examples.json`, `permission-catalog.json`, and `task-workflow.json` have been moved to `../archive/contracts-draft/` and must not be treated as current executable authority.
