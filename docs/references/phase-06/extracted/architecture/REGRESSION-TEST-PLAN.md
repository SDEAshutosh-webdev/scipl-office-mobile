# Regression Test Plan (13 Mandatory Scenarios)

| # | Scenario | Verification Method |
|---|---|---|
| 1 | Employee holding multiple roles simultaneously | Unit + Integration: verify `can()` evaluates all assigned roles. |
| 2 | Different permissions in different scopes | Unit: Division A Manager cannot approve in Project B where they are Member. |
| 3 | Overlapping responsibilities without duplicated data | Integration: `/dashboard/home` deduplicates tasks/KPIs across overlapping memberships. |
| 4 | No mandatory workspace selection after login | Component/Nav test: login lands directly on unified Home. |
| 5 | Dashboard filters do not reset authentication | Integration: changing division/team/project filter preserves `sessionGeneration`, Keychain, and outbox. |
| 6 | Permission revocation during active sessions | Integration: `403` or `permissions.updated` increments `permissionGeneration` and refreshes `/me/profile`. |
| 7 | Logout during pending operations | Integration: `logout()` cancels in-flight drains and clears active timers. |
| 8 | Process restart with durable drafts and attachments | Unit/SQLite: `v3` migration preserves `workspace_id` rows and `idempotency_key`. |
| 9 | Account switching without data leakage | Integration: Account A -> Account B purges queries, cancels timers, isolates SQLite. |
| 10 | Actual retry execution after network reconnection | Unit (fake timers): `jest.advanceTimersByTime` executes `drainOutbox` for eligible `Failed` items (**P5-F03**). |
| 11 | Safe attachment cleanup when SQLite is unavailable | Unit: `cleanupAbandonedFiles()` aborts (fail-closed) when SQLite throws/unavailable (**P5-F01**). |
| 12 | Authorised notification navigation | Unit: deep link validates `organisationId` + scoped capability before navigating. |
| 13 | Rejection of unauthorised actions | Unit/Integration: `403` / missing capability blocks mutation and surfaces error. |
