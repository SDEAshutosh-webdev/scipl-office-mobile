# SCIPL Office — Frontend Final Acceptance Backlog (V58)

**Date:** 2026-12-02  
**Baseline:** Bare React Native CLI `0.88.1` · TypeScript Strict · New Architecture · Hermes · TanStack Query · Zustand

## 1. Screen & Feature Completeness Inventory

| Feature / Screen | Implemented Source | Supported Roles | Effective Permissions | Functional Status | Visual Alignment | Mock Dependency | Required Backend Contract | Remaining Defects / Gaps | Native Evidence |
|---|---|---|---|---|---|---|---|---|---|
| **Login & OTP** | `src/features/auth/screens/LoginScreen.tsx` | All | Public / Unauthenticated | COMPLETE | ALIGNED | `mockTransport` OTP/verify | `POST /auth/otp/request`, `POST /auth/otp/verify`, `GET /me` | Real SMS OTP delivery & token rotation (Phase 6B) | Android Release launch verified |
| **App Lock & Biometrics** | `src/features/auth/screens/AppLockScreen.tsx`, `src/engines/app-lock/appLock.service.ts` | All | Authenticated | COMPLETE | ALIGNED | None (Keychain native) | None (local Keystore/Keychain) | Physical biometric sensor test blocked on `HA2392P0` | Unit + Android build |
| **Home Dashboard** | `src/features/dashboard/screens/HomeScreen.tsx` | All | `dashboard.view` + independent widget caps | COMPLETE | ALIGNED | `mockTransport.getDashboardHome` | `HOME-DASHBOARD-CONTRACT.md` | Director-level financial widgets excluded (`PDR-10`) | Unit + Android build |
| **Task List & Review Queue** | `src/features/tasks/screens/TaskListScreen.tsx` | All | `tasks.view` / `tasks.read.self` / `tasks.review` | COMPLETE | ALIGNED | `mockTransport.listTasks`, `listReviewQueue` | `WORKFLOW-FOUNDATION-CONTRACT.md` | None in frontend | Unit + Android build |
| **Task Detail & Workflow** | `src/features/tasks/screens/TaskDetailScreen.tsx` | All | `tasks.view` + action caps | COMPLETE | ALIGNED | `DevSimulatedAttachmentUploadProvider` | `WORKFLOW-FOUNDATION-CONTRACT.md`, binary `/attachments/upload` | Attachment download/preview disabled when `downloadUrl` absent | Unit + Android build |
| **Assign / Bulk / Recurring** | `AssignTaskScreen.tsx`, `BulkAssignScreen.tsx`, `RecurringAssignScreen.tsx` | MD, DM, PL, TL | `tasks.assign`, `tasks.assign.bulk` | COMPLETE | ALIGNED | `mockTransport.getEligibleReviewers`, `createTask` | `GET /tasks/eligible-reviewers`, `POST /tasks/recurring` | `PDR-02`, `PDR-03`, `PDR-05`, `PDR-09` pending PO sign-off | Unit + Android build |
| **Division / Team / Project** | `DivisionDetailScreen.tsx`, `TeamDetailScreen.tsx`, `ProjectDetailScreen.tsx` | MD, DM, PL, TL | `divisions.view`, `teams.view`, `projects.view` | COMPLETE | ALIGNED | `mockTransport.getDivisionOverview` | `ORGANISATION-EXPERIENCE-CONTRACT.md` | Restricted summaries return `null` (`--` in UI) | Unit + Android build |
| **Employee Directory & Detail** | `EmployeeDirectoryScreen.tsx`, `EmployeeDetailScreen.tsx` | MD, DM, HR | `employees.view` | COMPLETE | ALIGNED | `mockTransport.listEmployees` | `ORGANISATION-EXPERIENCE-CONTRACT.md` | None in frontend | Unit + Android build |
| **Attendance** | `src/features/attendance/screens/AttendanceScreen.tsx` | All (scoped) | `attendance.view` / `attendance.read_scope` | COMPLETE | ALIGNED | `mockAttendanceRecords` (explicit dated fixtures) | `ATTENDANCE-AND-ANALYTICS-CONTRACT.md` | Real biometric/punch ingestion (Phase 6B) | Unit + Android build |
| **Compare & Trends** | `CompareScreen.tsx`, `TrendsScreen.tsx` | MD, DM, Analyst | `analytics.compare`, `analytics.trends` | COMPLETE | ALIGNED | `mockTransport.getCompareAnalytics`, `getTrendAnalytics` | `ATTENDANCE-AND-ANALYTICS-CONTRACT.md` | Official KPI formulas & targets (`PDR-06`) pending PO | Unit + Android build |
| **Notifications / Alerts** | `src/features/notifications/screens/NotificationInboxScreen.tsx` | All | `notifications.view` / `alerts.view` | COMPLETE | ALIGNED | `mockTransport.listNotifications` | `PHASE-06A-API-CONTRACT-DECISIONS.md` | Real SignalR/FCM push (Phase 6B) | Unit + Android build |
| **Admin Hub & Matrix** | `src/features/administration/screens/AdminMatrixScreen.tsx` | Admin / MD | Granular `roles.*`, `org.units.*`, `employees.*`, `delegations.*`, `audit.view` | COMPLETE | ALIGNED | `mockTransport` | `ADMINISTRATION-AND-RBAC-CONTRACT.md` | None in frontend | Unit + Android build |
| **Org Management** | `src/features/administration/screens/OrgManagementScreen.tsx` | Admin / Org Mgr | `org.units.manage` / unit-specific `.manage` | COMPLETE | ALIGNED | `mockTransport.upsertOrgUnit`, `deleteOrgUnit` | `ADMINISTRATION-AND-RBAC-CONTRACT.md` | None in frontend | Unit + Android build |
| **Employee Onboarding** | `src/features/administration/screens/EmployeeManagementScreen.tsx` | Admin / HR | `employees.manage` | COMPLETE | ALIGNED | `mockTransport.onboardEmployee`, `setEmployeeActivation` | `ADMINISTRATION-AND-RBAC-CONTRACT.md` | Payroll/bank/payslip permanently excluded (`PDR-01`) | Unit + Android build |
| **Custom Roles & RBAC** | `src/features/administration/screens/RoleManagementScreen.tsx` | Admin / Security | `roles.read`, `roles.manage` | COMPLETE | ALIGNED | `mockTransport.createCustomRole`, `assignScopedRole` | `ADMINISTRATION-AND-RBAC-CONTRACT.md` | None in frontend | Unit + Android build |
| **Delegations & Audit** | `DelegationManagementScreen.tsx`, `AuditLogScreen.tsx` | Admin / MD | `delegations.manage`, `audit.view` | COMPLETE | ALIGNED | `mockTransport.createDelegation`, `listAuditLogs` | `ADMINISTRATION-AND-RBAC-CONTRACT.md` | Historical seed audit entries tagged `isDevFixture: true` | Unit + Android build |
| **Profile & Settings** | `src/features/profile/screens/ProfileSettingsScreen.tsx` | All | Authenticated | COMPLETE | ALIGNED | None (local preferences/Keychain) | None | Language/theme/audio/haptics/app-lock local | Unit + Android build |

## 2. Verification of Eliminated Anti-Patterns

- **Placeholder / No-op Handlers:** Removed `onDownload={() => undefined}` in `TaskDetailScreen.tsx`; `AttachmentList` explicitly disables unavailable download/preview actions.
- **Fake Success Messages:** Attachment upload requires `localUri` + verified `serverAttachmentId` from `IAttachmentUploadProvider`; simulated dev provider is isolated from `MultipartAttachmentUploadProvider` and blocked when `appConfig.useMockApi === false`.
- **Hardcoded Screen Datasets:** Replaced hardcoded `1050` attendance KPIs and fabricated check-in/out times with explicit dated records in `mockAttendanceRecords`; removed unapproved `>= 75%` project badge threshold.
- **Obsolete Workspace Events:** Removed `WORKSPACE_SWITCHED` from `listAuditLogs`.
- **Unresolved Policy Items (`PDR-01`–`PDR-10`):** Documented as provisional pending Product Owner sign-off; director-level financial insights remain excluded until approved.
