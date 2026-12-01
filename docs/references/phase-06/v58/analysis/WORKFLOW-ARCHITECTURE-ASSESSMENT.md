# V58 Workflow Architecture Specification (Sprint 3B Preparation)

> **Status:** Specification Only — Sprint 3B workflow implementation is NOT authorised until Technical Lead approval of `PRODUCT-DECISIONS-REQUIRED.md` (`PDR-01`–`PDR-09`). The future backend remains authoritative for allowed actions, transitions, and separation of duties.

## 1. Canonical Workflow Action Registry (Reconciled: 25 Actions)

Reconciled against `docs/references/phase-06/v58/extracted/index.html` (`const action58 = { ... }`): **25 canonical actions** (earlier `BACKEND-CONTRACT-IMPACT.md` omitted `comment` & `attach` when listing 23).

| # | Action Code | Label | Category |
|---:|---|---|---|
| 1 | `accept` | Accept task | Lifecycle |
| 2 | `start` | Start work | Lifecycle |
| 3 | `progress` | Update progress (0–99%) | Progress |
| 4 | `submit` | Submit work | Stage advance |
| 5 | `pass` | Approve stage | Stage gate |
| 6 | `reject` | Request changes | Stage gate |
| 7 | `comment` | Comment | Collaboration |
| 8 | `attach` | Add evidence | Collaboration |
| 9 | `check` | Toggle checklist item | Collaboration |
| 10 | `requestHold` | Request hold | Request |
| 11 | `approveHold` | Approve hold | Request decision |
| 12 | `denyHold` | Reject hold | Request decision |
| 13 | `hold` | Pause (direct) | Lifecycle |
| 14 | `resume` | Resume | Lifecycle |
| 15 | `block` | Mark blocked | Lifecycle |
| 16 | `unblock` | Unblock | Lifecycle |
| 17 | `requestExtension` | Request extension | Request |
| 18 | `approveExtension` | Approve extension | Request decision |
| 19 | `denyExtension` | Reject extension | Request decision |
| 20 | `extend` | Extend deadline (direct) | Schedule |
| 21 | `reassign` | Reassign | Ownership |
| 22 | `cancel` | Cancel task | Terminal |
| 23 | `remind` | Remind | Notification |
| 24 | `stopRepeat` | Stop repeat | Recurrence |
| 25 | `reopen` | Reopen | Lifecycle |

## 2. Valid Source and Destination Stages per Action

- `accept`: `assigned` -> `accepted`
- `start`: `accepted` -> `working`
- `progress`: `working` -> `working` (`0 <= progress <= 99`)
- `submit`: `working` -> next stage in `templates[workflow]` (`closed`, `review`, `qc`, `approval`, or `verification`; sets `progress = 100` if next is `closed`)
- `pass`: `review | qa | qc | approval | verification` -> next stage in `templates[workflow]` (sets `progress = 100` if next is `closed`)
- `reject`: `review | qa | qc | approval | verification` -> `working` (requires `reason`)
- `block` / `unblock`: `working` <-> `blocked`
- `hold` / `approveHold`: `assigned | accepted | working | blocked` -> `hold` (records `priorStage`, requires `reason`)
- `resume`: `hold` -> `priorStage`
- `cancel`: any non-terminal stage -> `cancelled` (requires `reason`)
- `reopen`: `closed | cancelled` -> `working` (or `accepted`, requires `reason`)
- `comment`, `attach`, `check`, `requestHold`, `denyHold`, `requestExtension`, `approveExtension`, `denyExtension`, `extend`, `reassign`, `remind`, `stopRepeat`: preserve current stage while updating metadata/requests/assignee/dueDate.

## 3. Required Actor Capability and Resource Scope

- `accept`, `start`, `progress`, `submit`, `check`, `requestHold`, `requestExtension`, `block`, `unblock`: task assignee (`ownerId === actorEmployeeId`) with `tasks.read` / `tasks.view` in `self` (or parent) scope.
- `comment`: any actor authorised via `canViewTask` (`tasks.read` / `tasks.view` on `organisation`, `division`, `team`, or explicit `self` scope).
- `attach`: assignee or assigner (`ownerId === actor || byId === actor`) with explicit `tasks.read` permission.
- `pass`, `reject`: stage-specific capability (`review` -> `tasks.review`, `qa` -> `tasks.qa`, `qc` -> `tasks.qc`, `approval` -> `tasks.approve`, `verification` -> `tasks.verify`) scoped to task's `divisionId`/`teamId`/`organisationId`.
- `hold`, `approveHold`, `denyHold`, `resume`: `tasks.hold` scoped to task (or `ownerId` if `holdBy === ownerId` on `resume`).
- `extend`, `approveExtension`, `denyExtension`: `tasks.extend` scoped to task.
- `reassign`: `tasks.reassign` scoped to task.
- `cancel`: `tasks.cancel` scoped to task.
- `reopen`: `tasks.reopen` scoped to task.
- `remind`: `tasks.remind` scoped to task; `stopRepeat`: `tasks.schedule` / `tasks.assign` scoped to task.

## 4. Workflow Template Versioning

Each task stores `workflowTemplateCode` (`general | office | it | qa | survey | support`) and `workflowVersion` (integer). Updating a template publishes `workflowVersion + 1`; in-flight tasks continue following their pinned `workflowVersion` until closed.

## 5. Lifecycle and Stage Consistency Invariants

1. `lifecycleStatus` (`Active | OnHold | Blocked | Closed | Cancelled`) MUST stay consistent with `currentStageCode`: `closed` <=> `Closed`; `cancelled` <=> `Cancelled`; `hold` <=> `OnHold` (with `priorStageCode` non-null); `blocked` <=> `Blocked`.
2. `progress === 100` iff `currentStageCode === 'closed'`.
3. `pendingRequests.holdRequest` cannot coexist with `lifecycleStatus === 'OnHold'`.

## 6. Allowed Action Response Contract

`TaskItem.allowedActions: WorkflowActionCode[]` is computed **authoritatively by the server** (and simulated in dev mock mode only) per actor + task state + pending requests + separation-of-duties rules. Client UI renders buttons from `allowedActions` without inventing local overrides.

## 7. Hold, Block, Resume, Rejection & Reopen Behaviour

- `requestHold` sets `pendingRequests.holdRequest` and blocks `submit` until resolved (`approveHold` -> `OnHold`, or `denyHold` -> clears request).
- `block` is assignee-initiated operational blockage; `unblock` returns to `working`.
- `reject` returns any review/QA/QC/approval/verification stage to `working` with mandatory `reason` and increments `historicalFlags.reopenCount` or audit trail.
- `reopen` moves `Closed`/`Cancelled` back to `working` and sets `historicalFlags.wasReopened = true`.

## 8. Request Approval Concurrency

`approveHold`, `denyHold`, `approveExtension`, and `denyExtension` require `If-Match: <rowVersion>`. If another actor already resolved the request or mutated the task, the server returns `409 Conflict`.

## 9. Multi-Assignee Execution Alternatives (`PDR-09`)

Three candidate models require Product Owner / Technical Lead selection before Sprint 3B:
- **Option A (Recommended — Independent Tasks Grouped by `assignmentBatchId`):** Bulk assignment creates N independent `TaskItem`s sharing a server-generated `assignmentBatchId` (and optional batch metadata summary), preserving independent assignee ownership, SLAs, stage gates, and `rowVersion` concurrency while enabling batch tracking.
- **Option B (Parent + Child Subtasks):** One parent coordination task with N child assignee subtasks; parent closes when all subtasks close.
- **Option C (Shared Task / Single Completion):** One task with multiple assignees where any/all must complete.

> **Recommendation Status:** Option A (`assignmentBatchId`) is proposed as the preferred architecture for `PDR-09`, pending explicit Technical Lead / Product Owner approval.

## 10. Existing Task Migration & Preservation Strategy

Existing tasks (`Assigned`, `InProgress`, `Hold`, `InReview`, `QA`, `QAPassed`, `Closed`, `Reopened`) map cleanly to `workflowTemplateCode = 'general'` (or `'it'` if `InReview`/`QA`), `workflowVersion = 1`, and preserve existing `rowVersion` and timeline/comments.

## 11. Gate 9 Specification Corrections (Applied)

1. **25-Action Canonical Registry:** `comment` and `attach` are formally included alongside the 23 lifecycle/request/schedule actions.
2. **Backend Authoritativeness:** Client UI never computes or overrides `allowedActions`; server returns `allowedActions` per actor, task stage, pending requests, and separation-of-duties.
3. **Actor Provenance:** `assignedBy`, `actor`, and `author` are derived exclusively from the authenticated session token/context, never from client request bodies.
4. **Recipient & Scope Validation:** All single/bulk/recurring assignments and `reassign` actions validate recipient existence, active status, and `organisationId` ownership before creation or mutation.
5. **Authorisation Before Idempotency Replay:** Resource authorisation and scope checks execute *before* reading or storing scoped idempotency cache entries (`${orgId}:${accountId}:${taskId}:${code}:${idempotencyKey}`).
6. **Hold/Extension Concurrency:** `approveHold`, `denyHold`, `approveExtension`, `denyExtension` require `If-Match: <rowVersion>` and return `409 Conflict` on stale versions.
7. **Stage/Lifecycle Invariants:** `progress === 100` iff `currentStageCode === 'closed'`; `pendingRequests.holdRequest` cannot coexist with `OnHold`.
8. **Notification Action Parity:** Actionable notification quick-actions route through the exact same `authorizeTaskAction` and state-transition guardrails as direct task actions.
9. **Sprint 3B Gating:** Workflow engine expansion remains strictly gated on Technical Lead sign-off of `PDR-01`–`PDR-09`.

## 11. Dependency and Parent-Child Cycle Validation

Server runs DFS cycle detection (`waitsFor`) across `dependencyIds` and `parentTaskId` on every create/link mutation, returning `422 Unprocessable Entity` on cycles. Client may run pre-validation on loaded tasks for UX only.

## 12. Recurrence Behaviour and Instance Ownership

Recurring schedules (`Once | Daily | Weekly | Monthly`) are owned by the backend scheduler. `stopRepeat` deactivates the schedule without cancelling already-dispatched task instances.

## 13. Idempotency and Optimistic Concurrency

All 25 actions require `Idempotency-Key` (deduplicated server-side) and `If-Match: <rowVersion>` (for state-mutating actions).

## 14. Offline Restrictions

Elevated/consequential actions (`pass`, `reject`, `approveHold`, `denyHold`, `approveExtension`, `denyExtension`, `cancel`, `reassign`, `reopen`, `stopRepeat`) are **blocked offline**. Safe offline drafts/comments/progress remain queued with `Quarantined` / pending status and never claim server completion. Production offline replay remains **disabled**.

## 15. Required Regression Scenarios (Sprint 3B)

- All 6 template happy paths (`general`, `office`, `it`, `qa`, `survey`, `support`).
- Negative transition attempts (`submit` with unchecked checklist / open dependency / open subtask; `accept` by non-assignee; `pass` without stage permission or violating separation of duties).
- Hold & extension request concurrency (`409 Conflict` on stale `rowVersion`).
- Cycle detection (`422` on A -> B -> A and parent-child cycles).
- Offline blocking of elevated approvals.
