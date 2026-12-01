# Gate 6 — Unified Workspace Architecture Verification

**Date:** 2026-12-01  
**Baseline:** `54055e4425271656460e82700b04d61e1ed59d65` + Gates 1–5 Security Closure  
**Status:** VERIFIED (10/10 automated scenarios passing)

---

## 1. Repository Audit Summary

A full repository search across `src/`, `tests/`, and `docs/` for legacy multi-workspace constructs (`activeWorkspace`, `activeWorkspaceId`, `workspaceId`, `WorkspaceSelect`, `/me/workspaces`, `x-workspace-id`, `switchWorkspace`, `switchRole`, `workspaceGeneration`) yielded the following classification:

| Category | Locations | Classification | Action Taken |
| --- | --- | --- | --- |
| **Dead UI / Route remnants** | `ProfileSettingsScreen.tsx` (`onSwitchWorkspace` / `"Switch Operational Workspace"` button), `linking.config.ts` (`WorkspaceSelect`), `navigation.types.ts` (`WorkspaceSelect`) | **Obsolete runtime remnant** | **Removed** dead UI button, unused prop, and obsolete route types/deep link. |
| **Internal HTTP cancellation & TanStack Query keys** | `src/core/api/client.ts` (`scopedAbortControllers`, `cancelOrganisationRequests`), `src/core/query/keys.ts` (`['org', organisationId]` prefix, removed `workspaces`, added `userId` & `permissionGeneration` to `taskDetail`, `taskTimeline`, `taskComments`, `employeeDetail`, `notificationList`, `notificationUnreadCount`) | **Cleaned & migrated to `organisationId`** | **Completed** in Gate C; `setOrganisation` cancels stale in-flight requests on org change. |
| **Obsolete mock workspace methods** | `src/core/api/mockTransport.ts` (`listWorkspacesForUser`, `listWorkspaces`) | **Dead mock methods** | **Removed** completely. |
| **Wire DTO compatibility fields** | `src/contracts/models.ts` (`workspaceSelectionRequired: false`, `workspaceId` on legacy login/sync models) | **Provisional backend DTO compatibility** | **Preserved** (`workspaceSelectionRequired` hardcoded `false` in mock auth) pending final backend OpenAPI cleanup. |
| **SQLite Schema v5 ownership columns** | `src/engines/offline/offline.migrations.ts` (`workspace_id` column on drafts/outbox/attachments/metadata) | **Historical SQLite schema compatibility** | **Preserved** per Gate 6 rules; runtime populates `workspace_id` strictly with `organisationId`. |
| **Regression guards & engine tests** | `tests/unit/engine-acceptance.test.ts`, `tests/unit/gate1-gate2.test.ts`, `tests/unit/phase6-unified-workspace.test.ts` | **Negative/historical regression tests** | **Preserved** (asserts `x-workspace-id` is never emitted and `workspaceGeneration` prevents stale callbacks). |

---

## 2. Unified Workspace Verification Matrix (10 Scenarios)

All 10 required scenarios are covered and verified in `tests/unit/gate6-unified-workspace.test.ts`:

1. **Single-role employee:** Signs in directly to unified Home without workspace selection; sees `org-scipl` self-scoped tasks.
2. **Multi-role employee:** Holds simultaneous `division` (`tasks.view`, `divisions.view` on div 1) and `division` (`employees.view` on div 2) roles; sees combined union of authorised collections without switching.
3. **Managing Director:** Organisation-scoped role sees all 4 divisions, teams, and projects in unified workspace.
4. **No obsolete switcher UI/routes:** Verified `WorkspaceSelect` is absent from `linking.config.ts` and `Switch Operational Workspace` is removed from `ProfileSettingsScreen`.
5. **Unified auth contract:** `workspaceSelectionRequired` is `false`; `organisationId` is `'org-scipl'`.
6. **Cache isolation:** `queryKeys.home(...)` separates cache entries by `organisationId`, `userId`, and `permissionGeneration`.
7. **Permission change rotation:** Incrementing `permissionGeneration` rotates TanStack Query keys immediately.
8. **Cross-organisation isolation:** `org-beta` vs `org-scipl` queries return strictly organisation-owned tasks, divisions, and employees.
9. **Sign-out cleanup:** `sessionService.signOut()` clears `isAuthenticated`, `user`, and `capabilities`.
10. **SQLite schema v5 preservation:** `MIGRATIONS` retains `workspace_id` column definitions for backward-compatible local persistence.
