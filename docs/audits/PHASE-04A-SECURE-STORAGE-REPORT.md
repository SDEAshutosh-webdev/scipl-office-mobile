# SCIPL Office — Phase 4A Native Secure Storage & Phase 3 Closure Report

**Date:** November 28, 2026  
**Baseline:** React Native `0.88.1` (`react@19.3.0`, Hermes, New Architecture / TurboModules)  
**Status:** COMPLETE — Stopped for Technical Lead Review (before Phase 4B+ biometrics/sound/haptics/voice/notifications)

---

## 1. Task A — Phase 3 Contract-Independent Corrections Summary

1. **Mandatory `If-Match` Version Enforcement (`task.repository.ts`, `useTasks.ts`, `TaskDetailScreen.tsx`, `client.ts`, `mockTransport.ts`):**
   - `taskRepository.executeTaskAction(taskId, req, rowVersion, idempotencyKey?)` now requires a non-empty `rowVersion` and fails closed with `AppError` `428 Precondition Required` if omitted.
   - `useTaskActionMutation` and `TaskDetailScreen.tsx` pass `task.rowVersion` explicitly; `apiClient` mock handler enforces `If-Match` presence (`428`) and `mockTransport.executeTaskAction` validates version match (`409 Concurrency Conflict`) and rotates `rowVersion` on commit.
2. **Stable `Idempotency-Key` Reuse Across Retries & Offline Replay (`src/core/api/idempotency.ts`, `useTasks.ts`, `sync.service.ts`, `mockTransport.ts`):**
   - Added `resolveStableIdempotencyKey` (`WeakMap` keyed by mutation payload) in `useTasks.ts` so retries reuse the exact same `Idempotency-Key`.
   - `syncService` (`useSyncStore`) preserves `OutboxItem.idempotencyKey` (and optional `headers` such as `If-Match`) across failed drain attempts and online replay.
   - Verified against a local HTTP spy server in [phase3-contract-validation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase3-contract-validation.test.ts).
3. **OpenAPI `period` (`from`, `to`, `timeZone`) & `pageSize` Alignment (`src/core/api/periodParams.ts`, repositories & hooks):**
   - Replaced wire `period` query params with OpenAPI-compliant `from` (`YYYY-MM-DD`), `to` (`YYYY-MM-DD`), and `timeZone` (IANA) in `dashboardRepository`, `divisionRepository`, and `attendanceRepository`.
   - Normalized `limit` -> `pageSize` at repository boundaries and updated `useInfinite*Query` hooks (`useTasks`, `useEmployees`, `useTeams`, `useProjects`, `useAttendance`) to pass `pageSize` on the wire.
4. **Runtime OpenAPI Mock Fixture Validation ([openapi-fixtures-validation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/contract/openapi-fixtures-validation.test.ts)):**
   - Added runtime OpenAPI 3.1 JSON Schema validator testing numeric-string IDs (`^[1-9][0-9]*$`), enums, required fields, `anyOf` nullability, and `date` / `date-time` formats against `SCIPL-Office-Agent-Pack/contracts/openapi-draft.json`.
   - Explicitly isolates the 6 unresolved backend contract decisions (no premature implementation of Decisions #1–#6).
5. **`npm audit` Investigation (5 Vulnerabilities — `npm audit fix --force` NOT run):**
   - **`zod` (`^3.24.1`, High — `GHSA-mrhx-c7xc-m3w5`):** Direct runtime dependency. Only used in [src/shared/validation/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/shared/validation/index.ts) for small client-side form schemas (`taskCreateSchema`, `phoneSchema`, `otpSchema`) with no oversized constrained collection parsing; runtime exposure is low. Upgrading to `zod@4.x` is a breaking change deferred for separate planning.
   - **`i18next` (`^24.2.0`, Moderate — `GHSA-6jcc-5g8w-32mx`):** Direct runtime dependency, **unused** in `src/` (custom [src/i18n/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/i18n/index.ts) is used instead); zero runtime exposure.
   - **`babel-plugin-module-resolver`, `glob`, `minimatch` (3 Moderate — `GHSA-3g3m-2fjr-6pw4`, `GHSA-g3hv-75wg-m249`):** Dev/build-time only (`devDependencies`); zero mobile runtime exposure.
6. **Workflow Sync:** Updated [STATUS.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/agent-workflow/STATUS.md) and [REMEDIATION-QUEUE.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/agent-workflow/REMEDIATION-QUEUE.md) (Phase 2A approved; Phase 3 contract finalisation pending joint backend approval).

---

## 2. Task B — Phase 4A: Native Secure Storage Changes

- **Selected Library:** `react-native-keychain@11.0.0` (pinned exact in [package.json](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/package.json)).
  - **Peer Compatibility:** `react >=19.1.1` (matches `19.3.0`), `react-native >=0.82.0` (matches `0.88.1`), New Architecture TurboModule (`RNKeychainSpec`), Hermes, Android Keystore (`AES_GCM` / `SECURE_SOFTWARE`), iOS Keychain.
- **Adapter Implementation ([src/native/adapters/secureStorage.adapter.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/native/adapters/secureStorage.adapter.ts)):**
  - Preserved `ISecureStorageAdapter` and `secureStorageAdapter` API (`setItem`, `getItem`, `removeItem`, `clear`).
  - Removed the in-memory `Map` stub completely — **zero insecure fallback** in release or runtime.
  - Namespaces keys under `com.scipl.office.secure.<key>` with `ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` and `SECURITY_LEVEL.SECURE_SOFTWARE`.
  - Fails closed if `setGenericPassword` returns `false` or throws.
  - `clear()` enumerates `Keychain.getAllGenericPasswordServices()` (plus tracked services) and resets all app-scoped entries.
- **Session & Storage Security Closure ([src/core/storage/secureStorage.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/storage/secureStorage.ts), [src/engines/session/session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts), [src/core/api/client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts), [src/core/config/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/config/index.ts)):**
  - `saveSessionData` strips `accessToken` and `refreshToken` so tokens are never duplicated in `scipl_user_session`; `getSessionData` validates `workspaces` and `activeWorkspaceId`.
  - `setUserSession` calls `secureStorage.clearAll()` before persisting new user credentials to guarantee account isolation.
  - `restoreSession` restores `apiClient.setActiveUserId(data.user.userId)` and fails closed (wiping partial storage) if `accessToken` is missing.
  - Wired `apiClient.setUnauthorizedHandler` to `useSessionStore.getState().refreshAccessToken()` with `_retry` guard and `/auth/refresh` + `/auth/otp` exclusions for single-flight 401 refresh rotation without retry loops.
  - Added `resolveApiBaseUrl` in `src/core/config/index.ts` enforcing `https://` in release (`!__DEV__`).
- **Test Coverage ([tests/unit/secure-storage.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/secure-storage.test.ts), [tests/__mocks__/react-native-keychain.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/__mocks__/react-native-keychain.ts)):**
  - Verified credential persistence across fresh adapter instances (app restart simulation), full session restore & logout Keychain wipe, fail-closed storage error handling without insecure fallback, and multi-account isolation.

---

## 3. Verification Evidence

| Check / Command | Exit Code | Actual Result |
| :--- | :---: | :--- |
| `npm ci` (after stopping locked `dotslash`) | **0** | Clean install of 858 packages from `package-lock.json` |
| `npm run typecheck` (`tsc --noEmit`) | **0** | 0 errors |
| `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`) | **0** | 0 errors, 0 warnings |
| `npm test` (`jest`) | **0** | **25 passed, 25 total** suites; **126 passed, 126 total** tests |
| `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output "$env:TEMP\phase4a-closure-android.bundle.js" --assets-dest "$env:TEMP\phase4a-closure-assets"` | **0** | Production Hermes/Metro bundle + 19 assets generated |
| `.\gradlew.bat assembleDebug assembleRelease` | **0** | `BUILD SUCCESSFUL in 53s` (Debug & Release APKs built with `react-native-keychain`) |
| Physical Android Device (`HA2392P0`, `TB330XUP`): `adb -s HA2392P0 install -r android/app/build/outputs/apk/release/app-release.apk` & launch | **0** | `Success`; PID `23864` running (`I ReactNativeJS: Running "SCIPLOffice"`); 0 `AndroidRuntime`/Keychain errors in `logcat` |
| iOS Build & Physical Device Verification | **BLOCKED** | Windows host; macOS & Xcode unavailable |

---

## 4. Remaining Risks & Next Gate

- **iOS Keychain Verification:** `pod install`, Xcode archive, and iOS Keychain runtime verification remain **BLOCKED** on this Windows host until executed on macOS/Xcode.
- **Physical Device Interactive Keystore Write/Restart:** Release APK startup and `restoreSession()` ran cleanly on `HA2392P0` without errors; interactive login/logout persistence on physical hardware in real-API mode remains dependent on backend availability (Phase 6).
- **Phase 3 Contract Finalisation:** Decisions #1–#6 in [BACKEND-FRONTEND-DECISIONS.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/contracts/BACKEND-FRONTEND-DECISIONS.md) remain pending joint backend approval.
- **Stop Point:** Phase 4A complete. Stopping here for Technical Lead review before starting biometrics, sound, haptic, voice, or notification adapters.
