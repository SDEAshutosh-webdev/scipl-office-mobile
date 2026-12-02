# Backend Handover Contract — Attendance, Performance, Compare, Trends & Alerts

## 1. Attendance (`GET /attendance/summary`, `GET /attendance/records`)
- **Authorisation:** Requires `attendance.view` or `attendance.read_scope` (scoped to `organisation`, `division`, or `self`).
- **Parameters:** `status`, `divisionId`, `teamId`, `projectId`, `employeeId`, `query`, `from`, `to`, `timeZone`, `cursor`, `pageSize`.
- **Response:** Authoritative `AttendanceKpis` (`present`, `late`, `absent`, `leave`, `off`, `totalRecords`, `uniqueEmployeeCount`, `unknown`, `unit`) and `CursorPage<AttendanceRecord>` (`checkInTime`, `checkOutTime`, `businessDate`, `status`). Missing data is never fabricated; late-arrival thresholds and working-day policies remain server-authoritative.

## 2. Attachment Upload & Association (`POST /attachments/upload`, `POST /tasks/:id/actions`)
- Clients upload files via `POST /attachments/upload` and receive a **server-issued** `id` (`srv_att_*`).
- `attach` and task creation validate `attachmentIds` against server-owned records in the same `organisationId`, rejecting unknown (`404`), foreign-org (`403`), or duplicate (`409`) attachment IDs.

## 3. Recurrence Lifecycle (`POST /tasks/recurring`, `stopRepeat`)
- Recurring assignment creates a server-tracked `RecurrenceSchedule` preserving `workflowTemplateCode`, `designatedReviewers`, `checklistItems`, and verified `attachmentIds`.
- `stopRepeat` terminates the recurrence schedule (`active: false`, `stoppedAtUtc`) without cancelling existing tasks, and blocks subsequent occurrence generation (`409`).

## 4. Reviewer Assignment & Reopen Tracking
- Per-stage `designatedReviewers` (`review`, `qa`, `qc`, `verification`, `approval`) are validated for organisation membership and separation of duties (`PDR-04`).
- `reopen` records explicit metadata (`isCurrentlyReopened`, `reopenedCount`, `lastReopenedAtUtc`, `lastReopenedBy`) distinct from stage `reject`, keeping the `Reopen` KPI consistent across Home, Tasks, and Organisation summaries.

## 5. Compare & Trends (`GET /analytics/compare`, `GET /analytics/trends`)
- **Compare:** Requires `analytics.compare` or `analytics.view`. Returns `CompareAnalyticsResponse` across `division | team | project` with typed `metricsCatalog` (`unit`, `targetValue`) and `null` for unavailable metrics (never coerced to `0`).
- **Trends:** Requires `analytics.trends` or `analytics.view`. Returns `TrendSeriesResponse` (`period`, `unit`, `metricLabel`, `targetLabel`, `points`) with `isProvisionalDevFixture` flag while official targets (`PDR-06`) await Product Owner sign-off.

## 6. Alerts & AI Insights
- Notifications (`GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`) require explicit `notifications.view` / `notifications.read` / `alerts.view` capabilities and isolate `recipientEmployeeId`.
- AI insights remain behind `IAIInsightsProvider` (`GET /dashboard/insights`) with explicit development simulation labelling.
