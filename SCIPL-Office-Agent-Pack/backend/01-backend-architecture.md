# ASP.NET Core architecture and backend implementation plan

```text
SCIPL.Office.sln
 src/
  SCIPL.Office.Api/ Program.cs Middleware/ Authentication/ Authorization/ Endpoints/
  SCIPL.Office.Modules.Identity/
  SCIPL.Office.Modules.Organisation/
  SCIPL.Office.Modules.AccessControl/
  SCIPL.Office.Modules.Tasks/
  SCIPL.Office.Modules.Attendance/
  SCIPL.Office.Modules.Dashboard/
  SCIPL.Office.Modules.Notifications/
  SCIPL.Office.Modules.Attachments/
  SCIPL.Office.Modules.Preferences/
  SCIPL.Office.BuildingBlocks/ Abstractions/ Persistence/ Authorization/ Messaging/ Auditing/ ErrorHandling/
  SCIPL.Office.Worker/ OutboxProcessing/ NotificationDelivery/ RecurringTasks/ Reminders/ AttendanceImport/ Cleanup/
 tests/ UnitTests/ IntegrationTests/ ArchitectureTests/ ContractTests/
```
Each significant module: Domain (entities, value objects, invariants, events), Application (vertical slices, command/query + handler + validation + result), Infrastructure (EF configurations, repositories, Dapper queries, external adapters), Contracts (public DTO/event), Endpoints, ModuleRegistration. Keep one public module registration, don't leak internal entities. Controllers or minimal API groups acceptable if consistent; API host thin. Use .NET 10 LTS direction, verify installed runtime/support and deployment. SQL Server EF Core for transactional changes, Dapper parameterized reports only as justified; no SQL strings built from untrusted input. Avoid generic repository around every EF operation. Use specific aggregate repository and scoped query services. Async cancellation tokens, AsNoTracking reads, bounded results, projection DTOs, no N+1. Use transactions for task changes/history/outbox; same DB transaction for idempotency result where feasible. HTTP IO outside DB locks.

## Vertical slice examples
Tasks/Application/{AssignTask,BulkAssignTasks,GetTaskDetails,GetTaskList,UpdateProgress,SubmitForReview,ReviewTask,VerifyQA,CloseTask,ReopenTask,ReassignTask,AddComment,AttachFile,UpdateSchedule}. Commands contain target resource and input, not trusted actor. Handler resolves scope and actor from current context, validates idempotency and concurrency, loads aggregate, invokes workflow, saves state + assignment/review/status history + audit + outbox, returns DTO with current version/allowedActions. Query projects scope-filtered rows; no role branching in DTO mapper. All mutation endpoints return errors via ProblemDetails. Resource policies also check file access.

## Module implementation
- Identity: user linked to employee, OTP provider adapter, session issuance/rotation/revocation, device registration, workspace selection. Use established identity provider if available, not custom insecure auth. OTP stores hash + nonce, short TTL, attempts and consumed time. Use generic response to avoid enumeration. No plaintext OTP or refresh token stored.
- Organisation: employee directory and external IDs; divisions, teams, projects, many-to-many membership with validity, reporting relationships; create/update/deactivate audited, never cascade delete history. HR integration contract; no duplicate source masters unless approved.
- AccessControl: role/permission catalogue; scoped grants; admin delegation; resource predicates; policy version invalidation; endpoint and SQL filtering. Grant review and tests per docs/03.
- Tasks: authoritative workflow, assignment/batch/recurrence, comments/files/timeline/reviewer/QA. Explicit transition events, time constraints, no arbitrary status patch.
- Attendance: approved integration, idempotent raw import, reconciliation/status, scoped date aggregates, detail list. No artificial punches; mock provider only nonprod.
- Dashboard: `/dashboard/home`, division/employee/team/project overview bounded previews; same scoped KPI query as list; optional consistent snapshot under configured isolation; return `asOfUtc`, period and counts. No massive client aggregation.
- Notification: event consumption -> durable inbox + recipients + delivery rows; read state scoped; push token registry; preferences; SignalR authorized groups with minimal invalidation message.
- Attachments: metadata, signed upload session, scan results, attach association, authorized read URL and lifecycle cleanup. No arbitrary caller-provided URL as file reference.
- Preferences: versioned per user/workspace preferences, favorite and recent records; validate widget IDs; personal UI preference not authorization. Feature flags are rollout controls, not grant overrides.

## API conventions
Use `/api/v1`; generated TS contracts from checked OpenAPI, contract tests. IDs decimal strings on wire (SQL bigint), ISO UTC timestamps, local date/time inputs explicit timezone, stable codes, page size default 25/max 100, opaque cursor with stable sort and tie-break ID, no unbounded payload. `Idempotency-Key` required for create/bulk/recurrence/action/comment and other consequential writes; scope by account/workspace/operation + request hash; same key same payload returns same result; different hash -> 409. `If-Match` or explicit opaque version on edits; choose one convention (draft uses If-Match). 400 invalid format, 401 expired auth, 403 forbidden action, 404 inaccessible/missing resource, 409 state/idempotency conflict, 412 stale rowversion, 422 business validation, 429 throttling, 5xx safe retry. Standard traceId/field errors, no exception stack to client. Use correlation ID in logs. No sensitive data in query strings. See contract inventory/draft.
