# SCIPL Office — Dual Readiness Scorecard & Production Quality Audit

## 1. Dual Readiness Scorecards

To prevent misleading conclusions about project maturity, we evaluate **Frontend Engineering Readiness** independently from **Full Production Readiness**.

---

### Scorecard A: Frontend Engineering Readiness

This scorecard evaluates the quality, stability, architecture, and maintainability of the frontend codebase constructed to date.

| Evaluation Area | Weight | Score (0–100) | Weighted Score | Evidence & Rationale |
|---|---:|---:|---:|---|
| **Native Build Stability** | 20% | 60% | 12.0% | **Mixed:** Android Debug APK compiles successfully (`BUILD SUCCESSFUL in 1m 5s`, 143.8 MB). However, Release builds fail at `:app:createBundleReleaseJsAndAssets` due to Metro path alias resolution, and the CLI build script (`build-apk.mjs`) fails due to a `java -version` stdout capture bug. iOS build is pending on macOS. |
| **Architecture & Modularity** | 20% | 70% | 14.0% | **Solid base with boundary leaks:** Folder taxonomy strictly complies with enterprise standards. However, 4 repositories bypass `apiClient` to call `mockTransport` directly, and `tasks` and `dashboard` screens make direct API calls without repository abstraction. |
| **Shared UI & Component Reuse** | 15% | 85% | 12.75% | **High adoption:** Core primitives (`AppText`: 28 consumers, `Row`: 26, `Badge`: 17, `AppButton`: 12, `EmptyState`: 9) and layouts (`DashboardLayout`, `ListLayout`, `FormLayout`, `DetailLayout`) are consistently reused across screens. |
| **Mock/API Abstraction** | 15% | 55% | 8.25% | **Fractured:** While `apiClient` contains a centralized mock switch, 3 screens import `mockFixtures` directly, and serious contract discrepancies exist against the ASP.NET Core OpenAPI draft (e.g. paginated `TaskPage` vs raw array, `taskSummary` vs `taskKpis`). |
| **Code Quality & Type Safety** | 10% | 100% | 10.0% | **Flawless:** `npx tsc --noEmit` passes with 0 errors in strict mode. ESLint reports 0 errors or warnings. |
| **State Management** | 10% | 90% | 9.0% | **Clean:** TanStack Query handles server state with tenant-scoped query keys. Zustand handles global client stores. Synchronous query cache clearing on tenant switch (`queryClient.clear()`) prevents cross-tenant data leakage. |
| **Frontend Security & Release Safety** | 5% | 40% | 2.0% | **At Risk:** `useMockApi: true` is hardcoded without `__DEV__` guard. `LoginScreen` ships with hardcoded credentials and forces `emp_1` identity injection. Native secure storage and biometrics are in-memory stubs. |
| **Automated QC** | 5% | 100% | 5.0% | **Passing:** 16 Jest test suites (62 unit and integration tests) pass cleanly. |
| **Total Weighted Frontend Readiness** | **100%** | — | **71.0%** | **Strong engineering foundation with targeted architectural and build defects requiring remediation.** |

---

### Scorecard B: Full Production Readiness

This scorecard evaluates whether the system as a whole is ready for enterprise production deployment to 1,000+ employees.

| Operational & Backend Dimension | Status | Production Health | Evidence & Roadblocks |
|---|---|---|---|
| **Real Backend Integration** | NOT STARTED | 0% | ASP.NET Core APIs are not deployed. Frontend runs entirely on mock transport. |
| **Production Authentication** | BLOCKED | 0% | SMS gateway not integrated; mock OTP and hardcoded demo credentials in screens. |
| **Authoritative RBAC Enforcement** | PENDING | 10% | Capability checks are purely client-side; server-side grant enforcement does not exist. |
| **Task Workflow State Engine** | PARTIAL | 30% | Client enforces task transitions; backend database concurrency and idempotency pending. |
| **Real API Performance & Latency** | BLOCKED | 0% | Unverified against real database with 1,000+ employees and high task concurrency. |
| **Database Consistency & Concurrency** | BLOCKED | 0% | Backend database pending. |
| **Push Notifications (APNs / FCM)** | NOT STARTED | 0% | Device tokens not registered with native notification services. |
| **Offline Synchronization** | PARTIAL | 35% | Client outbox and mutation queue built in memory; requires SQLite persistence and server replay testing. |
| **Android Release Verification** | FAIL | 20% | Blocked by Metro module resolution error in release bundling. |
| **iOS Release Verification** | BLOCKED | 0% | Pending macOS / Xcode build machine. |
| **Physical Hardware Output (Sound / Haptics)** | NOT STARTED | 0% | Native adapters are console stubs; physical device vibration and audio unverified. |
| **Production Telemetry & Crash Reporting** | NOT STARTED | 0% | Crashlytics / Sentry not installed. |
| **Total Production Readiness** | **BLOCKED** | **17.9%** | **Production deployment cannot be approved until backend APIs and native release builds are verified.** |

---

## 2. Mandatory Findings Classification

### Priority Definition
- **P0 — Critical Production Blocker / Security Risk:** Must be resolved before any external or production release.
- **P1 — Build Blocker / Architectural Violation:** Must be resolved before proceeding with further feature additions.
- **P2 — Maintainability, Performance & Reliability:** Important enterprise improvements.
- **P3 — Minor Enhancement / Tech Debt:** Nice-to-have optimizations.

---

### Master Findings Log

#### Finding F-01: Metro Path Alias Resolution Failure in Release Bundler
- **Priority:** **P1 (Build Blocker)**
- **Type:** Confirmed Defect
- **File & Line:** `babel.config.js:1-3`, `src/app/App.tsx:8`
- **Issue:** Metro bundler fails to resolve `@/` path mappings, throwing `Unable to resolve module @/engines/feedback/feedback.service`.
- **Real Impact:** Android release APK compilation (`gradle assembleRelease`) fails. Runtime debug builds crash when connected to Metro on device.
- **Minimal Correction:** Install `babel-plugin-module-resolver` and add `@/*` alias mapping in `babel.config.js`.
- **Acceptance Criteria:** `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output test.bundle` and `gradle assembleRelease` succeed with exit code 0.

---

#### Finding F-02: `java -version` Standard Error Capture Defect in Build Runner
- **Priority:** **P1 (Build Blocker)**
- **Type:** Confirmed Defect
- **File & Line:** `scripts/common.mjs:46-60`, `scripts/build-apk.mjs:38-42`, `scripts/doctor.mjs:44-48`
- **Issue:** `execSafe('java -version')` captures only stdout. Standard Java outputs version to stderr, returning `""` and triggering false prerequisite failure.
- **Real Impact:** `npm run android:apk` and `npm run android:build` immediately abort with exit code 1 even though JDK 17 is correctly installed.
- **Minimal Correction:** Update command to `'java -version 2>&1'` or capture stderr in `execSafe`.
- **Acceptance Criteria:** `node scripts/doctor.mjs` correctly detects JDK 17.0.12 runtime, and `npm run android:apk` proceeds directly to Gradle execution.

---

#### Finding F-03: Direct Screen Imports of Mock Datasets
- **Priority:** **P1 (Architectural Violation)**
- **Type:** Architectural Violation
- **File & Line:**
  - `src/features/divisions/screens/DivisionDetailScreen.tsx:13, 33, 45, 48-50`
  - `src/features/tasks/screens/AssignTaskScreen.tsx:20, 57`
  - `src/features/tasks/screens/BulkAssignScreen.tsx:17, 119`
- **Issue:** Screens import `mockFixtures` directly to populate division metrics and recipient search pickers.
- **Real Impact:** These screens will continue displaying hardcoded mock data even after real backend APIs are wired and `useMockApi` is toggled off.
- **Minimal Correction:** Refactor screens to consume data through their respective feature repositories and TanStack Query hooks.
- **Acceptance Criteria:** Zero occurrences of `mockFixtures` or `mockTransport` outside of `src/core/api/`.

---

#### Finding F-04: Feature Repositories Bypassing API Transport Abstraction
- **Priority:** **P1 (Architectural Violation)**
- **Type:** Architectural Violation
- **File & Line:**
  - `src/features/employees/repositories/employee.repository.ts:1, 6, 32`
  - `src/features/teams/repositories/team.repository.ts:1, 6, 25`
  - `src/features/projects/repositories/project.repository.ts:1, 6, 25`
  - `src/features/administration/repositories/admin.repository.ts:1, 30, 34`
- **Issue:** Feature repositories import `mockTransport` directly instead of executing HTTP calls through `apiClient`.
- **Real Impact:** Switching `useMockApi` to `false` in configuration has zero effect on Employees, Teams, Projects, and Administration features; they remain permanently stuck on mock data.
- **Minimal Correction:** Refactor all 4 repositories to call `apiClient.get(...)`.
- **Acceptance Criteria:** Repositories only communicate via `apiClient`. Toggling `useMockApi` dynamically controls data source across 100% of features.

---

#### Finding F-05: OpenAPI Contract Incompatibility on `/tasks` Pagination
- **Priority:** **P1 (Architectural & Integration Blocker)**
- **Type:** Architectural Violation
- **File & Line:** `src/features/tasks/screens/TaskListScreen.tsx:49-62`, `src/core/api/client.ts:93-95`
- **Issue:** Mock API and `TaskListScreen` return and expect a flat `TaskItem[]` array. The approved ASP.NET Core OpenAPI draft defines a cursor-paginated `TaskPage` (`{ items: TaskSummary[], nextCursor: string | null, asOfUtc: string }`).
- **Real Impact:** When real APIs are connected, `tasks.filter` in `TaskListScreen` will crash (`tasks.filter is not a function`), causing a runtime red screen.
- **Minimal Correction:** Introduce `task.repository.ts` with pagination mapping and infinite query support (`useInfiniteQuery`).
- **Acceptance Criteria:** `TaskListScreen` gracefully handles both cursor-based paginated pages and flat arrays.

---

#### Finding F-06: OpenAPI Contract Field Mismatch on `/dashboard/home`
- **Priority:** **P1 (Integration Blocker)**
- **Type:** Confirmed Defect
- **File & Line:** `src/features/dashboard/screens/HomeScreen.tsx:66, 75`, `src/core/api/client.ts:82-91`
- **Issue:** Mock API and `HomeScreen` use `{ taskKpis, attendanceKpis }`. OpenAPI draft defines `{ taskSummary, attendanceSummary }`.
- **Real Impact:** `homeData?.taskKpis` evaluates to `undefined` when connected to real backend, rendering empty or 0 KPI metrics on the MD Home screen.
- **Minimal Correction:** Align field names or provide backward-compatible mapping in a new `dashboard.repository.ts`.
- **Acceptance Criteria:** Dashboard correctly displays KPI counters when receiving either real OpenAPI payload or mock fixture.

---

#### Finding F-07: Hardcoded Identity and Pre-filled Demo Credentials in `LoginScreen`
- **Priority:** **P0 (Security & Production Blocker)**
- **Type:** Security Risk
- **File & Line:** `src/features/auth/screens/LoginScreen.tsx:22-23, 57-58`
- **Issue:** `phone: '9822012345'` and `otp: '123456'` are pre-filled in component state. Completing login unconditionally sets `userId: 'emp_1'`, `name: 'Ashok Rao'`.
- **Real Impact:** Any user logging in with any mobile number is automatically authenticated as Ashok Rao (Managing Director) with full executive permissions.
- **Minimal Correction:** Clear pre-filled fields in production builds (`__DEV__ ? '9822012345' : ''`). Parse user ID and claims from the verified JWT payload or call `/me/capabilities`.
- **Acceptance Criteria:** Authentication dynamically establishes identity from token claims.

---

#### Finding F-08: Fail-Open Production Mock API Configuration
- **Priority:** **P0 (Security & Production Blocker)**
- **Type:** Security Risk
- **File & Line:** `src/core/config/index.ts:1-8`
- **Issue:** `appConfig.useMockApi` is hardcoded to literal `true` without `__DEV__` guard.
- **Real Impact:** If a release binary is assembled, it ships with mock data active by default, exposing development mock data to real end users.
- **Minimal Correction:** Guard with `__DEV__`: `useMockApi: __DEV__ ? Boolean(process.env.USE_MOCK_API ?? true) : false`.
- **Acceptance Criteria:** Production release builds fail-closed with network error if backend is unavailable; never fall back to mock data.

---

#### Finding F-09: Native Hardware Adapters are In-Memory Diagnostic Stubs
- **Priority:** **P2 (Feature Incompleteness)**
- **Type:** Backend / Native Dependency
- **File & Line:**
  - `src/native/adapters/audio.adapter.ts:5-13`
  - `src/native/adapters/haptic.adapter.ts:5-12`
  - `src/native/adapters/biometric.adapter.ts:12-29`
  - `src/native/adapters/secureStorage.adapter.ts:8-37`
- **Issue:** All four adapters are diagnostic stubs logging to console or saving to in-memory `Map`. No native audio, haptic, biometric, or Keychain/Keystore packages are installed.
- **Real Impact:** Tokens are lost on app restart. Biometric prompt never appears on real devices. Audio feedback and physical haptics are completely silent/inactive.
- **Minimal Correction:** Install and integrate vetted bare React Native community packages (`react-native-keychain`, `react-native-biometrics`, `react-native-sound`, `react-native-haptic-feedback`).
- **Acceptance Criteria:** Tokens persist across app kill/restart in hardware keystore. Real fingerprint/face prompt appears on app lock.

---

#### Finding F-10: Hardcoded User Filtering in `TaskListScreen`
- **Priority:** **P2 (Functional Defect)**
- **Type:** Confirmed Defect
- **File & Line:** `src/features/tasks/screens/TaskListScreen.tsx:64-70`
- **Issue:** Hardcoded `emp_1` and `emp_101` IDs in tab filtering:
  ```typescript
  if (activeTab === 'assignedByMe') return t.assignedBy.id === 'emp_1';
  if (activeTab === 'assignedToMe') return t.assignedTo.id === 'emp_101';
  ```
- **Real Impact:** For any user other than Ashok Rao (`emp_1`), "Assigned by me" and "Assigned to me" tabs display completely incorrect tasks.
- **Minimal Correction:** Filter against `useSessionStore.getState().user?.userId`.
- **Acceptance Criteria:** Tab filtering accurately reflects the authenticated user's tasks.
