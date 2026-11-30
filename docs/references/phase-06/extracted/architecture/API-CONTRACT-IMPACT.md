# API Contract Impact (Provisional — Phase 6A)

**Note:** Proposals only. Final joint backend/frontend approval remains **Phase 6A**; real backend integration remains **Phase 6B**.

| Area | Current Provisional Contract | Proposed Unified Contract Change |
|---|---|---|
| **User Profile (`/me/profile`)** | Returns `user` + `workspaces[]` | Return `accountId`, `employeeId`, `organisationId`, `organisationName`, `memberships[]`, `roleAssignments[]`. |
| **Role Assignments & Capabilities** | Flat `workspaces[].capabilities: string[]` | Scoped `roleAssignments: { roleCode, scopeType, scopeId, capabilities[] }[]`. |
| **Organisation Memberships** | Implicit via `workspaces[]` | Explicit `memberships: { divisions[], teams[], projects[] }`. |
| **Dashboard Aggregation** | `GET /dashboard/home` with `x-workspace-id` | `GET /dashboard/home?period=&divisionId=&teamId=&projectId=` with server-side deduplication across overlapping scopes. |
| **Employee Search** | Scoped by `x-workspace-id` | Scoped by `organisationId` + optional `divisionId`/`teamId`/`projectId` filter. |
| **Task Management** | `x-workspace-id` header | `x-organisation-id` header; task DTO includes `divisionId`, `teamId`, `projectId`, `allowedActions[]`. |
| **Attendance** | `x-workspace-id` header | `x-organisation-id` header; `from`/`to`/`timeZone` unchanged. |
| **Notifications** | Workspace-scoped deep links | Org-scoped deep links with `targetType`, `targetId`, `scopeType`, `scopeId`. |
| **Realtime Subscriptions** | `workspace:{workspaceId}` group | `org:{organisationId}` and `user:{employeeId}` groups; emit `permissions.updated` on revocation. |
| **Offline Operations** | `workspaceId` in outbox metadata | `organisationId` + `Idempotency-Key` + `If-Match` unchanged. |
