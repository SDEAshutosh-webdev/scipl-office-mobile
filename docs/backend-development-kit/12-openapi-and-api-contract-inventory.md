# Section 12 — OpenAPI & API Contract Inventory

**Classification:** Provisional Wire Contract Baseline (`docs/contracts/openapi.yaml` + `docs/backend-handover/*.md`)

## 1. Auth, RBAC & Admin
- `POST /auth/otp/verify`, `GET /me` (live authority, multi-membership `divisionIds`/`teamIds`/`projectIds`, `accountStatus === 'None'` rejected)
- `GET /admin/grantable-catalog`, `GET/POST /admin/roles`, `PATCH /admin/roles/:id/status`
- `POST /admin/role-assignments`, `POST /admin/role-assignments/revoke`, `GET /admin/employees/:id/permissions`
- `GET/POST /admin/delegations`, `PATCH /admin/delegations/:id/revoke`
- `GET/POST /admin/employees`, `PATCH /admin/employees/:id/memberships`, `PATCH /admin/employees/:id/activation`
- `GET /admin/departments`, `POST /admin/org-units`, `DELETE /admin/org-units/:type/:id`, `GET /admin/audit-logs`, `GET/PATCH /admin/config`

## 2. Tasks, Workflow, Requests & Batches
- `GET/POST /tasks`, `POST /tasks/bulk` (creates `assignmentBatchId`), `GET /tasks/batches/:batchId` (`PDR-09`)
- `GET /tasks/eligible-reviewers` (`PDR-04`)
- `POST /tasks/:id/actions` (canonical workflow + SoD boundary `PDR-04`)
- `POST /tasks/:id/change-requests`, `POST /task-change-requests/:id/decide` (`PDR-07`)
- `POST /tasks/recurring`, `POST /tasks/recurring/:id/stop` (`PDR-05`)

## 3. Attendance, Analytics & Executive Financial Insights
- `GET /dashboard/home`, `GET /attendance/summary`, `GET /attendance/records`
- `GET /analytics/compare`, `GET /analytics/trends` (`PDR-06`)
- `GET /finance/summary`, `GET /finance/compare`, `GET /finance/trends` (`PDR-10` — gated by `finance.view`, `finance.compare`, `finance.trends`)
