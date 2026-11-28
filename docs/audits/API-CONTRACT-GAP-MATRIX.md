# SCIPL Office — API Contract Gap Matrix (Phase 2)

**Contract Baseline:** `SCIPL-Office-Agent-Pack/contracts/openapi-draft.json` (OpenAPI 3.1.0, v0.1.0)  
**Frontend Canonical Types:** [models.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/contracts/models.ts)  
**Mock Transport:** [mockTransport.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/mockTransport.ts)  
**Central API Client:** [client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts)

---

## 1. Summary of Contract Alignment Completed in Phase 2

Phase 2 eliminated dual incompatible API structures across `apiClient`, `mockTransport`, repositories, and TanStack Query hooks. Both mock and real transports now conform to one canonical contract structure:

| Endpoint | Previous Mock Shape | Canonical Contract (Phase 2) | OpenAPI Draft Schema | Status |
| :--- | :--- | :--- | :--- | :--- |
| `GET /dashboard/home` | `{ taskKpis, attendanceKpis, recentEmployees, priorityTasks }` | `{ period, asOfUtc, taskSummary, attendanceSummary, dailySummary, divisions, teams, projects, people, needsAttention }` | `Dashboard` | **Aligned** |
| `GET /tasks` | `TaskItem[]` (raw array) | `CursorPage<TaskItem>` (`{ items, nextCursor, asOfUtc }`) | `TaskPage` | **Aligned** (pagination + DTO field notes below) |
| `GET /tasks/{id}/timeline` | `TimelineEvent[]` | `CursorPage<TimelineEvent>` (`{ items, nextCursor, asOfUtc }`) | `TimelinePage` | **Aligned** |
| `GET /tasks/{id}/comments` | `TaskComment[]` | `CursorPage<TaskComment>` (`{ items, nextCursor, asOfUtc }`) | `CommentPage` | **Aligned** |
| `POST /tasks/{id}/actions` | `{ code, progressPercentage?, newAssigneeId? }`, `qaPass`/`qaFail` | `{ code, reason?, progress?, recipient? }`, `passQA`/`failQA`/`requestChanges` | `ActionRequest` | **Aligned** |
| `GET /employees` | `EmployeeItem[]` (bypassed `apiClient`) | `CursorPage<EmployeeItem>` (`{ items, nextCursor, asOfUtc }`) | `EmployeePage` | **Aligned** |
| `GET /teams` | `TeamItem[]` (bypassed `apiClient`) | `CursorPage<TeamItem>` (`{ items, nextCursor, asOfUtc }`) | `ResourcePage` | **Aligned** |
| `GET /projects` | `ProjectItem[]` (bypassed `apiClient`) | `CursorPage<ProjectItem>` (`{ items, nextCursor, asOfUtc }`) | `ResourcePage` | **Aligned** |
| `GET /divisions/{id}/overview` | Direct `mockFixtures` import in screen | `{ resource, period, asOfUtc, taskSummary, attendanceSummary, leaders, people, teams, projects, tasks }` | `ResourceOverview` | **Aligned** |
| `GET /attendance/records` | `AttendanceRecord[]` | `CursorPage<AttendanceRecord>` (`{ items, nextCursor, asOfUtc }`) | `AttendancePage` | **Aligned** |
| `GET /me/capabilities` | Local session lookup only | `Workspace` (`workspaceId, roleCode, roleLabel, scopeKind, scopeId, permissionVersion, capabilities, dashboardWidgets`) | `Workspace` | **Aligned** |
| `POST /auth/otp/verify` | `{ accessToken, refreshToken, expiresIn, activeWorkspaceId, user }` | `{ accessToken, refreshToken, expiresInSeconds, workspaceSelectionRequired, user? }` | `TokenResponse` | **Partial (See Decision #1)** |

---

## 2. Unresolved Backend Contract Decisions (Action Required by Backend Developer)

Per Phase 2 governance, the frontend has **not** invented silent workarounds for unresolved backend questions. The following decisions must be finalized with the ASP.NET Core backend team before live integration:

1. **Authenticated User Identity Source (`TokenResponse.user` vs `/me/profile` vs JWT Claims):**
   - `openapi-draft.json` defines `TokenResponse` as `{ accessToken, refreshToken, expiresInSeconds, workspaceSelectionRequired }` without a `user` object, and there is no `/me/profile` endpoint in `paths`.
   - The frontend needs `userId`, `name`, and `phone` (for `assignedByMe` / `assignedToMe` scoping and header display).
   - **Decision Needed:** Either include `user: { id, name, phone, designation }` in `TokenResponse`, add `GET /api/v1/me/profile`, or document standard JWT claims (`sub`, `name`, `phone_number`).

2. **OTP Request/Verify Payload Shape:**
   - `openapi-draft.json` specifies `OtpVerify` as `{ challengeId, code, installationKey }`, whereas current mobile `LoginScreen` / `authRepository` sends `{ phone, otp }`.
   - **Decision Needed:** Confirm whether `POST /auth/otp/request` returns `challengeId` (`OtpChallenge`) that `LoginScreen` must pass into `POST /auth/otp/verify`.

3. **Workspace `scopeKind` Enum Alignment:**
   - `openapi-draft.json` uses `"Organisation" | "Division" | "Team" | "Project" | "Self"`.
   - Current frontend `Workspace.scopeKind` uses `"Global" | "Division" | "Team" | "Project"`.
   - **Decision Needed:** Confirm whether backend standardizes on `"Organisation"` (and `"Self"`) so frontend types and capability checks can be updated in sync.

4. **Task & Resource DTO Field Names (Summary vs Detail):**
   - `openapi-draft.json` `TaskSummary` uses `progress`, `version`, and `PersonRef` (`employeeId`, `name`, `roleLabel`), whereas UI components currently consume `TaskItem` (`progressPercentage`, `rowVersion`, `assignedBy.id`, `attachmentsCount`, `commentsCount`).
   - Similarly, `ResourceSummary` uses `{ id, name, peopleCount, taskSummary }` while `TeamItem`/`ProjectItem` expect `lead`/`manager` and `completionPercentage`.
   - **Decision Needed:** Confirm if `/teams` and `/projects` list endpoints will return enriched `TeamItem`/`ProjectItem` fields or minimal `ResourceSummary` (in which case repository DTO mappers will map `ResourceSummary` -> presentation models).

5. **Admin Audit Logs & Delegations Endpoints:**
   - `openapi-draft.json` includes `/admin/roles`, `/admin/grants`, `/admin/delegations/{id}` (delete/update) but omits `GET /admin/audit-logs` and `GET /admin/delegations` list endpoints.
   - **Decision Needed:** Confirm exact paths and pagination schemas (`CursorPage`) for `GET /admin/audit-logs` and `GET /admin/delegations`.

6. **Notifications Endpoints:**
   - `openapi-draft.json` defines `GET /notifications` and `POST /notifications/{id}/read`, but omits `POST /notifications/read-all` and `POST /notifications/{id}/action`.
   - **Decision Needed:** Confirm whether `read-all` and inline notification actions will be added to the backend API or handled via `/tasks/{id}/actions` + `/notifications/{id}/read`.
