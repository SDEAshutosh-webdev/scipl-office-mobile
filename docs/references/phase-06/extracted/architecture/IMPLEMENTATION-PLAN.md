# Implementation Plan & Migration Options Comparison

## 1. Options Comparison

| Criterion | Option A: Hide UI Switcher Only | Option B: Incremental Adaptation (Recommended) | Option C: Full Rewrite |
|---|---|---|---|
| **Security & Isolation** | Weak: still relies on single-workspace header/cache | **Strong**: preserves Keychain, generation fencing, SQLite isolation | High risk of introducing new auth/cache bugs |
| **Multi-Role / Multi-Scope** | Fails: cannot show Division A + Project B simultaneously | **Supported**: `ScopedRoleAssignment[]` + contextual filters | Supported, but high cost |
| **Regression Risk** | Medium (UI/data mismatch) | **Low–Medium** (bounded checkpoints) | Very High |
| **Maintainability** | Poor (legacy workspace debt) | **High** (clean org + scope model) | High, but delayed |
| **Backend Dependency** | Low | **Aligned** with Phase 6A/6B | High |

## 2. Recommended Checkpoints (Option B — Executed in Phase 6+)
1. **Checkpoint 1 (Session & Auth):** Introduce `organisationId`, `ScopedRoleAssignment[]`, `permissionGeneration`, and unified `runPostAuthRecovery` (**P5-F02**). Remove mandatory `WorkspaceSelectScreen` gate.
2. **Checkpoint 2 (Offline & Attachments):** Apply non-destructive SQLite `v3` migration; implement **P5-F01** (fail-closed cleanup) and **P5-F03** (retry timers + `pendingCount`).
3. **Checkpoint 3 (Query Keys & Transport):** Adapt `queryKeys` to `['org', orgId, 'account', accountId, ...]`, `apiClient` to `x-organisation-id`, and `realtimeService` to `org:{orgId}`.
4. **Checkpoint 4 (Unified Dashboard & Filters):** Add `useDashboardFilterStore` (UI-only) and capability-driven widget gating; align with Phase 6 Claude design package.
