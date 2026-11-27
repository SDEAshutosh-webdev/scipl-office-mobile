# Incremental implementation plan and agent gates

Do not start all modules simultaneously. Each phase is a review gate, not a time estimate. The initial agent task is analysis only. After approval use independent PRs, vertical slices, evidence and rollback notes. Architecture/contract changes require ADR. Every story uses its relevant QA IDs.

| Phase | Deliverables | Gate |
|---|---|---|
| 0 Discovery | Repository inventory; existing HR/identity/attendance map; V51 UI audit; decision register; supported native dependency/build matrix; approved database approach | Human approves integration, workflow and permission choices; original V51 available for parity or explicit waiver |
| 1 Foundation | Bare RN CLI Android/iOS, TS strict, Hermes/Metro/New Architecture; navigation/app providers; design tokens/primitives/forms/layouts/Storybook; API host/worker and SQL migration project; OpenAPI generation; CI | Both platforms build; import restrictions, lint/typecheck, component tests; real SQL dev migration and rollback strategy verified |
| 2 Identity/organisation/access | OTP provider adapter, sessions, role workspace, grants; employee/division/team/project directory, many-to-many memberships, reporting; admin delegation, audit | Negative cross-scope and role-switch tests; no fake auth in production; HR integration approved; admin matrix |
| 3 Core tasks | List/detail, single & bulk, workflow, assignment provenance, timeline, comments, attachments, deadline/time/duration | Transaction/idempotency/concurrency tests; all state transitions and forbidden transitions; genuine upload/scan/download |
| 4 Executive dashboard | Shared Home and division/manager/person overviews; compact six-KPI strip, search, filters, inline leadership, quick access, favourites | KPI/list parity; 1050+ synthetic employees; low-click flows; responsive snapshots; role-specific scoping |
| 5 Attendance / recurring / notification | Approved attendance adapter, employee-day reconciliation, period filters; recurrence + reminder worker, outbox, durable inbox, SignalR, push/quick approval | Timezone boundaries, replay/restart/multiworker, no duplicate occurrences, counts match details, auth on push link |
| 6 Native experience | Sathi feedback, sound/haptics adapters, recording, biometric lock, native permissions, selective offline drafts, theme and Home preferences | Physical iPhone/Android sound, background/resume, device lock, microphone, low-power/accessibility; offline idempotency |
| 7 Release readiness | Load/security regression, release builds, monitoring, backups, controlled rollout, support runbook | Business sign-off, test evidence, approved distribution, incident/rollback rehearsal; no open critical findings |

## Story backlog (initial scope)
| ID | Story / acceptance outcome | Depends on |
|---|---|---|
| FND-01 | Bootstrap reproducible native CLI app and macOS/Android CI; no Expo | 0 |
| FND-02 | Shared tokens, reusable UI primitives, forms/layouts; design playground | FND-01 |
| FND-03 | .NET modules + worker skeleton, migration strategy, OpenAPI generation | 0 |
| FND-04 | Axios, TanStack Query, AppState/NetInfo, scoped keys, error system | FND-01,FND-03 |
| ID-01 | Real OTP, token rotate/revoke, secure session | FND-03,FND-04 |
| ORG-01 | Employee/HR adapter, division/team/project membership & reporting | FND-03 |
| ACL-01 | Scoped RBAC, workspace selection, capability/navigation registry | ID-01,ORG-01 |
| ADM-01 | Admin/superadmin delegated management and custom roles, review/audit | ACL-01 |
| TASK-01 | Scoped paginated task list, detail, assignment attribution | ACL-01 |
| TASK-02 | Single create, bulk atomic preview/create, deadline/duration | TASK-01 |
| TASK-03 | Workflow start/progress/hold/review/QA/close/reopen/reassign | TASK-02 |
| TASK-04 | Timeline and comments, safe actor metadata | TASK-03 |
| FILE-01 | Private upload session, scan, link, download & preview | TASK-02 |
| DASH-01 | One shared Home widget registry and KPI endpoint | TASK-03 |
| DASH-02 | Division overview, leader inline tabs, compact attendance slot | DASH-01,ORG-01 |
| DASH-03 | People/team/project screens, scoped global search/favourites | DASH-02 |
| ATT-01 | Attendance source/reconcile, scoped summary/drilldown | ORG-01,ACL-01 |
| REC-01 | Recurring template & targets, durable occurrence worker | TASK-03 |
| NOT-01 | Outbox, inbox, retry and delivery adapters | TASK-03 |
| NOT-02 | Push/device registry/SignalR & action inbox | NOT-01,ACL-01 |
| NATIVE-01 | Shared native Sathi toast/sound/haptics and diagnostics | FND-02,TASK-02 |
| NATIVE-02 | Voice recording/optional search dictation, file integration | FILE-01 |
| NATIVE-03 | Secure app lock, native biometric fallback, foreground handling | ID-01 |
| SYNC-01 | Offline drafts, scoped cache, mutation outbox and retry | TASK-03,FND-04 |
| PREF-01 | EN/MR, design variants/dark, Home order, recent and favourites | FND-02,DASH-01 |
| REL-01 | Security/load/physical device verification and controlled release | All above |

## PR checklist
Acceptance criteria, changed files and contracts, module boundaries, migration review, role/scope security, UI story/screenshots, accessibility, error/offline/concurrency behavior, test evidence, deployment/backward compatibility, rollback plan. Changes to shared components require affected-feature regression. Stop on failed critical checks; don't silently mock, skip, or fix unrelated code. Track decisions and changes in repo changelog/ADRs.
