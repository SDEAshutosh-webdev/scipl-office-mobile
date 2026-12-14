# 06 — API and Backend Readiness

## 1. Backend Availability & Configuration

- **Real Backend Exists?** **NO.** No ASP.NET Core / SQL Server implementation exists in this repository, and `https://api.office.scipl.internal/api/v1` is unreachable.
- **Base URL Configuration (`src/core/config/index.ts`):**
  - Uncommitted edits removed `DEFAULT_API_BASE_URL` and now require `API_BASE_URL` from `.env` / `process.env`.
  - Release builds (`!__DEV__`) reject non-`https://` URLs by returning `''`.
  - `src/core/api/client.ts:90-98` rejects any request with `AppError(500, 'API_BASE_URL is not configured')` if `baseURL` is empty.
- **Interceptors & Auth Headers (`src/core/api/client.ts`):**
  - Attaches `Authorization: Bearer <token>`, `x-organisation-id`, `x-correlation-id`.
  - Single-flight 401 refresh via `unauthorizedHandler` (`session.service.ts:432`), skipping `/auth/refresh` and `/auth/otp`.
  - Scoped `AbortController` map per `organisationId` (`cancelOrganisationRequests`).
  - Timeout: `API_TIMEOUT_MS` (default `15000ms`).
- **Runtime Validation:** Only `GET /me` (`validateUnifiedUserProfile` via Zod in `src/contracts/unifiedProfile.ts`) has runtime schema validation. All other 46+ endpoints trust TypeScript generics without runtime Zod parsing.

## 2. Complete Endpoint Inventory

> **Legend:** Every endpoint below is classified as **`MOCK REMOVED — REPLACEMENT MISSING`** (client Axios call is configured against provisional contract, mock handler was deleted in `2778a3f`, and no real backend is available). None are `REAL API VERIFIED`.

| Method | Endpoint | Frontend Consumer | DTO | Classification | Mock Removed | Real Backend |
|---|---|---|---|---|---|---|
| `POST` | `/auth/otp/request` | `auth.repository.ts` | `{ phone }` -> `{ success, message? }` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/auth/otp/verify` | `auth.repository.ts` | `{ phone, otp }` -> `TokenResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes (`devMockLogin.dev.ts` in `__DEV__`) | No |
| `POST` | `/auth/refresh` | `session.service.ts` | `{ refreshToken }` -> `{ accessToken, refreshToken }` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/me` | `auth.repository.ts`, `session.service.ts`, `admin.repository.ts` | `UnifiedUserProfile` (Zod validated) | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/dashboard/home` | `dashboard.repository.ts` | `DashboardResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/dashboard/insights` | `aiInsights.provider.ts` | `AIInsightsResult` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/divisions` | `division.repository.ts` | `DivisionItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/divisions/:id/overview` | `division.repository.ts` | `DivisionOverviewResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/teams` | `team.repository.ts` | `CursorPage<TeamItem>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/teams/:id` | `team.repository.ts` | `TeamItem` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/projects` | `project.repository.ts` | `CursorPage<ProjectItem>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/projects/:id` | `project.repository.ts` | `ProjectItem` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/employees` | `employee.repository.ts` | `CursorPage<EmployeeItem>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/employees/:id` | `employee.repository.ts` | `EmployeeItem` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks` | `task.repository.ts` | `CursorPage<TaskItem>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/summary` | `task.repository.ts` | `TaskSummaryResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/review-queue` | `task.repository.ts` | `CursorPage<TaskItem>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/review-queue/summary` | `task.repository.ts` | `ReviewQueueSummaryResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/eligible-reviewers` | `task.repository.ts` | `EligibleReviewerItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/:id` | `task.repository.ts` | `TaskItem` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/:id/timeline` | `task.repository.ts` | `CursorPage<TimelineEvent>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/:id/comments` | `task.repository.ts` | `CursorPage<TaskComment>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/tasks/:id/attachments` | `task.repository.ts` | `CursorPage<TaskAttachment>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/tasks` | `task.repository.ts` | `TaskCreateRequest` -> `TaskItem` (`Idempotency-Key`) | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/tasks/bulk` | `task.repository.ts` | `TaskBulkCreateRequest` -> `TaskItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/tasks/recurring` | `task.repository.ts` | `RecurringTaskCreateRequest` -> `{ scheduleId, occurrencesGenerated }` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/tasks/:id/actions` | `task.repository.ts` | `TaskActionRequest` -> `TaskItem` (`If-Match` + `Idempotency-Key`) | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/tasks/:id/comments` | `task.repository.ts` | `{ content }` -> `TaskComment` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/attachments/upload` | `attachmentUpload.provider.ts` (multipart), `task.repository.ts` (JSON) | `FormData` / meta -> `TaskAttachment` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/attendance/summary` | `attendance.repository.ts` | `AttendanceKpis` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/attendance/records` | `attendance.repository.ts` | `CursorPage<AttendanceRecord>` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/analytics/compare` | `analytics.repository.ts` | `CompareAnalyticsResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/analytics/trends` | `analytics.repository.ts` | `TrendSeriesResponse` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/finance/summary` | `finance.repository.ts` | `FinancialSummaryDto` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/finance/compare` | `finance.repository.ts` | `FinancialCompareDto` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/finance/trends` | `finance.repository.ts` | `FinancialTrendsDto` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/notifications` | `notification.repository.ts` | `NotificationItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `PATCH` | `/notifications/:id/read` | `notification.repository.ts`, `notification.service.ts` | `void` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/notifications/read-all` | `notification.repository.ts`, `notification.service.ts` | `{ count: number }` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/notifications/:id/action` | `notification.repository.ts`, `notification.service.ts` | `{ actionCode }` -> `{ notification, task }` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/admin/audit-logs` | `admin.repository.ts` | `AuditLogItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET`/`POST` | `/admin/delegations` | `admin.repository.ts` | `RoleDelegationItem[]` / `CreateDelegationRequest` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `PATCH` | `/admin/delegations/:id/revoke` | `admin.repository.ts` | `RoleDelegationItem` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/admin/departments` | `admin.repository.ts` | `DepartmentItem[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST`/`DELETE` | `/admin/org-units` | `admin.repository.ts` | `AdminOrgUnitUpsertRequest` / `/:unitType/:id` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET`/`POST` | `/admin/employees` | `admin.repository.ts` | `AdminEmployeeRecord[]` / `AdminEmployeeOnboardRequest` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `PATCH` | `/admin/employees/:id/activation` & `/memberships` | `admin.repository.ts` | `AdminEmployeeRecord` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET`/`POST`/`PATCH` | `/admin/roles`, `/:id/status` | `admin.repository.ts` | `CustomRoleDefinition[]` / `CreateCustomRoleRequest` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `POST` | `/admin/role-assignments`, `/revoke` | `admin.repository.ts` | `AssignScopedRoleRequest` -> `ScopedRoleAssignment[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/admin/employees/:id/permissions` | `admin.repository.ts` | `ScopedRoleAssignment[]` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET`/`PATCH` | `/admin/config` | `admin.repository.ts` | `AppConfigSettings` | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
| `GET` | `/admin/grantable-catalog` | `admin.repository.ts` | Grantable capability catalog | `MOCK REMOVED — REPLACEMENT MISSING` | Yes | No |
