# Offline Data Migration Plan (Non-Destructive) & Phase 5 Carry-Forward Fixes

**Date:** 2026-11-30 | **Status:** Proposed for Phase 6 Implementation

## 1. Non-Destructive SQLite Migration (`v2` -> `v3`)
- **Rule:** Do NOT drop `workspace_id` columns or delete existing `local_drafts`, `outbox_operations`, or `offline_file_refs` rows.
- **Migration `v3`:**
  - Add nullable `organisation_id TEXT`, `scope_type TEXT`, `scope_id TEXT` columns to `local_drafts` and `outbox_operations`.
  - Backfill `organisation_id = workspace_id` where `organisation_id IS NULL` (preserving existing operation IDs and `idempotency_key` values).
  - Query by `account_id = ? AND (organisation_id = ? OR workspace_id = ?)` during transition.

## 2. Mandatory Phase 5 Carry-Forward Acceptance Criteria

### P5-F01: Durable Attachment Cleanup (`src/engines/attachments/attachment.service.ts`)
- **Gap:** `cleanupAbandonedFiles()` calls `offlineService.getAllDurableProtectedUris()` which can return `[]` if SQLite is unavailable, risking deletion of active draft/outbox attachments.
- **Fix:**
  - `getAllDurableProtectedUris()` must throw or return `{ ok: false, uris: [] }` when SQLite is uninitialized/unavailable.
  - `cleanupAbandonedFiles()` must **fail closed** (abort cleanup) if durable storage is unavailable.
  - Coordinate cleanup with an in-memory mutex/generation check against concurrent file creation/persistence.

### P5-F02: Mock Session Restoration (`src/engines/session/session.service.ts`)
- **Gap:** `if (appConfig.useMockApi)` at line 341 returns `true` at line 366 before offline/sync recovery runs.
- **Fix:** Extract a single `runPostAuthRecovery(accountId, organisationId, gen)` helper invoked uniformly by fresh login, mock restoration, real restoration, and biometric unlock.

### P5-F03: Offline Retry Reliability (`src/engines/sync/sync.service.ts`)
- **Gap:** `pendingCount` at lines 116 & 177 counts only `status === 'Pending'`, excluding eligible `Failed` items; retry timers are not scheduled after recovery/reconnection.
- **Fix:**
  - Compute `pendingCount` as `(status === 'Pending' || (status === 'Failed' && attempts < MAX_ATTEMPTS))`.
  - Schedule `retryTimer` after `restoreSession` / network reconnect for eligible `Failed` items.
  - Fence timer callbacks by `sessionGeneration` and `accountId` so stale drains never fire after logout or account switch.
  - Test actual timer execution using Jest fake timers (`jest.advanceTimersByTime`), not just `nextRetryAtMs` timestamps.
