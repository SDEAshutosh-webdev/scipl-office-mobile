# Backend Handover Contract — Sprint 3C Organisation & People Experience

## Scope

Defines the backend contract expectations for `DivisionDetailScreen`, `TeamDetailScreen`, `ProjectDetailScreen`, `EmployeeDirectoryScreen`, and `EmployeeDetailScreen`.

## Independent Resource Permissions

- **Task KPIs & Lists:** `tasks.view` / `tasks.read` / `tasks.read.self`
- **Task Assignment Actions:** `tasks.assign` (controls `+ Assign` / `Assign Task` / `Create Task for Project` affordances)
- **Attendance Summaries:** `attendance.view` / `attendance.read_scope` (independent of `divisions.view` or `employees.read`)
- **People Directory & Team Members:** `employees.read` / `employees.view`
- **Review & Approval Workload:** `tasks.review` / `tasks.qa` / `tasks.qc` / `tasks.approve` / `tasks.verify`

## Endpoints & Scalability (1,000+ Employees)

- `GET /divisions/:id/overview?period=` — Returns division metadata, server-aggregated 6-KPI task summary (`Total`, `Open`, `Closed`, `Hold`, `Reopen`, `Done %`), bounded tasks preview, leadership, attendance summary, teams, projects, and people.
- `GET /employees?query=&divisionId=&teamId=&status=&cursor=&pageSize=` — Debounced, cursor-paginated, server-filtered directory supporting 1,000+ employees without loading the full roster into memory.
- `GET /tasks/summary?assignedToId=&divisionId=&period=` — Server-computed 6-KPI sequence excluding `Cancelled` from `open`.
- `GET /tasks/review-queue/summary?divisionId=&employeeId=` — Server-computed pending review/approval/hold/extension counts for authorised reviewers.

## Excluded & Deferred Scope (PDR-01 / PDR-06 / PDR-10)

- No personal payroll, salary, or payslip endpoints.
- No unofficial client-side 14-parameter performance formulas (`PDR-06`).
- Director-level aggregate financial insight (`PDR-10`) remains flagged for explicit Product Owner decision and is not exposed in this build.
