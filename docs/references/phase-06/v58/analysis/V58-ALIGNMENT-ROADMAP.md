# V58 Dependency-Ordered Alignment Roadmap

> **Technical Lead Decision (2026-12-01):** Conditional architecture approval granted for incremental V58 alignment. **Sprint 3A is authorised for implementation.** Sprint 3B+ remain pending Product Owner decisions (`PDR-01`–`PDR-09`).

## Sprint 3A — Security & Authorisation Closure + Unified Workspace + Adaptive Dock (Gates 1–10 Complete)
- **Objective:** Close Sprint 2 TL defects #1–#4, enforce fail-closed mock auth (`requireAuthContext`), actor provenance, recipient validation, authorisation before idempotency replay, independent per-collection dashboard permissions, unified workspace verification (remove dead `WorkspaceSelect`/`onSwitchWorkspace`), capability-driven `AdaptiveDockBar` pill, `GET /tasks/summary` timezone/scope guards, `npm audit` remediation (`0 critical, 1 high, 3 moderate`), and canonical 25-action workflow specification + `PDR-09` (`assignmentBatchId` proposal).
- **Checkpoint Gate:** `tsc`, `eslint`, **44/44 Jest suites (279/279 tests)** PASS, Metro + Android Debug/Release PASS.

## Sprint 3B — Configurable Versioned Workflow Engine & Task Lifecycle (Foundation Complete — Pending PDR-01..09)
- **Objective:** Implement the 6 V58 workflow templates (`general`, `office`, `it`, `qa`, `survey`, `support`) and 25 canonical actions via one data-driven, versioned workflow engine (`src/features/tasks/workflow/`), legacy mapper (`legacyTaskMapper.ts`), `StageTracker`/`WorkflowSummaryPanel`, and `WORKFLOW-FOUNDATION-CONTRACT.md`.
- **Reuse:** `AssignTaskScreen`, `TaskDetailScreen`, `TaskActionBar`, `TaskSummaryCard`, `ConfirmationDialog`, `BottomSheet`, `attachmentService`, `offlineService`.

## Sprint 3B-Visual — V58 Home & Task Visual-Alignment Checkpoint (After Workflow Foundation)
- **Objective:** Align Home and Task screens with V58 visual layouts, stage badges, queue tabs, and checklist/request cards once the workflow foundation in Sprint 3B is verified.

## Sprint 3C — Organisation Drill-Downs, Compare, Trends & Employee Performance
- **Objective:** Enable `CompareTab` and `TrendsTab` in `MainTabNavigator`, align `DivisionDetailScreen`, `TeamDetailScreen`, `ProjectDetailScreen`, `AttendanceScreen`, and `EmployeeDetailScreen` (operational KPIs only; finance/salary strictly excluded).

## Sprint 3D — Administration, Granular Permissions & Dependency Hardening
- **Objective:** Align `AdminMatrixScreen`, role/people/unit editors with **granular administrative permissions** (`admin.roles.manage`, `admin.people.manage`, `admin.units.manage`, `admin.audit.view`) and complete controlled `zod` major upgrade assessment.
- **Release Gate:** Physical Android & iOS visual/biometric/sound/haptic verification before Phase 6A/6B backend integration.
