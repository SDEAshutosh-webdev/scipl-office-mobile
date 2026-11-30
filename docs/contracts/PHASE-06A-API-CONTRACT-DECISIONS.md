# Phase 6A API Contract Decisions & Open Questions

**Status:** Pending Joint Technical Lead & Backend Review (Phase 6A)
**Provisional Baseline:** `docs/contracts/openapi.yaml`

## 1. Unified Organisation & Scoped Role Contract
- **User Profile (`GET /auth/me`, `POST /auth/login`):**
  - Must return `accountId`, `employeeId`, `organisationId`, `permissionGeneration`, `roleAssignments: ScopedRoleAssignment[]`, and `memberships: OrganisationalMemberships`.
  - `ScopedRoleAssignment` carries `roleId`, `roleCode`, `scopeType` (`organisation | division | team | project | self`), `scopeId`, and `capabilities: string[]`.
  - Backend remains authoritative for resolving scoped capabilities; mobile client never flattens scoped permissions into global permissions.

## 2. Unified Dashboard & Deduplicated KPIs
- **Dashboard Home (`GET /dashboard/home`):**
  - Accepts optional contextual filters: `period`, `divisionId`, `teamId`, `projectId`.
  - Backend must deduplicate task counts, people counts, and KPI metrics across overlapping scopes when a user holds multiple roles.

## 3. Offline & Idempotency
- **Outbox Operations:**
  - `local_drafts` and `outbox_operations` now carry nullable `organisation_id`, `scope_type`, and `scope_id` (SQLite `v4` non-destructive migration).
  - Backend must honour stable `Idempotency-Key` headers across retries.
