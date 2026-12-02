# Section 05 — Workflow Configuration (`PDR-02`) & Separation of Duties (`PDR-04`)

**Classification:** Approved Policy (`PDR-02`, `PDR-04` approved 2026-12-02) · Provisional Wire Contract

## 1. Workflow Selection & Versioning (`PDR-02`)
- Maintain versioned `WorkflowTemplate` definitions (`general`, `office`, `it`, `qa`, `survey`, `support`) and configurable `TaskTypeWorkflowMapping` per organisation.
- On task creation, resolve the default template from `taskType`.
- If the assigner specifies a different `workflowTemplateCode`, require explicit `tasks.workflow.override` permission (`403` otherwise) and record an audit log entry (`WORKFLOW_TEMPLATE_OVERRIDDEN` with `workflowOverrideReason`).
- Pin `workflowTemplateCode` and `workflowVersion` on each task's `TaskWorkflowSnapshot` so template upgrades never mutate in-flight tasks.

## 2. Separation of Duties (`PDR-04`)
- Validate designated reviewers/verifiers/approvers at assignment (`GET /tasks/eligible-reviewers`) and reject workflows with zero eligible verifiers (`400`).
- Enforce SoD at the **canonical workflow action boundary** (`approveReview`, `rejectReview`, `passQA`, `failQA`, `close`, `approveHold`, `approveExtension`): reject (`403`) when `actorEmployeeId == task.assignedToId` or `actorEmployeeId == task.assignedById`.
- **Exception Boundary:** Never grant SoD exceptions solely by designation (e.g. `MD`). Exceptions require both an explicit approved organisation SoD exception configuration AND explicit `tasks.sod.exception` capability.
