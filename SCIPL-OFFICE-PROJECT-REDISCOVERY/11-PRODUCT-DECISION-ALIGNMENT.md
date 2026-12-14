# 11 — Product Decision Alignment

## 1. Alignment Verification (`PDR-01` through `PDR-10`)

| ID | Policy Summary | PO Status (2026-12-02) | Actual Code Alignment (Post-`2778a3f`) | Gap / Notes |
|---|---|---|---|---|
| **PDR-01** | Exclude personal payroll processing, salary disbursement, payslips | **PENDING (Excluded)** | **Aligned:** Zero payroll/payslip UI, DTOs, or endpoints exist | Safe; awaiting final PO close |
| **PDR-02** | Default workflow by task type + authorised override + pinned version | **APPROVED** | **Aligned in UI/Contracts, Unbacked at Runtime:** `TaskCreateRequest` / `AssignTaskScreen` support template selection; `workflowVersion` pinned | Server persistence (`mockTransport` removed) & `tasks.workflow.override` enforcement await backend; `pdr-amendment-policy.test.ts` was deleted in `2778a3f` |
| **PDR-03** | Deadline-based priority suggestion + authorised manual override | **APPROVED** | **Aligned in UI/Contracts:** `AssignTaskScreen` & `models.ts` support suggested vs. override priority | Configurable org threshold endpoint (`tasks.priority.override`) awaits backend |
| **PDR-04** | No self-approval by default (SoD at canonical workflow boundary) | **APPROVED** | **Aligned in `workflowEngine.ts`:** `evaluateWorkflowAction` checks `allowAssigneeSelf` / SoD | Server-side canonical enforcement awaits backend |
| **PDR-05** | Configurable working days and holiday calendars (no hardcoded Sunday) | **APPROVED** | **Aligned in Contracts/UI:** `AppConfigSettings` & `RecurringAssignScreen` | Server recurrence worker & holiday calendar rules await backend |
| **PDR-06** | Backend-authoritative performance calculations | **APPROVED** | **Aligned:** `HomeScreen`, `CompareScreen`, `TrendsScreen`, `DivisionDetailScreen` render server DTOs without client score invention | Backend KPI engine awaits Phase 6B |
| **PDR-07** | Employees request hold/extension; designated authority approves | **APPROVED** | **Aligned in `workflowEngine.ts` & `TaskDetailScreen`:** `requestHold`/`approveHold`/`denyHold`, `requestExtension`/`approveExtension`/`denyExtension` | Backend `TaskChangeRequests` persistence awaits Phase 6B |
| **PDR-08** | Mandatory checklist/dependency/subtask submission gate | **PENDING** | **Aligned (Preserved Safe):** No unapproved hard-blocking gate enforced on `submit` | Do not implement until PO approves |
| **PDR-09** | Multiple assignees -> independent tasks linked by `assignmentBatchId` | **APPROVED** | **Aligned in `models.ts` & `TaskCard`:** `assignmentBatchId` & `POST /tasks/bulk` | Backend `AssignmentBatches` table awaits Phase 6B |
| **PDR-10** | Permission-restricted aggregate financial insights (`finance.*`) | **APPROVED** | **Aligned in UI/Contracts:** `src/contracts/finance.ts`, `src/features/finance/`, `HomeScreen`, `CompareScreen`, `TrendsScreen` gated by `finance.*` | `mockFinanceData.ts` deleted in `2778a3f`; `pdr-amendment-policy.test.ts` deleted; backend ERP boundary pending |

## 2. Conflicting / Outdated Documentation Identified

1. **`docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`:**
   - Top header (lines 5–6) still says `"Current gate: Phase 4A V2 conditionally accepted"`, while bottom entries (lines 482–501) describe Phase 6 Freeze, Mock Removal, and Web Target.
   - Section 1 (line 12) says `"No salary/finance expansion"`, which was **superseded** by `PDR-10` (2026-12-02) in `PRODUCT-DECISION-REGISTER.md`.
2. **`docs/agent-workflow/STATUS.md`:**
   - Lists `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT.zip` as present deliverable, though it is **deleted in the uncommitted working tree**.
   - Does not reflect the uncommitted `.env.example` / `scripts/load-env.js` / `config/index.ts` changes.
3. **`docs/product/FINAL-DESIGN-AND-FLOW-BACKLOG.md`:**
   - Line 11 states UI/flows are frozen, yet `web/` target and `devMockLogin.dev.ts` were added after the freeze.
4. **`AGENTS.md` / `.agents/rules/`:**
   - Do not mention the `web/` (`react-native-web` + Vite) target added in `2778a3f`.
