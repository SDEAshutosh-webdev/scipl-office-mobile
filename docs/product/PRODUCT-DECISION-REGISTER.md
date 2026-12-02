# SCIPL Office — Canonical Product Decision Register

**Effective Date:** 2026-12-02  
**Authority:** Product Owner Official Decision Amendment (2 December 2026)  
**Precedence:** This canonical register supersedes conflicting assumptions in earlier Technical Lead recommendations, V58 prototype heuristics, implementation prompts, and provisional backend documentation. Historical design references remain preserved for auditability and are marked superseded where applicable.

---

## Summary Table

| ID | Area | Decision Status | Approval Authority | Approval Date |
|---|---|---|---|---|
| **PDR-01** | Payroll processing scope | **PENDING** (Excluded) | Pending Product Owner | — |
| **PDR-02** | Workflow selection | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-03** | Task priority | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-04** | Self-approval & Separation of Duties | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-05** | Recurring tasks & working-day calendars | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-06** | Performance calculation | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-07** | Hold and deadline extension requests | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-09** | Multiple assignees & assignment batches | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-10** | Executive financial insights | **APPROVED BY PRODUCT OWNER** | Product Owner | 2026-12-02 |
| **PDR-08** | Mandatory checklist, dependency & subtask submission gate | **PENDING** | Pending Product Owner | — |

---

## Detailed Decision Records

### PDR-01 — Payroll Processing Scope
- **Decision ID:** `PDR-01`
- **Approved Policy:** **PENDING.** Personal payroll processing, salary disbursement, bank/tax details, and employee payslip generation remain excluded from the application. *(Supersedes V58 prototype assumptions if any; aligns with `PDR-10` separation where aggregate financial reporting does not grant payroll processing ownership.)*
- **Approval Authority:** Pending Product Owner
- **Approval Date:** Pending
- **Implementation Status:** **Excluded / Not Implemented (Preserved Safe Behaviour)**
- **Affected Frontend Modules:** `src/contracts/admin.ts`, `src/features/administration/screens/EmployeeManagementScreen.tsx`, `src/features/employees/`
- **Affected Backend Contracts:** `ADMINISTRATION-AND-RBAC-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Sections 4 & 9
- **Remaining Implementation Requirements:** None until Product Owner explicitly approves payroll scope.
- **Unresolved Subordinate Business Rules:** Whether payroll integration will ever be read-only from external HRMS/ERP or permanently out of scope.
- **Acceptance Criteria:** Zero payroll processing, bank detail, or payslip UI/endpoints/DTO fields exist in frontend or backend contracts.

### PDR-02 — Workflow Selection
- **Decision ID:** `PDR-02`
- **Approved Policy:** Default the workflow template according to task type, and permit an authorised override. Use configurable task-type-to-workflow mappings, versioned workflow templates, explicit override permission, validation, and audit history. Preserve each assigned task's pinned workflow version.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/contracts/models.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `WORKFLOW-FOUNDATION-CONTRACT.md`, `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 5
- **Remaining Implementation Requirements:** Backend persistence of configurable task-type mappings and workflow template version registry in Phase 6B.
- **Unresolved Subordinate Business Rules:** Exact per-department/task-type mapping table maintained by organisation admins.
- **Acceptance Criteria:** Creating a task resolves default workflow template from task type; unauthorised override returns `403`; authorised override records audit history; existing tasks retain pinned `workflowVersion`.

### PDR-03 — Task Priority
- **Decision ID:** `PDR-03`
- **Approved Policy:** Automatically suggest task priority based on the deadline, and permit authorised manual override. Keep suggestion rules configurable; do not treat the V58 prototype's exact numerical thresholds (`1d=Urgent`, `2-3d=High`, `4+d=Normal`) as immutable approved rules. Record effective priority and applicable override information.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/contracts/models.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 6
- **Remaining Implementation Requirements:** Backend admin configuration endpoint for organisation-level priority day thresholds.
- **Unresolved Subordinate Business Rules:** Final default threshold numbers per organisation.
- **Acceptance Criteria:** Deadline suggests priority using configurable rules; manual override requires permission and records `suggestedPriority`, `effectivePriority`, and override metadata.

### PDR-04 — Self-Approval & Separation of Duties
- **Decision ID:** `PDR-04`
- **Approved Policy:** Employees cannot approve their own work by default. Enforce separation of duties at the canonical workflow action boundary. Validate designated reviewers, verifiers, and approvers. Any permitted exception requires explicit approved configuration and authorisation — never grant an exception solely based on designation (e.g., MD).
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `WORKFLOW-FOUNDATION-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 5
- **Remaining Implementation Requirements:** Backend enforcement on canonical workflow transition endpoints and explicit SoD exception config table.
- **Unresolved Subordinate Business Rules:** Which specific exception roles/cases (if any) may be configured by an organisation.
- **Acceptance Criteria:** Self-approval on `review`/`qa`/`qc`/`approve` is rejected (`403`) at the canonical workflow action boundary regardless of designation unless an explicit approved exception config and permission exist.

### PDR-05 — Recurring Tasks & Working-Day Calendars
- **Decision ID:** `PDR-05`
- **Approved Policy:** Use configurable working days and holiday calendars; do not hardcode Sunday as the universal holiday. Preserve recurrence schedule identities, pinned workflow versions, recipient identities, occurrence uniqueness, and termination semantics.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/contracts/models.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 7
- **Remaining Implementation Requirements:** Backend worker integration with organisation/division holiday calendar tables.
- **Unresolved Subordinate Business Rules:** Detailed calendar scope (organisation vs division override) and holiday conflict behaviour (shift forward vs backward vs skip) remain unresolved and documented.
- **Acceptance Criteria:** Configurable `workingDays` and `holidays` control occurrence scheduling without hardcoded Sunday-only logic; pinned `workflowVersion`, recipient IDs, occurrence uniqueness, and schedule termination are preserved.

### PDR-06 — Performance Calculation
- **Decision ID:** `PDR-06`
- **Approved Policy:** Official performance calculations are backend-authoritative. The frontend displays authoritative metrics, reporting periods, targets, availability, and permission states. Do not invent scores, weights, rankings, or aggregate calculations from partially loaded records.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — BACKEND-AUTHORITATIVE** (frontend displays server metrics; exact backend formulas pending approval)
- **Affected Frontend Modules:** `src/features/analytics/`, `src/features/employees/`, `src/features/dashboard/`
- **Affected Backend Contracts:** `ATTENDANCE-AND-ANALYTICS-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 8
- **Remaining Implementation Requirements:** Backend implementation of approved KPI calculation engine in Phase 6B.
- **Unresolved Subordinate Business Rules:** Exact metric weights, scoring formulas, and RAG thresholds remain subject to formal approval.
- **Acceptance Criteria:** Frontend renders backend-supplied KPIs, periods, targets, and restricted/unavailable states without client-side score invention.

### PDR-07 — Hold and Deadline Extension Requests
- **Decision ID:** `PDR-07`
- **Approved Policy:** Employees submit hold or extension requests; the designated authorised authority approves or rejects the specific request. Require explicit request identity, actor permission, applicable resource scope, concurrency validation, and audit history. Apply approved changes atomically and preserve the underlying workflow stage while a task is on hold. Do not treat direct self-approved hold or extension as the normal execution policy.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/contracts/models.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `WORKFLOW-FOUNDATION-CONTRACT.md`, `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 7
- **Remaining Implementation Requirements:** Backend persistence for `TaskChangeRequests` table and atomic approval/rejection endpoints.
- **Unresolved Subordinate Business Rules:** Escalation timeout if a hold/extension request remains unreviewed.
- **Acceptance Criteria:** Submitting `requestHold`/`requestExtension` creates a pending request with explicit ID; self-approval is rejected (`403`); authorised approval updates task state/due date atomically while preserving `workflowStageCode` and recording audit history.

### PDR-08 — Mandatory Checklist, Dependency & Subtask Submission Gate
- **Decision ID:** `PDR-08`
- **Approved Policy:** **PENDING.** Do not enforce new mandatory checklist, dependency, or subtask hard-blocking rules based solely on earlier recommendations or V58 prototype behaviour. Preserve existing safe behaviour and document unavailable gating.
- **Approval Authority:** Pending Product Owner
- **Approval Date:** Pending
- **Implementation Status:** **PENDING / NOT ENFORCED**
- **Affected Frontend Modules:** `src/features/tasks/`
- **Affected Backend Contracts:** `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 6
- **Remaining Implementation Requirements:** Await Product Owner decision on hard-block vs warning-only policy before implementing gating.
- **Unresolved Subordinate Business Rules:** Whether checklist/dependency/subtask completion blocks `submit` or emits a confirmation warning.
- **Acceptance Criteria:** Existing safe submission flow is preserved without unapproved hard-blocking rules.

### PDR-09 — Multiple Assignees & Assignment Batches
- **Decision ID:** `PDR-09`
- **Approved Policy:** Bulk assignments create independent tasks connected by a common `assignmentBatchId`. Each recipient has independent task identity, acceptance, execution progress, workflow stage, review/approval history, deadline, attachments, activity, and performance accountability. The assignment batch supports consolidated monitoring; do not implement shared execution progress across independent recipient tasks. Parent-child tasks and assignment batches remain distinct concepts.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED** (frontend & dev mock; pending Phase 6A/6B backend)
- **Affected Frontend Modules:** `src/contracts/models.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/`
- **Affected Backend Contracts:** `TASK-MANAGEMENT-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 6
- **Remaining Implementation Requirements:** Backend `AssignmentBatches` table and batch monitoring summary endpoint.
- **Unresolved Subordinate Business Rules:** Batch-level cancellation/reassignment bulk permissions.
- **Acceptance Criteria:** Bulk assignment creates N independent tasks sharing `assignmentBatchId`; updating one task does not mutate sibling execution progress; batch monitoring endpoint aggregates independent task states accurately.

### PDR-10 — Executive Financial Insights
- **Decision ID:** `PDR-10`
- **Approved Policy:** Permission-restricted aggregate financial visibility is officially approved, including aggregate salary expenditure, division/team/project expenditure, recovery summaries, staff cost share, budget utilisation, authorised financial comparison, and authorised historical financial trends. *(Supersedes earlier blanket exclusions in `AGENTS.md` and `PRODUCT-DECISIONS-REQUIRED.md`.)* Financial visibility must remain independently permission-scoped (`finance.view`, `finance.compare`, `finance.trends`); ordinary employees must not receive organisational financial information by default; MD, CTO, managers, and administrators receive financial information only within their explicitly authorised scope; never grant financial access through unrelated administrative or operational permissions; figures are backend-authoritative (using explicitly identified development fixtures while backend is unavailable); never expose individual employee salary records merely because aggregate salary expenditure is authorised.
- **Approval Authority:** Product Owner
- **Approval Date:** 2026-12-02
- **Implementation Status:** **IMPLEMENTED — POLICY ALIGNED (DEV MOCK / NOT DEVICE-VERIFIED)**
- **Affected Frontend Modules:** `src/contracts/finance.ts`, `src/core/api/mockFinanceData.ts`, `src/core/api/mockTransport.ts`, `src/core/api/client.ts`, `src/core/query/keys.ts`, `src/features/finance/`, `src/features/dashboard/screens/HomeScreen.tsx`, `src/features/analytics/screens/CompareScreen.tsx`, `src/features/analytics/screens/TrendsScreen.tsx`
- **Affected Backend Contracts:** `HOME-DASHBOARD-CONTRACT.md`, `ATTENDANCE-AND-ANALYTICS-CONTRACT.md`, `ADMINISTRATION-AND-RBAC-CONTRACT.md`, `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT` Section 9
- **Remaining Implementation Requirements:** Phase 6A/6B integration with authoritative SCIPL ERP/accounting/payroll aggregate reporting boundary; physical Android/iOS visual verification.
- **Unresolved Subordinate Business Rules:** Exact source accounting/ERP system boundaries, currency/fiscal-year cutoffs, and official recovery/budget calculation formulas.
- **Acceptance Criteria:** Independent `finance.*` permissions gate all financial views; `tasks.*`/`admin.*`/`analytics.*` do not grant financial access; scope filtering (`organisation`/`division`/`team`/`project`) enforced; revoked financial access clears cached data; valid zero/unavailable/restricted/missing states are distinguishable; zero individual employee salary fields exposed.
