# SCIPL Office | Technical Lead Handover

**Updated:** 2026-12-15 | **Active Milestone:** M7 — System Configuration & Dynamic Adaptive Navigation Dock (Pending Technical Lead Review)
**External Approval Status:** **M7 IMPLEMENTED — PENDING TECHNICAL LEAD REVIEW** | **Production Release:** **NOT APPROVED**

> This is the active decision and handover ledger. Historical Phase 1–6 progress entries are preserved in [HANDOVER-ARCHIVE.md](./HANDOVER-ARCHIVE.md) and do not need to be re-read on every new session.

## 1. Project Purpose & Full-Stack Ownership

- **SCIPL Office** is an enterprise React Native Android, iOS, and Web (`web/`) employee and executive workspace for 1,000+ employees of Sthapatya Consultant (I) Pvt. Ltd., supporting English and Marathi (`en-IN`, `mr-IN`).
- **Repositories & Ownership:**
  - `proapp` (Frontend owner): React Native 0.88.1, React 19.3.0, strict TypeScript, New Architecture, Hermes, Metro, React Navigation, TanStack Query, Zustand, React Hook Form + Zod, `react-native-web`.
  - `DirectorDashboard-BackEnd` (Backend owner): ASP.NET Core .NET 10 modular monolith (`TaskApp.Api`, `TaskApp.Application`, `TaskApp.Core`, `TaskApp.Infrastructure`, `TaskApp.Worker`).
  - `DirectorDashboard-Database` (Database owner): SQL Server **Database-First** schema project (`TaskAppDb`; zero EF Core code-first migrations).

## 2. Current Git Revisions

- **Frontend (`proapp`):** `c22baeb` + M5 Permission Save Safety Closure (`33/33` Jest suites, `220/220` tests PASS)
- **Backend (`DirectorDashboard-BackEnd`):** `main` at `11d3b55` (merged `feature/v1` `3b5714e`, `157/157` tests PASS)
- **Database (`DirectorDashboard-Database`):** `fabd638` (unmodified)

## 3. Active Engineering Rules & Product Decisions

- **Canonical Rules:** Root `AGENTS.md` and `.agents/rules/` (`architecture.md`, `coding-standards.md`, `design-system.md`, `security.md`, `project-continuity.md` — all `trigger: always_on`).
- **Synchronized Packages:** `SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`.
- **Real API Policy:** Backend is authoritative for identity, permissions, business rules, and business data. Zero runtime mock business data and zero runtime mock login (permanently removed).
- **Product Decisions (`docs/product/PRODUCT-DECISION-REGISTER.md`):** `PDR-02`–`PDR-07`, `PDR-09`, `PDR-10` **APPROVED** (2026-12-02); `PDR-01` (Payroll Scope) & `PDR-08` (Checklist/Subtask Gate) **PENDING**.

## 4. Current Authorized Milestone & Next Action

- **Current State:** **Final Acceptance Delta** implemented (`c22baeb` + working-tree delta); **M0–M3** implemented and submitted for runtime acceptance.
- **Next Authorized Action:** Product Owner / Technical Lead runtime acceptance using an authorized employee account. Do NOT start `M4` until explicitly authorized.
- **Historical M0/M1 Submission & Verification Details:** Archived in [HANDOVER-ARCHIVE.md](./HANDOVER-ARCHIVE.md).

## 5. Historical Progress Ledger


### Progress Entry — 2026-12-14 (M2 — Roles, Screens and Role-Screen Permission Management)
- **Product Owner Confirmation:** M0/M1 confirmed complete. Authorized M2 (`Roles`, `Screens`, `RoleScreenPermissions`).
- **Implemented:**
  - `src/contracts/rbac.ts`, `src/core/query/keys.ts`, `src/features/masters/repositories/rbac.repository.ts`, `src/features/masters/hooks/useRbac.ts`.
  - `src/features/masters/screens/RoleMasterScreen.tsx`, `ScreenMasterScreen.tsx`, `RoleScreenPermissionsScreen.tsx`, `MastersHubScreen.tsx`, and navigation wiring (`navigation.types.ts`, `navigationRegistry.ts`, `RouteGuard.tsx`, `ProfileNavigator.tsx`, `linking.config.ts`).
  - EN/MR translations (`src/i18n/en.json`, `src/i18n/mr.json`) and `tests/unit/m2-roles-screens-permissions.test.ts`.
- **Remaining Blockers:** Interactive OTP E2E on live backend & physical Android / iOS runtime (`M1-F04`) remain pending hardware/device verification.
- **Next Authorized Action:** Technical Lead / Product Owner review of `SCIPL-OFFICE-SUPERADMIN-M3-TASK-CONFIGURATION-MASTERS.zip` before authorizing `M4`.

### Progress Entry — 2026-12-14 (Gate A0 + Gate A + M3 — Session Persistence, M2 Closure & Task Configuration Masters)
- **Authorized Scope:** Gate A0 (Android/cold-start session persistence & startup recovery), Gate A (M2 permission corrections), Gate B (M3 six Task Configuration Masters).
- **Implemented:**
  - **Gate A0:** `src/engines/session/session.service.ts`, `src/features/auth/screens/StartupRecoveryScreen.tsx`, `src/navigation/RootNavigator.tsx`, `tests/unit/session-restoration-gate-a0.test.tsx`.
  - **Gate A:** `src/features/masters/hooks/executionAuthGuard.ts`, `src/contracts/rbac.ts`, `src/features/masters/repositories/rbac.repository.ts`, `src/features/masters/hooks/useRbac.ts`, `src/features/masters/hooks/useMasters.ts`, `src/features/masters/screens/RoleScreenPermissionsScreen.tsx`, `tests/unit/m2-roles-screens-permissions.test.ts`.
  - **Gate B (M3):** `src/contracts/taskConfig.ts`, `src/core/query/keys.ts`, `src/features/masters/repositories/taskConfig.repository.ts`, `src/features/masters/hooks/useTaskConfigMasters.ts`, `CodeNameDescOrderMasterView.tsx`, `LevelColorMasterView.tsx`, `WorkStatusMasterScreen.tsx`, `WorkItemTypeMasterScreen.tsx`, `WorkPriorityMasterScreen.tsx`, `WorkSeverityMasterScreen.tsx`, `WorkDependencyTypeMasterScreen.tsx`, `WorkHistoryChangeTypeMasterScreen.tsx`, `MastersHubScreen.tsx`, `ProfileNavigator.tsx`, `navigation.types.ts`, `navigationRegistry.ts`, `linking.config.ts`, `src/i18n/en.json`, `src/i18n/mr.json`, `tests/unit/m3-task-config-masters.test.ts`.
- **Fresh Verification:** `typecheck` PASS (`0`), `lint` PASS (`0`), `jest` PASS (**27/27 suites, 161/161 tests**), `web:build` PASS (`0`), Metro Android release bundle PASS (`0`), Android Debug & Release Gradle `NOT TESTED` (skipped per user instruction).

### Progress Entry — 2026-12-14 (Application Stabilisation Milestone — Gates S1–S7)
- **Authorized Scope:** Application Stabilisation (Network/API, Auth/Security Onboarding/App Lock, SVG/UI Library, Profile/Admin Cleanup, 300-line Source Budget, Regression & Continuity). **M4 remains PAUSED** pending stabilisation acceptance.
- **Implemented:**
  - **Gate S1:** `src/core/config/index.ts`, `.env`, `babel.config.js`, `web/vite.config.mjs`, `src/core/errors/AppError.ts`, `src/core/api/client.ts`, `android/app/src/debug/res/xml/network_security_config.xml`, `android/app/src/debug/AndroidManifest.xml`, `scripts/adb-reverse.js`, `scripts/run-android.js`.
  - **Gate S2:** `src/native/adapters/biometric.adapter.ts`, `biometric.adapter.web.ts`, `permissions.adapter.ts`, `permissions.adapter.web.ts`, `src/engines/app-lock/appLock.service.ts`, `src/features/auth/screens/PostLoginOnboardingScreen.tsx` (`AccessSummaryStep`, `DevicePermissionsStep`, `SecurityEnrollmentStep`), `AppLockScreen.tsx`, `src/navigation/RootNavigator.tsx`, `navigation.types.ts`.
  - **Gate S3:** `src/design-system/primitives/AppIcon.tsx` (`lucide-react-native` + `react-native-svg`), `AppIconButton.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `web/shims/assets-registry.web.ts`.
  - **Gate S4:** `src/features/profile/screens/ProfileSettingsScreen.tsx`, `src/navigation/ProfileNavigator.tsx`, `src/navigation/navigationRegistry.ts` (`__DEV__` playground gating, no mock MD/head-office fallbacks).
  - **Gate S5:** Refactored `session.service.ts` (1,034 → 282 lines) and `biometric.adapter.ts` (325 → 277 lines); added `scripts/check-source-size.mjs` (`npm run check:size`, 42 documented exceptions).
  - **Gate S6/S7:** Added `tests/unit/stabilisation-gates.test.tsx`, updated canonical rules (`AGENTS.md`, `.agents/rules/*.md`), continuity docs, and `SCIPL-OFFICE-APPLICATION-STABILISATION.zip`.
### Progress Entry — 2026-12-14 (Runtime Acceptance Corrections)
- **Authorized Scope:** Fix proactive refresh failure handling, `LoginScreen` cancellation ownership, and `HomeDashboardDto` data accuracy (no fabricated zeros or active flags). **M4 remains PAUSED**.
- **Implemented:**
  - **Refresh Failure & Org Ownership:** Updated `src/core/api/client.ts` so proactive refresh failures preserve the actual `AppError`, set `tracked._retry = true`, and abort dispatch instead of sending the expired token; protected response ownership now validates `organisationId` alongside `sessionGeneration` and `accountId`.
  - **Pending Login Cancellation:** Updated `src/features/auth/screens/LoginScreen.tsx` so `handleSendOtp`, phone changes, and cancel actions track `loginAttemptRef` and reset `loading` / `pendingAuth` cleanly.
  - **Home Dashboard Accuracy:** Updated `src/contracts/models.ts`, `dashboard.repository.ts`, `DivisionCard.tsx`, `DivisionDetailScreen.tsx`, `ProjectDetailScreen.tsx`, `TeamDetailScreen.tsx`, `TaskListScreen.tsx`, and `HomeScreen.tsx` to validate `HomeDashboardDto`, map missing metrics to `null` (`'—'`), omit fabricated `isActive: true`, and reject unsupported `departmentId`/`teamId`/`projectId` filters.
- **Fresh Verification:** `check:size` PASS (`0`), `typecheck` PASS (`0`), `lint` PASS (`0`), `jest` PASS (**31/31 suites, 198/198 tests**), HTTPS `web:build` PASS, Metro release bundle PASS, Android Debug Gradle PASS, `sync-agent-packages --verify` PASS. Live authenticated E2E **BLOCKED** (no authorized employee mobile number supplied by Product Owner; Windows host for iOS).
- **Deliverable:** `SCIPL-OFFICE-RUNTIME-ACCEPTANCE.zip` + synchronized packages (`SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`).

### Progress Entry — 2026-12-14 (Single API Configuration Audit & Verification — `SCIPL-OFFICE-AUTH-VERIFIED`)
- **Root Cause (Port 5141 vs 7178):** Backend (`launchSettings.json` `https` profile) listens on both `https://localhost:7178` and `http://localhost:5141`. The running Vite dev server (PID `24984`, started 18:26:06) predated the `.env` edit (18:37:13), and `web/vite.config.mjs` called `loadEnv(rootDir, { override: false })`, which refused to overwrite the already-set `process.env.API_BASE_URL` even on `server.restart()`. Additionally, `.env.local`, inherited `process.env.API_BASE_URL`, and `--api` in `scripts/run-web.js` could override root `.env`, and `metro.config.js` did not include `.env` `API_BASE_URL` in `cacheVersion`.
- **Implemented:** `scripts/load-env.js`, `scripts/run-web.js`, `web/vite.config.mjs`, `babel.config.js`, `metro.config.js`, `src/core/config/index.ts`, `src/app/App.tsx`, and `tests/unit/api-config-single-source.test.ts`.
- **Verification:** `typecheck` PASS (`0`), `lint` PASS (`0` errors, `0` warnings), `check:size` PASS (`42` documented exceptions), `jest` PASS (**30/30 suites, 191/191 tests**), Vite dev server restarted and verified serving `https://localhost:7178` in `src/core/config/index.ts`, `web:build` & Metro release bundle verified rejecting `localhost` in release mode (`exit 1`), `adb reverse` verified for `8081`, `5141`, `7178` on `HA2392P0`. Live interactive browser OTP login & Android HTTPS cert trust remain `BLOCKED` (Chrome remote debugging not enabled; Android device lacks `curl` / user-installed dev CA).
- **Deliverable:** `SCIPL-OFFICE-AUTH-VERIFIED.zip` + synchronized packages (`SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`).
