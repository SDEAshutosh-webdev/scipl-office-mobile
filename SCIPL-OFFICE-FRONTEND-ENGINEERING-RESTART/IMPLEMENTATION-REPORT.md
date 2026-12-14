# SCIPL Office — Frontend Engineering Restart Report

**Date:** 2026-12-14  
**Base Commit:** `849a985` (`main`)  
**Status:** Complete — Stopped for Technical Lead Review

## 1. Summary of Changes (Gates A–G)

- **Gate A (Development Login Correction & Isolation):**
  - Updated `src/features/auth/devMockLogin.dev.ts` to issue `source: 'dev_mock'` with empty tokens (`accessToken: ''`, `refreshToken: ''`) and canonical plural capabilities derived from `ALL_SYSTEM_CAPABILITIES` + `navigationRegistry.ts`.
  - Updated `src/engines/session/session.service.ts` to track `sessionSource: 'real' | 'dev_mock' | null`: `dev_mock` sessions never write to `secureStorage`, never overwrite real credentials, never attach tokens to `apiClient`, return `null` on `refreshAccessToken()`, and clear only in-memory state on `signOut()`.
  - Hardened `src/core/storage/secureStorage.ts` (`isSyntheticMockToken` rejects `mock_*`, `dev_local_*`, `dev_mock_*`) and `src/core/api/client.ts` (never attaches synthetic/dev tokens).
- **Gate B (Optional Presentation-Only UI Preview):**
  - Added `ENABLE_DEV_UI_PREVIEW=false` to `.env.example`, `babel.config.js`, `web/vite.config.mjs`, and `src/core/config/index.ts` (`resolveDevUiPreviewEnabled` — unconditionally `false` when `!__DEV__`).
  - Added `src/shared/preview/devUiPreview.ts` and `src/design-system/components/DevPreviewBanner.tsx`, wired into `HomeScreen.tsx` only when `__DEV__ && appConfig.enableDevUiPreview`, without polluting TanStack Query caches.
- **Gate C (API Error Classification & Readiness Register):**
  - Added `AppErrorKind` (`network`, `timeout`, `not_implemented`, `auth`, `forbidden`, `validation`, `server`, `config`) in `src/core/errors/AppError.ts` and `src/core/api/client.ts`.
  - Updated `src/core/query/client.ts` to stop retrying on `network` / `config` / `404` / `501` errors.
  - Fixed hardcoded `unreadCount: 2` -> `0` in `src/engines/notifications/notification.service.ts`.
  - Created `docs/contracts/API-READINESS-REGISTER.md`.
- **Gate D (Regression Coverage Restoration):**
  - Added `tests/unit/dev-login-isolation.test.ts`, `tests/unit/session-and-rbac.test.ts`, and `tests/unit/workflow-engine.test.ts` (restoring Jest coverage from **16 suites / 89 tests** to **19 suites / 105 tests**).
  - Fixed `PDR-07` self-approval gap discovered in `src/shared/workflow/workflowEngine.ts` (`approveHold`/`denyHold`/`approveExtension`/`denyExtension` now block `requestedBy === actorEmployeeId`).
- **Gate E & F (Workflow & Command Reference):**
  - Updated `jest.config.js` to ignore archived snapshots (`SCIPL-OFFICE-PROJECT-REDISCOVERY/`, `SCIPL-OFFICE-FRONTEND-ENGINEERING-RESTART/`).
  - Added `docs/agent-workflow/DEV-COMMANDS.md`.

## 2. Verification Summary

| Check | Command | Exit Code | Result | Log |
|---|---|---|---|---|
| TypeScript | `npx tsc --noEmit` | `0` | **PASS** | `logs/typecheck.log` |
| ESLint | `npm run lint` | `0` | **PASS** (0 errors/warnings) | `logs/lint.log` |
| Jest Suite | `npx jest --no-coverage` | `0` | **PASS** (**19/19 suites, 105/105 tests**) | `logs/jest.log` |
| Web Build | `npm run web:build` | `0` | **PASS** (`web/dist/` in 1.11s) | `logs/web-build.log` |
| Metro Bundle | `npx react-native bundle --platform android --dev false ...` | `0` | **PASS** | `logs/metro-bundle.log` |
| `npm audit` | `npm audit --json` | `1` | 0 critical, 1 high (`zod <4.6.6`), 25 moderate | `logs/npm-audit.json` |
| Android Gradle | `cd android; .\gradlew.bat assembleDebug assembleRelease --max-workers=2` | `0` | **PASS** (`BUILD SUCCESSFUL in 1m 20s`) | `logs/android-gradle.log` |
| Physical Device / iOS | `adb devices -l` / macOS | — | **BLOCKED** (no device attached / Windows host) | — |
