# Administration Permission Matrix & Data-Correctness Closure Matrix

## 1. Administration Permission Matrix (Gate D–H)

| Operation / Screen | Required Capability | Scope Support | Anti-Escalation / Isolation Guard |
|---|---|---|---|
| **Admin Hub (`AdminMatrixScreen`)** | Any of `roles.read`, `roles.manage`, `employees.manage`, `org.units.manage`, `delegations.read`, `delegations.manage`, `audit.view`, `config.manage`, `admin.view`, `admin.manage` | `organisation` | Hub only renders modules matching actor's granular capabilities |
| **Org Units (`OrgManagementScreen`)** | `org.units.manage` (or `divisions.manage` / `teams.manage` / `projects.manage`) | `organisation` | Rejects duplicate codes (409), invalid parent division (400), deleting units referenced by tasks (409) |
| **Employee Onboarding (`EmployeeManagementScreen`)** | `employees.manage` | `organisation` | Separates `employeeId` & `accountId`; rejects duplicate `employeeCode`/`phone` (409); blocks self-deactivation (403); `accountStatus === 'None'` rejected on auth (401) |
| **Memberships** | `memberships.manage` / `employees.manage` | `organisation`, `division`, `team`, `project` | Validates division/team/project belong to same organisation; supports multi-membership `divisionIds`, `teamIds`, `projectIds` |
| **Custom Roles & Scoped RBAC (`RoleManagementScreen`)** | `roles.read` (view), `roles.manage` (mutate) | `organisation`, `division`, `team`, `project`, `self` | Rejects capabilities exceeding actor's grant authority (403), self-escalation (403), cross-org grants (403); scoped operation checks separated from capability possession; reactivation validates all affected existing assignments |
| **Delegations (`DelegationManagementScreen`)** | `delegations.read` (view), `delegations.manage` / `admins.manage_delegations` (mutate) | `organisation`, `division`, `team`, `project` | Rejects self-delegation (400), invalid time window (400), exceeding delegator authority (403); separates stored enablement from injectable-clock time-window status (`startsAtUtc`–`validUntilUtc`) |
| **Audit Logs (`AuditLogScreen`)** | `audit.view` / `admin.audit.view` | `organisation` | Records real authenticated actor; no `WORKSPACE_SWITCHED` events; historical fixtures tagged `isDevFixture: true` |
| **App Configuration** | `config.manage` | `organisation` | Scoped per organisation; audited on every update |

## 2. Data-Correctness Closure Matrix (Gates A–C)

| Gate | Defect Closed | Implementation & Verification |
|---|---|---|
| **A1** | Metadata-only attachment upload & missing cross-account ownership | Isolated `DevSimulatedAttachmentUploadProvider` from `MultipartAttachmentUploadProvider`; `attachmentService` requires `localUri` + verified `serverAttachmentId`; `mockTransport` enforces uploader ownership or explicit sharing (403); `AttachmentList` disables unavailable preview/download |
| **A2** | Incomplete stage-reviewer capability/scope validation | Added `GET /tasks/eligible-reviewers` (`mockTransport.getEligibleReviewers`), `validateDesignatedReviewers` checks stage capability + resource scope + SoD + rejects workflows with zero eligible verifiers |
| **A3** | Incomplete team/project ownership & name-based filtering | Persisted `divisionId`, `teamId`, `projectId` on `TaskItem`; validated team/project belong to target division; filtered & authorized by IDs so identically named teams remain separate |
| **A4** | Partial recurrence creation & duplicate occurrences | Pre-validated recipients, team/project, reviewers, and attachments before creating `RecurrenceSchedule`; pinned `workflowVersion`; prevented duplicate occurrences via `generatedOccurrenceKeys` |
| **A5** | Missing-ID query fallback, 0-for-restricted KPIs, 75% threshold | Added `enabled: Boolean(id)` in `ProjectDetailScreen` & `TeamDetailScreen`; restricted summaries return `null` (`--` in UI); removed hardcoded `>= 75%` badge threshold |
| **B1** | Hardcoded `1050` attendance KPIs & fabricated check-in/out | Replaced with explicit dated `mockAttendanceRecords`; shared `filterAuthorizedAttendanceRecords` across summary & list; supported `division`/`team`/`project`/`self` scopes & invalid filter rejection (400/403) |
| **B2** | Period-insensitive Compare & metric permission leakage | `getCompareAnalytics` computes period-specific task & attendance metrics and returns `null` when lacking task or attendance permissions |
| **B3** | Unscoped Trends series for scoped managers | `getTrendAnalytics` validates `divisionId` and rejects org-wide queries from division-scoped managers (403) |
