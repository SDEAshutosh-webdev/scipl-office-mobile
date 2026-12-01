# V58 Dependency-Ordered Alignment Roadmap

No application source code is modified during this assessment. Implementation begins only after Technical Lead approval of this roadmap and resolution of `PRODUCT-DECISIONS-REQUIRED.md`.

## Sprint 3A — Security & Authorisation Closure + Server Summary Contracts
- **Objective:** Close Sprint 2 TL defects #1–#4 without touching UI layout.
- **Reuse:** `canAccessResource`, `hasAnyCapability`, `mockTransport`, `useDashboardHomeQuery`, `TaskListScreen`.
- **Files Affected:** `src/core/api/client.ts`, `src/core/api/mockTransport.ts`, `src/features/tasks/repositories/task.repository.ts`, `src/features/tasks/hooks/useTasks.ts`, `src/features/tasks/screens/TaskListScreen.tsx`, `src/features/dashboard/screens/HomeScreen.tsx`.
- **New Contracts:** `GET /tasks/summary` (`TaskSummaryResponse` with `dueToday` & `overdue`).
- **Security & Tests:** Explicit `tasks.read` / `employees.read` / `attendance.view` / `dashboard.view` checks in `mockTransport` (no membership-only bypass); regression tests proving out-of-scope tasks/employees/dashboard collections return 403 or are absent.
- **Checkpoint Gate:** `tsc`, `eslint`, >=240 Jest tests PASS, Metro + Android Debug/Release PASS.

## Sprint 3B — Configurable Versioned Workflow Engine & Task Lifecycle
- **Objective:** Implement the 6 V58 workflow templates via one data-driven, versioned workflow engine.
- **Reuse:** `AssignTaskScreen`, `TaskDetailScreen`, `TaskActionBar`, `TaskSummaryCard`, `ConfirmationDialog`, `BottomSheet`, `attachmentService`, `offlineService`.
- **Files Affected:** `src/contracts/models.ts`, `src/features/tasks/*`, `src/core/api/mockTransport.ts`, `src/core/api/mockFixtures.ts`, `docs/backend-handover/TASK-MANAGEMENT-CONTRACT.md`.
- **Implementation Scope:** `WorkflowTemplate` config (`general`, `office`, `it`, `qa`, `survey`, `support`), `lifecycleStatus` vs `currentStageCode` vs `pendingRequests` vs `historicalFlags`, 25 workflow actions, Review/QA/QC/Approval/Verification queues, checklists, subtasks/dependencies + cycle validation UI, watchers, hold/extension approval flows.
- **Security & Tests:** Separation of duties, `If-Match` `rowVersion`, `Idempotency-Key`, elevated approvals blocked offline; regression tests per template & negative transition paths.

## Sprint 3C — Organisation Drill-Downs, Compare, Trends & Employee Performance
- **Objective:** Enable `CompareTab` and `TrendsTab` in `MainTabNavigator`, align `DivisionDetailScreen`, `TeamDetailScreen`, `ProjectDetailScreen`, `AttendanceScreen`, and `EmployeeDetailScreen` (operational KPIs only; finance/salary strictly excluded).
- **Reuse:** `DivisionCard`, `KpiStrip`, `PeriodSelector`, `FilterChips`, `HorizontalCardList`, `MainTabNavigator`.
- **Security & Visual Criteria:** Scoped `canAccess` on all org units; light/dark mode + EN/MR + narrow/tablet responsive checks.

## Sprint 3D — Administration, Role & Membership Management + Dependency Hardening
- **Objective:** Align `AdminMatrixScreen`, role/people/unit editors (strictly behind `admin` capability + audit trail), and resolve `npm audit` items (`zod` controlled upgrade + `i18next` unused dependency cleanup) in an isolated dependency checkpoint.
- **Release Gate:** Physical Android & iOS visual/biometric/sound/haptic verification before Phase 6A/6B backend integration.
