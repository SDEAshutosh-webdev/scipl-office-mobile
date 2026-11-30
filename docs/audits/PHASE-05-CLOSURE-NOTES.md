# SCIPL Office — Phase 5 Final Targeted Closure Report

## 1. Corrections Implemented (1–4)
1. **Durable Attachment Cleanup Across All Accounts & Workspaces:**
   - Added `offlineService.getAllDurableProtectedUris()` (`SELECT DISTINCT uri FROM offline_file_refs;`) in `src/engines/offline/offline.service.ts`.
   - Updated `attachmentService.cleanupAbandonedFiles()` in `src/engines/attachments/attachment.service.ts` to merge in-memory `activeReferences` with all durable SQLite `offline_file_refs` across all accounts and workspaces before calling `attachmentAdapter.cleanupAbandonedFiles(...)`.
2. **Task Attachment Submission:**
   - Updated `src/features/tasks/screens/AssignTaskScreen.tsx` and `attachmentService.getSubmittableServerAttachmentIds()` so only verified server-issued `serverAttachmentId`s can be submitted. Unuploaded local attachments are blocked at `handleSubmit` and preserved in form state.
3. **Consistent Offline Recovery:**
   - Wired `useSyncStore.getState().restoreFromOfflineDb(...)` + `attachmentService.cleanupAbandonedFiles()` into `sessionService.authenticateAndUnlockWithBiometrics()` in `src/engines/session/session.service.ts`, complementing fresh login (`setUserSession`), dev/real `restoreSession`, and `selectWorkspace`.
4. **Offline Retry Scheduling:**
   - Added bounded `retryTimer` scheduling in `src/engines/sync/sync.service.ts` for eligible `'Failed'` operations (`attempts < maxRetryAttempts`, `nextRetryAtMs > 0`), cancelling obsolete timers on `setOnlineStatus(false)`, `clearOutbox()`, and `drainOutbox()`, and keeping production replay disabled when `!appConfig.useMockApi && !backendReplayApproved`.

## 2. Verification Results
- `npm run typecheck` (`tsc --noEmit`): **PASS** (exit code `0`, `diagnostics/phase5-closure-typecheck.log`)
- `npm run lint` (`eslint "src/**/*.{ts,tsx}" "tests/**/*.{ts,tsx}"`): **PASS** (exit code `0`, `diagnostics/phase5-closure-lint.log`)
- `npm test -- --no-coverage`: **PASS** (exit code `0`, **29/29 suites, 184/184 tests**, `diagnostics/phase5-closure-jest.log`, including `tests/unit/phase5-closure.test.ts`)
- `.\gradlew.bat assembleDebug assembleRelease`: **PASS** (exit code `0`, `BUILD SUCCESSFUL in 4m 6s`, `diagnostics/phase5-closure-gradle.log`)

## 3. Retained Production Release Gates
- Dependency vulnerabilities (prioritising `zod`).
- SQLite and private-file protection policy.
- Physical native engine verification (biometrics, haptics, audible audio/voice, camera/picker).
- iOS compilation and runtime (macOS/Xcode).
- Production release signing (`signingConfigs.release`).
- Real backend integration and server-authoritative validation (Phase 6A/6B).
