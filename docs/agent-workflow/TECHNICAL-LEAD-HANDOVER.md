# SCIPL Office | Technical Lead Handover

**Updated:** 2026-12-14 | **Active Milestone:** M0 + M1 (Super Admin Organisation Masters)
**External Approval Status:** **PENDING TECHNICAL LEAD REVIEW** | **Production Release:** **NOT APPROVED**

> This is the active decision and handover ledger. Historical Phase 1–6 progress entries are preserved in [HANDOVER-ARCHIVE.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/agent-workflow/HANDOVER-ARCHIVE.md) and do not need to be re-read on every new session.

## 1. Project Purpose & Full-Stack Ownership

- **SCIPL Office** is an enterprise React Native Android, iOS, and Web (`web/`) employee and executive workspace for 1,000+ employees of Sthapatya Consultant (I) Pvt. Ltd., supporting English and Marathi (`en-IN`, `mr-IN`).
- **Repositories & Ownership:**
  - `proapp` (Frontend owner): React Native 0.88.1, React 19.3.0, strict TypeScript, New Architecture, Hermes, Metro, React Navigation, TanStack Query, Zustand, React Hook Form + Zod, `react-native-web`.
  - `DirectorDashboard-BackEnd` (Backend owner): ASP.NET Core .NET 10 modular monolith (`TaskApp.Api`, `TaskApp.Application`, `TaskApp.Core`, `TaskApp.Infrastructure`, `TaskApp.Worker`).
  - `DirectorDashboard-Database` (Database owner): SQL Server **Database-First** schema project (`TaskAppDb`; zero EF Core code-first migrations).

## 2. Current Git Revisions

- **Frontend (`proapp`):** `b17cc7e` + M0/M1 + rules/continuity working-tree changes
- **Backend (`DirectorDashboard-BackEnd`):** `de0121a` (unmodified)
- **Database (`DirectorDashboard-Database`):** `fabd638` (unmodified)

## 3. Active Engineering Rules & Product Decisions

- **Canonical Rules:** Root `AGENTS.md` and `.agents/rules/` (`architecture.md`, `coding-standards.md`, `design-system.md`, `security.md`, `project-continuity.md` — all `trigger: always_on`).
- **Synchronized Packages:** `SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, `SCIPL-Project-Continuity-Addon`.
- **Real API Policy:** Backend is authoritative for identity, permissions, business rules, and business data. Zero runtime mock business data. `ENABLE_DEV_MOCK_LOGIN` is strictly `__DEV__`-only and never grants real backend privileges.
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
| **M1-F01** | Derived administrative permissions | `src/contracts/backendAuth.ts` derives master create/edit/delete capabilities from `SUPER_ADMIN` role. Confirm with backend developer whether this matches approved server authorization policy; never treat frontend-generated capability strings as authoritative grants. | **OPEN (Confirmation Required)** |
| **M1-F02** | Identity mapping | `mapBackendUserToUnifiedProfile` currently maps `organisationId` via `user.activeCompanies?.[0] || user.sourceSystem || 'SCIPL'`. Confirm canonical account/company/organisation/scope model with backend developer. | **OPEN (Confirmation Required)** |
| **M1-F03** | Live authorization dependency | `DivisionsController`, `DepartmentsController`, and `MunicipalCorporationsController` currently use `[Authorize]` without `[Authorize(Roles = "SUPER_ADMIN")]` or screen-permission guards. Live privileged operations remain **BLOCKED** pending backend hardening and E2E verification. | **BLOCKED (Backend)** |
| **M1-F04** | Physical platform evidence | Physical Android device runtime (biometrics, haptics, voice, screenshots) and iOS Xcode build/device checks remain pending and separate from compilation/unit tests. | **BLOCKED (Hardware/OS)** |

## 7. Next Authorized Action

- **Current State:** M0/M1 frontend implementation and synchronized engineering rules/packages submitted for **Technical Lead review**.
- **Do NOT:** Start `M2` (Roles, Screens & Role-Screen Permissions) or modify backend/database solutions without explicit authorization.
