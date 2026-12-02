# Section 06 — Task Execution, Priority (`PDR-03`), Batches (`PDR-09`) & Pending Gate (`PDR-08`)

**Classification:** `PDR-03` & `PDR-09` Approved (2026-12-02) · `PDR-08` Pending

## 1. Configurable Priority Suggestion (`PDR-03`)
- Store configurable `PrioritySuggestionPolicy` per organisation (`urgentMaxDays`, `highMaxDays`, `normalMaxDays`). Do not hardcode V58 prototype thresholds as immutable rules.
- Compute `suggestedPriority` from `dueAtUtc - utcNow`.
- Permit manual override when actor holds `tasks.priority.override`; persist `suggestedPriority`, effective `priority`, `isPriorityOverridden`, and `priorityOverrideReason`.

## 2. Multiple Assignees & Assignment Batches (`PDR-09`)
- `POST /tasks/bulk` creates an `AssignmentBatch` record (`assignmentBatchId`) and N **independent** `Task` rows.
- Each recipient task owns independent acceptance, `progressPercentage`, `workflowStageCode`, review/approval history, `dueAtUtc`, attachments, activity, and performance accountability.
- `GET /tasks/batches/:batchId` provides consolidated batch monitoring (`totalTasks`, `openCount`, `inProgressCount`, `holdCount`, `completedCount`, `overdueCount`, `averageProgressPercent`, `tasks`) within actor's authorised scope.
- Parent-child subtasks and `assignmentBatchId` remain distinct concepts.

## 3. Checklist, Dependency & Subtask Gate (`PDR-08` — PENDING)
- **Unresolved Policy:** Do not enforce unapproved hard-blocking `submit` rules based on unchecked checklist items, open dependencies, or open child subtasks until `PDR-08` is approved by the Product Owner.
