# SCIPL Office | Technical Lead Handover

**Updated:** 2026-12-14 | **Active Milestone:** M0 + M1 (Super Admin Organisation Masters)
**External Approval Status:** **PENDING TECHNICAL LEAD REVIEW** | **Production Release:** **NOT APPROVED**

> This is the active decision and handover ledger. Historical Phase 1–6 progress entries are preserved in [HANDOVER-ARCHIVE.md](./HANDOVER-ARCHIVE.md) and do not need to be re-read on every new session.

## 1. Project Purpose & Full-Stack Ownership

- **SCIPL Office** is an enterprise React Native Android, iOS, and Web (`web/`) employee and executive workspace for 1,000+ employees of Sthapatya Consultant (I) Pvt. Ltd., supporting English and Marathi (`en-IN`, `mr-IN`).
- **Repositories & Ownership:**
  - `proapp` (Frontend owner): React Native 0.88.1, React 19.3.0, strict TypeScript, New Architecture, Hermes, Metro, React Navigation, TanStack Query, Zustand, React Hook Form + Zod, `react-native-web`.
  - `DirectorDashboard-BackEnd` (Backend owner): ASP.NET Core .NET 10 modular monolith (`TaskApp.Api`, `TaskApp.Application`, `TaskApp.Core`, `TaskApp.Infrastructure`, `TaskApp.Worker`).
  - `DirectorDashboard-Database` (Database owner): SQL Server **Database-First** schema project (`TaskAppDb`; zero EF Core code-first migrations).

## 2. Current Git Revisions

- **Frontend (`proapp`):** `3936487` + B01–B07 & `3b5714e` integration alignment
- **Backend (`DirectorDashboard-BackEnd`):** `feature/v1` at `3b5714e` (`18/18` security & Masters readiness tests PASS)
- **Database (`DirectorDashboard-Database`):** `fabd638` (unmodified)

## 3. Active Engineering Rules & Product Decisions

- **Canonical Rules:** Root `AGENTS.md` and `.agents/rules/` (`architecture.md`, `coding-standards.md`, `design-system.md`, `security.md`, `project-continuity.md` — all `trigger: always_on`).
- **Synchronized Packages:** `SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`.
- **Real API Policy:** Backend is authoritative for identity, permissions, business rules, and business data. Zero runtime mock business data and zero runtime mock login (permanently removed).
- **Product Decisions (`docs/product/PRODUCT-DECISION-REGISTER.md`):** `PDR-02`–`PDR-07`, `PDR-09`, `PDR-10` **APPROVED** (2026-12-02); `PDR-01` (Payroll Scope) & `PDR-08` (Checklist/Subtask Gate) **PENDING**.

## 4. Current Authorized Milestone & Completed M0/M1 Implementation

- **Authorized Scope:** Combined **M0 + M1** (stopped at combined Technical Lead review gate; **M2 is NOT authorized**).
- **M0 (Auth & API Foundation):**
  - `src/core/api/backendEnvelope.ts` & `src/core/api/client.ts`: `ApiResponse<T>`, `PagedResult<T>`, `BaseQueryParameters` (`isActive: ''` for All), `/api/` prefix normalization, `ApiResponse` error parsing into `AppError`.
  - `src/contracts/backendAuth.ts`, `src/features/auth/`, `src/engines/session/session.service.ts`: aligned with `POST /api/Auth/send-otp` (`mobileNo`), `POST /api/Auth/verify-otp`, `POST /api/Auth/refresh-token`, `POST /api/Auth/revoke-token`, `GET /api/Auth/me`, `GET /api/Auth/permissions`.
  - `src/navigation/` & `ProfileSettingsScreen.tsx`: `SUPER_ADMIN` + real-session route/action guards (`RouteGuard`, `navigationRegistry.ts`).
- **M1 (Organisation Masters):**
  - `src/contracts/masters.ts`, `src/core/query/keys.ts`, `src/features/masters/`: `MastersHubScreen`, reusable `MasterListShell` & `MasterFormSheet`, `DivisionMasterScreen` (`/api/Divisions`), `DepartmentMasterScreen` (`/api/Departments`), `MunicipalCorporationMasterScreen` (`/api/MunicipalCorporations` with real Division lookup & inactive parent preservation), EN/MR translations (`src/i18n/en.json`, `mr.json`), and `tests/unit/m0-m1-auth-and-masters.test.tsx`.

## 5. Verification Evidence (M0/M1 Submission)

- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit `0`, `diagnostics/m0-m1/typecheck.log`)
- `npm run lint`: **PASS** (exit `0`, `diagnostics/m0-m1/lint.log`)
- `npm test -- --no-coverage`: **PASS** (exit `0`, **24/24 suites, 135/135 tests**, `diagnostics/m0-m1/jest.log`)
- `npm run web:build`: **PASS** (exit `0`, `diagnostics/m0-m1/web-build.log`)
- Metro Android release bundle: **PASS** (exit `0`, `diagnostics/m0-m1/metro-bundle.log`)
- Android Debug & Release Gradle: **PASS** (exit `0`, `BUILD SUCCESSFUL in 1m 13s`, `diagnostics/m0-m1/android-gradle.log`)
- Deliverable `SCIPL-OFFICE-SUPERADMIN-M1-ORGANISATION-MASTERS.zip`: **50 verified manifest checksums** (`SHA-256: 75631e7377a7338406774ab763a8f0ca4f80e06cb763e0443e368b89c511ddaa`)
- Live Backend E2E: **BLOCKED** (no running secured development backend)
- Physical Android & iOS Verification: **BLOCKED** (`adb devices -l` empty; Windows host for iOS)

## 6. Open M0/M1 Review Findings & Backend Dependencies

| ID | Area | Finding / Dependency | Status |
|---|---|---|---|
| **M1-F01** | Derived administrative permissions | Removed frontend-derived `masters.*` CRUD capabilities in `src/contracts/backendAuth.ts`; only server-issued `ScreenPermissionDto` flags map to capabilities. | **RESOLVED (Frontend)** |
| **M1-F02** | Identity mapping | Removed `'SCIPL'` fallback in `backendAuth.ts` and `useMasters.ts`; missing `organisationId` fails closed via `validateUnifiedUserProfile`. | **RESOLVED (Frontend)** |
| **M1-F03** | Backend authorization & readiness | Verified on `DirectorDashboard-BackEnd` `feature/v1` (`3b5714e`): `18/18` `SecurityAndAuthorizationTests` & `OrganizationMastersReadinessTests` PASS (`AdminOrSuperAdmin` on Masters, `SuperAdminOnly` on RBAC, `401` on invalid identity). `BACKEND_MASTERS_AUTHZ_VERIFIED = true` enabled; live HTTP E2E awaits running SQL-backed `API_BASE_URL`. | **BACKEND VERIFIED (Live Server Pending)** |
| **M1-F04** | Physical platform evidence | Physical Android device runtime (biometrics, haptics, voice, screenshots) and iOS Xcode build/device checks remain pending and separate from compilation/unit tests. | **BLOCKED (Hardware/OS)** |

## 7. Next Authorized Action

- **Current State:** M0/M1 frontend implementation and synchronized engineering rules/packages submitted for **Technical Lead review**.
- **Do NOT:** Start `M2` (Roles, Screens & Role-Screen Permissions) or modify backend/database solutions without explicit authorization.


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
### Progress Entry — 2026-12-14 (Authentication Final Defect Closure)
- **Authorized Scope:** Close remaining authentication, API configuration, regression test, Android verification, and continuity defects. **M4 remains PAUSED**.
- **Implemented:**
  - **API Config:** Restored `.env` (`API_BASE_URL=http://localhost:5141`), added `loadEnv.validateApiBaseUrl` in `scripts/load-env.js`, enforced in `babel.config.js` & `web/vite.config.mjs` (`override: false` so deployment env is preserved; release builds fail on HTTP/localhost).
  - **Token Lifecycle:** Generation-scoped `lastActiveRefreshError` & 60s profile refresh throttle in `session.refresh.ts`; stale response rejection, preserved retry ownership, and JWT `exp` skew check in `client.ts` & `backendEnvelope.ts`; `pendingAuth` profile-retry state in `LoginScreen.tsx`; EN/MR localization for `biometric.errors.ts` and `biometric.adapter.ts`.
  - **Tests & Continuity:** Added 9 deterministic tests in `tests/unit/token-lifecycle-closure.test.ts`; cleaned up contradictory mock-login references in `TECHNICAL-LEAD-HANDOVER.md`, `DEV-COMMANDS.md`, and `API-READINESS-REGISTER.md`.
- **Fresh Verification:** `check:size` PASS (`0`), `typecheck` PASS (`0`), `lint` PASS (`0`), `jest` PASS (**29/29 suites, 181/181 tests**), HTTPS `web:build` PASS (`0`), HTTP `web:build` REJECTED (`exit 1`), Metro release bundle (HTTPS) PASS (`0`), Android Debug Gradle PASS (`0`), Android Release Gradle (HTTPS) PASS (`0`), `sync-agent-packages --verify` PASS. Live authenticated Android E2E & physical Android/iOS runtime **BLOCKED** (`adb devices -l` empty, no authorized employee mobile number in DB, Windows host for iOS).
- **Deliverable:** `SCIPL-OFFICE-AUTH-VERIFIED.zip` + synchronized packages (`SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`).

### Progress Entry — 2026-12-14 (Single API Configuration Audit & Verification — `SCIPL-OFFICE-AUTH-VERIFIED`)
- **Root Cause (Port 5141 vs 7178):** Backend (`launchSettings.json` `https` profile) listens on both `https://localhost:7178` and `http://localhost:5141`. The running Vite dev server (PID `24984`, started 18:26:06) predated the `.env` edit (18:37:13), and `web/vite.config.mjs` called `loadEnv(rootDir, { override: false })`, which refused to overwrite the already-set `process.env.API_BASE_URL` even on `server.restart()`. Additionally, `.env.local`, inherited `process.env.API_BASE_URL`, and `--api` in `scripts/run-web.js` could override root `.env`, and `metro.config.js` did not include `.env` `API_BASE_URL` in `cacheVersion`.
- **Implemented:** `scripts/load-env.js`, `scripts/run-web.js`, `web/vite.config.mjs`, `babel.config.js`, `metro.config.js`, `src/core/config/index.ts`, `src/app/App.tsx`, and `tests/unit/api-config-single-source.test.ts`.
- **Verification:** `typecheck` PASS (`0`), `lint` PASS (`0` errors, `0` warnings), `check:size` PASS (`42` documented exceptions), `jest` PASS (**30/30 suites, 191/191 tests**), Vite dev server restarted and verified serving `https://localhost:7178` in `src/core/config/index.ts`, `web:build` & Metro release bundle verified rejecting `localhost` in release mode (`exit 1`), `adb reverse` verified for `8081`, `5141`, `7178` on `HA2392P0`. Live interactive browser OTP login & Android HTTPS cert trust remain `BLOCKED` (Chrome remote debugging not enabled; Android device lacks `curl` / user-installed dev CA).
- **Deliverable:** `SCIPL-OFFICE-AUTH-VERIFIED.zip` + synchronized packages (`SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`).
