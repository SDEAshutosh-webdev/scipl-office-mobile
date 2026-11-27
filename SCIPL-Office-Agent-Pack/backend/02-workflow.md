# Authoritative task state machine

Canonical codes: Assigned, InProgress, Hold, InReview, QA, QAPassed, Closed, Reopened. Display localized labels. Explicit Hold differs from overdue derived by deadline. No hardcoded status IDs in UI. `contracts/task-workflow.json` is proposed specification, not a deployable workflow engine. Default standard review+QA flow; simpler task types may skip stages only via approved versioned workflow definition, not client bypass. Existing tasks keep workflow version. Record actor and workspace grant, transition reason, previous/new state, time UTC, progress, version and correlation ID. Immutable original creator/assigner; current assignee changes only via reassign operation and assignment history. Review and QA actor separation policy to approve.

| Action | From -> To | Additional validation |
|---|---|---|
| start | Assigned/Reopened -> InProgress | Current assignee or approved delegated actor |
| progress | InProgress/Hold -> same | 0–100, no auto-close, audit old/new |
| block | InProgress -> Hold | Reason required |
| resume | Hold -> InProgress | Resolve/blocker note per policy |
| submit | InProgress -> InReview | Required deliverables/progress per workflow |
| approveReview | InReview -> QA | Scoped reviewer; prevent self-approval where required |
| rejectReview | InReview -> Reopened | Reason required; retain history |
| passQA | QA -> QAPassed | Scoped QA verifier; audit review |
| failQA | QA -> Reopened | Reason required |
| close | QAPassed -> Closed | Close permission, progress 100, completedAtUtc set |
| requestChanges | QAPassed -> Reopened | Reason required |
| reopen | Closed -> Reopened | Reason required, clear current CompletedAtUtc, preserve prior closure history |
| reassign | nonclosed -> same (or approved reset policy) | Target context/recipient validated; reason; assignment history |

All commands verify permission AND state AND resource/actor relation AND expected rowversion. Repeated requests idempotent, conflicting requests fail. UI renders `allowedActions` with code, label key, reason requirement, confirmation requirement, expected input schema, primary rank. Only known registry actions rendered; unknown actions not executable on old clients. If state changes since fetch, reject and refresh. Never accept caller supplied previous status, actor, closedAt. Task summary, notification approval, overflow/swipe, and task detail use identical endpoint and rule evaluation. Add audit event for progress/comments/attachment/assignment; timeline can read unified audit projection with privacy filter, stable descending timestamp+ID. No duplicate synthetic timeline in production.

## Single/bulk and recurring
One task per recipient with selected context (division/team/project); record batch ID and unique recipient/context key; validate whole batch first. Proposed atomic bulk create, bounded maximum 100 recipients, no partial success without explicit product decision; idempotency key prevents repeated batch. Recurrence is template + target recipients + schedule + occurrences. Worker generates independent task instances, unique occurrence key by recurrence+target+scheduledUtc. Do not clone mutable history. Editing schedule affects future occurrences only; stop/pause does not delete existing tasks. Define missed occurrence/backfill policy, end condition, timezone, daylight saving and deadline offsets. Use server clock. Recurring create review shows next occurrence and preview; actual creation is server only.
