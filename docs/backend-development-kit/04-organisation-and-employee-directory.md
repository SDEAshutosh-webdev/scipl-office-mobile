# Section 04 — Organisation & Employee Directory

**Classification:** Provisional Contract · `PDR-01` Pending

## 1. Hierarchy & Ownership
- Organisation -> Divisions -> Departments / Teams / Projects.
- `POST /admin/org-units` rejects duplicate `code`/`name` (`409`) and invalid/cross-org `divisionId` (`400`).
- `DELETE /admin/org-units/:unitType/:id` rejects `409 Conflict` if referenced by employees, departments, tasks, recurrence schedules, attendance records, role scopes, or delegations.

## 2. Atomic Employee Onboarding & Directory
- `POST /admin/employees` validates all fields, multi-memberships (`divisionIds`, `teamIds`, `projectIds`), `reportingManagerId`, and initial `roleAssignments` atomically before committing.
- `todayAttendance` defaults to `'Unknown'` until an actual attendance record exists.
- **Excluded (`PDR-01` Pending):** Do NOT include personal bank details, tax IDs, individual salary figures, or payslip fields in employee onboarding or directory DTOs.
