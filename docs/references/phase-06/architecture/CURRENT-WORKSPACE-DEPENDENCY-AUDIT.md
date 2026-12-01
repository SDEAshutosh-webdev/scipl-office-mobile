# Current Workspace Dependency Audit

**Date:** 2026-11-30
**Baseline Commit:** `9035296` (Phase 5 Final Targeted Closure)
**Scope:** Analysis & Planning Only (No source modifications)

## 1. Executive Summary

The current SCIPL Office mobile client (`src/`) models multi-tenancy and role-scoped access through a **client-side workspace-switching paradigm** (`workspaceId`, `activeWorkspaceId`, `workspaceGeneration`, `selectWorkspace`). Every authenticated user receives a `workspaces: Workspace[]` array, selects one `activeWorkspaceId`, and all API requests, TanStack Query caches, SQLite drafts/outbox records, and SignalR subscriptions are partitioned by that single active `workspaceId`.

Across `src/`, **29 files** reference `workspace` concepts. Under the approved unified product direction—where one authenticated employee belongs to one organisation and simultaneously holds multiple roles across multiple divisions, teams, and projects—this workspace-switching layer is a **structural mismatch** for presentation/filtering, though its underlying **isolation primitives** (generation counters, request cancellation, SQLite account scoping) remain valuable.

## 2. Inventory of Workspace Dependencies

| Symbol / Mechanism | Primary Locations | Actual Current Responsibility | Unified Model Disposition |
|---|---|---|---|
| `workspaceId` | `src/contracts/models.ts`, `src/core/api/client.ts`, `src/engines/offline/offline.service.ts`, `src/engines/sync/sync.service.ts`, `src/engines/realtime/realtime.service.ts` | Partition key for API requests, offline SQLite rows (`local_drafts`, `outbox_operations`, `offline_file_refs`), and SignalR groups. | **ADAPT** to `organisationId` (tenant/org isolation) + optional `scopeContext` (division/team/project). |
| `activeWorkspaceId` | `src/engines/session/session.service.ts`, `src/core/storage/secureStorage.ts`, `src/navigation/RootNavigator.tsx`, feature hooks (`useTasks.ts`, `useTeams.ts`, etc.) | Tracks the currently selected workspace in Zustand & Keychain; used as the root key in `queryKeys.all(activeWorkspaceId)`. | **ADAPT** to `activeOrganisationId` (single org context) + UI-only `dashboardFilters` (not stored in Keychain). |
| `workspaceGeneration` | `src/engines/session/session.service.ts`, `src/features/tasks/hooks/useTasks.ts`, `src/engines/feedback/feedback.service.ts` | Monotonic counter incremented on `selectWorkspace`, `login`, and `logout` to fence stale async mutations and feedback. | **KEEP** for session/org/permission-epoch fencing (`sessionGeneration` + `permissionGeneration`), remove from filter changes. |
| `selectWorkspace` / `switchWorkspace` | `src/engines/session/session.service.ts`, `src/features/auth/screens/WorkspaceSelectScreen.tsx` | Mutates `activeWorkspaceId`, increments `workspaceGeneration`, cancels in-flight requests, clears/switches `apiClient` header, reconnects SignalR. | **REMOVE** mandatory workspace switching; replace with non-destructive dashboard/list filter state. |
| `WorkspaceSelectScreen` / `WorkspaceSwitcher` | `src/features/auth/screens/WorkspaceSelectScreen.tsx`, `src/features/dashboard/screens/HomeScreen.tsx` | Forces user to pick a workspace when multiple exist or switch contexts manually. | **REMOVE** in Phase 6 (after Claude design review); replace with unified Home + contextual filter chips. |
| `x-workspace-id` header | `src/core/api/client.ts:99` | Sends `config.headers['x-workspace-id'] = this.workspaceId` on every HTTP request. | **ADAPT** to `x-organisation-id` (or omit if derived from JWT/session on backend; TBD in Phase 6A). |
| `queryKeys.all(workspaceId)` | `src/core/query/keys.ts` | Prefixes all TanStack Query keys with `['workspace', workspaceId, ...]`. | **ADAPT** to `['org', organisationId, 'account', accountId, ...]` + normalized filter params. |
| `workspaces[].capabilities` | `src/engines/session/session.service.ts`, `src/contracts/models.ts` | Flat `string[]` of capabilities tied to the active workspace. | **REPLACE** with scoped capability map (`organisation`, `division`, `team`, `project`, `self`). |
| SQLite `workspace_id` column | `src/engines/offline/offline.migrations.ts`, `src/engines/offline/offline.service.ts` | `NOT NULL` column in `local_drafts`, `outbox_operations`, `offline_file_refs` with composite indexes `(account_id, workspace_id, ...)`. | **ADAPT** non-destructively: retain column for backward compatibility, populate with `organisationId` (or `'default'`), add `scope_type`/`scope_id` if needed. |

## 3. Files Referencing `workspace` in `src/` (29 Files)

1. `src/contracts/models.ts`
2. `src/core/api/client.ts`
3. `src/core/api/mockFixtures.ts`
4. `src/core/api/mockTransport.ts`
5. `src/core/query/keys.ts`
6. `src/core/storage/secureStorage.ts`
7. `src/engines/attachments/attachment.service.ts`
8. `src/engines/attachments/attachment.types.ts`
9. `src/engines/feedback/feedback.service.ts`
10. `src/engines/notifications/notification.service.ts`
11. `src/engines/notifications/notification.types.ts`
12. `src/engines/offline/offline.migrations.ts`
13. `src/engines/offline/offline.service.ts`
14. `src/engines/realtime/realtime.service.ts`
15. `src/engines/session/session.service.ts`
16. `src/engines/sync/sync.service.ts`
17. `src/engines/sync/sync.types.ts`
18. `src/engines/voice/voice.service.ts`
19. `src/features/administration/screens/AdminMatrixScreen.tsx`
20. `src/features/auth/hooks/useAuth.ts`
21. `src/features/auth/repositories/auth.repository.ts`
22. `src/features/auth/screens/LoginScreen.tsx`
23. `src/features/auth/screens/WorkspaceSelectScreen.tsx`
24. `src/features/dashboard/screens/HomeScreen.tsx`
25. `src/features/tasks/hooks/useTasks.ts`
26. `src/i18n/en.json`
27. `src/i18n/mr.json`
28. `src/native/adapters/audio.adapter.ts`
29. `src/navigation/linking.config.ts`
