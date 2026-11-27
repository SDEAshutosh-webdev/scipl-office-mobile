# Logical ERD and relationship rules

```mermaid
erDiagram
 ORGANISATION ||--o{ EMPLOYEE : contains
 ORGANISATION ||--o{ DIVISION : contains
 DIVISION ||--o{ TEAM : owns
 DIVISION ||--o{ PROJECT : owns
 EMPLOYEE ||--o{ DIVISION_MEMBER : belongs
 EMPLOYEE ||--o{ TEAM_MEMBER : belongs
 EMPLOYEE ||--o{ PROJECT_MEMBER : belongs
 DIVISION ||--o{ DIVISION_MEMBER : members
 TEAM ||--o{ TEAM_MEMBER : members
 PROJECT ||--o{ PROJECT_MEMBER : members
 PROJECT ||--o{ PROJECT_TEAM : includes
 TEAM ||--o{ PROJECT_TEAM : participates
 EMPLOYEE ||--o| USER_ACCOUNT : identity
 USER_ACCOUNT ||--o{ USER_SESSION : sessions
 EMPLOYEE ||--o{ ROLE_ASSIGNMENT : grants
 ROLE ||--o{ ROLE_ASSIGNMENT : grants
 ROLE ||--o{ ROLE_PERMISSION : includes
 PERMISSION ||--o{ ROLE_PERMISSION : included
 ROLE_ASSIGNMENT ||--o{ ADMIN_DELEGATION : delegation
 ROLE_ASSIGNMENT ||--o{ USER_SESSION : workspace
 EMPLOYEE ||--o{ TASK : current_assignee
 ASSIGNMENT_BATCH ||--o{ TASK : contains
 TASK ||--o{ TASK_ASSIGNMENT : history
 TASK ||--o{ TASK_STATUS_HISTORY : events
 TASK ||--o{ TASK_REVIEW : decisions
 TASK ||--o{ TASK_COMMENT : comments
 TASK ||--o{ TASK_ATTACHMENT : files
 FILE_METADATA ||--o{ TASK_ATTACHMENT : linked
 TASK_RECURRENCE ||--o{ RECURRENCE_TARGET : recipients
 RECURRENCE_TARGET ||--o{ TASK_OCCURRENCE : schedule
 TASK_OCCURRENCE o|--o| TASK : generated
 EMPLOYEE ||--o{ ATTENDANCE_RECORD : employee_days
 EMPLOYEE ||--o{ ATTENDANCE_PUNCH : source_punches
 NOTIFICATION ||--o{ NOTIFICATION_RECIPIENT : recipients
 NOTIFICATION_RECIPIENT ||--o{ DELIVERY_ATTEMPT : attempts
```

Diagram omits some links and optionality for readability. Exact column-level constraints: data-dictionary.md.

| Schema | Responsibility |
|---|---|
| Organisation | organisation/employee/division/team/project masters; membership and reporting edges |
| Identity | accounts/devices/sessions/OTP; hashed secrets, revoke/expire |
| AccessControl | role, permission, role permission, scoped role assignment, delegation |
| Work | task aggregate, batch, assignment, status history, review, reviewer assignment, comments, recurrence targets/occurrences, attachments |
| Attendance | source punches, classified employee-day, leave, import checkpoint |
| FileStorage | object metadata, upload sessions; no file blob in task table |
| Notification | inbox, recipients, device tokens, delivery attempts |
| Settings | personal preferences, dashboard order, favourites, recents, feature flags |
| System | audit, outbox, consumer inbox, job lease, idempotency |

Task aggregate has original creator/assigner, current assignee, current status and rowversion. Every reassignment closes current history row and adds a new assignment inside one transaction; do not overwrite original actor. The DTO `assignedBy` reflects latest assignment actor and `originalAssignedBy` the original. Task history is not deleted on close/reopen. Ensure exactly one current assignment consistent with Task.CurrentAssigneeEmployeeID. Occurrence uniqueness prevents duplicate generation, but worker must implement lease and transaction protocol. Status and priority IDs are internal, stable codes exposed on wire. Cross-module references are database relationships, not permission to import another module's private code.

Attendance unique employee-day is a classified summary, punches immutable source facts. Use employee external IDs, not name matching. Notification delivery attempts track accepted by provider, not proof of employee receipt. UserSession refresh family supports reuse detection and rotation; access token authority must check account/grant and policy version. No secrets in audit or notification payloads.
