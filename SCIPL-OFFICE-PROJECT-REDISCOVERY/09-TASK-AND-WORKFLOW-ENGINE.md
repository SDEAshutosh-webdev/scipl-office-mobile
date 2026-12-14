# 09 — Task and Workflow Engine Discovery

## 1. Architecture & Location

The workflow engine lives in `src/shared/workflow/` (zero `core -> features` layer violations):
- `workflow.types.ts` — Stage codes, template codes, canonical action codes, `TaskWorkflowSnapshot`, `WorkflowPolicyBoundaries`.
- `workflowTemplates.ts` — Versioned `WORKFLOW_TEMPLATE_REGISTRY` (`${code}@v${version}`).
- `workflowEngine.ts` — `CANONICAL_ACTION_REGISTRY` (25 canonical actions), `evaluateWorkflowAction`, `discoverAllowedWorkflowActions`.
- `legacyTaskMapper.ts` — Maps legacy `TaskItem` statuses into `TaskWorkflowSnapshot` while preserving unresolved `Hold` stage.

## 2. Supported Templates (`workflowTemplates.ts:33-76`)

| Code | Version | Label | Stage Sequence |
|---|---|---|---|
| `general@v1` | 1 | General | `assigned -> accepted -> working -> closed` |
| `office@v1` | 1 | Office administration | `assigned -> accepted -> working -> approval -> closed` |
| `it@v1` | 1 | IT development | `assigned -> accepted -> working -> review -> qa -> approval -> closed` |
| `qa@v1` | 1 | QA testing | `assigned -> accepted -> working -> review -> closed` |
| `survey@v1` | 1 | Field survey | `assigned -> accepted -> working -> qc -> approval -> closed` |
| `support@v1` | 1 | IT support | `assigned -> accepted -> working -> verification -> closed` |

## 3. Canonical Action Registry & Engine Capabilities

- **25 Canonical Actions:** `accept`, `start`, `progress`, `submit`, `pass`, `reject`, `comment`, `attach`, `check`, `requestHold`, `approveHold`, `denyHold`, `hold`, `resume`, `block`, `unblock`, `requestExtension`, `approveExtension`, `denyExtension`, `extend`, `reassign`, `cancel`, `remind`, `stopRepeat`, `reopen`.
- **Execution vs. Discovery:** `evaluateWorkflowAction` separates `mode: 'discovery'` from `mode: 'execution'`. Execution validates actor, organisation, capability, assignee/designated-reviewer relationship, SoD (`PDR-04`), pinned template & stage membership, `If-Match` concurrency (`rowVersion`), and `Idempotency-Key` (`task.repository.ts:177-197`).
- **Batches, Recurrence, Checklists, Attachments, Requests:**
  - Assignment batches (`assignmentBatchId` per `PDR-09`) are supported in `TaskItem` / `TaskBulkCreateRequest`.
  - Hold & extension requests (`requestHold`/`approveHold`/`denyHold`, `requestExtension`/`approveExtension`/`denyExtension`) preserve underlying `workflowStageCode`.
  - Recurrence (`stopRepeat`), checklists (`check`), attachments (`attach`), and timeline (`GET /tasks/:id/timeline`) are wired in `task.repository.ts`.

## 4. Hardcoded Assumptions & Extensibility for Department-Specific Workflows

- **Hardcoded Assumptions:**
  1. `WORKFLOW_TEMPLATE_REGISTRY` and `WorkflowTemplateCode` (`'general' | 'office' | 'it' | 'qa' | 'survey' | 'support'`) are **statically hardcoded** TypeScript unions and maps (`workflow.types.ts`, `workflowTemplates.ts`).
  2. `STANDARD_STAGE_CAPABILITIES` maps the 5 gate stages (`review`, `qa`, `qc`, `approval`, `verification`) to fixed capability strings.
  3. `AssignTaskScreen.tsx` presents a static 6-template selector.
- **Extensibility Assessment:** The engine **already supports versioned template lookup (`${code}@v${version}`) and pinned `workflowVersion` per task**. Supporting **configurable department-specific workflows** is feasible via **extension** (fetching dynamic `WorkflowTemplateDefinition[]` from a backend `/workflow-templates` endpoint keyed by department/task-type and relaxing the static `WorkflowTemplateCode` union to `string`), without rewriting `evaluateWorkflowAction`.
