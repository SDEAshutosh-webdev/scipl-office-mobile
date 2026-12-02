# SCIPL Office — Frontend Final Acceptance Backlog (V58)

**Date:** 2026-12-02  
**Baseline:** Bare React Native CLI `0.88.1` · TypeScript Strict · New Architecture · Hermes · TanStack Query · Zustand

> **Status Legend:** `VERIFIED COMPLETE` · `IMPLEMENTED — NOT VERIFIED` (code & unit/integration tests pass, physical runtime/device screenshots pending) · `PARTIAL` · `BLOCKED` · `DEFERRED` · `NOT APPROVED` (production release)

## 1. Honest Screen & Feature Acceptance Inventory

| Feature / Screen | Implemented Source | Permissions | Acceptance Status | Visual Status | Mock Dependency | Regression Tests | Native Evidence |
|---|---|---|---|---|---|---|---|
| **Login & OTP** | `src/features/auth/screens/LoginScreen.tsx` | Public / Unauthenticated | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.authenticateMockIdentity` | `session.test.ts`, `phase6-final-acceptance-integration.test.ts`, `phase6-closure-patch-regression.test.ts` | Prior Android Release launch (`HA2392P0`); current sprint `adb` BLOCKED |
| **App Lock & Biometrics** | `AppLockScreen.tsx`, `appLock.service.ts` | Authenticated | **BLOCKED (hardware)** | IMPLEMENTED — NOT VERIFIED | None (Keychain native) | `appLock.test.ts` | Physical biometric sensor BLOCKED (`HA2392P0` lacks sensor) |
| **Home Dashboard** | `HomeScreen.tsx`, `dashboard.repository.ts` | `dashboard.view` + widget caps | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.getDashboardHome` | `phase6-home-dashboard.test.tsx`, `gate-a-home-closure.test.ts` | Physical runtime BLOCKED (no device attached) |
| **Adaptive Dock Navigation** | `AdaptiveDockBar.tsx`, `navigationRegistry.ts`, `MainTabNavigator.tsx` | Capability-driven union | **VERIFIED COMPLETE** (unit/UI) / **BLOCKED** (device) | IMPLEMENTED — NOT VERIFIED | `mockTransport` | `gate7-adaptive-dock.test.tsx`, `navigation.test.ts` | Physical runtime BLOCKED |
| **Task List & Review Queue** | `TaskListScreen.tsx`, `task.repository.ts` | `tasks.view` / `tasks.read.self` / `tasks.review` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.listTasks`, `listReviewQueue` | `sprint3b-task-closure.test.tsx`, `gate-d-tasks-tab.test.ts` | Physical runtime BLOCKED |
| **Task Detail, Workflow & Attachments** | `TaskDetailScreen.tsx`, `StageTracker.tsx`, `attachmentUpload.provider.ts` | `tasks.view` + action caps | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `DevSimulatedAttachmentUploadProvider` | `attachments.test.ts`, `gate-c-data-correctness.test.ts` | Physical camera/file picker BLOCKED |
| **Assign / Bulk / Recurring** | `AssignTaskScreen.tsx`, `BulkAssignScreen.tsx`, `RecurringAssignScreen.tsx` | `tasks.assign`, `tasks.assign.bulk` | **PARTIAL** (`PDR-02`..`PDR-09` pending PO) | IMPLEMENTED — NOT VERIFIED | `mockTransport.getEligibleReviewers`, `createTask` | `gate-c-task-assignment.test.ts`, `gate-c-closure-acceptance.test.tsx` | Physical runtime BLOCKED |
| **Division / Team / Project** | `DivisionDetailScreen.tsx`, `TeamDetailScreen.tsx`, `ProjectDetailScreen.tsx` | `divisions.view`, `teams.view`, `projects.view` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.getDivisionOverview` | `sprint3c-organisation-experience.test.tsx` | Physical runtime BLOCKED |
| **Employee Directory & Detail** | `EmployeeDirectoryScreen.tsx`, `EmployeeDetailScreen.tsx` | `employees.view` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.listEmployees` | `gate-b-employee-search.test.ts`, `employees.test.ts` | Physical runtime BLOCKED |
| **Attendance** | `AttendanceScreen.tsx`, `attendance.repository.ts` | `attendance.view` / `attendance.read_scope` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockAttendanceRecords` | `sprint3d-attendance-analytics.test.tsx`, `gate-c-data-correctness.test.ts` | Physical runtime BLOCKED |
| **Compare & Trends** | `CompareScreen.tsx`, `TrendsScreen.tsx` | `analytics.compare`, `analytics.trends` | **PARTIAL** (`PDR-06` formulas pending PO) | IMPLEMENTED — NOT VERIFIED | `mockTransport.getCompareAnalytics`, `getTrendAnalytics` | `sprint3d-attendance-analytics.test.tsx` | Physical runtime BLOCKED |
| **Notifications / Alerts** | `NotificationInboxScreen.tsx` | `notifications.view` / `alerts.view` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.listNotifications` | `notifications.test.ts` | Real FCM/SignalR DEFERRED (Phase 6B) |
| **Admin Hub & Matrix** | `AdminMatrixScreen.tsx` | Granular admin caps | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport` | `admin.test.ts`, `gate-m-admin-rbac.test.ts` | Physical runtime BLOCKED |
| **Org Management** | `OrgManagementScreen.tsx` | `org.units.manage` / unit `.manage` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.upsertOrgUnit`, `deleteOrgUnit` | `gate-m-admin-rbac.test.ts` | Physical runtime BLOCKED |
| **Employee Onboarding** | `EmployeeManagementScreen.tsx` | `employees.manage` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.onboardEmployee` | `phase6-final-acceptance-integration.test.ts`, `phase6-closure-patch-regression.test.ts` | Physical runtime BLOCKED |
| **Custom Roles & Scoped RBAC** | `RoleManagementScreen.tsx` | `roles.read`, `roles.manage` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.createCustomRole`, `assignScopedRole` | `phase6-final-acceptance-integration.test.ts`, `phase6-closure-patch-regression.test.ts` | Physical runtime BLOCKED |
| **Delegations & Audit** | `DelegationManagementScreen.tsx`, `AuditLogScreen.tsx` | `delegations.manage`, `audit.view` | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | `mockTransport.createDelegation`, `listAuditLogs` | `phase6-final-acceptance-integration.test.ts`, `phase6-closure-patch-regression.test.ts` | Physical runtime BLOCKED |
| **Profile & Settings** | `ProfileSettingsScreen.tsx` | Authenticated | **IMPLEMENTED — NOT VERIFIED** | IMPLEMENTED — NOT VERIFIED | None (local prefs/Keychain) | `feedback.test.ts`, `i18n.test.ts` | Physical audio/haptics BLOCKED |
| **Finance / Payroll / Payslips** | Excluded | None | **DEFERRED / EXCLUDED (`PDR-01`, `PDR-10`)** | N/A | N/A | N/A | N/A |
| **Production Release** | All | All | **NOT APPROVED** | — | Disabled in release (`__DEV__ === false`) | `security-containment.test.ts` | Pending Phase 6A/6B & Phase 7 |

## 2. Dependency Audit & Pending Product Decisions

- **Dependency Audit (`npm audit`):** `zod <4.6.6` (1 high advisory; fix requires breaking semver-major upgrade to `zod@4.6.7`) and 3 moderate advisories; 0 critical. Major `zod` upgrade is deferred pending explicit Technical Lead approval.
- **Pending Product Owner / Technical Lead Sign-off:** `PDR-01` through `PDR-10` remain `PENDING` and are not unilaterally decided in frontend code.
