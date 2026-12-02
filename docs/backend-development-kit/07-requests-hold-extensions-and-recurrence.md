# Section 07 — Hold/Extension Requests (`PDR-07`) & Recurrence Calendars (`PDR-05`)

**Classification:** `PDR-07` & `PDR-05` Approved (2026-12-02)

## 1. Hold & Deadline Extension Requests (`PDR-07`)
- Employees submit requests via `POST /tasks/:taskId/change-requests` (`requestType: 'hold' | 'extension'`, `reason`, `requestedDueAtUtc?`), generating an explicit `TaskChangeRequest` (`id`, `status: 'Pending'`, `rowVersion`).
- Designated authorised authority decides via `POST /task-change-requests/:requestId/decide` (`decision: 'approve' | 'reject'`, `ifMatch`, `decisionNote`).
- Backend MUST enforce:
  - Explicit `requestId` existence and `Pending` status (`404`/`409`).
  - Non-self-approval (`requestedByEmployeeId !== actorEmployeeId`, `403`).
  - Actor permission (`tasks.approve` / `tasks.hold.approve` / `tasks.extend.approve`) at the task's resource scope.
  - Concurrency validation (`If-Match` / `rowVersion`).
  - Atomic update: approved `hold` sets `status = 'Hold'` while **preserving `workflowStageCode`**; approved `extension` updates `dueAtUtc`; audit log recorded.
- **Unresolved Subordinate Rule:** Automatic escalation timeout for unreviewed requests remains configurable.

## 2. Recurrence & Configurable Working Calendars (`PDR-05`)
- Store `WorkingCalendar` (`workingDays: int[]`, `holidays: date[]`, `holidayConflictPolicy`) per organisation/division. Never hardcode Sunday as the universal holiday.
- Pre-validate recipients, team/project ownership, reviewers, and attachments before creating `RecurrenceSchedule`.
- Preserve `recurrenceScheduleId`, pinned `workflowVersion`, recipient IDs, occurrence uniqueness (`generatedOccurrenceKeys`), and termination semantics.
- **Unresolved Subordinate Rules:** Division-level calendar override precedence and exact holiday conflict shifting (`shift_forward` vs `shift_backward` vs `skip`) remain documented for Phase 6A sign-off.
