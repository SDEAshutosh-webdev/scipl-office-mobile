# SCIPL Office — Phase 2 Final Closure Verification Report

**Project:** SCIPL Office Mobile (Bare React Native `0.78.0`, New Architecture / Fabric & TurboModules, Hermes)  
**Verification Date:** November 28, 2026  
**Status:** COMPLETE WITH PHYSICAL DEVICE RUNTIME BLOCKER (Paused for Technical Lead Approval)  
**Target Device:** Samsung Galaxy S23 (`RZCX62CLK6V`, model `SM-S911B`)

---

## 1. Mock Configuration Truth Table & Default Activation Resolution

### Inconsistency Resolved
- **Prior State:** `resolveUseMockApi()` in [src/core/config/index.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/config/index.ts) returned `true` when `USE_MOCK_API === undefined` in `__DEV__`, contradicting `.agents/rules/security.md` (*"Development mock mode is explicitly enabled through the actual supported environment/config mechanism. Default off; release must force it off regardless of flags."*).
- **Resolution:** Updated `resolveUseMockApi()` so `envValue === undefined` returns `false` (default **OFF** in both `__DEV__` and release). Development mock mode now activates **only** when `__DEV__ === true` AND `USE_MOCK_API` is explicitly `'true'` or `'1'` (trimmed, case-insensitive). Updated [tests/unit/security-containment.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/unit/security-containment.test.ts) and test suites that rely on mock transport to explicitly opt into `appConfig.useMockApi = true`.

### Verified Truth Table

| `USE_MOCK_API` Input | Development (`__DEV__ = true`) | Release (`__DEV__ = false`) | Rule / Behavior |
| :--- | :---: | :---: | :--- |
| `'true'` / `'TRUE'` | `true` | `false` | Explicitly enabled in dev; forced off in release |
| `'1'` | `true` | `false` | Explicitly enabled in dev; forced off in release |
| `'false'` | `false` | `false` | Explicitly disabled (avoids `Boolean('false')` trap) |
| `'0'` | `false` | `false` | Disabled |
| `undefined` (unset) | `false` | `false` | **Default OFF** in both dev and release |
| `''`, `'maybe'`, `'2'`, `'off'`, `'no'` | `false` | `false` | Invalid/unapproved values disabled |

---

## 2. Release Build Fail-Closed Verification

Verified in source and automated tests:
- **Mock Transport & Config:** `resolveUseMockApi(..., false)` unconditionally returns `false`. `apiClient.get`/`post` route directly to Axios (`appConfig.apiBaseUrl`) and reject with `AppError` on HTTP error or network unavailability without falling back to `mockTransport` (verified in [tests/integration/phase2-contracts-and-isolation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase2-contracts-and-isolation.test.ts)).
- **Session & Token Refresh:** `useSessionStore` initializes with `isAuthenticated: false`, `user: null`, `workspaces: []`, and `capabilities: []` when `appConfig.useMockApi === false`. Fixed `useSessionStore.refreshAccessToken()` in [src/engines/session/session.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/session/session.service.ts) so when `!appConfig.useMockApi`, it calls `POST /auth/refresh` instead of minting `mock_refreshed_token_*`, failing closed (`signOut()`) if the backend is unavailable.
- **Biometrics:** `NativeBiometricAdapter` in [src/native/adapters/biometric.adapter.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/native/adapters/biometric.adapter.ts) returns `isAvailable() === false`, `getBiometryType() === 'None'`, and `authenticate() === { success: false, error: '...not linked...' }` when `!__DEV__`.

---

## 3. Physical Android Device Verification (`RZCX62CLK6V`)

### Findings & Fixes Applied
1. **Debug Metro Connectivity Fix:** `MainApplication.kt` previously hardcoded `override fun getUseDeveloperSupport(): Boolean = false`, preventing `app-debug.apk` from connecting to Metro (`Unable to load script`). Updated [MainApplication.kt](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/android/app/src/main/java/com/sciploffice/MainApplication.kt) to `BuildConfig.DEBUG` and verified `app-debug.apk` connects to Metro over `adb reverse tcp:8081 tcp:8081`.
2. **Runtime Startup Blocker (`react-native-screens` vs `@react-navigation/native-stack`):**
   - **Release APK (`app-release.apk`, `60,279,953` bytes):** Installed and launched on `RZCX62CLK6V`. Crashed fatally on startup (`SCIPL Office keeps stopping`) with:
     `Error: Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: undefined.`
     at `NavigationProvider` / `SceneView` / `NativeStackView`.
   - **Debug APK (`app-debug.apk`, `144,742,285` bytes):** Installed and launched against Metro (`USE_MOCK_API=false` and `USE_MOCK_API=true`). Triggered the identical LogBox error at `NativeStackView.native.js:311` (`ScreenStackItem` is `undefined`).
   - **Root Cause:** `node_modules/@react-navigation/native-stack` (`7.21.1`) declares peer dependency `react-native-screens >= 4.0.0` and imports `ScreenStackItem`, whereas `package.json` pins `react-native-screens@^3.35.0` (which does not export `ScreenStackItem`).

### Device Test Matrix

| Check on `RZCX62CLK6V` | Status | Notes |
| :--- | :---: | :--- |
| Release APK install & launch | **FAILED (Crash)** | Crashes at `NativeStackView.native.js:311` (`ScreenStackItem` undefined) |
| Debug APK install & Metro connection | **PASS (Metro)** / **FAILED (Render)** | Connects to Metro after `BuildConfig.DEBUG` fix; hits same `ScreenStackItem` LogBox |
| Startup, navigation, mock login, task assignment, dashboard refresh, pagination, workspace switch | **BLOCKED** | Blocked by `react-native-screens@3.35.0` vs `@react-navigation/native-stack@7.21.1` incompatibility |
| Release behavior with backend unavailable | **BLOCKED** | Blocked by startup crash before `LoginScreen` renders |

---

## 4. Workspace & Logout Isolation Verification

Verified and closed gaps across all five isolation vectors:
1. **Delayed Responses:** `apiClient.setWorkspace()` and `signOut()` abort per-workspace `AbortController`s. Added abort signal checking to `apiClient.handleMockPost()` (matching `handleMockGet()`), rejecting aborted requests with `AppError` status `499`.
2. **Pending Mutations:** `useTasks.ts` mutations guard `onSuccess` against `activeWorkspaceId !== sourceWorkspaceId`. Updated `useSyncStore.drainOutbox()` in [src/engines/sync/sync.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/sync/sync.service.ts) to drain only items matching `apiClient.getWorkspaceId()` and guard query invalidation; `signOut()` calls `clearOutbox()`.
3. **Persisted Data:** `signOut()` calls `secureStorage.clearAll()`, `queryClient.cancelQueries()`, and `queryClient.clear()`; `selectWorkspace()` cancels/clears `queryClient` and persists the new `activeWorkspaceId`.
4. **Subscriptions:** `selectWorkspace()` calls `realtimeService.connect(workspaceId)`; `signOut()` calls `realtimeService.disconnect()` (clearing pending `connectTimer`, `reconnectTimer`, and listeners). `realtimeService.handleEvent()` ignores events when `Disconnected` or when `event.workspaceId !== currentWorkspaceId`. `signOut()` resets `useNotificationStore` unread count to `0`.
5. **Attachment Operations:** Added `attachmentService.clear()` in [src/engines/attachments/attachment.service.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/engines/attachments/attachment.service.ts) and invoked it on both `selectWorkspace()` and `signOut()`.

All isolation scenarios are covered and passing in [tests/integration/phase2-contracts-and-isolation.test.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/tests/integration/phase2-contracts-and-isolation.test.ts).

---

## 5. Unresolved Backend Contract Decisions (`API-CONTRACT-GAP-MATRIX.md`)

Reviewed [API-CONTRACT-GAP-MATRIX.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/API-CONTRACT-GAP-MATRIX.md). No contracts were modified independently. The 6 unresolved decisions for joint frontend/backend approval:

| # | Contract Area | Gap | Recommended Solution |
| :-: | :--- | :--- | :--- |
| 1 | **Authenticated User Identity** | `TokenResponse` omits `user`; no `/me/profile` path in `openapi-draft.json`. | Add `GET /api/v1/me/profile` (or include `user: { id, name, phone, designation }` in `TokenResponse`) as authoritative identity source rather than decoding JWT claims on mobile. |
| 2 | **OTP Request/Verify Payload** | Draft uses `{ challengeId, code, installationKey }`; mobile currently sends `{ phone, otp }`. | Adopt draft `OtpChallenge` (`challengeId` from `POST /auth/otp/request`) -> `OtpVerify` (`{ challengeId, code, installationKey }`) in both backend and mobile `authRepository`/`LoginScreen`. |
| 3 | **Workspace `scopeKind` Enum** | Draft uses `"Organisation" \| "Division" \| "Team" \| "Project" \| "Self"`; mobile uses `"Global"` instead of `"Organisation"`. | Standardize on backend enum (`"Organisation"` and `"Self"`) and update mobile `Workspace.scopeKind` + capability checks in sync. |
| 4 | **Task & Resource DTO Field Names** | Draft `TaskSummary` uses `progress`, `version`, `PersonRef.employeeId`; UI consumes `progressPercentage`, `rowVersion`, `assignedBy.id`. `ResourceSummary` omits `lead`/`manager` & `completionPercentage`. | Keep backend DTOs clean (`TaskSummary`, `ResourceSummary`) and add explicit repository DTO-to-view-model mappers on mobile; confirm if `/teams` and `/projects` will include lead/completion fields. |
| 5 | **Admin Audit Logs & Delegations** | Draft includes `/admin/roles`, `/admin/grants`, `/admin/delegations/{id}` but omits `GET /admin/audit-logs` and `GET /admin/delegations`. | Add `GET /api/v1/admin/audit-logs` and `GET /api/v1/admin/delegations` returning `CursorPage<T>` to `openapi-draft.json`. |
| 6 | **Notifications Endpoints** | Draft defines `GET /notifications` and `POST /notifications/{id}/read`, but omits `read-all` and inline `/action`. | Add `POST /api/v1/notifications/read-all` to backend; route inline task actions through `POST /api/v1/tasks/{id}/actions` + `POST /api/v1/notifications/{id}/read`. |

---

## 6. React Native Upgrade Compatibility Review (`RN-UPGRADE-COMPATIBILITY-PLAN.md`)

Reviewed [RN-UPGRADE-COMPATIBILITY-PLAN.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/audits/RN-UPGRADE-COMPATIBILITY-PLAN.md):
- **Current Skew:** `package.json` pairs `react-native@^0.78.0` (unsupported) with `@react-native/metro-config@^0.88.1` and `@react-native/babel-preset@^0.88.1` (requiring the temporary `react-native/asset-registry` alias), plus `react-native-screens@^3.35.0` vs `@react-navigation/native-stack@7.21.1` (causing the startup crash above).
- **Safest Supported Upgrade Path:** Upgrade to **React Native `0.88.x` (Latest Stable)** (with `0.87.x` as fallback) in a dedicated, approved PR:
  1. Align `react-native@0.88.x`, `react@19.3.0`, `@react-native/metro-config@0.88.x`, `@react-native/babel-preset@0.88.x`, `@react-native/community-cli`, and `react-native-screens@^4.x`.
  2. Apply `rn-diff-purge` native template changes (`android/build.gradle`, `MainApplication.kt`, `ios/Podfile`, `AppDelegate.swift` `SceneDelegate`).
  3. Remove the temporary `react-native/asset-registry` alias from `babel.config.js` and `metro.config.js`.
  4. Verify on Android (`SM-S911B` / `TB330XUP`) and iOS (`Xcode 26.0+` on macOS).

---

## 7. Automated Build & Test Verification Results

| Check / Command | Exit Code | Actual Result |
| :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | **0** | 0 errors |
| `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`) | **0** | 0 errors, 0 warnings |
| `npm test` (`jest`) | **0** | **22 passed, 22 total** suites; **106 passed, 106 total** tests |
| `npx react-native bundle --platform android --dev false --entry-file index.js --bundle-output diagnostics/phase2-closure-release.bundle --reset-cache` | **0** | Production bundle generated via Metro `v0.87.3` |
| `gradlew.bat assembleDebug assembleRelease --no-daemon` | **0** | `BUILD SUCCESSFUL in 56s` (`app-debug.apk` `144,742,285` bytes; `app-release.apk` `60,279,953` bytes) |
| `gradlew.bat assembleDebug --no-daemon` (post-`MainApplication.kt` fix) | **0** | `BUILD SUCCESSFUL in 32s` |
| Physical Android Device (`RZCX62CLK6V`) | **FAILED / BLOCKED** | Startup crash (`ScreenStackItem` undefined: `react-native-screens@3.35.0` vs `@react-navigation/native-stack@7.21.1`) |
