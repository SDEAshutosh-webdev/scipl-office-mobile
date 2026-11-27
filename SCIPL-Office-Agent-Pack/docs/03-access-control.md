# Identity, role and resource-scoped authorization

Model: Employee identity -> UserAccount -> active session -> selected workspace (role grant + scope) -> capabilities + resource predicates. A role may have many grants for one employee. Scope kind Organisation, Division, Team, Project, Self; parent/child expansion explicit; project-team links many-to-many. Role A in Team A cannot authorize Team B. Default deny; no union across workspaces without explicit policy. Read scope and write scope evaluated separately. Explicit admin delegation is separate from operational visibility. No role names in authorization branches; use stable permission codes.

## Server policy algorithm
1. Authenticate valid session/token, check user/employee active, session revoked, permission version. Resolve workspace from verified membership/grant; never accept authority from client IDs or header alone.
2. Resolve permission code and granted resource scope at request time; verify grant validity, role active, employee membership, scope relationship and delegation. For create use requested target context and recipient; for existing resource load within authorized org and predicate. Filter lists/counts in SQL before paging/aggregation. Deny by default; return 404 for inaccessible resource to avoid existence leak, 403 for known forbidden action, consistent contract.
3. For task writes verify current assignment, scope, state machine, reviewer/QA constraints, rowversion, business invariants. Perform authorization and recheck inside transaction for relevant mutable grants/versions. Derive actor from session. Audit success and security-relevant deny without leaking data.
4. Revocation increments policy version, invalidates cached claims; terminate/revalidate SignalR groups and active sessions on disabled user. Refresh capabilities on switch/foreground and after 401/403; clear scoped persisted cache and old queries. No offline elevated writes.

## Role baseline (proposed, not hard-coded)
| Role | Scope | Typical actions |
|---|---|---|
| MD | Organisation | View aggregate/all permitted employees, assign/bulk, review, close/reopen per workflow, attendance |
| CTO | Delegated division/project | Technical oversight, assign/review within scope |
| Division Head | Division | Assign, review, team/project oversight, attendance |
| Team Lead | Team | Assign, review, people in team |
| Project Manager | Project | Assign, project review, delivery |
| Developer / BA / Support / Surveyor | Self + delegated work | Read own/permitted work, start/update/block/submit/comment |
| Tester / QA | Assigned QA/project scope | QA queue, verify pass/fail; own tasks where granted |
| Admin | Delegated config scope | Onboard, membership, grant authorized roles/permissions |
| Super Admin | Org config | Create admins, role catalogue, delegate; business access separate |

Stable keys in `contracts/permission-catalog.json`. Custom role uses only known permission keys; adding new feature permission requires code support plus seed. Admin cannot grant a permission or scope outside its delegable envelope, create super admin, self-escalate, bypass membership or disable last approved super admin. Require explicit review and audit for elevated grants, revocation and role changes; establish break-glass process. Server computes `allowedActions` on task reads; client never treats a capability as permission to act on arbitrary resource. Role label is presentation, not authority.

## Examples
- Lead in Property Tax team A and developer in Water Billing team B: switching workspace isolates queries. Attempt review in team B using team A grant fails; can submit own work under B developer grant.
- Admin assigned division A cannot onboard or modify division B, or delegate a permission absent from approved grant. Config read does not expose task descriptions.
- Reviewer loses grant between read and action: backend rejects; app refetches and removes action. Revoked notification deep link denied. Assignment across team/project requires recipient membership in allowed context.
- Employee exits team: revoke future access immediately; preserve past assignment history under authorized audit scope. Decide reassignment policy with business owner.
