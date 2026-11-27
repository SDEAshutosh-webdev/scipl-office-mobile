# API endpoint inventory

Draft; `/api/v1` prefix; authenticated and scoped unless explicitly public. Review all grant checks and payload validation before implementation. See OpenAPI for detailed shapes.

| Method | Path | Permission | Request schema | Purpose |
|---|---|---|---|---|
| POST | `/auth/otp/request` | public (throttled) | OtpRequest | Request OTP (generic response) |
| POST | `/auth/otp/verify` | public (throttled) | OtpVerify | verifyOtp |
| POST | `/auth/refresh` | refresh token | RefreshRequest | refreshSession |
| POST | `/auth/logout` | session | - | logout |
| GET | `/me/workspaces` | session | - | getWorkspaces |
| POST | `/me/workspace` | session | WorkspaceSelection | selectWorkspace |
| GET | `/me/capabilities` | active workspace | - | getCapabilities |
| GET | `/dashboard/home` | dashboard.read | - | getHome |
| GET | `/divisions` | divisions.read | - | listDivisions |
| GET | `/divisions/{id}/overview` | divisions.read | - | getDivisionsOverview |
| GET | `/teams` | teams.read | - | listTeams |
| GET | `/teams/{id}/overview` | teams.read | - | getTeamsOverview |
| GET | `/projects` | projects.read | - | listProjects |
| GET | `/projects/{id}/overview` | projects.read | - | getProjectsOverview |
| GET | `/employees` | employees.read | - | listEmployees |
| GET | `/employees/{id}/overview` | employees.read | - | getEmployeeOverview |
| GET | `/search` | resource read grants | - | globalSearch |
| GET | `/tasks` | tasks.read | - | listTasks |
| GET | `/tasks/{id}` | tasks.read | - | getTask |
| POST | `/tasks` | tasks.assign | CreateTask | assignTask |
| POST | `/tasks/bulk` | tasks.assign_bulk | BulkAssign | bulkAssign |
| POST | `/tasks/{id}/actions` | action-specific permission | ActionRequest | executeTaskAction |
| GET | `/tasks/{id}/timeline` | tasks.read | - | getTimeline |
| GET | `/tasks/{id}/comments` | tasks.read | - | getComments |
| POST | `/tasks/{id}/comments` | tasks.comment | CommentRequest | addComment |
| GET | `/tasks/{id}/attachments` | tasks.read | - | getAttachments |
| POST | `/tasks/{id}/attachments` | tasks.attach | AttachRequest | attachFile |
| POST | `/task-recurrences` | tasks.manage_recurrence | RecurrenceRequest | createRecurrence |
| GET | `/task-recurrences/{id}` | tasks.manage_recurrence | - | getRecurrence |
| PUT | `/task-recurrences/{id}` | tasks.manage_recurrence | RecurrenceRequest | updateRecurrence |
| PATCH | `/task-recurrences/{id}/state` | tasks.manage_recurrence | RecurrenceState | setRecurrenceState |
| GET | `/attendance/summary` | attendance.read_scope or attendance.read_self | - | attendanceSummary |
| GET | `/attendance/records` | attendance.read_scope or attendance.read_self | - | attendanceRecords |
| POST | `/files/upload-sessions` | tasks.attach | UploadRequest | initializeUpload |
| POST | `/files/upload-sessions/{id}/complete` | tasks.attach | - | finalizeUpload |
| GET | `/files/{id}` | file owner or authorized resource | - | getFileStatus |
| GET | `/files/{id}/download` | file resource scope | - | authorizeDownload |
| GET | `/notifications` | notifications.read | - | getNotifications |
| PATCH | `/notifications/{id}/read` | notifications.read | - | markRead |
| PUT | `/me/device-token` | session | DeviceRegistration | registerDeviceToken |
| DELETE | `/me/device-token` | session | - | unregisterDeviceToken |
| GET | `/me/preferences` | preferences.manage | - | getPreferences |
| PUT | `/me/preferences` | preferences.manage | Preference | savePreferences |
| GET | `/me/favourites` | preferences.manage | - | listFavourites |
| PUT | `/me/favourites` | preferences.manage | Favourite | addFavourite |
| DELETE | `/me/favourites/{resourceType}/{id}` | preferences.manage | - | removeFavourite |
| GET | `/me/recent` | preferences.manage | - | getRecent |
| POST | `/me/recent` | preferences.manage | Favourite | recordRecent |
| POST | `/admin/divisions` | divisions.manage | ResourceWrite | createDivisions |
| PUT | `/admin/divisions/{id}` | divisions.manage | ResourceWrite | updateDivisions |
| POST | `/admin/teams` | teams.create | ResourceWrite | createTeams |
| PUT | `/admin/teams/{id}` | teams.create | ResourceWrite | updateTeams |
| POST | `/admin/projects` | projects.create | ResourceWrite | createProjects |
| PUT | `/admin/projects/{id}` | projects.create | ResourceWrite | updateProjects |
| POST | `/admin/teams/{id}/members` | teams.manage_members | MembershipWrite | addTeamsMember |
| DELETE | `/admin/teams/{id}/members/{memberId}` | teams.manage_members | - | removeTeamsMember |
| POST | `/admin/projects/{id}/members` | projects.manage_members | MembershipWrite | addProjectsMember |
| DELETE | `/admin/projects/{id}/members/{memberId}` | projects.manage_members | - | removeProjectsMember |
| POST | `/admin/employees` | employees.create | EmployeeWrite | onboardEmployee |
| PUT | `/admin/employees/{id}` | employees.update | EmployeeWrite | updateEmployee |
| GET | `/admin/roles` | roles.read | - | listRoles |
| GET | `/admin/permissions` | roles.read | - | listPermissions |
| POST | `/admin/roles` | roles.create | RoleWrite | createRole |
| PUT | `/admin/roles/{id}` | permissions.manage | RoleWrite | updateRole |
| GET | `/admin/grants` | roles.read | - | listGrants |
| POST | `/admin/grants` | roles.assign | GrantWrite | grantRole |
| DELETE | `/admin/grants/{id}` | roles.assign | - | revokeRole |
| POST | `/admin/delegations` | admins.create | DelegationWrite | delegateAdmin |
| DELETE | `/admin/delegations/{id}` | admins.create | - | revokeDelegation |
| POST | `/admin/reporting-relationships` | organisation.manage_reporting | ReportingWrite | createReportingRelationship |
| DELETE | `/admin/reporting-relationships/{id}` | organisation.manage_reporting | - | endReportingRelationship |
