# SCIPL Office — Phase 2 Remediation Report

**Project:** SCIPL Office Mobile (Bare React Native `0.78.0`, New Architecture / Fabric & TurboModules, Hermes)  
**Execution Date:** November 28, 2026  
**Status:** COMPLETE (Paused for Technical Lead Review)  
**Deliverables:**
- `docs/audits/PHASE-02-REMEDIATION-REPORT.md`
- `docs/audits/API-CONTRACT-GAP-MATRIX.md`
- `docs/audits/RN-UPGRADE-COMPATIBILITY-PLAN.md`

---

## 1. Executive Summary

Phase 2 Approved Remediation has been executed sequentially across Tasks 1–7 within all mandatory restrictions (no UI redesign, no new features, no Expo, Hermes and New Architecture enabled, no mass dependency upgrades, no production mock authentication).

Key outcomes:
1. **Task 1 — Phase 1 Closure:** Restricted `resolveUseMockApi()` to explicitly approved development values (`'true'`, `'1'`), added Metro/Babel compile-time inlining for `USE_MOCK_API` and `API_BASE_URL` (preserving dynamic `process.env` in Jest), removed the stale untracked `android/app/src/main/assets/index.android.bundle` artifact, gitignored it, and documented the `react-native/asset-registry` alias root cause (`@react-native/metro-config@0.88.1` vs `react-native@0.78.0` version skew).
2. **Task 2 — Repository & Hook Boundaries:** Refactored `employee.repository.ts`, `team.repository.ts`, `project.repository.ts`, and `admin.repository.ts` to use `apiClient` (removing all `mockTransport` imports). Created repositories and TanStack Query hooks for **Tasks**, **Dashboard**, **Divisions**, **Attendance**, **Auth**, and **Notifications**.
3. **Task 3 — Mock Isolation & Architecture Enforcement:** Removed all direct `mockFixtures` imports from `DivisionDetailScreen.tsx`, `AssignTaskScreen.tsx`, and `BulkAssignScreen.tsx`; removed all direct `apiClient` calls from screens; enforced boundaries via ESLint `no-restricted-imports` rules and `tests/unit/architecture-boundaries.test.ts`.
4. **Task 4 — Canonical API Contract:** Aligned `apiClient` and `mockTransport` to one canonical OpenAPI-aligned contract (`DashboardResponse` with `taskSummary`/`attendanceSummary`, `CursorPage<T>` for tasks/timeline/comments/employees/teams/projects/attendance, `DivisionOverviewResponse`, canonical `ActionRequest` with `passQA`/`failQA`/`progress`/`recipient`), and wired `useInfiniteQuery` for paginated lists. Documented 6 unresolved backend contract decisions in [API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md).
5. **Task 5 — Authenticated Identity & State Isolation:** Purged hardcoded `emp_1`, `emp_101`, `emp_102`, and `ws_md` business filters; wired `assignedByMe`/`assignedToMe` to `useSessionStore` `user.userId`; scoped all TanStack Query keys by `activeWorkspaceId` (and `userId`); added per-workspace `AbortController` cancellation on workspace switch; guarded pending mutations against cross-workspace cache updates; verified 3 distinct mock employee identities (`emp_1`, `emp_101`, `emp_102`).
6. **Task 6 — RN Upgrade Compatibility Plan:** Replaced the rejected `0.76`/`0.79` recommendation with an assessment of actively supported `0.87.x` and `0.88.x` (recommending `0.88.x`) in [RN-UPGRADE-COMPATIBILITY-PLAN.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/RN-UPGRADE-COMPATIBILITY-PLAN.md). No upgrade was executed.
7. **Task 7 — Automated Verification:** `tsc --noEmit` (0 errors), `eslint` (0 errors), Jest (22 suites, 103 tests passed), Metro production bundle (exit 0), `npm run android:apk` (`app-debug.apk`, 144,742,285 bytes), and `gradlew assembleRelease` (`app-release.apk`, 60,276,329 bytes) all passed. Physical device runtime verification was blocked because `RZCX62CLK6V` disconnected prior to APK install (see Section 5).

---

## 2. Task 1 Investigation Notes

### 2.1 Metro Environment Variable Support
- **Finding:** `@react-native/babel-preset` does not transform or inline `process.env.USE_MOCK_API` or `process.env.API_BASE_URL` by default (verified via `@babel/core` transform test: `var x=process.env.USE_MOCK_API;`). In Hermes, `typeof process` is `'undefined'`, so `src/core/config/index.ts` previously could never read build-time `USE_MOCK_API` or `API_BASE_URL` in Metro bundles.
- **Fix:** Added `inlineAllowedEnvVars` in [babel.config.js](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/babel.config.js) to statically inline `process.env.USE_MOCK_API` and `process.env.API_BASE_URL` during Metro bundling while skipping inlining when `JEST_WORKER_ID` is set so unit tests can mutate `process.env`. Updated [src/core/config/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/config/index.ts) so `!__DEV__` unconditionally returns `false`, and in `__DEV__` only `'true'` and `'1'` (or `undefined` for offline dev default) enable mock mode.

### 2.2 Stale `android/app/src/main/assets/index.android.bundle`
- **Finding:** An untracked `1,552,395`-byte `index.android.bundle` from `11/27/2026 6:19 PM` existed in `android/app/src/main/assets/`. Gradle's `assembleDebug` packages files in `src/main/assets/` directly into the debug APK, overriding live Metro bundles.
- **Fix:** Deleted `android/app/src/main/assets/index.android.bundle` and added `android/app/src/main/assets/index.android.bundle` to [.gitignore](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/.gitignore).

### 2.3 Additional `react-native/asset-registry` Babel & Metro Alias
- **Root Cause:** `package.json` pins `react-native@^0.78.0` alongside `@react-native/metro-config@^0.88.1` and `@react-native/babel-preset@^0.88.1`. `@react-native/metro-config@0.88.1` sets `assetRegistryPath: "react-native/asset-registry"` (line 78 of `node_modules/@react-native/metro-config/dist/index.js`), which relies on `react-native` >= `0.80` package `exports`. React Native `0.78.0` does not export `./asset-registry` and instead hosts the file at `node_modules/react-native/Libraries/Image/AssetRegistry.js`.
- **Resolution:** Retain the alias in `babel.config.js` and `metro.config.js` until the approved RN `0.88.x` upgrade is executed, at which point it should be removed.

---

## 3. Exact Files Changed

### Created Files
- [src/features/tasks/repositories/task.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/repositories/task.repository.ts)
- [src/features/tasks/hooks/useTasks.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/hooks/useTasks.ts)
- [src/features/dashboard/repositories/dashboard.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/dashboard/repositories/dashboard.repository.ts)
- [src/features/dashboard/hooks/useDashboard.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/dashboard/hooks/useDashboard.ts)
- [src/features/divisions/repositories/division.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/divisions/repositories/division.repository.ts)
- [src/features/divisions/hooks/useDivisions.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/divisions/hooks/useDivisions.ts)
- [src/features/attendance/repositories/attendance.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/attendance/repositories/attendance.repository.ts)
- [src/features/attendance/hooks/useAttendance.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/attendance/hooks/useAttendance.ts)
- [src/features/auth/repositories/auth.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/auth/repositories/auth.repository.ts)
- [src/features/auth/hooks/useAuth.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/auth/hooks/useAuth.ts)
- [src/features/notifications/repositories/notification.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/notifications/repositories/notification.repository.ts)
- [src/features/notifications/hooks/useNotifications.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/notifications/hooks/useNotifications.ts)
- [tests/unit/architecture-boundaries.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/architecture-boundaries.test.ts)
- [tests/integration/phase2-contracts-and-isolation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase2-contracts-and-isolation.test.ts)
- [docs/audits/API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md)
- [docs/audits/RN-UPGRADE-COMPATIBILITY-PLAN.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/RN-UPGRADE-COMPATIBILITY-PLAN.md)
- [docs/audits/PHASE-02-REMEDIATION-REPORT.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/PHASE-02-REMEDIATION-REPORT.md)

### Modified Files
- [babel.config.js](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/babel.config.js)
- [.gitignore](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/.gitignore)
- [eslint.config.js](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/eslint.config.js)
- [src/core/config/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/config/index.ts)
- [src/core/query/keys.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/query/keys.ts)
- [src/contracts/models.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/contracts/models.ts)
- [src/core/api/client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts)
- [src/core/api/mockTransport.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/mockTransport.ts)
- [src/core/api/mockFixtures.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/mockFixtures.ts)
- [src/engines/session/session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts)
- [src/features/employees/repositories/employee.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/employees/repositories/employee.repository.ts)
- [src/features/employees/hooks/useEmployees.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/employees/hooks/useEmployees.ts)
- [src/features/employees/screens/EmployeeDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/employees/screens/EmployeeDetailScreen.tsx)
- [src/features/teams/repositories/team.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/teams/repositories/team.repository.ts)
- [src/features/teams/hooks/useTeams.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/teams/hooks/useTeams.ts)
- [src/features/teams/screens/TeamDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/teams/screens/TeamDetailScreen.tsx)
- [src/features/projects/repositories/project.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/projects/repositories/project.repository.ts)
- [src/features/projects/hooks/useProjects.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/projects/hooks/useProjects.ts)
- [src/features/projects/screens/ProjectDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/projects/screens/ProjectDetailScreen.tsx)
- [src/features/administration/repositories/admin.repository.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/administration/repositories/admin.repository.ts)
- [src/features/administration/hooks/useAdmin.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/administration/hooks/useAdmin.ts)
- [src/features/dashboard/screens/HomeScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/dashboard/screens/HomeScreen.tsx)
- [src/features/divisions/screens/DivisionDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/divisions/screens/DivisionDetailScreen.tsx)
- [src/features/attendance/screens/AttendanceScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/attendance/screens/AttendanceScreen.tsx)
- [src/features/auth/screens/LoginScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/auth/screens/LoginScreen.tsx)
- [src/features/notifications/screens/NotificationInboxScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/notifications/screens/NotificationInboxScreen.tsx)
- [src/features/tasks/components/TaskActionBar.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/components/TaskActionBar.tsx)
- [src/features/tasks/screens/TaskListScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/TaskListScreen.tsx)
- [src/features/tasks/screens/TaskDetailScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/TaskDetailScreen.tsx)
- [src/features/tasks/screens/AssignTaskScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/AssignTaskScreen.tsx)
- [src/features/tasks/screens/BulkAssignScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/BulkAssignScreen.tsx)
- [src/features/tasks/screens/RecurringAssignScreen.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/features/tasks/screens/RecurringAssignScreen.tsx)
- [tests/unit/security-containment.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/security-containment.test.ts)
- [tests/unit/tasks.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/tasks.test.ts)
- [tests/integration/api.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/api.test.ts)
- [tests/acceptance/acceptance-matrix.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/acceptance/acceptance-matrix.test.ts)

### Deleted Files
- `android/app/src/main/assets/index.android.bundle` (stale pre-remediation debug artifact)

---

## 4. Actual Verification Results (Task 7)

| Check / Command | Exit Code | Actual Result |
| :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0** | 0 errors |
| `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`) | **0** | 0 errors, 0 warnings (includes new `no-restricted-imports` boundary rules) |
| `npm test` (`jest`) | **0** | **22 suites passed, 103 tests passed** (93 existing + 10 new boundary, contract, pagination, isolation, and fail-closed tests) |
| `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output diagnostics/phase2-release.bundle --reset-cache` | **0** | Standalone production bundle written via Metro v0.87.3 |
| `npm run android:apk` (`assembleDebug`) | **0** | `BUILD SUCCESSFUL`; output `android/app/build/outputs/apk/debug/app-debug.apk` (`144,742,285` bytes) |
| `.\gradlew.bat assembleRelease --no-daemon` | **0** | `BUILD SUCCESSFUL in 1m 8s` (209 actionable tasks); output `android/app/build/outputs/apk/release/app-release.apk` (`60,276,329` bytes) |
| Physical Android Device Runtime (`RZCX62CLK6V`) | **Not Run (Blocked)** | Device disconnected (`adb devices -l` returned empty at 10:40 AM before install) |

---

## 5. Remaining Blockers & Next Steps

1. **Physical Android Device Reconnection:** Reconnect `RZCX62CLK6V` (or `HA2392P0`) via USB/ADB to execute live Debug (Metro) and Release APK runtime verification on the Phase 2 build.
2. **Backend Contract Decisions:** Technical lead and ASP.NET Core backend team to finalize the 6 open contract items in [API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md).
3. **iOS Toolchain:** macOS + Xcode `26.0+` required for CocoaPods, Fabric C++ compilation, and iOS runtime verification.
4. **Paused for Technical Lead Review:** Per Phase 2 instructions, no React Native upgrade, native engine implementation, or new feature work has been started.
