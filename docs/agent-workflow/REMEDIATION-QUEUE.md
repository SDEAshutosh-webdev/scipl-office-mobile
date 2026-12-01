# Bounded remediation queue (run only one approved phase)

Current phase: **Phase 6 — Unified Navigation & Workflow Readiness Final Patch (Gates A–G Complete — Pending Consolidated TL Review)** — Closed all TL review items: (A) explicit capability-driven dock + independent `RouteGuard` across all tabs/nested routes without `hideWhenExecutiveOrgScope`; (B) genuine `Animated.Value` pill interpolation + width/font-scale/keyboard/form-route handling + shared `DOCK_CLEARANCE_HEIGHT`; (C) removed `client.ts`/`mockTransport.ts`/`keys.ts` legacy workspace interfaces & completed identity/permission-aware protected query keys while preserving SQLite v5 `workspace_id`/`is_legacy`; (D) idempotent retry after transition, unified atomic bulk capabilities, notification recipient isolation + `PATCH` auth, explicit comment capability + unsupported action 400 + reconciled summary/list date/timezone/scope validation; (E) fail-closed `verifyAttachmentExists` on `null` & cold-start missing/malformed expiry rejection; (F–G) **45/45 Jest suites (293/293 tests)**, `tsc`, `eslint`, Metro + Android Debug/Release builds, and `PHASE-06-V58-READINESS-FINAL.zip`. Sprint 3B workflow implementation awaits TL/PO approval of `PDR-01`–`PDR-09`. Phase 1, Phase 2, Phase 2A, Phase 4A–4D, and Phase 5 remain historical.

Baseline: prior audit reports RN 0.78, Metro alias failure, Java stderr runner failure, direct mock coupling, contract mismatch and native/security stubs. These are reported findings, not a fresh source audit. Inspect current files first; skip already fixed findings only with evidence. Original audit reports should remain under docs/audits or their actual existing location.

## Phase 1 — Build recovery + security containment (Complete)
Authorized only when user explicitly asks to execute Phase 1.
1. Resolve `@/` alias issue in Babel/Metro/TS/Jest; verify compatible resolver and plugin order. Do not convert 44 imports to relative paths.
2. Repair `scripts/common.mjs`, `build-apk.mjs`, `doctor.mjs` Java detection as needed; capture stderr and actual exit code. Test success and failure. No Windows Registry edits without approval.
3. In central config/auth transport and `LoginScreen`, remove hardcoded identity and production demo credentials; development-only mock flag must parse false correctly and fail closed. Prevent simulated biometric unlock in release. Contain remaining direct mock paths in release (block unavailable features or fail closed at entry) until Phase 2 removes them. Do not enable insecure fallback to make screens look functional.
4. Run typecheck, lint, Jest, standalone Android release bundle, doctor, CLI APK, Gradle debug/release; launch Android if available. Test release mock attempted on/off and backend offline. Report iOS blocked if no Mac/Xcode. Release artifact creation is not permission to distribute.
5. Draft supported RN upgrade compatibility plan (including React Navigation/screens/Fabric, Hermes, native toolchains); no RN upgrade now.
Output `docs/audits/PHASE-01-REMEDIATION-REPORT.md` and update STATUS.md. Stop.

## Phase 2 — Module boundaries and mock isolation (Complete)
Resume unfinished work in the current Phase 2. Reconcile Phase 1 evidence and report unresolved blockers rather than repeating Phase 1. Remove direct mock imports from DivisionDetailScreen, AssignTaskScreen, BulkAssignScreen and any other confirmed consumers. Fix employee/team/project/admin repositories bypassing central client. Add missing task/dashboard/attendance/division repositories/hooks as needed; remove fixed IDs from My Tasks using active session and server filtering. Enforce dependency boundaries. Preserve visual behavior. Test transport switch with spy/test HTTP server, no fake fallback in release. Add regression checks for active identity, no mock imports outside transport/composition and authorized test/dev entry points, and workspace isolation. Keep existing UX; canonical wire-contract migration is Phase 3. Output `docs/audits/PHASE-02-REMEDIATION-REPORT.md`, update STATUS.md and stop for review.

## Phase 2A — React Native 0.88.1 upgrade and runtime recovery (Approved)
Controlled upgrade from RN `0.78.0` to `0.88.1` (`react@19.3.0`, `react-native-screens@4.30.1`, `lucide-react-native@1.83.0`, Gradle `9.4.1`, AGP `9.x`, Kotlin `2.2.0`), removing obsolete `react-native/asset-registry` aliases, resolving peer dependency conflicts for clean `npm install`, and verifying Debug & Release APKs on physical Android hardware. Current UI and flows remain frozen. Output `docs/audits/PHASE-02A-RN-UPGRADE-REPORT.md`, update STATUS.md, and stop for review.

## Phase 3 — Canonical contracts (Preparation Conditionally Approved — Final Decisions Deferred to Phase 6A)
Provisional wire corrections (`If-Match`, `Idempotency-Key`, `from`/`to`/`timeZone`, `pageSize`, runtime OpenAPI fixture validation) are complete. Final Phase 3 API contract decisions (Decisions #1–#6 in `docs/contracts/BACKEND-FRONTEND-DECISIONS.md`) are deferred to **Phase 6A** until after Phase 6 Claude design and user-flow implementation.

## Phase 4A — Secure storage and session security (Approved)
Genuine Android Keystore and iOS Keychain-backed storage (`react-native-keychain@11.0.0`), zero insecure fallback, token/session separation, fail-closed restore, single-flight 401 refresh rotation without retry loops, release HTTPS enforcement, and account/workspace isolation.

## Phase 4B — Biometrics and app lock (Approved for Development Progression)
Genuine `BiometricPrompt` / `LocalAuthentication` integration via `react-native-keychain@11.0.0`, session-generation-fenced unlock, deduplicated prompts, anti-flash AppState privacy shield, and fail-closed error handling. Physical biometric verification remains a mandatory release gate.

## Phase 4C — Sound, haptics and mascot (Approved for Development Progression)
Genuine native Android (`SoundPool` + `Vibrator`/`VibratorManager`) and iOS (`AVAudioPlayer` + `UIImpactFeedbackGenerator`/`UINotificationFeedbackGenerator`) feedback modules, in-house `.wav` assets, persisted preferences, deduplication, session/workspace isolation, and API-confirmed task feedback. Physical verification pending.

## Phase 4D — Remaining native engines (Complete — Pending Consolidated TL Review)
- **4D.1 Voice Engine (Complete):** Genuine native Android (`MediaRecorder`/`MediaPlayer`) & iOS (`AVAudioRecorder`/`AVAudioPlayer`) voice recording/playback, `operationId` ownership, symlink-safe private cache storage with cleanup & failed-deletion retry, and separate `IVoiceTranscriptionProvider` interface.
- **4D.2 Attachment Engine (Complete):** Native Android SAF/`MediaStore`+`FileProvider` & iOS `UIDocumentPicker`/`UIImagePicker` with MIME/extension/magic-byte validation, filename sanitization, active-reference protection, and typed `IAttachmentUploadProvider`.
- **4D.3 Offline SQLite Engine (Complete):** First-party Android `SQLiteOpenHelper` & iOS `sqlite3` transactional persistence, versioned migrations (`v1`–`v2`), durable drafts, persistent outbox with backoff/retry/restart recovery, token-storage guard, and no unapproved backend replay.
- **4D.4 Notifications & Realtime (Complete):** Native notification permission adapters, `IPushRegistrationProvider`, safe deep-link parsing + capability/auth gating, deduplication, `IRealtimeTransportProvider`, and no production SignalR simulation. Verify consolidated review pack `PHASE-04-COMPLETE-REVIEW-PACK.zip` before Phase 5.

## Phase 5 — Engineering hardening (Complete — Pending Consolidated TL Review)
Closed Phase 4 findings 1–11, restricted Android cleartext traffic to debug-only, added `FLAG_SECURE` + iOS `AppDelegate` privacy shield, established `ios/SCIPLOffice.xcodeproj` + `NSCameraUsageDescription` + iOS audio interruption handling, optimized query retry & FlatList virtualization, added `.github/workflows/ci.yml` + architecture boundary checks, documented `npm audit` exposure/mitigation, and verified Android Debug/Release + `HA2392P0` launch. Stop for review of `PHASE-05-COMPLETE-REVIEW-PACK.zip`.

## Phase 6 — Claude design and user flows
Implement approved UI design and user-flow changes recorded in `docs/product/FINAL-DESIGN-AND-FLOW-BACKLOG.md`, preserving reusable primitives, shared components, layouts, forms, semantic tokens and navigation abstractions. Stop for review.

### Phase 6 Engine Closure & Ownership Migration (Gates 1–3 — Complete, Pending TL Review)
- F01–F06 (Shared file lifecycle lock, fail-closed durable URI lookup, central `safeDeleteFile`, unified retry scheduling, mock credential registry, independent `permissionGeneration` & persistence): **CLOSED**
- Gate 1 (SQLite v5 `is_legacy` flag, org-scoped `recoverScopeAfterRestart` & `listDraftsByOrganisation`, `enqueueMutation` org ownership, `x-workspace-id` removal, `pendingCount` eligible-retry fix): **CLOSED**
- Gate 2 (Real-mode `restoreSession` identity check, `replaceProfile` capability-revocation query removal, mock restored-token expiry check): **CLOSED**

## Phase 6A — Final API contracts
Jointly finalize and approve the deferred Phase 3 OpenAPI contract decisions (Decisions #1–#6 in `docs/contracts/BACKEND-FRONTEND-DECISIONS.md` and `docs/audits/API-CONTRACT-GAP-MATRIX.md`) against the implemented Phase 6 design and user flows, and generate canonical OpenAPI DTOs + typed repository mappers. Stop for review.

## Phase 6B — Backend integration
Coordinate contract version and staging endpoints; integrate identity/scope, organisation, tasks, dashboard, attendance, files, notifications and workers incrementally. Validate real permissions, workflow, idempotency, concurrency, KPI parity and offline replay. Mock tests are not server acceptance. Stop for review.

## Phase 7 — Production validation
Supported native baseline, real signed release configuration, physical iOS/Android test results, security/regression/load evidence, monitoring, distribution and rollback approval. Release remains NOT APPROVED until mandatory gates pass. Do not deploy automatically.
