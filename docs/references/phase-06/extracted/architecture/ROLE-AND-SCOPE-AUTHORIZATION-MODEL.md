# Role and Scope Authorization Model

**Date:** 2026-11-30 | **Status:** Proposed (Pending TL Review)

## 1. Principle: Scoped Capabilities, Never Global Union
An employee's permissions are **never** merged into an unrestricted global set.
- **Example:** An employee who is `Division Manager` in **Division A** and `Member` in **Project B** has `task.approve` / `task.assign` in `division:A`, but only `task.comment` / `task.update_own` in `project:B`.

## 2. Scope Hierarchy & Data Model
```ts
export type ScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';

export interface ScopedRoleAssignment {
  roleId: string;
  roleCode: 'MD' | 'CTO' | 'DIVISION_MANAGER' | 'PROJECT_MANAGER' | 'TEAM_LEAD' | 'DEVELOPER' | 'TESTER' | 'SURVEYOR' | 'ADMIN' | 'SUPER_ADMIN';
  scopeType: ScopeType;
  scopeId: string; // e.g., orgId, divisionId, teamId, projectId, or employeeId
  capabilities: string[];
}
```

## 3. Client-Side Enforcement (Presentation) vs Server-Side Enforcement (Authority)
- **Client (`can(capability, scopeType, scopeId)`):** Checks if `organisation`-level capability exists OR exact `(scopeType, scopeId)` match exists. Used strictly to show/hide UI actions (e.g., Approve button, Assign button, Admin tab).
- **Server (Authoritative):** Validates JWT + `organisationId` + target resource's `divisionId`/`teamId`/`projectId` on every mutation and query. Returns `403 Forbidden` if revoked mid-session.
- **Revocation Handling:** On `403` or SignalR `permissions.updated` event, client increments `permissionGeneration`, invalidates TanStack Query caches, and re-fetches `/me/profile`.
