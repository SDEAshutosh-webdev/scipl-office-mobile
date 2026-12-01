# Current React Native Frontend Inventory

**Verified Baseline (`ec6d500`):** 40/40 Jest suites, 240/240 tests PASS; `tsc --noEmit` PASS; `eslint` PASS; Metro Android release bundle PASS; Android `assembleDebug` & `assembleRelease` PASS.

## Architecture & Foundation (Preserve As-Is)
- **Runtime:** Bare React Native `0.88.1`, React `19.3.0`, TypeScript strict mode, New Architecture/Fabric, Hermes, React Navigation, TanStack Query, Zustand.
- **Core (`src/core/`):** `api/client.ts`, `api/idempotency.ts`, `api/periodParams.ts`, `api/mockTransport.ts`, `api/mockFixtures.ts`, `auth/authorization.ts` (`hasAnyCapability`, `canAccessResource`), `query/keys.ts`, `storage/secureStorage.ts`, `errors/AppError.ts`.
- **Native Engines (`src/engines/` & `src/native/adapters/`):** `session.service.ts` (Keychain/Keystore + single-flight refresh + revocation invalidation), `appLock.service.ts` (BiometricPrompt/LocalAuthentication + privacy shield), `offline.service.ts` + `offline.migrations.ts` (SQLite v5), `sync.service.ts` (quarantine + production replay disabled), `attachment.service.ts` (magic-byte/MIME/size checks + `verifyAttachmentExists`), `voice.service.ts`, `feedback.service.ts` (sound/haptics/Sathi), `notification.service.ts`, `realtime.service.ts`, `preferences.service.ts`.
- **Design System (`src/design-system/`):** `tokens/` (`claudePalette`, `PlusJakartaSans-Regular.ttf`, `PlayfairDisplay-SemiBold.ttf`, `elevation`, `radius`, `spacing`), `primitives/`, `components/`, `forms/`, `layouts/`.

## Feature Modules (`src/features/`)
- **Auth (`src/features/auth/`):** `LoginScreen.tsx`, `AppLockScreen.tsx`, `auth.repository.ts`, `useAuth.ts`.
- **Dashboard (`src/features/dashboard/`):** `HomeScreen.tsx`, `QuickActionCard.tsx`, `DivisionCard.tsx`, `OperationalOverviewSection.tsx`, `DailySummaryRow.tsx`, `AIInsightsCard.tsx`, `dashboard.repository.ts`, `useDashboard.ts`, `dashboardFilter.store.ts`.
- **Tasks (`src/features/tasks/`):** `TaskListScreen.tsx`, `TaskDetailScreen.tsx`, `AssignTaskScreen.tsx`, `BulkAssignScreen.tsx`, `RecurringAssignScreen.tsx`, `TaskCard.tsx`, `TaskSummaryCard.tsx`, `TaskActionBar.tsx`, `TaskTimeline.tsx`, `TaskComments.tsx`, `TaskScheduleFields.tsx`, `task.repository.ts`, `useTasks.ts`.
- **Employees (`src/features/employees/`):** `EmployeeDirectoryScreen.tsx`, `EmployeeDetailScreen.tsx`, `ScopedEmployeeSearchPicker.tsx`, `employee.repository.ts`, `useEmployees.ts`.
- **Organisation (`divisions/`, `teams/`, `projects/`):** `DivisionDetailScreen.tsx`, `TeamListScreen.tsx`, `TeamDetailScreen.tsx`, `ProjectListScreen.tsx`, `ProjectDetailScreen.tsx` + repositories & hooks.
- **Attendance (`src/features/attendance/`):** `AttendanceScreen.tsx`, `attendance.repository.ts`, `useAttendance.ts`.
- **Notifications (`src/features/notifications/`):** `NotificationInboxScreen.tsx`, `notification.repository.ts`, `useNotifications.ts`.
- **Administration & Profile (`administration/`, `profile/`):** `AdminMatrixScreen.tsx`, `AuditLogScreen.tsx`, `ProfileSettingsScreen.tsx`, `admin.repository.ts`, `useAdmin.ts`.
- **Navigation (`src/navigation/`):** `RootNavigator.tsx`, `AuthNavigator.tsx`, `MainTabNavigator.tsx` (floating safe-area bar), `HomeNavigator.tsx`, `TaskNavigator.tsx`, `PeopleNavigator.tsx`, `ProfileNavigator.tsx`.
