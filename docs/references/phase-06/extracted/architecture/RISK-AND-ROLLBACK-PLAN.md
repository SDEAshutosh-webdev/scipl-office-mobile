# Risk and Rollback Plan

| Risk | Severity | Mitigation |
|---|---|---|
| **Permission Leakage Across Scopes** | Critical | Never merge capabilities globally; enforce `(scopeType, scopeId)` match on client and authoritative check on server. |
| **Offline Data Loss During Migration** | High | Non-destructive `v3` migration (keep `workspace_id`, backfill `organisation_id`); fail-closed attachment cleanup (**P5-F01**). |
| **Stale Outbox Drain After Account Switch** | High | Fence all `retryTimer` callbacks with `sessionGeneration` + `accountId` (**P5-F03**). |
| **Filter Changes Triggering Auth/Cache Reset** | Medium | Store filters in dedicated `useDashboardFilterStore`, completely decoupled from `sessionGeneration` and Keychain. |

## Rollback Strategy
- Each Phase 6 checkpoint is committed atomically on `main` (or feature branch).
- Because SQLite `v3` is additive (retains `workspace_id` and existing rows), rolling back the app binary/JS bundle does not corrupt existing offline drafts or outbox items.
