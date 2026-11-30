# SCIPL Office | Technical Lead Handover

**Baseline review:** 2026-11-28 | **Record version:** 1.0
**Owner:** Technical lead / product owner for decisions; engineering agent for evidence and task-progress updates.
**Current gate:** Phase 4A V2 conditionally accepted; final targeted corrections authorized only.
**Production release:** NOT APPROVED.

This document is the durable decision ledger, not a substitute for inspecting current code, actual logs or approved contracts. Read it with `AGENTS.md`, `.agents/rules/`, `STATUS.md` and `REMEDIATION-QUEUE.md`. No new task or phase is authorized by this file alone. Never infer approval from successful builds or agent-authored reports.

## 1. Product and ownership

- SCIPL Office: native Android/iOS executive and employee workspace for Sthapatya Consultant (I) Pvt. Ltd.; design for 1,000+ employees. No salary/finance expansion. Marathi and English. iPhone experience is important, Android must also work.
- Mobile developer owns the React Native client; backend developer owns ASP.NET Core/SQL Server APIs, authoritative permissions and business rules. Product owner supplies the final design and flow package prepared by the design team using Claude.
- Backend is unavailable for final contract decisions. Explicit development mocks are permitted; release must never use mock authentication, synthetic data or simulated security.

## 2. Approved technical foundation

| Area | Baseline / decision |
|---|---|
| Mobile | Bare React Native Community CLI 0.88.1, React 19.3.0, strict TypeScript, New Architecture, Hermes, Metro; React Navigation native stack and tabs |
| Dependencies | RN screens 4.30.1, Lucide React Native 1.83.0, native Keychain 11.0.0 per reviewed package; verify actual lockfile before changes; clean npm ci without forced peer bypass |
| State | TanStack Query for server state, Zustand for session and small client preferences, React Hook Form + Zod for forms |
| Boundaries | Feature-first screens -> hooks -> repositories -> central API client/transport; native capabilities through typed adapters and engines; shared code must not import business features |
| Data | Provisional OpenAPI 3.1 draft v0.1.0; same repository paths for mocks and real API; generated wire DTOs and explicit presentation mappers after joint approval |
| UI | Semantic tokens, shared primitives/components/forms/layouts, typed navigation, EN/MR; current visual design and user flows frozen until Phase 6 |
| Native | Keychain/Keystore adapter architecture accepted; biometrics, sound, haptics, voice, files, notifications and offline engine implementation remain separately gated |
| Security | Fail closed; account/workspace isolation, generation-safe async work, verified persistence and logout, server-authoritative identity/capabilities; no tokens or employee-sensitive data in reports |
| Offline | Local cached reads/drafts with stale/pending states; queue only approved operations with stable keys, scope revalidation and conflicts; no fake success or mobile recurrence scheduler |
| Backend direction | .NET 10 modular monolith, SQL Server, EF writes/Dapper reporting, SignalR invalidation, durable SQL outbox, private files and scoped RBAC; planned baseline, not verified implementation |

No Expo, Expo Router, TanStack Router, WebView-based app screens, forced dependency upgrades or disabling the New Architecture/Hermes to bypass problems. No architectural rewrites without approval. Follow existing module paths and dependency boundaries.

## 3. Technical lead decisions and approved sequence

| Phase | Latest technical lead decision |
|---|---|
| 1 Build recovery | Approved / complete |
| 2 Architecture correction | Approved / complete for progression |
| 2A RN upgrade and Android startup | Approved for progression; iOS release gate still open |
| 3 API contract preparation | Preparation accepted; final joint approval deferred, NOT complete |
| 4A Secure storage and session security | Adapter architecture accepted; V2 conditionally accepted; final patch required |
| 4B Biometrics and app lock | HOLD until explicit 4A closure approval |
| 4C Sound, haptics and mascot | Pending separate approval |
| 4D Voice, files, notifications and offline engines | Pending; split into bounded tasks as needed |
| 5 Engineering hardening | Pending: reliability, performance, security, CI/CD and automated QC |
| 6 Final design and flows | Pending Claude design ZIP and product approval; implement using existing architecture |
| 6A Final API contracts | Joint frontend/backend approval after design; canonical DTOs, fixtures and contract validation |
| 6B Real backend integration | Pending approved contracts and available backend; real auth, scope, workflows and integration tests |
| 7 Production validation | NOT APPROVED: physical Android/iOS, real API/security/regression/load evidence, signing, monitoring and rollback |

Roadmap change authorized by product owner: defer final Phase 3 contract decisions until after final design. Do not block independent engineering. Do not interpret deferral as permission to invent backend rules or permit mock authentication in release. Major business-rule changes identified in design should be flagged early.

## 4. Active gate — Phase 4A final patch

Previous review package: `PHASE-04A-CLOSURE-REVIEW-PACK-V2.zip` (38 files). Prior technical lead review inspected source and supplied logs; it did not independently execute the app. V2 supplied 25 passing suites / 135 passing tests and successful typecheck, lint, Metro and Android builds. Native Keychain diagnostic output was absent from the supplied log despite claimed success. The repository's V2 STATUS.md claiming completion is superseded for approval purposes by this conditional decision; reconcile status without deleting evidence.

V2 improvements accepted: immediate logout invalidation, mock/real namespaces, normal cached-session validation, deletion outcome checks, persistence-before-activation for initial login, generation checks and serialized persistence, comment operation key implementation. These are not blanket certification of every edge case.

| ID | Priority | Open finding and acceptance criteria |
|---|---|---|
| F-01 | P1 | Persist logout tombstone before deletion; preserve through cleanup; remove only after successful new session. Handle combined write/delete failure explicitly, never claim durable logout when all persistence fails; document server revocation in 6B. |
| F-02 | P1 | Refresh promise ownership: old generation must not clear a newer refresh mutex. Add overlapping-refresh regression. |
| F-03 | P1 | Every unsuccessful restore clears API credentials and auth safely for the owning generation. Cover empty server workspaces, malformed storage and failed validation; do not invalidate newer sessions. |
| F-04 | P1 | Account replacement invalidates old account credentials, requests, cache and state before new activation. Cover failed replacement and same workspace ID across different accounts. |
| F-05 | P2 / evidence gate | Actual native logcat: security level, write/read, namespace isolation, force-stop/restart persistence and deletion. Prior log contains empty diagnostic sections. If unavailable mark BLOCKED, not PASS. |
| F-06 | P2 | Direct React Query comment-hook retry test; same logical operation reuses idempotency key, intentional new submission gets a new key. |
| F-07 | P2 | Native harness explicitly opt-in, dedicated test namespace, excluded from production functionality and bundle; use synthetic data only. |

### Only authorized next task

Implement the above targeted corrections per latest technical lead prompt. Do not repeat prior audit, redesign screens, upgrade RN or start Phase 4B. Relevant files: `src/engines/session/session.service.ts`, `src/core/storage/secureStorage.ts`, `src/native/adapters/secureStorage.adapter.ts`, `src/native/diagnostics/secureStorageHarness.dev.ts`, `src/app/App.tsx`, task hooks/repositories and relevant tests. Verify current source first; do not blindly reapply fixes.

Run relevant tests/builds; capture commands, exit codes and logs with revision, working tree and artifact hashes where applicable. Report actual physical-device results separately from Jest mocks. Return `PHASE-04A-FINAL-PATCH.zip` with changed source, tests, closure notes, updated trackers, handover and evidence. Stop for technical lead review. A documentation-only installation of this handover does not implement or verify any of the above.

## 5. Deferred contract and release obligations

Six decisions pending joint approval in `docs/contracts/BACKEND-FRONTEND-DECISIONS.md` and `docs/audits/API-CONTRACT-GAP-MATRIX.md`:

1. Authoritative identity (`/me/profile` proposal); separate account ID and employee ID.
2. Challenge-based OTP, installation binding and token/session lifecycle.
3. Canonical workspace scope enums; authoritative capabilities.
4. Task/resource DTOs, generated types and explicit mappers; recurrence route and complete schema/fixture validation (including numeric-string IDs, dates, nullability, errors, pagination and concurrency).
5. Scoped paginated audit-log and delegation endpoints.
6. Notification read-all and reuse of task action APIs; no duplicate workflow rules.

Track remaining contract-independent or integration work without expanding 4A: stable operation idempotency/offline replay, timezone ranges and canonical pagination, full payload validation, outstanding npm findings (last reported one high and four moderate; reassess actual lockfile/audit), app variant and real release signing, iOS native build/device checks, real session validation/revocation, backend integration and end-to-end authorization. Do not claim these are fixed without evidence. Windows host cannot verify iOS builds locally. Native secure storage actual device evidence remains pending review.

## 6. Deferred Claude design package

Product owner will provide ZIP at Phase 6. Do not assume its contents, implement its redesign early or replace the production application with prototype code. Review design and journeys, map screens to reusable primitives/layouts/hooks, identify workflow, KPI, authorization, database and API implications, and record decisions in `docs/product/FINAL-DESIGN-AND-FLOW-BACKLOG.md`. Implement approved changes only. Finalize contracts in 6A and integrate real APIs in 6B before release validation.

## 7. Evidence and handover protocol

- Before a task: read current rules, this file, STATUS, queue, relevant source and latest evidence; check Git status; identify the actual authorized task and its acceptance criteria.
- After each bounded task: update STATUS and this file's progress entry with changed paths, revision, verification commands/results, evidence paths, unresolved issues and next proposed task. Distinguish PASS, FAIL, BLOCKED, NOT TESTED and reported-but-unverified claims.
- Keep technical lead decisions and open finding IDs until explicit review changes them. Agent may mark a fix implemented/evidence submitted, but only the technical lead/product owner may approve a phase or change scope.
- If conflicting documents exist, do not silently reconcile an approval; prefer the latest explicit authorized decision and flag stale trackers. Never treat archived reports as fresh test evidence.
- Include this handover, STATUS and queue in each review pack; include changed code/tests and actual logs, not credentials, employee data, APKs or node_modules unless explicitly requested and safe.
- If context is reset or compacted, reread these files and inspect current source before resuming. No chat-history assumptions or automatic next-phase work.

## 8. Progress / decision log (append; keep concise)

| Date | Actor / event | Decision or progress | Evidence / next action |
|---|---|---|---|
| 2026-11-28 | Technical lead review through Phase 2A | Phases 1, 2, 2A approved for progression | Prior audit and final closure reports; iOS still blocked |
| 2026-11-28 | Product owner / technical lead | Final contracts deferred until after design; revised phases 6/6A/6B | Contract gap matrix, design backlog and revised roadmap |
| 2026-11-28 | Technical lead V2 review | Phase 4A conditional; F-01 to F-07 open | V2 source and logs; final patch only |
| 2026-11-28 | Handover bootstrap | Continuity documentation prepared; no new source changes or testing | Install add-on; sync stale status; execute final patch when requested |

**Next approved engineering work:** Phase 4A final targeted corrections only. **Next review gate:** technical lead decision on `PHASE-04A-FINAL-PATCH.zip`. **Next phase:** Phase 4B only after explicit approval.
