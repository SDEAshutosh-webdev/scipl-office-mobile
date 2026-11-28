# Bounded remediation queue (run only one approved phase)

Current phase: Phase 2 (user-confirmed). Reconcile existing progress before acting. Phase 1 remains historical; revisit only a verified blocking defect with appropriate approval.

Baseline: prior audit reports RN 0.78, Metro alias failure, Java stderr runner failure, direct mock coupling, contract mismatch and native/security stubs. These are reported findings, not a fresh source audit. Inspect current files first; skip already fixed findings only with evidence. Original audit reports should remain under docs/audits or their actual existing location.

## Phase 1 — Build recovery + security containment
Authorized only when user explicitly asks to execute Phase 1.
1. Resolve `@/` alias issue in Babel/Metro/TS/Jest; verify compatible resolver and plugin order. Do not convert 44 imports to relative paths.
2. Repair `scripts/common.mjs`, `build-apk.mjs`, `doctor.mjs` Java detection as needed; capture stderr and actual exit code. Test success and failure. No Windows Registry edits without approval.
3. In central config/auth transport and `LoginScreen`, remove hardcoded identity and production demo credentials; development-only mock flag must parse false correctly and fail closed. Prevent simulated biometric unlock in release. Contain remaining direct mock paths in release (block unavailable features or fail closed at entry) until Phase 2 removes them. Do not enable insecure fallback to make screens look functional.
4. Run typecheck, lint, Jest, standalone Android release bundle, doctor, CLI APK, Gradle debug/release; launch Android if available. Test release mock attempted on/off and backend offline. Report iOS blocked if no Mac/Xcode. Release artifact creation is not permission to distribute.
5. Draft supported RN upgrade compatibility plan (including React Navigation/screens/Fabric, Hermes, native toolchains); no RN upgrade now.
Output `docs/audits/PHASE-01-REMEDIATION-REPORT.md` and update STATUS.md. Stop.

## Phase 2 — Module boundaries and mock isolation
Resume unfinished work in the current Phase 2. Reconcile Phase 1 evidence and report unresolved blockers rather than repeating Phase 1. Remove direct mock imports from DivisionDetailScreen, AssignTaskScreen, BulkAssignScreen and any other confirmed consumers. Fix employee/team/project/admin repositories bypassing central client. Add missing task/dashboard/attendance/division repositories/hooks as needed; remove fixed IDs from My Tasks using active session and server filtering. Enforce dependency boundaries. Preserve visual behavior. Test transport switch with spy/test HTTP server, no fake fallback in release. Add regression checks for active identity, no mock imports outside transport/composition and authorized test/dev entry points, and workspace isolation. Keep existing UX; canonical wire-contract migration is Phase 3. Output `docs/audits/PHASE-02-REMEDIATION-REPORT.md`, update STATUS.md and stop for review.

## Phase 3 — Canonical contracts
Jointly review actual OpenAPI with backend developer; align mock and real wire contracts. TaskPage cursor pagination, taskSummary/attendanceSummary, timeline/comments/attendance pages, scoped filters, identity shape, errors, concurrency and idempotency. No permanent dual response formats; mapping only at typed repository boundary. Test fixtures against contract; test multi-page search, mutation invalidation and workspace isolation. Missing backend remains integration blocker. Stop for review.

## Phase 4 — Supported native baseline and genuine adapters
Approve RN migration plan separately, execute small verified steps on a dedicated branch if authorized. Then integrate secure storage/biometrics, sound/haptics, voice, push, realtime and offline persistence by feature need, one compatible dependency at a time. Verify Android/iOS builds and real devices; stubs cannot be marked native complete. Stop at each agreed sub-gate.

## Phase 5 — Remaining frontend and quality gates
Finish product gaps, shared component adoption where justified, accessibility/localization, large list performance, error/empty/offline handling, tests and CI. No redesign without request. Verify mock-mode critical journeys with synthetic 1,000+ employee data. Stop for review.

## Phase 6 — Real backend integration
Coordinate contract version and staging endpoints; integrate identity/scope, organisation, tasks, dashboard, attendance, files, notifications and workers incrementally. Validate real permissions, workflow, idempotency, concurrency, KPI parity and offline replay. Mock tests are not server acceptance. Stop for review.

## Phase 7 — Production release gate
Supported native baseline, real signed release configuration, physical iOS/Android test results, security/regression/load evidence, monitoring, distribution and rollback approval. Release remains NOT APPROVED until mandatory gates pass. Do not deploy automatically.
