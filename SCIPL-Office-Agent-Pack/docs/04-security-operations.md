# Security & Operations

## Implemented Security Controls (Frontend)

- **Token Storage:** `react-native-keychain` (Android Keystore / iOS Keychain) via `secureStorage.ts` on native; in-memory `Map` only on web (`secureStorage.adapter.web.ts`).
- **Session Lifecycle:** Single-flight `refreshPromise` & `restorePromise`, monotonic `sessionGeneration` & `permissionGeneration`, fail-closed `restoreSession`, logout tombstone (`markLoggedOut`), and full query-cache/outbox/notification purge on logout or revocation.
- **Dev Login Isolation:** `ENABLE_DEV_MOCK_LOGIN` defaults to `false`, is unconditionally `false` when `!__DEV__`, and sets `apiClient.setDevMockSessionActive(true)` so real authenticated endpoints reject dev-mock sessions.
- **Native Privacy:** `FLAG_SECURE` (`MainActivity.kt`), iOS `privacyShieldView` (`AppDelegate.mm`), and debug-only cleartext HTTP (`android/app/src/debug/AndroidManifest.xml`).

## Pending / Blocked Security Gates

- **Live Backend Authorization (`M1-F03`):** `[Authorize(Roles = "SUPER_ADMIN")]` on Masters controllers and live E2E `401`/`403`/token-refresh verification.
- **Physical Hardware Gates (`M1-F04`):** Physical Android biometrics/haptics/voice and iOS Xcode/Keychain checks.
- **Dependency Advisory:** `zod <4.6.6` high advisory (major-only `zod@4.6.7` upgrade deferred).
