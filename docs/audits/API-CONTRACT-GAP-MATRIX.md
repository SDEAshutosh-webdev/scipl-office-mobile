# SCIPL Office — API Contract Gap Matrix (Phase 3)

**Authoritative Draft Contract:** `SCIPL-Office-Agent-Pack/contracts/openapi-draft.json` (OpenAPI 3.1.0, v0.1.0)  
**Joint Decision Document:** [BACKEND-FRONTEND-DECISIONS.md](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/docs/contracts/BACKEND-FRONTEND-DECISIONS.md)  
**Frontend Canonical Types:** [models.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/contracts/models.ts)  
**Central API Client:** [client.ts](file:///c:/Users/ashutosh.chikhalkar/Desktop/proapp/src/core/api/client.ts)

---

## 1. Phase 3 Wire-Protocol & Endpoint Verification Matrix

| Area / Endpoint | OpenAPI Draft Spec | Current Mobile / Mock State | Phase 3 Status |
| :--- | :--- | :--- | :--- |
| `PATCH /notifications/{id}/read` | `PATCH`, returns `204` | Previously used `POST` | **Aligned in Phase 3** (`apiClient.patch` + `notificationRepository.markAsRead`) |
| `Idempotency-Key` Header | Required on `POST /tasks`, `/tasks/bulk`, `/tasks/{id}/actions`, `/tasks/{id}/comments`, `/tasks/{id}/attachments`, `/task-recurrences`, `/files/upload-sessions*` | `sync.service.ts` used `x-idempotency-key`; `task.repository.ts` omitted header | **Aligned in Phase 3** (canonical `Idempotency-Key` header sent by `taskRepository` & `syncService`) |
| `If-Match` Concurrency Header | Required on `POST /tasks/{id}/actions`, `PUT/PATCH /task-recurrences/{id}*`, `PUT /me/preferences`, `PUT/DELETE /admin/*` | Optional in mobile | **Aligned in Phase 3** (`taskRepository.executeTaskAction` accepts `rowVersion` -> `If-Match`) |
| Pagination Query Params | `cursor`, `pageSize`, `search` -> `CursorPage<T>` (`{ items, nextCursor, asOfUtc }`) | Repositories passed `limit`; `mockTransport` defaulted `limit=20` | **Aligned in Phase 3** (`mockTransport` & `client` accept `pageSize ?? limit`; multi-page cursor verified) |
| Error Format | `application/problem+json` `ProblemDetails` (`{ type, title, status, detail, traceId, errors }`) | `AppError` parses `ProblemDetails` | **Aligned** |
| Date / Time Formats | UTC ISO-8601 (`date-time`: `*Utc`), local `date` (`from`, `to`, `businessDate`), IANA `timeZone` (`Asia/Kolkata`) | Mock uses UTC ISO-8601 (`*Utc`) and `Asia/Kolkata` | **Aligned** (query param `from`/`to`/`timeZone` vs `period` mapped at repo boundary in Phase 3/6) |
| `POST /task-recurrences` vs `/tasks/recurring` | `POST /task-recurrences` (`RecurrenceRequest` -> `201 Recurrence`) | Mobile uses `POST /tasks/recurring` returning `{ scheduleId, occurrencesGenerated }` | **Pending Decision #4** (DTO mapper + endpoint alignment) |
| `POST /auth/otp/request`, `/auth/otp/verify` | `OtpRequest` -> `202 OtpChallenge` -> `OtpVerify` (`challengeId`, `code`, `installationKey`) | Mobile sends `{ phone, otp }`, expects `TokenResponse.user` | **Pending Decisions #1 & #2** |
| `GET /me/profile` | Missing in draft | Mobile needs `userAccountId`, `employeeId`, `displayName`, `mobileE164`, `designation` | **Pending Decision #1** |
| `Workspace.scopeKind` | `"Organisation" \| "Division" \| "Team" \| "Project" \| "Self"` | Mobile uses `"Global"` instead of `"Organisation"`, omits `"Self"` | **Pending Decision #3** |
| DTO Field Names (`TaskSummary`, `TaskDetail`, `ResourceSummary`, `EmployeeSummary`, `Comment`, `TimelineEvent`, `AttendanceRecord`, `Notification`) | OpenAPI DTO shapes | Mobile presentation models (`TaskItem`, `TeamItem`, `ProjectItem`, `EmployeeItem`, etc.) | **Pending Decision #4** (generated DTOs + repo mappers) |
| `GET /admin/audit-logs`, `GET /admin/delegations` | Omitted in draft | Mobile consumes unpaginated arrays | **Pending Decision #5** |
| `POST /notifications/read-all`, `/notifications/{id}/action` | Omitted in draft | Mobile calls `/notifications/read-all` and `/notifications/{id}/action` | **Pending Decision #6** |

---

## 2. Discrepancies Between Mock Fixtures and Proposed Backend Contract

1. **Nested vs Flat Fields:** Mock `TaskItem` uses `progressPercentage`, `rowVersion`, `attachmentsCount`, `commentsCount`, `assignedBy.id` whereas OpenAPI `TaskSummary`/`TaskDetail` uses `progress`, `version`, `attachmentCount`, `commentCount`, `assignedBy.employeeId`.
2. **Dashboard & Overview `period` Query:** Mobile passes `?period=today|week|month`; OpenAPI requires `?from=YYYY-MM-DD&to=YYYY-MM-DD&timeZone=Asia/Kolkata`.
3. **Notification Schema:** Mock `NotificationItem` uses `title`, `body`, `isRead`, `type`, `actionable`; OpenAPI `Notification` uses `titleKey`, `eventType`, `resourceType`, `resourceId`, `readAtUtc` (nullable).
4. **Comment & Timeline Schema:** Mock uses `Comment.content` and `TimelineEvent.action`/`timestampUtc`; OpenAPI uses `Comment.body` and `TimelineEvent.actionCode`/`occurredAtUtc`/`fromStatus`/`toStatus`.
5. **Attendance Schema:** Mock uses flat `employeeId`, `employeeName`, `checkInTime` (`"09:05 AM"`); OpenAPI uses `employee: PersonRef`, `checkInAtUtc` (nullable ISO-8601), `isFinal: boolean`.

*All 5 discrepancies are documented for explicit repository DTO mapping once Decisions #1–#6 are jointly approved; no silent fallback or dual wire formats are permitted.*
