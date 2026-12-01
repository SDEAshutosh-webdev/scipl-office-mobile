# Product & Business-Rule Decisions Required (V58 Reconciliation)

Existing approved product decisions take precedence over V58 prototype heuristics until explicitly changed by the Product Owner / Technical Lead.

| ID | Area | V58 Prototype Behaviour | Current Approved Rule | Decision Required |
|---|---|---|---|---|
| **PDR-01** | **Finance / Salary / Budget** | V58 includes `finance` permission, `teamSal`, `divSal`, and budget/cost views. | **Strictly Excluded:** No finance, payroll, salary, budget, or staff-cost-share features. | Confirm continued permanent exclusion across all V58 sprints. |
| **PDR-02** | **Workflow Template Selection** | V58 defines 6 templates (`general`, `office`, `it`, `qa`, `survey`, `support`). | Single generic lifecycle (`Assigned -> InProgress -> InReview -> QA -> Closed`). | Decide whether assigners manually pick a template OR whether it is auto-determined by department/task type (or defaulted with override). |
| **PDR-03** | **Auto-Priority by Days** | V58 `mutate` / `prioByDays` forces `1d = Urgent`, `2–3d = High`, `4+d = Normal`. | Manual priority selection preserved; days-required only calculates due date. | Approve auto-priority default vs. manual override policy. |
| **PDR-04** | **Separation of Duties** | V58 `stagePerm` checks capability; clarify if creator/assignee can approve own work. | Server-authoritative actor & scope rules. | Confirm whether assignee/creator is blocked from approving `review`/`qa`/`qc`/`approval` on their own task. |
| **PDR-05** | **Recurrence & Working Days** | V58 enforces `monthly` day `1–28`, `count` `2–52`, and `isOff`/`divDay` holiday rules. | Server worker owns recurrence; mobile does not invent calendar rules. | Approve monthly 29–31 clamping, count limits, and holiday/working-day calendar rules. |
| **PDR-06** | **Performance Formulas** | V58 `evalAll`/`score`/`rag` computes 14-parameter weighted scores client-side. | No unofficial client-side formulas or rankings; backend-authoritative KPIs only. | Confirm official KPI/score definitions for `Compare`, `Trends`, and `EmployeeDetail` before Sprint 3C. |
| **PDR-07** | **Hold & Extension Policy** | V58 distinguishes `requestHold`/`approveHold` and `requestExtension`/`approveExtension` from direct `hold`/`extend`. | Direct `block`/`resume` only. | Approve who can request vs. approve holds and deadline extensions. |
| **PDR-08** | **Checklist / Dependency Gate** | V58 blocks `submit` if any checklist item is unchecked, dependency is open, or child subtask is open. | No checklist/dependency/subtask gating yet. | Confirm hard-blocking `submit` vs. warning-only policy. |
| **PDR-09** | **Multi-Assignee Execution Semantics** | V58 allows selecting multiple recipients in task assignment. | Bulk assignment fans out into N independent tasks (`BulkCreateTask`). | Decide between independent fan-out tasks, parent+subtask aggregation, or shared multi-owner task execution. |
