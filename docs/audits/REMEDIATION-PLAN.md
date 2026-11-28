# SCIPL Office — Prioritised Engineering Remediation Plan

## 1. Action Plan Overview

This remediation plan organizes all required engineering actions into six strictly sequenced phases.
**No code refactoring or dependency modifications may occur without prior stakeholder approval.**

---

## 2. Phase Breakdown

### Phase 1: Immediate Build Recovery (Day 1)
*Goal: Restore 100% build health across both debug and release pipelines.*

1. **Fix Metro Module Resolution for `@/` Path Alias:**
   - Install `babel-plugin-module-resolver` as a dev dependency.
   - Update `babel.config.js` to configure root and alias mappings:
     ```javascript
     module.exports = {
       presets: ['module:@react-native/babel-preset'],
       plugins: [
         [
           'module-resolver',
           {
             root: ['./src'],
             alias: { '@': './src' },
             extensions: ['.ts', '.tsx', '.js', '.json'],
           },
         ],
       ],
     };
     ```
   - Verify: `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output test.bundle` passes.
2. **Fix Java Standard Error Capture in Build Runner:**
   - In `scripts/common.mjs`, update `execSafe` or redirect stderr (`'java -version 2>&1'`) in `scripts/build-apk.mjs` and `scripts/doctor.mjs`.
   - Verify: `node scripts/doctor.mjs` accurately detects `JDK 17.0.12`, and `npm run android:apk` executes Gradle assembleDebug cleanly.
3. **Verify Android Release Compilation:**
   - Execute: `cd android; .\gradlew assembleRelease --no-daemon`.
   - Verify: Successful generation of release APK/AAB bundle with Hermes bytecode.

---

### Phase 2: Critical Architecture & Boundary Corrections (Days 2–3)
*Goal: Enforce strict repository isolation and eliminate direct screen coupling to mock fixtures.*

1. **Eliminate Direct Screen Mock Imports:**
   - In `src/features/divisions/screens/DivisionDetailScreen.tsx`: Remove imports of `mockDivisions`, `mockEmployees`, `mockTeams`, `mockProjects`. Wire screen to `divisionRepository.getDivisionOverview(id)`.
   - In `src/features/tasks/screens/AssignTaskScreen.tsx` and `BulkAssignScreen.tsx`: Remove `import { mockEmployees } from '@/core/api/mockFixtures'`. Populate recipient select options via `useEmployeesQuery()`.
2. **Refactor Repositories to API Transport Abstraction:**
   - Refactor `employee.repository.ts`, `team.repository.ts`, `project.repository.ts`, and `admin.repository.ts` to execute queries through `apiClient.get(...)` instead of importing `mockTransport`.
   - Ensure repository filtering is passed as query parameters (`/employees?divisionId=...`) so both mock transport and real backend receive standard query filters.
3. **Encapsulate Tasks & Dashboard into Feature Repositories:**
   - Create `src/features/tasks/repositories/task.repository.ts` and `src/features/tasks/hooks/useTasks.ts`. Move direct `apiClient` calls out of `TaskListScreen`, `TaskDetailScreen`, and `AssignTaskScreen`.
   - Create `src/features/dashboard/repositories/dashboard.repository.ts` and `useDashboard.ts`. Encapsulate `HomeScreen` queries.

---

### Phase 3: Contract Alignment & Fail-Closed Release Safety (Days 4–5)
*Goal: Guarantee seamless migration when ASP.NET Core APIs arrive, and eliminate security fail-open risks.*

1. **Enforce Fail-Closed Mock Flag:**
   - In `src/core/config/index.ts`:
     ```typescript
     export const appConfig = {
       apiBaseUrl: process.env.API_BASE_URL || 'https://api.office.scipl.internal/api/v1',
       useMockApi: __DEV__ ? Boolean(process.env.USE_MOCK_API ?? true) : false,
       timeoutMs: 15000,
       appName: 'SCIPL Office',
       version: '1.0.0',
       defaultTimezone: 'Asia/Kolkata',
     };
     ```
   - In release builds (`!__DEV__`), `useMockApi` evaluates to `false`. If the backend is unreachable, the app returns a clear network error rather than silent fallback.
2. **Align Contracts with ASP.NET Core OpenAPI Draft:**
   - Update `Dashboard` model and `HomeScreen` to handle both `taskSummary` / `attendanceSummary` (real API) and `taskKpis` / `attendanceKpis` (legacy mock).
   - Update `TaskListScreen` and `task.repository.ts` to support paginated `TaskPage` (`{ items, nextCursor, asOfUtc }`) using TanStack `useInfiniteQuery`.
3. **Sanitize Authentication & Identity Injection:**
   - In `LoginScreen.tsx`: Clear hardcoded phone and OTP in production mode (`__DEV__ ? '9822012345' : ''`).
   - Remove hardcoded `userId: 'emp_1'` and `name: 'Ashok Rao'`; decode authenticated user claims from the received JWT or fetch `/me/capabilities`.
   - In `TaskListScreen.tsx`: Replace hardcoded `t.assignedBy.id === 'emp_1'` and `t.assignedTo.id === 'emp_101'` with dynamic comparison against active `user.userId`.

---

### Phase 4: Native Hardware Adapters Integration (Week 2)
*Goal: Replace in-memory diagnostic stubs with genuine bare React Native native modules.*

1. **Hardware-Backed Secure Storage:**
   - Install and link `react-native-keychain`.
   - Update `src/native/adapters/secureStorage.adapter.ts` to store JWT tokens in Android Keystore and iOS Keychain with hardware encryption.
2. **Biometric Authentication:**
   - Install and link `react-native-biometrics`.
   - Update `src/native/adapters/biometric.adapter.ts` to trigger native Android `BiometricPrompt` and iOS `LocalAuthentication` dialogs for app unlock.
3. **Native Audio Feedback & Physical Haptics:**
   - Install `react-native-sound` (or native TurboModule audio) and verify audio focus, volume ducking, and bundled `.aac` asset playback.
   - Install `react-native-haptic-feedback` and verify physical vibration on Android (Lenovo test tablet) and iOS devices.

---

### Phase 5: Backend Integration Roadmap (Weeks 3–4)
*Goal: Seamless transition from mock transport to ASP.NET Core endpoints.*

| Milestone | Backend Deliverable | Frontend Integration Action | Acceptance Verification |
|---|---|---|---|
| **M1: Auth & Tenant Scope** | `/auth/otp/request`, `/auth/otp/verify`, `/me/workspaces` | Set `apiBaseUrl` to Staging. Connect real SMS OTP. | End-to-end phone OTP login on test device. |
| **M2: Executive Dashboard** | `/dashboard/home`, `/divisions`, `/attendance/summary` | Wire real dashboard metrics to `HomeScreen`. | KPI counters match SQL database aggregates. |
| **M3: Task Lifecycle** | `/tasks` (CRUD, bulk, actions, timeline, comments) | Connect task assignment and state transition engine. | Task assigned on mobile appears in backend DB; state changes reflect in real time. |
| **M4: Real-Time SignalR** | SignalR Hub (`/hubs/office`) | Wire `@microsoft/signalr` client in `realtime.service.ts`. | Task assigned by Web Admin pushes immediate notification to mobile app without manual pull. |

---

### Phase 6: Production Release Hardening (Week 5)
*Goal: Enterprise deployment readiness for 1,000+ employees.*

1. **Android Release Optimization:**
   - Configure Proguard / R8 optimization rules in `android/app/proguard-rules.pro`.
   - Set up production release keystore signing in Gradle.
2. **Crash Reporting & Monitoring:**
   - Integrate Sentry or Firebase Crashlytics for production exception tracking.
3. **CI/CD Quality Gates:**
   - Configure GitHub Actions pipeline running:
     1. `npx tsc --noEmit` (Strict TypeScript)
     2. `npm run lint` (ESLint)
     3. `npm test` (Jest unit/integration tests)
     4. `cd android; ./gradlew assembleRelease` (Native bundle verification)

---

## 3. Final Verdict & Approval Request

| Evaluation Dimension | Verdict | Condition / Requirement |
|---|---|---|
| **Build Health** | **BLOCKED (RECOVERABLE)** | Fixed by adding `babel-plugin-module-resolver` and fixing `java -version 2>&1` in runner script. |
| **Frontend Architecture** | **CORRECTIONS REQUIRED** | Refactor 4 repositories to use `apiClient`; encapsulate tasks and dashboard in repositories. |
| **Mock API Architecture** | **CORRECTIONS REQUIRED** | Eliminate 3 direct screen mock imports; align pagination and field names with OpenAPI draft. |
| **Real API Integration Readiness** | **PARTIALLY READY** | Transport layer ready; contract mappings and repository encapsulation required. |
| **Continue Frontend Development** | **CONDITIONAL APPROVAL** | Approve continuing development **only after Phase 1 (Build Recovery) and Phase 2 (Architecture Corrections) are applied**. |
| **Production Release** | **NOT APPROVED** | Blocked until backend integration, native adapters, and release builds are completed and verified on physical hardware. |
