# ADR-001: Unified Organisational Workspace Architecture

- **Status:** Proposed (Analysis & Planning Only)
- **Date:** 2026-11-30
- **Decision:** Adopt **Option B (Incremental Adaptation)** — adapt existing `workspaceId` / `workspaceGeneration` / `queryKeys` / SQLite isolation primitives into a unified `organisationId` + `ScopedRoleAssignment` model with UI-only contextual filters.
- **Rejected Alternatives:**
  - *Option A (Hide UI switcher only):* Fails to support simultaneous multi-role/multi-scope access and causes duplicate KPIs/tasks.
  - *Option C (Full rewrite):* Unnecessary high regression risk; discards battle-tested Phase 4/5 Keychain, SQLite, and generation-fencing infrastructure.
- **Consequences:** Preserves all 184 passing tests' architectural boundaries while enabling Phase 6 Claude design integration and Phase 6A/6B backend alignment.
