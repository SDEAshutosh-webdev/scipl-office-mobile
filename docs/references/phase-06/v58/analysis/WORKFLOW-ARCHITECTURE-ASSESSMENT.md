# V58 Workflow Architecture Impact Assessment

## 1. Recommended Architecture: Configurable, Versioned Workflow Engine (Not 6 Hardcoded Modules)
V58 defines 6 workflow templates (`general`, `office`, `it`, `qa`, `survey`, `support`). Hardcoding 6 separate feature modules would duplicate screens, hooks, and tests. Instead, **extend `TaskItem` and `task.repository.ts`** with a **data-driven, versioned `WorkflowTemplate` model** fetched/cached from backend config (with dev mock fixtures):
- `general`: `['assigned', 'accepted', 'working', 'closed']`
- `office`: `['assigned', 'accepted', 'working', 'approval', 'closed']`
- `it`: `['assigned', 'accepted', 'working', 'review', 'qa', 'approval', 'closed']`
- `qa`: `['assigned', 'accepted', 'working', 'review', 'closed']`
- `survey`: `['assigned', 'accepted', 'working', 'qc', 'approval', 'closed']`
- `support`: `['assigned', 'accepted', 'working', 'verification', 'closed']`

## 2. State Separation: Lifecycle Status vs. Workflow Stage vs. Pending Requests vs. Historical Flags
Current `TaskStatus` (`Assigned`, `InProgress`, `Hold`, `InReview`, `QA`, `QAPassed`, `Closed`, `Reopened`) conflates lifecycle state with stage. Proposed aligned model:
1. **`lifecycleStatus`:** `'Active' | 'OnHold' | 'Blocked' | 'Closed' | 'Cancelled'`
2. **`workflowTemplateCode` & `workflowVersion`:** e.g. `'it'`, `v1`
3. **`currentStageCode`:** `'assigned' | 'accepted' | 'working' | 'review' | 'qa' | 'qc' | 'approval' | 'verification' | 'closed'`
4. **`pendingRequests`:** `{ holdRequest?: { requestedBy, reason, requestedAtUtc }; extensionRequest?: { requestedBy, requestedDueAtUtc, reason } }`
5. **`historicalFlags`:** `{ wasReopened: boolean; reopenCount: number; wasOverdue: boolean; holdCount: number; extensionCount: number }`

## 3. Detailed Feature & Control Assessment
- **Task Acceptance & Transitions:** V58 requires explicit `accept` (`assigned -> accepted`) before `start` (`accepted -> working`). `submit` advances along `templates[workflow]` only when checklist items are complete, dependencies are `closed`, and child subtasks are `closed`.
- **Stage-Specific Reviewers & Separation of Duties:** V58 maps `stagePerm = { review: 'review', qa: 'qa', qc: 'qc', approval: 'approve', verification: 'verify' }`. Server must enforce separation of duties (e.g., assignee cannot `approve` or `pass` their own `review`/`qa`/`qc`/`approval` stage unless explicitly permitted by policy).
- **Queues:** `Review`, `QA`, `QC`, `Approval`, `Verification`, `Hold Requests`, and `Extension Requests` should be server-filtered views on `GET /tasks?queue=...` (never client-side filtering of a single page).
- **Hold, Resume, Blocked, Cancel, Reopen, Reassign:**
  - `requestHold` -> `approveHold` / `denyHold` (with reason) vs direct `hold` (for authorised managers).
  - `block` / `unblock` (assignee marks task blocked with reason; distinct from `hold`).
  - `cancel` / `reopen` / `reassign` require explicit confirmation, reason, and `If-Match` `rowVersion`.
- **Checklists, Dependencies, Subtasks & Cycle Prevention:**
  - `checklist: Array<{ id, text, done }>`; `parentTaskId?: string`; `dependencyIds: string[]`.
  - Cycle prevention (`waitsFor` DFS check) must be enforced **authoritatively on the server** on create/link, with client-side pre-validation for UX.
- **Watchers, Activity History, Notifications, Recurrence:**
  - Watchers must be validated within permitted scope. Activity history & notifications remain append-only server events.
  - Recurrence (`Once`, `Daily`, `Weekly` with `daysOfWeek`, `Monthly` with day `1–28` or end-of-month policy, end by count `2–52` or date) remains server-scheduled (`stopRepeat` cancels future schedule instances).
- **Optimistic Concurrency, Idempotency & Offline:**
  - Preserve `If-Match: <rowVersion>` and `Idempotency-Key` on all 25 actions.
  - Offline mutations remain queued with `Quarantined` / pending status; elevated approvals (`approveHold`, `approveExtension`, `pass`, `cancel`, `reassign`, `reopen`) require online server validation and are **blocked offline**.
