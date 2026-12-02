# Administration, RBAC & Data-Correctness Backend Handover Contract

**Status:** Provisional Frontend-Implemented Contract (Phase 6 -> Phase 6A Joint Review)  
**Scope:** Administration, Organisation Management, Employee Onboarding, Custom Roles, Scoped RBAC, Delegations, Audit Events, App Config, and Data-Correctness Corrections.

## 1. Independent Administration Capabilities

Administration MUST NOT use a single monolithic `admin.manage` capability. The backend must enforce independent resource permissions:

| Capability | Resource / Operation |
|---|---|
| `org.units.manage` (or `divisions.manage`, `teams.manage`, `projects.manage`) | Create, update, activate/deactivate, delete Divisions, Departments, Teams, Projects |
| `employees.manage` | Onboard employees, manage account lifecycle (`Active`/`Deactivated`), verification status |
| `memberships.manage` | Assign/revoke Division, Team, Project memberships and reporting manager |
| `roles.read` / `roles.manage` | Inspect capability matrix, create/toggle custom roles, assign/revoke scoped roles |
| `delegations.read` / `delegations.manage` | View, create, and revoke time-bounded authority delegations |
| `audit.view` | Inspect actor-attributed administration audit log |
| `config.manage` | Read and update organisation-level application configuration |

## 2. Organisation Management Endpoints

- `GET /admin/departments` -> `DepartmentItem[]`
- `POST /admin/org-units` -> `{ unitType: 'division' | 'department' | 'team' | 'project', id?, name, code?, divisionId?, leaderId?, isActive? }`
  - Rejects duplicate `code`/`name` (`409 Conflict`).
  - Rejects missing/unknown/cross-org parent `divisionId` (`400 Validation Error`).
- `DELETE /admin/org-units/:unitType/:id` -> `{ deleted: true }`
  - Rejects `409 Conflict` if referenced by active/historical tasks or child units.

## 3. Employee Onboarding & Lifecycle Endpoints

- `GET /admin/employees` -> `AdminEmployeeRecord[]` (keeps `id` separate from `accountId`, includes `verificationStatus: 'Pending' | 'Verified'` and `accountStatus: 'Active' | 'Deactivated' | 'None'`).
- `POST /admin/employees` -> `AdminEmployeeOnboardRequest`
  - Prevalidates all fields, `divisionId`/`divisionIds`/`teamId`/`teamIds`/`projectIds`/`reportingManagerId`, and all initial `roleAssignments` (including scoped grant authority) atomically before mutating any state.
  - Rejects duplicate `employeeCode` or `phone` (`409 Conflict`).
  - Does not default `todayAttendance` to `'Present'` (`'Unknown'` until actual attendance record exists).
  - Payroll, bank details, and payslip fields are permanently excluded (`PDR-01`).
- `PATCH /admin/employees/:employeeId/memberships` -> `{ divisionId, divisionIds?, teamId?, teamIds?, projectIds?, reportingManagerId? }` (requires `memberships.manage` or `employees.manage` at target resource scope).
- `PATCH /admin/employees/:employeeId/activation` -> `{ isActive: boolean }`
  - Rejects self-deactivation (`403 Forbidden`); deactivated employees/accounts and employees with `accountStatus === 'None'` are rejected on login (`POST /auth/otp/verify`), `GET /me`, and protected requests (`401`/`403`). Live authenticated authority resolves current effective role assignments on every protected request rather than trusting stale client-supplied `roleAssignments`.

## 4. Custom Roles & Scoped RBAC Endpoints

- `GET /admin/grantable-catalog` -> `{ grantableCapabilities, hasOrganisationScope, divisions }` (used by UI to show only grantable capabilities and authorised scope choices).
- `GET /admin/roles` -> `CustomRoleDefinition[]`
- `POST /admin/roles` -> `{ code, name, description?, capabilities[] }`
  - Rejects duplicate `code` (`409 Conflict`).
  - **Scoped grant-authority guard:** Rejects `403 Forbidden` if any capability exceeds the actor's grant authority.
- `PATCH /admin/roles/:roleId/status` -> `{ isActive: boolean }`
  - Protects essential system roles (`MD`) from deactivation (`403 Forbidden`).
  - Deactivating a role removes its effective permissions from assigned employees while preserving historical assignments and audit logs; reactivation requires scoped grant authority covering all affected existing assignments.
- `POST /admin/role-assignments` -> `{ employeeId, roleId, scopeType, scopeId }`
  - **Scoped operation & grant-authority guard:** Validates `roles.manage` at the target resource scope separately from capability possession/grant authority. Actor cannot grant a division-scoped capability at `organisation` scope or across divisions (`403 Forbidden`).
  - **Self-escalation guard:** Rejects `403 Forbidden` if `employeeId === actorEmployeeId`.
  - **Cross-organisation guard:** Rejects `403 Forbidden` if target employee or scope is outside actor's organisation.
  - Supports multiple concurrent scoped role assignments per employee without flattening to `organisation` scope.
- `POST /admin/role-assignments/revoke` -> `{ employeeId, roleId, scopeType, scopeId }` (enforces target employee organisation ownership and scoped `roles.manage` `403`)
- `GET /admin/employees/:employeeId/permissions` -> `ScopedRoleAssignment[]` (enforces target employee organisation ownership and scoped `roles.read` `403`; excludes inactive roles and merges active unrevoked/unexpired delegations)

## 5. Delegations, Audit & Configuration Endpoints

- `GET /admin/delegations` -> `RoleDelegationItem[]` (computes effective status from `startsAtUtc <= now < validUntilUtc`, non-revoked status, and delegator active/grant authority).
- `POST /admin/delegations` -> `{ delegateeId, role, delegatedCapabilities[], scopeType, scopeId, startsAtUtc, validUntilUtc }`
  - Rejects self-delegation (`400`), `startsAtUtc >= validUntilUtc` (`400`), and capabilities exceeding delegator's authority (`403`). Future delegations (`startsAtUtc > now`) are stored enabled (`revokedAtUtc` unset) and take effect automatically when `now >= startsAtUtc`.
- `PATCH /admin/delegations/:id/revoke` -> `RoleDelegationItem`
- `GET /admin/audit-logs` -> `AuditLogItem[]` (records real authenticated `actorAccountId`, `actorEmployeeId`, `action`, `target`, `timestampUtc`; no `WORKSPACE_SWITCHED` events).
- `GET /admin/config` & `PATCH /admin/config` -> `AppConfigSettings`

## 6. Data-Correctness & Attachment Binary Upload Contract Updates

- **Binary Attachment Upload (`POST /attachments/upload`):**
  - Production uses `multipart/form-data` (`file` binary part with `{ uri, name, type }`, `localId`, `sizeBytes`, optional `sha256`) via `MultipartAttachmentUploadProvider`.
  - Server issues authoritative `id` and `scanStatus`; task association enforces uploader ownership (`uploadedByAccountId` / `uploadedByEmployeeId`) or explicit sharing (`403 Forbidden` on cross-account/foreign-org, `409` on duplicate).
- **Eligible Reviewers (`GET /tasks/eligible-reviewers`):**
  - Params: `workflowTemplateCode`, `stageCode`, `divisionId`, `teamId`, `projectId`, `excludeEmployeeId`.
  - Server validates stage capability, scope, and separation of duties; rejects assigning workflows with zero eligible verifiers (`400`).
- **Resource Ownership:** `TaskItem` persists `divisionId`, `teamId`, `projectId`; filtering and permission evaluation use IDs rather than display names.
- **Organisation Summaries:** Restricted KPIs return `null` (with `isTasksRestricted` / `isAttendanceRestricted`) rather than `0`.
- **Attendance & Analytics:** `GET /attendance/summary` and `GET /attendance/records` share identical scope, `from`/`to`/`timeZone`, and filter validation; `GET /analytics/compare` returns metric-level `null` when lacking task or attendance permissions; `GET /analytics/trends` rejects org-wide queries from division-scoped managers (`403`).
