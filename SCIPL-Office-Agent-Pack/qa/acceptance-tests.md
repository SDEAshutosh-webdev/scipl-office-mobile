# QA acceptance and regression matrix

These are planned tests, not executed tests. Critical cases must pass on real SQL Server and release builds on Android/iOS. Test fixtures deterministic, synthetic, use injected current date. Never run against production. CI: static type/lint/boundary -> unit -> integration (SQL Server) -> API compatibility -> mobile component -> native E2E -> release smoke. Contract and SQL scripts in this pack still need implementation verification.

| ID | Scenario | Expected result | Priority |
|---|---|---|---|
| SEC-01 | Invalid/expired/replayed OTP, rapid attempts | Generic response, limits, no account leak | P0 |
| SEC-02 | Rotate refresh and replay old token | Reject/revoke according to approved policy | P0 |
| SEC-03 | Disabled account or revoked session | Server denies, cache purge, lock not bypass | P0 |
| SEC-04 | Lead Team A, Developer Team B | No privilege carryover; only selected authorized scope | P0 |
| SEC-05 | Tampered IDs on task/person/file/attendance/search endpoints | No unauthorized rows, counts or signed URLs | P0 |
| SEC-06 | Admin tries grant outside delegation or self-escalate | Reject, audited; last-superadmin protection | P0 |
| SEC-07 | Permission removed while view open/SignalR connected | Server denies subsequent actions, group/cache revoked | P0 |
| SEC-08 | Old workspace query returns after switching | Never displays/populates new workspace | P0 |
| SEC-09 | Unauthorized notification deep link | Denied even with valid notification ID | P0 |
| DB-01 | Schema creation and migration on disposable SQL Server | FK/check/unique/type mapping verified | P0 |
| DB-02 | Cross-organisation FK or incoherent team/project | Database or transactional policy rejects | P0 |
| DB-03 | Membership overlap and invalid reporting relation | Rejected, history retained | P0 |
| DB-04 | Failure between task save and outbox/audit | Whole transaction rolled back | P0 |
| TASK-01 | Single assignment valid | One task, actor from session, history, event; toast after commit | P0 |
| TASK-02 | Bulk 20 recipients and invalid recipient | Preview; invalid batch rejected atomically; no partial hidden tasks | P0 |
| TASK-03 | Timeout and retry with same idempotency key | Same result; different payload rejected | P0 |
| TASK-04 | Two reviewers race same rowversion | One commits; other 412/409 and refresh | P0 |
| TASK-05 | Invalid state transition or progress >100 | Rejected; no status history mutation | P0 |
| TASK-06 | Start -> hold -> resume -> review -> QA -> close -> reopen | All valid steps, correct permissions, reasons/history | P0 |
| TASK-07 | Review rejection or QA failure | Reopened, reason retained, no lost original assigner | P0 |
| TASK-08 | Reassign employee across eligible context | Latest and original actor visible; previous assignment ended | P0 |
| TASK-09 | Upload real note/image/voice and assign | Accessible linked file, preview/download, correct metadata | P0 |
| TASK-10 | Invalid upload MIME/path/size/malware or pending scan | Reject/quarantine; no public link | P0 |
| TASK-11 | Comments and timeline pagination with equal timestamps | Stable order, no missing/duplicate rows | P1 |
| TASK-12 | Task without files/comment, missing reviewer | Clear empty state; no fabricated files or actor | P1 |
| KPI-01 | Today/Week/Month/custom filters | Scope/cohort matches each drilldown; no double count | P0 |
| KPI-02 | Empty period, zero denominator | 0%, clear empty state; no NaN | P1 |
| KPI-03 | Multi-team membership | Task counted once; Hold/Reopened subsets of open | P0 |
| KPI-04 | Mock clock moves to new day | Relative fixture provides intended Today records | P1 |
| ATT-01 | Present/Late/Absent/Leave/Off/Unknown | Mutually exclusive, counts equal filtered records | P0 |
| ATT-02 | Week/month employee-days vs unique people | Correct units, no future fabricated attendance | P0 |
| ATT-03 | Corrected/duplicate source punches | Dedup/reconcile, unknown employee quarantined | P0 |
| ATT-04 | IST midnight/week/month and custom time filters | Correct boundaries; list and summary match | P0 |
| WORK-01 | Worker crashes after claim | Lease expires and safe retry | P0 |
| WORK-02 | Duplicate event after provider accepts | Inbox dedup; delivery idempotency best effort; at-least-once documented | P0 |
| WORK-03 | Recurrence two workers/restart/same scheduled occurrence | One task per target/occurrence | P0 |
| WORK-04 | Recurrence revoked member / paused | No unauthorized task, recorded skipped outcome | P0 |
| WORK-05 | Reminder for closed task and repeat delivery | No unnecessary reminder; dedup | P1 |
| WORK-06 | Push invalid token/offline provider | Retry or deactivate, durable inbox unaffected | P1 |
| UI-01 | MD Home at 320/390/768 logical width | Search + mic, two buttons, Tasks label and compact ordered KPIs; no clipping | P1 |
| UI-02 | Division overview | Tasks -> leadership -> compact attendance -> people -> teams/projects | P1 |
| UI-03 | Manager inline panel | Tasks default; Teams and People tabs without losing context | P1 |
| UI-04 | Compact task detail | One unified metadata card, no duplication, Overview/Timeline/Comments/Files | P1 |
| UI-05 | Role switch and return from detail | One shared screen system; context/scroll preserved only for safe workspace | P1 |
| UI-06 | Single assignment vs bulk/recurring | Single returns with toast; risky review retained | P0 |
| UI-07 | Dark/light/design variants, EN/MR, large text, reduced motion | Legible, accessible, no hard-coded clipped strings | P1 |
| UI-08 | Empty/loading/offline/error/forbidden states | Shared components; no misleading zeros/success | P1 |
| UI-09 | Home layout reset and favourite/recent preferences | Persist in correct user/workspace, no unauthorized resources | P1 |
| NAT-01 | Physical iPhone & Android sound/haptic | Verify audible output and device-specific response; respect silent/system settings | P1 |
| NAT-02 | Native app background/resume and audio focus | Recovered native resources, no accidental playback in background | P1 |
| NAT-03 | Face ID/fingerprint available/unavailable, cancel/fallback | Safe lock, valid session required, no bypass | P0 |
| NAT-04 | Mic permission denied/cancel, recording and playback | Clear fallback; no dangling mic/audio session | P1 |
| SYNC-01 | Offline draft, reconnect mutation and repeated retry | Pending distinct from success; correct scope/idempotency | P0 |
| SYNC-02 | Offline role revoked and reconnect | No mutation replay; cache purge and conflict resolution | P0 |
| PERF-01 | 1050+ employees and agreed representative task volume | Bounded previews/paging; no startup full data dump | P1 |
| PERF-02 | p95 dashboard/API response and startup/render timing | Measure against approved load/device/network targets | P1 |
| REL-01 | Release migration, rollback, restore, config/secrets audit | No destructive unapproved changes; recovery proven | P0 |

## Evidence to attach
Exact commit, environment/build version, device/OS, input fixture, expected/actual, request correlation ID if applicable, screenshot/video for UI, logs sanitized, result pass/fail/not run. Record real failures, do not mark tests passed merely because static code exists. P0 blocks release. Confirm supported iOS distribution and native build sign-off before pilot.
