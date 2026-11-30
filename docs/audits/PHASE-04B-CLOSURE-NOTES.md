# Phase 4B — Targeted Security Closure Notes

**Date:** 2026-11-28  
**Branch / Baseline:** `chore/phase2a-rn-0.88.1-upgrade` (`react-native@0.88.1`, `react@19.3.0`, Hermes, New Architecture, `react-native-keychain@11.0.0`)  
**Status:** COMPLETE — Stopped for Technical Lead review before Phase 4C.

---

## Findings Closed (1–7)

1. **Removed Direct `unlockApp()` / `sessionService.unlock()` Bypass** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts), [appLock.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/app-lock/appLock.service.ts), [appLock.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/appLock.test.ts), [acceptance-matrix.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/acceptance/acceptance-matrix.test.ts))
   - Removed `unlockApp` from `useSessionStore` and `unlock` from `sessionService`.
   - Added `lockInstanceId` (bumped on every `lockApp()` and locked `restoreSession()`).
   - `appLockService.unlockWithBiometrics()` is the sole unlock path and calls `sessionService.applyVerifiedBiometricUnlock({ userId, sessionGeneration, lockInstanceId })` only after native `biometricAdapter.authenticate()` succeeds.

2. **Preserved App Lock Across Process Termination & `restoreSession()`** ([secureStorage.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/storage/secureStorage.ts), [session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - Persisted `appLockEnabled` (`scipl_app_lock_enabled`, defaulting to enabled unless explicitly disabled) in `secureStorage`.
   - `restoreSession()` restores `isLocked: appLockEnabled` (with a fresh `lockInstanceId`) in both real and mock modes so restored sessions remain locked until local biometric authentication succeeds.

3. **Prevented Overlapping `restoreSession()` & Pending `refreshAccessToken()` Reactivation Within Same Generation** ([session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - Added single-flight `restorePromise` with ownership check (`restorePromise === currentRestorePromise` in `finally`).
   - Incremented `sessionGeneration++` inside `restoreSession()`'s `failClosed()` path so any pending `refreshAccessToken()` or overlapping operation from the pre-failure generation cannot reactivate the invalidated session.

4. **Secure Biometric Enrollment Invalidation Handling** ([biometric.adapter.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/native/adapters/biometric.adapter.ts), [session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts))
   - On `E_AUTH_INVALIDATED`, `NativeBiometricAdapter` resets the invalidated gate key AND persists `com.scipl.office.biometric.invalidated`.
   - Subsequent `isAvailable()` and `authenticate()` calls refuse to recreate the gate and return `enrollmentInvalidated: true` until fresh application authentication (`setUserSession()`), which calls `biometricAdapter.clearEnrollmentInvalidation()`.

5. **Monotonic Elapsed-Time Source & Stale Callback Guards** ([appLock.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/app-lock/appLock.service.ts))
   - Added `getMonotonicNowMs()` using `performance.now()` (with `Date.now()` fallback) for background/foreground lock timeout calculations.
   - Bound `unlockWithBiometrics()` to `(userId, sessionGeneration, lockInstanceId)` and `appLockEnabled`.

6. **Focused Regression Tests**
   - [appLock.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/appLock.test.ts)
   - [session.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/session.test.ts)
   - [acceptance-matrix.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/acceptance/acceptance-matrix.test.ts)

7. **Physical Android Biometric Verification & Phase 5 Carry-Forwards**
   - Physical Android device `HA2392P0` (`TB330XUP`) has no biometric sensors (`diagnostics/phase4b-android-biometric-hardware.txt`); physical biometric verification remains **BLOCKED** and is preserved as a mandatory release gate.
   - Native app-switcher privacy (`FLAG_SECURE` / iOS privacy snapshot) verification and dependency vulnerability remediation are carried forward into **Phase 5**.

---

## Verification Results

- `npm run typecheck` (`tsc --noEmit`): exit code `0` (0 errors)
- `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`): exit code `0` (0 errors, 0 warnings)
- `npm test` (`jest`): exit code `0` (**25 passed, 25 total** suites; **152 passed, 152 total** tests; `diagnostics/phase4b-closure-jest.log`)
- `.\gradlew.bat assembleDebug assembleRelease`: `diagnostics/phase4b-closure-gradle.log`
- **Blocked:** Physical Android biometric prompt (`HA2392P0` lacks biometric hardware); iOS Face ID / Touch ID (Windows host); real backend validation (Phase 6B).
