# Metrics, Pagination & Time Semantics

## Implemented Pagination & Filtering (Backend `de0121a` + Frontend M0/M1)

- **Pagination:** Page-based via `PagedResult<T>` (`items`, `totalCount`, `pageNumber`, `pageSize`, `totalPages`, `hasPreviousPage`, `hasNextPage`) and `BaseQueryParameters` (`pageNumber`, `pageSize` max 100, `searchTerm`, `sortBy`, `sortDescending`, `isActive`).
- **Active Filter Semantics:** `BaseQueryParameters.IsActive` defaults to `true` in C# when omitted; frontend `buildMasterQueryParams` sends `isActive=''` when `All` (`null`) is selected.
- **Missing Counts:** Missing `totalCount` is never rendered as `0`.

## Proposed / Pending Backend Alignment

- **Timezone & Period Ranges:** `appConfig.defaultTimezone` is `Asia/Kolkata`. Period/analytics endpoints (`/analytics/compare`, `/analytics/trends`, `/finance/*`, `/attendance/*`) are implemented on the frontend against earlier contracts and remain **pending backend alignment** in future milestones.
