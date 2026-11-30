# SCIPL Office — Phase 5 Combined Engineering Hardening Report

## 1. Executive Summary
Phase 5 (Checkpoints 1–6) has been executed sequentially on branch `chore/phase2a-rn-0.88.1-upgrade` (base commit `843ba8c`), closing all 11 remaining Phase 4 security/reliability findings, hardening Android/iOS production security and app-switcher privacy, establishing the iOS Xcode project (`SCIPLOffice.xcodeproj`), optimizing query retry and large-list virtualization, adding automated CI/CD checks (`.github/workflows/ci.yml`), and verifying Debug/Release builds + physical Android launch on `HA2392P0` (`TB330XUP`).

No UI redesign, new product flows, RN upgrade, unrelated dependency updates, final API contract decisions, or real backend implementation were performed.

## 2. Phase 4 Finding Closure Matrix (Checkpoint 1)

| # | Finding | Resolution & Modified Files | Verification |
|---|---|---|---|
| 1 | Bind offline enqueue, recovery, and replay to authenticated account, workspace, `sessionGen`, and `workspaceGen`; prevent cross-account replay | `src/engines/sync/sync.service.ts`: `getAuthenticatedScope()` + `isSameScope()` checks before/after async persistence and `apiClient.post()`; `drainOutbox()` filters by both `accountId` and `workspaceId`. | PASS (`tests/unit/sync.test.ts`) |
| 2 | Fail-closed offline storage when SQLite unavailable | `src/engines/offline/offline.service.ts`: `initialize()` throws `Native SQLite offline database is unavailable.` when `!offlineDbAdapter.isNativeAvailable()`; removed silent no-op fallbacks. | PASS (`tests/unit/offline.test.ts`) |
| 3 | Wire offline recovery into session lifecycle; restore durable file refs before cleanup; commit tx before ref mutation | `src/engines/session/session.service.ts`: `setUserSession()`, `restoreSession()`, and `selectWorkspace()` run `restoreFromOfflineDb` / `recoverScopeAfterRestart` before `cleanupAbandonedFiles()`. `offline.service.ts` commits SQLite tx before mutating `attachmentService` refs. | PASS (`tests/unit/offline.test.ts`, `tests/integration/phase2-contracts-and-isolation.test.ts`) |
| 4 | Account cleanup ordering; no swallowed SQLite cleanup; durable cleanup records | `src/engines/offline/offline.migrations.ts` (v3 `pending_file_deletions`), `offline.service.ts` (`clearAccountData()` atomically deletes account rows and registers `pending_file_deletions` before file deletion), `session.service.ts` (`signOut` records cleanup failures in `lastSignOutPersistenceError`). | PASS (`tests/unit/offline.test.ts`) |
| 5 | Prevent credentials entering SQLite via payloads, headers, or alternate field names | `offline.service.ts`: deep recursive `inspectForCredentials()` (normalized key tokens + `Bearer`/`Basic`/JWT pattern detection) + `ALLOWLISTED_PERSISTED_HEADERS` enforcement. | PASS (`tests/unit/offline.test.ts`) |
| 6 | Attachment ownership across permissions, callbacks, lock, account/workspace switch; reject unauthenticated cache access | `src/engines/attachments/attachment.service.ts`: `sessionGen` + `workspaceGen` revalidation after every `await`; `getCachedAttachment()` and `getUploadSession()` return `undefined` when `!scope`. | PASS (`tests/unit/attachments.test.ts`) |
| 7 | Separate `localId` from `serverAttachmentId`; block unuploaded local IDs | `src/engines/attachments/attachment.types.ts` & `attachment.service.ts`: added `localId`, `serverAttachmentId?`, `uploadState`, and `getSubmittableServerAttachmentIds()`. | PASS (`tests/unit/engines.test.ts`, `tests/unit/attachments.test.ts`) |
| 8 | Notification registration races; separate delivery dedup from tap; enforce `divisions.read` | `src/engines/notifications/notification.service.ts`: `sessionGen`/`workspaceGen` revalidation around `refreshPermissionStatus()` & `registerDevice()`; separate `seenDeliveryIds` vs `seenTapIds`; removed `tasks.read` fallback on `DivisionDetail`. | PASS (`tests/unit/notifications.test.ts`) |
| 9 | Realtime reconnect transitions, bounded retries, provider replacement | `src/engines/realtime/realtime.service.ts`: `isInternalReconnect` preserves `reconnectAttempts`, `Connecting` transitions to `Reconnecting`, and `setTransportProvider` disconnects previous provider. | PASS (`tests/unit/realtime.test.ts`) |
| 10 | Offline retry scheduling, permanent failure classification, mutex & `finally` cleanup | `src/engines/sync/sync.service.ts`: `activeDrainPromise` mutex, `try { ... } finally { set({ isSyncing: false }); }`, `400/401/403/404/422` -> `DeadLetter`, `clearAutoDrainTimer()`. | PASS (`tests/unit/sync.test.ts`) |
| 11 | Strengthen native SQLite open, bind, query, and tx failure handling | `NativeOfflineDbModule.kt` (`onConfigure`/`onOpen` FK pragma, non-blank SQL check, strict tx statement validation, `E_SQLITE_BIND`) and `NativeOfflineDb.m` (`@synchronized(self)`, bind return checks, `SQLITE_DONE` verification, strict tx validation). | PASS (`compileDebugKotlin`, `assembleDebug`/`assembleRelease`; iOS build BLOCKED on Windows) |

## 3. Checkpoint Reports (2–6)

### Checkpoint 2 — Production Security & Privacy
- **Android Cleartext Traffic:** `android/app/src/main/AndroidManifest.xml` enforces `android:usesCleartextTraffic="false"` and `android:fullBackupContent="false"` (`allowBackup="false"`). Cleartext HTTP is isolated to `android/app/src/debug/AndroidManifest.xml` for Metro/local development only.
- **Native App-Switcher Privacy:** `MainActivity.kt` sets `WindowManager.LayoutParams.FLAG_SECURE`. `ios/SCIPLOffice/AppDelegate.mm` overlays `privacyShieldView` in `applicationWillResignActive:` and removes it in `applicationDidBecomeActive:`.
- **iOS Data Protection & Backup Exclusion:** `ios/SCIPLOffice/NativeOfflineDb.m` applies `NSFileProtectionCompleteUntilFirstUserAuthentication` and `NSURLIsExcludedFromBackupKey = @YES`.
- **Logging Review:** Removed `console.log('Downloading file:', f.name)` from `src/features/tasks/screens/TaskDetailScreen.tsx`.
- **Signing Review:** `android/app/build.gradle` `release` buildType currently uses `signingConfigs.debug` as a non-production placeholder; real release signing remains a mandatory Phase 7 gate (no production credentials generated or exposed).
- **Dependency Audit (`diagnostics/phase5-npm-audit.txt`):** 5 vulnerabilities reported (`zod <4.6.6` High; `i18next <26.3.4`, `glob`, `minimatch`, `babel-plugin-module-resolver` Moderate). All fixes require breaking major upgrades (`zod@4.6.7`, `i18next@27.2.10`, `babel-plugin-module-resolver@5.0.0`). Per Phase 5 restriction ("No unrelated dependency updates"), lockfile compatibility is preserved; `glob`/`minimatch` are dev-only build tools, `i18next` loads only static bundled EN/MR JSON, and `zod` validates bounded local form/API inputs. Major upgrades are tracked for Technical Lead decision.

### Checkpoint 3 — Complete iOS Platform Foundation
- Created `ios/SCIPLOffice.xcodeproj/project.pbxproj` and `ios/SCIPLOffice.xcodeproj/xcshareddata/xcschemes/SCIPLOffice.xcscheme` targeting `SCIPLOffice` (`com.sciploffice`, iOS 15.1, New Architecture/Hermes), linking all 6 native `.m` modules, 5 `.wav` sound assets, `libsqlite3.tbd`, `AVFoundation.framework`, `UserNotifications.framework`, and `LocalAuthentication.framework`.
- Added `NSCameraUsageDescription` to `ios/SCIPLOffice/Info.plist` and `AVAudioSessionInterruptionNotification` handling to `ios/SCIPLOffice/NativeFeedbackAudio.m`.
- **Status:** Configuration **COMPLETE**; macOS `pod install` / `xcodebuild` / iOS runtime remain **BLOCKED** on Windows host.

### Checkpoint 4 — Performance & Reliability
- `src/core/query/client.ts`: Updated TanStack Query `retry` to fail fast on non-transient `4xx` errors (retrying only network/`5xx`/`408`/`429` up to 2 attempts).
- `TaskListScreen.tsx`, `EmployeeDirectoryScreen.tsx`, `AttendanceScreen.tsx`: Configured `FlatList` windowing (`initialNumToRender`, `maxToRenderPerBatch`, `windowSize={7}`, `removeClippedSubviews`) for 1,000+ record lists.
- **Baselines (`diagnostics/phase5-release.bundle`, `diagnostics/phase5-jest.log`):** Metro production bundle builds cleanly (exit 0); Jest 28 suites / 180 tests execute in `6.001 s`; Android `MainActivity` cold-launches in `841 ms` on `HA2392P0`.

### Checkpoint 5 — Automated QC & CI/CD
- Added `.github/workflows/ci.yml` (`quality-and-tests`, `android-build`, `ios-build-check`).
- Strengthened `tests/unit/architecture-boundaries.test.ts` to forbid `NativeModules` outside `src/native/` and enforce `usesCleartextTraffic="false"`, `allowBackup="false"`, `FLAG_SECURE`, and `privacyShieldView`.
- Verified EN/MR localization parity (`tests/unit/i18n.test.ts`).

### Checkpoint 6 — Combined Verification & Physical Device Evidence
- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit 0)
- `npm run lint` (`eslint`): **PASS** (exit 0)
- `npm test -- --no-coverage`: **PASS** (**28/28 suites, 180/180 tests**, `diagnostics/phase5-jest.log`)
- `npx react-native bundle --platform android --dev false ...`: **PASS** (exit 0, `diagnostics/phase5-release.bundle`)
- `.\gradlew.bat assembleDebug assembleRelease`: **PASS** (exit 0, `BUILD SUCCESSFUL in 1m 17s`, `diagnostics/phase5-gradle.log`)
- Physical Android `HA2392P0` (`TB330XUP`): **PASS** for release APK install, permissions (`RECORD_AUDIO`, `CAMERA`, `POST_NOTIFICATIONS`), `dumpsys` verification (no `ALLOW_BACKUP`/`USES_CLEARTEXT_TRAFFIC`), cold launch (`Status: ok`, `TotalTime: 841ms`, `PID 19616`), 0 `AndroidRuntime:E` / `ReactNativeJS:E` errors (`diagnostics/phase5-device.txt`).
- **Artifact Provenance (`diagnostics/phase5-provenance.txt`):**
  - `app-release.apk` SHA-256: `3E4EF895AA3E6ABCC0EA15B15950E56563C98732D7E0FB937F4A55F4B8137DAB`
  - `app-debug.apk` SHA-256: `30DB60F442222B242A8B888994BFF9759340900D23CFAE518B34EF90F5D0F494`
  - `package-lock.json` SHA-256: `AD23D3B9AE2125E6856DB9B2287C8919071A8DD7F19B253B4BB6F18E9B864BB7`
  - `phase5-release.bundle` SHA-256: `AD17AD1EF012BA1B77FE4817135DB434EADBA37BC6C4B541EC0AB220EF9D2683`

## 4. Outstanding Release Gates
1. macOS `pod install`, `xcodebuild`, and physical iOS device verification (biometrics, audio/voice, SQLite, camera/picker, privacy shield).
2. Physical Android biometric & haptic verification (`TB330XUP` lacks biometric & vibrator hardware) and interactive UI/backend E2E verification.
3. Production release signing configuration (`signingConfigs.release`) in Phase 7.
4. Phase 6 design/flows, Phase 6A joint OpenAPI contract approval, and Phase 6B real backend integration.
5. Technical Lead decision on major-version dependency upgrades (`zod@4.x`, `i18next@27.x`).
