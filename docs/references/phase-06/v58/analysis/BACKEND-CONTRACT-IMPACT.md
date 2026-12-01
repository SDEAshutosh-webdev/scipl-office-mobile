# Backend Contract & SQL Server Impact Assessment (V58 Alignment)

**Status:** Provisional Frontend-First Contract Impact (No real backend code written)

## 1. New & Extended Entities for Future SQL Server Data Model

| Entity | Key Columns / Purpose | Concurrency & Isolation |
|---|---|---|
| `WorkflowTemplates` | `Id`, `Code` (`general`, `office`, `it`, `qa`, `survey`, `support`), `Version`, `StagesJson`, `StagePermissionsJson`, `IsActive` | Versioned; existing tasks pin `WorkflowVersion` |
| `Tasks` (Extended) | Existing columns + `WorkflowTemplateCode`, `WorkflowVersion`, `LifecycleStatus`, `CurrentStageCode`, `ParentTaskId`, `ChecklistJson`, `HistoricalFlagsJson`, `RowVersion` | `RowVersion` (`If-Match`), `OrganisationId` isolation |
| `TaskDependencies` | `TaskId`, `DependsOnTaskId`, `CreatedAtUtc`, `CreatedByEmployeeId` | Server DFS cycle guard (`waitsFor`), unique `(TaskId, DependsOnTaskId)` |
| `TaskWatchers` | `TaskId`, `EmployeeId`, `AddedByEmployeeId`, `AddedAtUtc` | Scoped employee validation |
| `TaskRequests` | `Id`, `TaskId`, `RequestType` (`Hold` \| `Extension`), `Status` (`Pending` \| `Approved` \| `Denied`), `RequestedById`, `ReviewedById`, `Reason`, `RequestedDueAtUtc`, `CreatedAtUtc` | Separation-of-duties check (`ReviewedById != RequestedById`) |
| `TaskAuditEvents` | Append-only `Id`, `TaskId`, `ActionCode`, `FromStage`, `ToStage`, `ActorEmployeeId`, `IdempotencyKey`, `DetailsJson`, `TimestampUtc` | Idempotency deduplication per `(TaskId, IdempotencyKey)` |

## 2. Proposed API Contract Additions

- `GET /workflows/templates` -> `WorkflowTemplate[]` (cached by `organisationId`)
- `GET /tasks/summary?status=&divisionId=&period=&queue=...` -> `TaskSummaryResponse` (`total`, `open`, `closed`, `hold`, `reopened`, `dueToday`, `overdue`, `completionPercentage`) — resolves **Defect #4**
- `GET /tasks?queue=review|qa|qc|approval|verification|holdRequests|extensionRequests&stage=...&...` -> `CursorPage<TaskItem>`
- `POST /tasks/{id}/actions` -> supports all **25** canonical V58 actions (`accept`, `start`, `progress`, `submit`, `pass`, `reject`, `comment`, `attach`, `check`, `requestHold`, `approveHold`, `denyHold`, `hold`, `resume`, `block`, `unblock`, `requestExtension`, `approveExtension`, `denyExtension`, `extend`, `reassign`, `cancel`, `remind`, `stopRepeat`, `reopen`) with `If-Match` + `Idempotency-Key`.
- Self-task access is governed explicitly by `tasks.read` / `tasks.view` / `tasks.read.self` in `self` scope (not implicit `assignedBy`/`assignedTo` bypasses).
- `POST /tasks/{id}/dependencies` / `DELETE /tasks/{id}/dependencies/{depId}` — server-side cycle validation (`422` on cycle).
- `POST /tasks/{id}/watchers` / `DELETE /tasks/{id}/watchers/{empId}` — scoped employee validation.

## 3. Handover Plan Update
Update `docs/backend-handover/TASK-MANAGEMENT-CONTRACT.md` and `HOME-DASHBOARD-CONTRACT.md` at each aligned sprint gate so the final backend handover kit reflects approved V58 workflow DTOs, summary endpoints, and pending business-rule resolutions.
