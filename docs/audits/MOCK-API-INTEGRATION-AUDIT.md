# SCIPL Office — Mock API Architecture & Real API Integration Audit

## 1. Executive Migration Verdict

- **Mock API Architecture Status:** **CORRECTIONS REQUIRED**
- **Real API Integration Readiness:** **PARTIALLY READY**
- **Migration Feasibility:** Switching from mock to real backend **cannot happen tomorrow simply by toggling `useMockApi: false`**.
- **Root Failure of Mock Independence:** Four repositories (`employee`, `team`, `project`, `admin`) and three screens (`DivisionDetailScreen`, `AssignTaskScreen`, `BulkAssignScreen`) bypass `apiClient` or import mock datasets directly. Furthermore, major contract mismatches exist between the frontend mock payloads and the approved ASP.NET Core OpenAPI draft.

---

## 2. API Contract & Integration Readiness Matrix

| Feature / Operation | Mock Endpoint & Shape | Expected Real API (OpenAPI Draft) | Contract Compatibility | Repository Ready | Integration Blocker | Required Changes |
|---|---|---|---|---|---|---|
| **Authentication: Request OTP** | `POST /auth/otp/request` `{ phone }` | `POST /api/v1/auth/otp/request` `OtpRequest` `{ phone, purpose? }` | **Compatible** | Yes (`apiClient`) | None | Wire SMS gateway on ASP.NET Core backend |
| **Authentication: Verify OTP** | `POST /auth/otp/verify` `{ phone, otp }` | `POST /api/v1/auth/otp/verify` `OtpVerify` `{ phone, otp, deviceId?, platform? }` | **Partially Compatible** | Yes (`apiClient`) | Mock verification ignores real claims and hardcodes `emp_1` in `LoginScreen` | Update `LoginScreen` to parse token claims and load profile from `/me/capabilities` |
| **Session Refresh** | `POST /auth/refresh` `{ refreshToken }` | `POST /api/v1/auth/refresh` `RefreshRequest` `{ refreshToken }` | **Compatible** | Yes (`sessionService`) | Backend refresh token rotation not active | None in frontend |
| **Workspace Tenancy** | `GET /me/workspaces` | `GET /api/v1/me/workspaces` -> `Workspace[]` | **Compatible** | Yes | None | Ensure ASP.NET Core returns role capabilities array |
| **Executive Dashboard (Home)** | `GET /dashboard/home` Returns: `{ taskKpis, dailySummary, attendanceKpis, divisions, recentEmployees, priorityTasks }` | `GET /api/v1/dashboard/home` Returns `Dashboard`: `{ taskSummary, attendanceSummary, dailySummary, divisions, teams, projects, people, needsAttention, asOfUtc, period }` | **Incompatible Field Names** | No (Invoked directly in `HomeScreen`) | **CRITICAL GAP:** `HomeScreen` expects `taskKpis` and `attendanceKpis`. Real backend sends `taskSummary` and `attendanceSummary`. Will evaluate to `undefined`! | 1. Create `dashboard.repository.ts`.<br>2. Align field mapping (`taskSummary` -> `taskKpis`). |
| **List Tasks** | `GET /tasks` Returns: `TaskItem[]` (raw array) | `GET /api/v1/tasks` Returns `TaskPage`: `{ items: TaskSummary[], nextCursor: string \| null, asOfUtc: string }` | **Incompatible Response Structure** | No (Invoked directly in `TaskListScreen`) | **CRITICAL GAP:** Frontend assumes array. Real API returns paginated cursor object. Screen will crash or show empty state. | 1. Create `task.repository.ts`.<br>2. Update `TaskListScreen` to support `nextCursor` infinite scrolling. |
| **Get Task Details** | `GET /tasks/{id}` Returns: `TaskItem` | `GET /api/v1/tasks/{id}` Returns `TaskDetail` | **Compatible** | No (Invoked directly in `TaskDetailScreen`) | Minor field naming differences (`attachmentsCount` vs `fileSummaries`) | Map `TaskDetail` to presentation model in repository |
| **Create Task** | `POST /tasks` `TaskCreateRequest` | `POST /api/v1/tasks` `CreateTask` | **Compatible** | No (Invoked directly in `AssignTaskScreen`) | Screen hardcodes recipient options from `mockEmployees` | Populate recipient selector via `employeeRepository.getEmployees()` |
| **Bulk Task Assignment** | `POST /tasks/bulk` | `POST /api/v1/tasks/bulk` `BulkAssign` | **Compatible** | No (Invoked directly in `BulkAssignScreen`) | Screen hardcodes recipient options from `mockEmployees` | Populate recipient selector via `employeeRepository.getEmployees()` |
| **Execute Task Action** | `POST /tasks/{id}/actions` `{ action, comment?, metadata? }` | `POST /api/v1/tasks/{id}/actions` `ActionRequest` `{ action, comment?, reason?, nextAssigneeId? }` | **Compatible** | No (Invoked directly in `TaskDetailScreen`) | None | None |
| **Task Timeline** | `GET /tasks/{id}/timeline` Returns: `TimelineEvent[]` | `GET /api/v1/tasks/{id}/timeline` Returns `TimelinePage` | **Incompatible Shape** | No | Paginated page vs raw array | Handle pagination in timeline tab |
| **Task Comments** | `GET/POST /tasks/{id}/comments` | `GET/POST /api/v1/tasks/{id}/comments` Returns `CommentPage` | **Incompatible Shape** | No | Paginated page vs raw array | Handle pagination in comments tab |
| **Employee Directory** | `GET /employees` (Bypassed) | `GET /api/v1/employees` Returns `EmployeePage` | **Incompatible Architecture** | **BROKEN** (`employee.repository.ts` calls `mockTransport`) | `EmployeeRepository` does NOT call `apiClient`. Toggling mock off does nothing. | Refactor `EmployeeRepository` to call `apiClient.get('/employees')` |
| **Team Directory** | `GET /teams` (Bypassed) | `GET /api/v1/teams` Returns `ResourcePage` | **Incompatible Architecture** | **BROKEN** (`team.repository.ts` calls `mockTransport`) | `TeamRepository` does NOT call `apiClient`. | Refactor `TeamRepository` to call `apiClient.get('/teams')` |
| **Project Directory** | `GET /projects` (Bypassed) | `GET /api/v1/projects` Returns `ResourcePage` | **Incompatible Architecture** | **BROKEN** (`project.repository.ts` calls `mockTransport`) | `ProjectRepository` does NOT call `apiClient`. | Refactor `ProjectRepository` to call `apiClient.get('/projects')` |
| **Administration Matrix** | `GET /admin/roles`, audit logs (Bypassed) | `GET /api/v1/admin/grants`, `/roles` | **Incompatible Architecture** | **BROKEN** (`admin.repository.ts` calls `mockTransport`) | `AdminRepository` does NOT call `apiClient`. | Refactor `AdminRepository` to call `apiClient.get('/admin/...')` |
| **Division Details** | Bypassed | `GET /api/v1/divisions/{id}/overview` | **Incompatible Architecture** | **BROKEN** (`DivisionDetailScreen` imports `mockDivisions`) | Screen uses hardcoded fixtures. | Create `division.repository.ts` and fetch from API |
| **Attendance Summary** | `GET /attendance/summary` | `GET /api/v1/attendance/summary` | **Compatible** | No (Direct in screen) | None | Encapsulate in repository |
| **Attendance Records** | `GET /attendance/records` | `GET /api/v1/attendance/records` Returns `AttendancePage` | **Incompatible Shape** | No (Direct in screen) | Screen expects raw array, OpenAPI returns page | Implement cursor pagination |

---

## 3. Migration Test: What Changes When Real APIs Arrive?

If the ASP.NET Core backend developer provides the production API tomorrow, toggling `useMockApi: false` in `src/core/config/index.ts` will **fail to migrate the application**.

### Required Changes Breakdown

#### Category A: Files That MUST Change Due to Architectural Defects (Defect Remediation)
1. `src/features/employees/repositories/employee.repository.ts`: Must be rewritten to call `apiClient.get('/employees')` instead of `mockTransport.listEmployees()`.
2. `src/features/teams/repositories/team.repository.ts`: Must be rewritten to call `apiClient.get('/teams')` instead of `mockTransport.listTeams()`.
3. `src/features/projects/repositories/project.repository.ts`: Must be rewritten to call `apiClient.get('/projects')` instead of `mockTransport.listProjects()`.
4. `src/features/administration/repositories/admin.repository.ts`: Must be rewritten to call `apiClient.get('/admin/...')` instead of `mockTransport.listAuditLogs()`.
5. `src/features/divisions/screens/DivisionDetailScreen.tsx`: Must remove imports of `mockDivisions`, `mockEmployees`, `mockTeams`, `mockProjects` and consume a repository query.
6. `src/features/tasks/screens/AssignTaskScreen.tsx`: Must remove import of `mockEmployees` and fetch dynamically from `useEmployeesQuery()`.
7. `src/features/tasks/screens/BulkAssignScreen.tsx`: Must remove import of `mockEmployees`.
8. `src/features/tasks/screens/TaskListScreen.tsx`: Must remove hardcoded `emp_1` and `emp_101` user checks and adapt from raw array to `TaskPage.items`.
9. `src/features/dashboard/screens/HomeScreen.tsx`: Must adapt to OpenAPI field names (`taskSummary` instead of `taskKpis`, `attendanceSummary` instead of `attendanceKpis`).
10. `src/features/auth/screens/LoginScreen.tsx`: Must remove hardcoded phone, OTP, and hardcoded `emp_1` identity injection.

#### Category B: Expected Transport & Configuration Changes (Normal Migration)
1. `src/core/config/index.ts`: Update `apiBaseUrl` to the real staging/production URL and set `useMockApi: false`.

### Migration Impact Summary
- **Expected Result Under Approved Architecture:** 1 file (`src/core/config/index.ts`).
- **Actual Files Requiring Modification Today:** **11 files across 6 architectural modules**.
- **Assessment:** Significant architectural leakage. The repository layer must be refactored now to prevent high-cost churn when backend endpoints become live.

---

## 4. Production Release Safety & Mock Isolation Failure

### The Fail-Open Production Vulnerability

In `src/core/config/index.ts`:
```typescript
export const appConfig = {
  apiBaseUrl: 'https://api.office.scipl.internal/api/v1',
  useMockApi: true, // Switched to false when production backend is targeted
  timeoutMs: 15000,
  appName: 'SCIPL Office',
  version: '1.0.0',
  defaultTimezone: 'Asia/Kolkata',
};
```

1. **Absence of Release Gate:** `useMockApi` is a boolean literal (`true`). It is not enclosed in `__DEV__` or an environment variable check. A production build created with `gradle assembleRelease` packages `useMockApi: true` directly into the release binary!
2. **Demo Credentials in Release Screens:** `LoginScreen.tsx` ships with default phone `'9822012345'` and OTP `'123456'` hardcoded in component state.
3. **Identity Spoofing:** Logging into the application with any phone number or OTP immediately injects `userId: 'emp_1'`, granting the end user Managing Director executive privileges in mock mode.
4. **Mandatory Remediation:**
   - Force fail-closed configuration in `src/core/config/index.ts`:
     ```typescript
     export const appConfig = {
       apiBaseUrl: process.env.API_BASE_URL || 'https://api.office.scipl.internal/api/v1',
       useMockApi: __DEV__ ? Boolean(process.env.USE_MOCK_API ?? true) : false,
       // ...
     };
     ```
   - In production builds (`!__DEV__`), `useMockApi` must unconditionally evaluate to `false`.
   - If the backend is unavailable in production, the application must display a standard network/connection error (`AppError`), never fallback to fake data.
