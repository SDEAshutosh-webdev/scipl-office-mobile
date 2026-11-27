# System architecture requirements

## Context and boundaries
```mermaid
flowchart TD
 M[Bare RN iOS / Android] -->|HTTPS REST / JWT| A[ASP.NET Core API]
 M <-->|SignalR invalidation| A
 A --> B[Modular business application]
 B --> D[(SQL Server)]
 B --> F[Private object storage]
 W[.NET Worker] --> D
 W --> F
 W --> N[FCM / APNs / SMS provider]
 W -->|Event dispatch| A
 X[Existing HR / attendance source] -->|Approved integration| B
```
One independently deployable API and one worker, initially one SQL database with module schemas. No distributed transactions or direct mobile DB access. API module owns writes; cross-module integration via public contracts and domain/application events. Transactions write business state plus audit and outbox; worker handles slow IO. No event sourcing requirement; audit log is not the authoritative task state.

## Dependency rules
Mobile routes/app composition -> features -> public shared UI/engines/core/contracts. Shared primitives cannot import business features; domain helpers do not import native libs. Features can consume another feature's documented public API only (prefer composition in app). Core technical code cannot import UI/feature code. Native adapters implement ports injected at bootstrap; no direct native library imports from feature screens. Use TS path aliases and ESLint restricted imports, cycle checks. Backend Endpoint -> Application -> Domain; Infrastructure implements Domain/Application ports. Composition root wires implementations. Modules use contracts, never another module's internal EF context or repository. Avoid abstractions with no boundary purpose.

## Cross-cutting architecture
- API: explicit DTOs, versioned REST, server-controlled permissions, standard ProblemDetails, per-request correlation ID, generated TS client. Contract changes additive by default; deprecate with migration window.
- Data: SQL Server relational integrity, identity IDs serialized as decimal strings (avoid JS > 2^53), rowversion as opaque base64/ETag, UTC datetime2(3), local business date and IANA timezone at boundaries. Use EF migrations OR agreed SQL migration runner as authoritative, not both writing independently. Index measured paths. Never use NOLOCK for KPI accuracy.
- Session: secure token store, one refresh flight, rotation, logout/revocation and role-switch epoch. Scoped query keys with account + workspace + permission version; clear or isolate data on switch/logout. In-flight old responses cannot repopulate new workspace.
- Read models: aggregate bounded dashboard previews; all metrics computed from same snapshot/filter. SignalR is invalidation hint only; durable notification inbox and periodic refetch on reconnect.
- Offline: drafts, cached last permitted results and selected queued mutations; final approvals/config/bulk online only. Cache expiry and purge on revocation, device security review. No unbounded persistent sensitive cache.
- Native: adapter interfaces for audio, haptic, biometrics, voice, notification, camera, files, secure storage; real-device release builds. System permissions requested in context.
- Deployment: separate dev/QA/staging/prod configs, no secrets in JS bundle. macOS CI for iOS, Android signing in secure CI; choose internal distribution with organisation. API/worker health checks, backup/restore drills, alerting and rollback plan.

## Ownership matrix
| Module | Owns | Consumes |
|---|---|---|
| Identity | account/session/OTP/device | employee identity link |
| Organisation | directory, membership, reporting | HR adapter |
| AccessControl | roles, grants, scopes, capability evaluation | organisation memberships |
| Tasks | aggregate, assignment, transitions, comments, recurrence | scope evaluator, attachment metadata |
| Attendance | records/imports, summaries | attendance source, organisation scope |
| Dashboard | read-only aggregation | scoped task and attendance queries, org previews |
| Notifications | inbox, recipients, delivery | committed events, device tokens |
| Attachments | metadata, upload session, scanning | storage adapter, resource auth |
| Preferences | per-user/workspace UI preferences/favourites | capability registry |
| System | audit, outbox, job leases, idempotency | transactions/events |

## Change isolation
Change colors in tokens; change component variants in design system; add role by configured grants; new task transition in workflow and contract + presentation mapping; new worker event through outbox registry; replace SMS/audio/storage via adapter; new dashboard widget registered by key and allowed capability. No role-specific Home copy. Shared component changes have stories and regression tests. Avoid premature microservices/Kafka; revisit only measured throughput, isolation or team ownership needs.
