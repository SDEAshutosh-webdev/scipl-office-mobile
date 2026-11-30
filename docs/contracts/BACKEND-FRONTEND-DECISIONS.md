# SCIPL Office — Joint Backend / Frontend Contract Decisions

**OpenAPI Baseline:** `SCIPL-Office-Agent-Pack/contracts/openapi-draft.json` (OpenAPI 3.1.0, v0.1.0, Draft)  
**Status:** PENDING JOINT TECHNICAL LEAD & ASP.NET CORE BACKEND APPROVAL  
**Rule:** Do not implement breaking contract changes on mobile until both frontend and backend teams approve and version the OpenAPI contract.

---

## Decision 1 — Authoritative `/me/profile` Endpoint & Separate `userAccountId` / `employeeId`

- **Current Gap:** `openapi-draft.json` `TokenResponse` returns `{ accessToken, refreshToken, expiresInSeconds, workspaceSelectionRequired }` without user identity fields, and no `/me/profile` path exists. Mobile currently expects `TokenResponse.user` (`{ id, name, phone, designation }`).
- **Recommendation:**
  1. Add `GET /api/v1/me/profile` (authenticated) returning:
     ```json
     {
       "userAccountId": "usr_...",
       "employeeId": "emp_...",
       "displayName": "Ashok Rao",
       "mobileE164": "+919822012345",
       "designation": "Managing Director",
       "defaultWorkspaceId": "1"
     }
     ```
  2. Keep `userAccountId` (authentication/account principal) strictly separate from `employeeId` (operational HR/task assignee/assigner scope) so multi-account or non-employee admin principals never conflate with `assignedByEmployeeId` / `assignedToEmployeeId`.
  3. Do **not** decode JWT claims on mobile as an independent source of identity or authorization.

---

## Decision 2 — Challenge-Based OTP Authentication

- **Current Gap:** `openapi-draft.json` defines `POST /auth/otp/request` (`OtpRequest`: `{ loginIdentifier, installationKey, platform }` -> `202 OtpChallenge`: `{ challengeId, expiresInSeconds, resendAfterSeconds }`) and `POST /auth/otp/verify` (`OtpVerify`: `{ challengeId, code, installationKey }`). Mobile `authRepository` / `LoginScreen` currently sends `{ phone, otp }`.
- **Recommendation:** Adopt the OpenAPI challenge-based OTP flow (`OtpRequest` -> `202 OtpChallenge` -> `OtpVerify`) across both ASP.NET Core and mobile `authRepository` (and mock transport) so resend throttling, device installation binding (`installationKey` UUID), and replay protection are enforced server-side.

---

## Decision 3 — Canonical Workspace `scopeKind` Enums

- **Current Gap:** `openapi-draft.json` `Workspace.scopeKind` uses `"Organisation" | "Division" | "Team" | "Project" | "Self"`. Mobile `Workspace.scopeKind` currently uses `"Global" | "Division" | "Team" | "Project"`.
- **Recommendation:** Standardize on the OpenAPI canonical enum `"Organisation" | "Division" | "Team" | "Project" | "Self"` across backend and mobile types/capability checks.

---

## Decision 4 — Generated API DTOs & Explicit Presentation Mappers

- **Current Gap:** Several OpenAPI DTOs differ in field names/granularity from mobile presentation models:
  - `TaskSummary` (`progress`, `version`, `assignedBy: PersonRef { employeeId, name, roleLabel }`, `divisionId`, `teamId`, `projectId`) & `TaskDetail` (`allowedActions: TaskAction[]`, `attachmentCount`, `commentCount`, `timelineCount`) vs mobile `TaskItem` (`progressPercentage`, `rowVersion`, `assignedBy: TaskActor { id, name, designation }`, `allowedActions: TaskActionCode[]`, `attachmentsCount`, `commentsCount`).
  - `ResourceSummary` (`{ id, name, peopleCount, taskSummary }`) vs mobile `TeamItem` (`lead`, `memberCount`, `openTasksCount`) and `ProjectItem` (`manager`, `memberCount`, `completionPercentage`).
  - `EmployeeSummary` (`roleLabels[]`, `openTasks`, `closedTasks`, `attendanceStatus`) vs mobile `EmployeeItem` (`designation`, `openTasksCount`, `closedTasksCount`, `todayAttendance`).
  - `Comment.body` vs `TaskComment.content`; `TimelineEvent.actionCode` / `occurredAtUtc` vs `action` / `timestampUtc`; `AttendanceRecord.employee: PersonRef` / `checkInAtUtc` vs `employeeId` / `checkInTime`; `Notification.eventType` / `readAtUtc` / `titleKey` vs `type` / `isRead` / `title`.
- **Recommendation:**
  1. Freeze and version the approved OpenAPI spec, then generate `src/contracts/openapi.generated.ts` via `scripts/generate-contracts.js`.
  2. Implement explicit DTO-to-presentation-model mappers inside each repository (`task.repository.ts`, `team.repository.ts`, `project.repository.ts`, `employee.repository.ts`, `attendance.repository.ts`, `notification.repository.ts`) so UI screens remain insulated from wire DTOs.
  3. Confirm with backend whether `/teams` and `/projects` list endpoints will return enriched `lead`/`manager` fields or minimal `ResourceSummary`.

---

## Decision 5 — Paginated Admin Audit & Delegation Endpoints

- **Current Gap:** `openapi-draft.json` includes `/admin/roles` (`RolePage`), `/admin/grants` (`GrantPage`), `POST /admin/delegations`, and `DELETE /admin/delegations/{id}`, but omits `GET /admin/audit-logs` and `GET /admin/delegations`.
- **Recommendation:** Add `GET /api/v1/admin/audit-logs` (`AuditLogPage` with `CursorPage` `{ items, nextCursor, asOfUtc }`) and `GET /api/v1/admin/delegations` (`DelegationPage` with `CursorPage`) supporting `cursor`, `pageSize`, and `search` query parameters.

---

## Decision 6 — Notification `read-all` & Reuse of Existing Task Action APIs

- **Current Gap:** `openapi-draft.json` defines `GET /notifications` (`NotificationPage`) and `PATCH /notifications/{id}/read` (`204`), but omits `read-all` and inline notification actions (`POST /notifications/{id}/action`).
- **Recommendation:**
  1. Add `POST /api/v1/notifications/read-all` (or `PATCH /api/v1/notifications/read-all` returning `204` or `{ count }`) to `openapi-draft.json`.
  2. Do **not** add a separate `POST /notifications/{id}/action` endpoint; reuse `POST /api/v1/tasks/{id}/actions` (with `Idempotency-Key` + `If-Match`) followed by `PATCH /api/v1/notifications/{id}/read` so task state transitions remain single-sourced on the task resource.
