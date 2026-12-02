# Section 02 — Backend Architecture & Module Ownership

**Classification:** Approved Architecture (Phase 6A/6B)

## 1. Technology Stack
- **Runtime:** ASP.NET Core Web API on `.NET 10 LTS` (subject to existing platform compatibility).
- **Database:** SQL Server with **EF Core** for transactional writes and **Dapper** for complex aggregate/analytical queries.
- **Architecture Style:** Modular Monolith with Vertical Slice Application Use Cases and Clean Architecture dependency direction.
- **Real-time & Background:** SignalR for live updates; `.NET Worker Service` with Transactional Outbox for recurrence, notifications, and async projections.
- **Observability:** Structured logging and OpenTelemetry.

## 2. Backend Module Ownership (13 Modules)
1. **Identity & Authentication** — OTP/JWT issuance, refresh token rotation, account provisioning status (`Active`/`Deactivated`/`None`).
2. **Organisation & Employee Directory** — Organisations, Divisions, Departments, Teams, Projects, Employee Master references (no payroll master duplication).
3. **Access Control & Scoped RBAC** — Custom roles, scoped role bindings, grant-authority checks, time-bounded delegations, audit trail.
4. **Workflow Configuration & SoD** — Versioned workflow templates, task-type mappings (`PDR-02`), separation-of-duties boundary (`PDR-04`).
5. **Task Management & Execution** — Task lifecycle, priority suggestion/override (`PDR-03`), assignment batches (`PDR-09`), hold/extension requests (`PDR-07`).
6. **Recurrence & Working Calendars** — Configurable working-day & holiday calendars (`PDR-05`), unique occurrence generation, schedule termination.
7. **Dashboard & Reporting** — Deduplicated Home KPIs, period/scope filtering.
8. **Attendance Integration** — Read/write attendance summaries & records with identical scope/filter parity.
9. **Performance & Analytics** — Backend-authoritative KPIs (`PDR-06`), Compare, and Trends.
10. **Executive Financial Insights Reporting Boundary** — Permission-scoped aggregate financial summaries, comparisons, and trends (`PDR-10`), consuming external SCIPL ERP/HRMS/accounting sources without owning payroll (`PDR-01` pending).
11. **File & Attachment Management** — Multipart binary upload, ownership validation, AV scan pipeline.
12. **Notifications & Realtime** — FCM/APNs registration, deep-link payload validation, SignalR scope groups.
13. **Audit & System Operations** — Immutable actor-attributed audit logs, organisation configuration, outbox processor.
