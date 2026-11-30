# Phase 4A — Final Targeted Corrections Closure Notes

**Date:** 2026-11-28  
**Branch / Baseline:** `chore/phase2a-rn-0.88.1-upgrade` (React Native `0.88.1`, Hermes, New Architecture, `react-native-keychain@11.0.0`)  
**Status:** COMPLETE — Stopped for Technical Lead approval before Phase 4B.

---

## Summary of Targeted Corrections (1–7)

1. **Logout Tombstone Ordering, Preservation & Combined Failure Handling** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts), [secureStorage.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/storage/secureStorage.ts))
   - `signOut()` now persists the logout tombstone (`secureStorage.markLoggedOut()`) **before** deleting credentials (`secureStorage.clearCredentials()`).
   - `clearCredentials()` removes tokens and session keys while preserving `scipl_logout_tombstone` throughout cleanup and failed login rollbacks.
   - `setUserSession()` removes the logout tombstone (`clearLogoutMarker()`) **only after** `saveTokens()` and `saveSessionData()` both succeed.
   - Combined `markLoggedOut()` + `clearCredentials()` failures are handled explicitly: in-memory auth, `apiClient` credentials, requests, and caches remain invalidated, an explicit error is logged, and `lastSignOutPersistenceError` is recorded.
   - **Server Revocation Dependency:** Documented on `signOut()` that local tombstone persistence and Keychain/Keystore deletion cannot revoke already-issued tokens on the backend; full token revocation depends on server-side refresh-token revocation and short-lived access tokens (Phase 6B).

2. **`refreshPromise` Ownership** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - `refreshAccessToken()` captures `currentRefreshPromise` and only clears `refreshPromise = null` in `finally` when `refreshPromise === currentRefreshPromise`, preventing an old refresh from clearing a newer session's mutex.

3. **Fail-Closed `restoreSession()` Across All Unsuccessful Paths** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - Consolidated unsuccessful paths (logged-out tombstone, empty `[]` server workspaces, failed `/me/workspaces` validation, malformed/partial storage, and storage read errors) through a generation-fenced `failClosed()` helper that clears `apiClient` token, `activeUserId`, and in-flight requests and resets auth state only when `gen === sessionGeneration`.

4. **Account Replacement Invalidation (Same Workspace & Failed Replacement)** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - `setUserSession()` immediately invalidates the previous account's `apiClient` token, `activeUserId`, workspace requests, realtime connection, attachment cache, sync outbox, notification unread count, Zustand auth state, and TanStack Query cache before persisting the new account—even when both accounts share `workspaceId: '1'` or when new-account persistence fails.

5. **Physical Android Diagnostic Logcat Capture** (`diagnostics/phase4a-native-storage-logcat.txt`)
   - Executed Launch 1 -> `adb shell am force-stop com.sciploffice` -> Launch 2 on physical Android device `HA2392P0` (`TB330XUP`) with `ENABLE_NATIVE_STORAGE_DIAGNOSTIC=true`:
     - `securityLevel=SECURE_SOFTWARE`
     - `writeRead=PASS`
     - `namespaceIsolation=PASS`
     - `PHASE1_WRITE_COMPLETE` (PID `26087`)
     - `restartPersistence=PASS` (survived `am force-stop`, PID `26336`)
     - `deletion=PASS`
     - `PHASE2_RESTART_AND_DELETE_COMPLETE`

6. **Opt-In Native Diagnostic Harness & Dedicated Test Namespaces** ([App.tsx](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/app/App.tsx), [babel.config.js](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/babel.config.js), [secureStorage.adapter.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/native/adapters/secureStorage.adapter.ts), [secureStorageHarness.dev.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/native/diagnostics/secureStorageHarness.dev.ts))
   - Gated `runDevNativeSecureStorageHarness()` behind `__DEV__ && process.env.ENABLE_NATIVE_STORAGE_DIAGNOSTIC === 'true'`.
   - Added dedicated `diag_primary` and `diag_secondary` namespaces (`com.scipl.office.secure.diag.primary.` and `.secondary.`) so diagnostics never touch `real` or `mock` app credentials.
   - Verified `Phase4ANativeHarness_count=0` in the production Metro release bundle (`diagnostics/phase4a-final-release.bundle`).

7. **Focused Regression Tests & Direct Comment-Hook Retry Idempotency Test**
   - [session.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/session.test.ts): Tombstone ordering/preservation/combined failure, `refreshPromise` ownership, `restoreSession` empty workspaces / malformed storage / failed validation / stale generation, and same-workspace + failed account replacement.
   - [secure-storage.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/secure-storage.test.ts): Opt-in gating and dedicated namespace isolation for `runDevNativeSecureStorageHarness()`.
   - [phase3-contract-validation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase3-contract-validation.test.ts): Direct test of `useAddTaskCommentMutation` with `MutationObserver` (`retry: 2, retryDelay: 0`) against a live HTTP server returning two `503`s then `201`, verifying identical `Idempotency-Key` across retries and a distinct key for a second submission.

---

## Verification Results

| Check | Exit Code | Result |
| :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0** | 0 errors |
| `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`) | **0** | 0 errors, 0 warnings |
| `npm test` (`jest`) | **0** | **25 passed, 25 total** suites; **141 passed, 141 total** tests |
| Metro release bundle (`diagnostics/phase4a-final-release.bundle`) | **0** | `Phase4ANativeHarness_count=0` |
| `.\gradlew.bat assembleDebug assembleRelease` | **0** | `BUILD SUCCESSFUL in 57s` |
| Physical Android Logcat (`HA2392P0`) | **0** | Non-empty `ReactNativeJS` output captured (`SECURE_SOFTWARE`, all PASS) |
| iOS Build & Keychain | **BLOCKED** | Windows host; macOS/Xcode unavailable |
