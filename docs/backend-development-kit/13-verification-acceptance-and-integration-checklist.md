# Section 13 — Verification, Acceptance & Phase 6A/6B Integration Checklist

**Classification:** Mandatory Backend Acceptance Gates

## 1. Approved Policy Acceptance Criteria
- [ ] **PDR-02:** Default workflow resolves by `taskType`; unauthorised override returns `403`; authorised override audited; pinned `workflowVersion` preserved.
- [ ] **PDR-03:** Configurable deadline priority suggestion; manual override requires permission and records `suggestedPriority` + `effectivePriority`.
- [ ] **PDR-04:** Self-approval rejected (`403`) at canonical workflow action boundary regardless of designation unless explicit approved exception config + capability exist.
- [ ] **PDR-05:** Configurable working-day & holiday calendars (no hardcoded Sunday); schedule IDs, pinned versions, recipients, and occurrence uniqueness preserved.
- [ ] **PDR-06:** Authoritative KPIs, reporting periods, targets, and `restricted`/`unavailable`/`missing` states returned without client-side formulas.
- [ ] **PDR-07:** Explicit hold/extension request IDs, non-self-approval (`403`), concurrency (`If-Match`), atomic state/due-date update preserving `workflowStageCode`.
- [ ] **PDR-09:** Bulk assignments create independent tasks sharing `assignmentBatchId` with consolidated batch monitoring.
- [ ] **PDR-10:** Independent `finance.*` permissions (`tasks.*`/`admin.*`/`analytics.*` denied), scope filtering enforced, zero individual employee salary fields exposed.

## 2. Pending Decisions (Do Not Implement Until Approved)
- [ ] **PDR-01:** Payroll processing, disbursement, and payslips remain excluded.
- [ ] **PDR-08:** Checklist/dependency/subtask submission hard-blocking remains unimplemented until PO decision.
