# ADR 0003: Server-State Management via TanStack Query & Tenancy Isolation

## Status
Accepted

## Context
Mobile enterprise applications require caching, background refetching, request deduplication, and offline hydration. Storing remote data in global client stores like Zustand leads to stale cache leaks, lack of request deduplication, and memory overhead. Furthermore, switching operational workspaces (e.g. from Global MD to Ward Team Lead) must never display cross-tenancy data.

## Decision
1. **TanStack Query** manages 100% of remote server-state, query caching, pagination, and optimistic updates.
2. **Tenancy-Isolated Query Keys**: Every query key embeds the active `workspaceId` (e.g. `['tasks', workspaceId, filters]`).
3. **Workspace Switching Isolation**: When the user switches workspaces, the `sessionService` calls:
   ```ts
   await queryClient.cancelQueries();
   queryClient.clear();
   ```
   ensuring any in-flight requests from the previous scope are aborted and cached data is purged before the new workspace mounts.
4. **Zustand** is restricted strictly to transient client-side UI states (`session`, `sync`, `feedback`, `preferences`).

## Consequences
- **Positive**: Guaranteed multi-tenant data isolation; zero stale cache leakage across roles.
- **Positive**: Automatic background refetching on app focus and network reconnection.
- **Trade-off**: Requires systematic cache invalidation on mutations (`queryClient.invalidateQueries(...)`).
