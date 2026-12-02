# Provisional Backend Handover — V58 Workflow Foundation (Sprint 3B)

**Status:** PROVISIONAL (Pending Joint API Contract Review in Phase 6A & Product Owner Sign-off on `PDR-01`–`PDR-09`)  
**Owner:** Mobile Engineering (Client Contract) / Backend Engineering (ASP.NET Core + SQL Server Authoritative Implementation)

---

## 1. Versioned Workflow Templates

The server MUST persist and serve versioned workflow templates keyed by `(workflowTemplateCode, workflowVersion)`:

| Code | Label | Ordered Stage Sequence |
| --- | --- | --- |
| `general` | General | `assigned -> accepted -> working -> closed` |
| `office` | Office administration | `assigned -> accepted -> working -> approval -> closed` |
| `it` | IT development | `assigned -> accepted -> working -> review -> qa -> approval -> closed` |
| `qa` | QA testing | `assigned -> accepted -> working -> review -> closed` |
| `survey` | Field survey | `assigned -> accepted -> working -> qc -> approval -> closed` |
| `support` | IT support | `assigned -> accepted -> working -> verification -> closed` |

In-flight tasks MUST remain pinned to their creation `(workflowTemplateCode, workflowVersion)` when a newer template version is published.

## 2. Canonical Task Stage & Lifecycle Representation

Backend DTOs MUST separate:
- `taskId`, `assignmentBatchId` (optional provisional group identifier for bulk fan-out),
- `workflowTemplateCode`, `workflowVersion`,
- `currentStageCode` (`assigned | accepted | working | review | qa | qc | approval | verification | closed | cancelled | null`),
- `priorStageCode` (preserved when `lifecycleStatus` enters `OnHold` or `Blocked`),
- `lifecycleStatus` (`Active | OnHold | Blocked | Closed | Cancelled`),
- `executionProgress` (`0..100`, strictly independent of closure/QA stage gates),
- `pendingRequests` (`holdRequest`, `extensionRequest`),
- `allowedActions` (server-authoritative `CanonicalActionCode[]`),
- `rowVersion` (optimistic concurrency token).

## 3. Canonical 25-Action Request / Response & Validation

`POST /api/v1/tasks/{taskId}/actions` MUST require:
- `If-Match: <rowVersion>` (missing -> `428`, stale -> `409`)
- `Idempotency-Key: <uuid>` (scoped per `organisationId + accountId + taskId + actionCode`; conflicting payload -> `409`; actor authorisation checked **before** cache replay)
- Body: `{ code: CanonicalActionCode, reason?, progress?, checklistItemId?, completed?, requestedDueAtUtc?, attachmentId?, recipient? }`

Supported canonical codes: `accept`, `start`, `progress`, `submit`, `pass`, `reject`, `comment`, `attach`, `check`, `requestHold`, `approveHold`, `denyHold`, `hold`, `resume`, `block`, `unblock`, `requestExtension`, `approveExtension`, `denyExtension`, `extend`, `reassign`, `cancel`, `remind`, `stopRepeat`, `reopen`.

### Implemented State Effects (Dev Mock Parity)
- `requestHold` / `approveHold` / `denyHold`: persists `HoldRequestMetadata` (`requestId`, `status: 'Pending' | 'Approved' | 'Rejected'`); prevents duplicate pending requests (`409`); `approveHold` transitions `lifecycleStatus: 'OnHold'` preserving `priorStageCode`.
- `requestExtension` / `approveExtension` / `denyExtension` / `extend`: persists `ExtensionRequestMetadata`; `approveExtension` and `extend` atomically update `dueAtUtc`, request status, and timeline activity.
- `check`: updates `checklistItems[i].completed` and recomputes `checklistIncompleteCount`.
- `attach` / `comment`: increments attachment/comment counts and records provenance.
- `stopRepeat`: terminates recurrence schedule (`recurrenceLabel = 'Stopped'`) without cancelling the active task.
- `designatedReviewers`: optional `Partial<Record<WorkflowStageCode, employeeId>>` enforced on `pass`/`reject` when specified.

## 4. Scoped Actor Permissions & Separation of Duties

- Stage gates require stage-specific capabilities: `review -> tasks.review`, `qa -> tasks.qa`, `qc -> tasks.qc`, `approval -> tasks.approve`, `verification -> tasks.verify`.
- Separation of duties (`PDR-04`): when enabled, an assignee (`assignedTo.id === actorEmployeeId`) MUST NOT pass or reject their own stage (`403`).
- `comment` requires explicit comment/write capability (`tasks.comment | tasks.update | tasks.write | tasks.manage | tasks.assign`); read-only viewers MUST receive `403`.

## 5. Legacy Task Migration & Offline Restrictions

- Legacy `Hold` tasks MUST NOT have a lost workflow stage inferred (`currentStageCode = null`, `isStageUnresolved = true`).
- Production offline mutation replay remains **disabled**; offline drafts/outbox require explicit `organisationId` ownership (`is_legacy = 0`), while historical SQLite `workspace_id` rows remain quarantined.

## 6. Pending Product Decisions (`PDR-01`–`PDR-09`)

All 9 product decisions in `docs/references/phase-06/v58/analysis/PRODUCT-DECISIONS-REQUIRED.md` remain **pending explicit Product Owner / Technical Lead approval** before enabling policy-dependent production behaviour.
