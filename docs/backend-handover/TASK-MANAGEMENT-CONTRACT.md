# Task Management & Employee Search — Backend Handover Contract

**Status:** Provisional Draft (Frontend-First Sprint 2)
**Last Updated:** 2026-12-01

## 1. Business Requirements & User Journeys

- **Scoped Employee Directory & Multi-Recipient Search:** Search across 1,000+ employees by name, initials, and `employeeCode` with cursor pagination, workload summary (`openTasksCount`, `closedTasksCount`, `todayAttendance`), and strict division/organisation scope enforcement.
- **Task Assignment:** Single-recipient (`POST /tasks`), multi-recipient (`POST /tasks/bulk`), and recurring (`POST /tasks/recurring`) assignment with `Idempotency-Key`, days-required deadline calculation, manual priority, native voice attachment (no unconfigured STT), and verified `serverAttachmentId` references only.
- **Tasks Tab & Overview:** `Assigned by me`, `Assigned to me`, and `All authorised divisions` views with non-overlapping status KPIs (`Total`, `Open`, `Closed`, `Hold`, `Reopened`, `Due today`, `Overdue`, `Done %`), sorting, and grouping.
- **Task Detail & Lifecycle:** Task summary, timeline, comments, attachments, and authorised lifecycle actions (`start`, `progress`, `block`, `resume`, `submit`, `approveReview`, `rejectReview`, `passQA`, `failQA`, `requestChanges`, `close`, `reopen`, `reassign`) with `If-Match` `rowVersion` concurrency protection.

## 2. Proposed Endpoints & DTOs

- `GET /employees?query=&divisionId=&status=&cursor=&pageSize=` -> `CursorPage<EmployeeItem>`
- `GET /tasks?status=&priority=&assignedById=&assignedToId=&divisionId=&period=&query=&cursor=&pageSize=` -> `CursorPage<TaskItem>`
- `GET /tasks/summary?status=&priority=&assignedById=&assignedToId=&divisionId=&period=&query=` -> `TaskSummaryResponse` (`total`, `open`, `closed`, `hold`, `reopened`, `dueToday`, `overdue`, `completionPercentage`, `asOfUtc`). **Mutually exclusive vs overlapping counts:** `open + closed === total`; `hold` and `reopened` are subsets of `open` (never summed into `total`); `dueToday` and `overdue` are non-closed schedule flags.
- `POST /tasks` -> `TaskCreateRequest` (`Idempotency-Key` required) -> `TaskItem`
- `POST /tasks/bulk` -> `TaskBulkCreateRequest` (`Idempotency-Key` required) -> `TaskItem[]`
- `POST /tasks/recurring` -> `RecurringTaskCreateRequest` (`Idempotency-Key` required) -> `{ scheduleId, occurrencesGenerated }`
- `POST /tasks/{id}/actions` -> `TaskActionRequest` (`If-Match` + `Idempotency-Key` required) -> `TaskItem`

## 3. Validations, Scoped Permissions & Idempotency

- Server MUST enforce `canAccessResource` on `divisions.view`, `employees.read` / `employees.view`, `tasks.read` / `tasks.view` / `tasks.read.self`, and `tasks.assign` per `x-organisation-id` and user `roleAssignments`/`memberships`.
- Self-task access (`assignedTo` / `assignedBy`) MUST be authorised explicitly via `tasks.read` / `tasks.view` / `tasks.read.self` in `self` scope, never via implicit ID comparison without permission.
- `Idempotency-Key` prevents duplicate task creation and duplicate lifecycle transitions.
- `If-Match: <rowVersion>` prevents lost updates on concurrent task actions.
- Local attachment URIs are NEVER accepted by `/tasks` endpoints; clients must upload files first and submit verified `serverAttachmentId`s.

## 4. Expected Backend Behaviour & Error Semantics

- `400/422 ProblemDetails`: invalid deadline date, missing title/recipients, invalid attachment IDs, or invalid URL.
- `403 Forbidden`: division filter, employee search, or task action outside authenticated scope.
- `409 Conflict`: stale `rowVersion` on task action.

## 5. Pending Business Decisions

1. **Auto-Priority Rule:** Design proposes `1d -> Urgent`, `2–3d -> High`, `4+d -> Normal`. Currently manual priority remains authoritative until backend/TL approval.
2. **Recurrence Working Days & Month-End Rules:** Working-day skips, holiday calendars, and 29–31 month-end clamping must be defined by backend.
3. **Extended Task Actions:** `Send Reminder`, `Extend Deadline`, and `Stop Recurrence` endpoints/DTOs are not yet in the OpenAPI contract and are disabled in the mobile UI.
