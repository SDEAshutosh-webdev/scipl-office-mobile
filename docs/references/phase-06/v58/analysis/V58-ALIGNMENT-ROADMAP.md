# V58 Dependency-Ordered Alignment Roadmap

> **Technical Lead Decision (2026-12-01):** Conditional architecture approval granted for incremental V58 alignment. **Sprint 3A is authorised for implementation.** Sprint 3B+ remain pending Product Owner decisions (`PDR-01`–`PDR-09`).

## Sprint 3A — Security & Authorisation Closure + Summary Contract + Dependency Audit (Authorised)
- **Objective:** Close Sprint 2 TL defects #1–#4, enforce explicit `tasks.read.self` / `tasks.view` permissions (no implicit `assignedBy`/`assignedTo` or membership bypasses), implement `GET /tasks/summary`, investigate `npm audit` critical/high/moderate findings, and complete V58 evidence + canonical workflow specification.
- **Reuse:** `canAccessResource`, `hasAnyCapability`, `mockTransport`, `useDashboardHomeQuery`, `TaskListScreen`, `HomeScreen`.
- **Files Affected:** `src/contracts/models.ts`, `src/core/api/client.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/repositories/task.repository.ts`, `src/features/tasks/hooks/useTasks.ts`, `src/features/tasks/screens/TaskListScreen.tsx`, `src/features/dashboard/screens/HomeScreen.tsx`.
- **Checkpoint Gate:** `tsc`, `eslint`, >=240 Jest tests PASS, Metro + Android Debug/Release PASS.

## Sprint 3B — Configurable Versioned Workflow Engine & Task Lifecycle (Pending PDR-01..09)
- **Objective:** Implement the 6 V58 workflow templates (`general`, `office`, `it`, `qa`, `survey`, `support`) and 25 canonical actions via one data-driven, versioned workflow engine.
- **Reuse:** `AssignTaskScreen`, `TaskDetailScreen`, `TaskActionBar`, `TaskSummaryCard`, `ConfirmationDialog`, `BottomSheet`, `attachmentService`, `offlineService`.

## Sprint 3B-Visual — V58 Home & Task Visual-Alignment Checkpoint (After Workflow Foundation)
- **Objective:** Align Home and Task screens with V58 visual layouts, stage badges, queue tabs, and checklist/request cards once the workflow foundation in Sprint 3B is verified.

## Sprint 3C — Organisation Drill-Downs, Compare, Trends & Employee Performance
- **Objective:** Enable `CompareTab` and `TrendsTab` in `MainTabNavigator`, align `DivisionDetailScreen`, `TeamDetailScreen`, `ProjectDetailScreen`, `AttendanceScreen`, and `EmployeeDetailScreen` (operational KPIs only; finance/salary strictly excluded).

## Sprint 3D — Administration, Granular Permissions & Dependency Hardening
- **Objective:** Align `AdminMatrixScreen`, role/people/unit editors with **granular administrative permissions** (`admin.roles.manage`, `admin.people.manage`, `admin.units.manage`, `admin.audit.view`) and complete controlled `zod` major upgrade assessment.
- **Release Gate:** Physical Android & iOS visual/biometric/sound/haptic verification before Phase 6A/6B backend integration.
