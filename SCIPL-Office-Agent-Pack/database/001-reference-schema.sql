-- REFERENCE DDL ONLY: review and test with SQL Server before adopting.
-- Intentionally accepts only a new dev database named SCIPL_Office_Dev.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'SCIPL_Office_Dev' THROW 51000, 'Use a disposable SCIPL_Office_Dev database only.', 1;
BEGIN TRY
BEGIN TRANSACTION;
IF SCHEMA_ID(N'Organisation') IS NULL EXEC(N'CREATE SCHEMA [Organisation] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'Identity') IS NULL EXEC(N'CREATE SCHEMA [Identity] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'AccessControl') IS NULL EXEC(N'CREATE SCHEMA [AccessControl] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'Work') IS NULL EXEC(N'CREATE SCHEMA [Work] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'FileStorage') IS NULL EXEC(N'CREATE SCHEMA [FileStorage] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'Attendance') IS NULL EXEC(N'CREATE SCHEMA [Attendance] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'System') IS NULL EXEC(N'CREATE SCHEMA [System] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'Notification') IS NULL EXEC(N'CREATE SCHEMA [Notification] AUTHORIZATION [dbo]');
IF SCHEMA_ID(N'Settings') IS NULL EXEC(N'CREATE SCHEMA [Settings] AUTHORIZATION [dbo]');

CREATE TABLE [Organisation].[Organisation] (
    [OrganisationID] bigint IDENTITY(1,1) NOT NULL,
    [Code] nvarchar(100) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [TimeZone] nvarchar(64) NOT NULL DEFAULT N'Asia/Kolkata',
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_Organisation] PRIMARY KEY ([OrganisationID]),
    UNIQUE ([Code])
);

CREATE TABLE [Organisation].[Employee] (
    [EmployeeID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeCode] nvarchar(100) NOT NULL,
    [DisplayName] nvarchar(200) NOT NULL,
    [ExternalSource] nvarchar(80) NULL,
    [ExternalEmployeeKey] nvarchar(120) NULL,
    [MobileE164] nvarchar(20) NULL,
    [Email] nvarchar(254) NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_Employee] PRIMARY KEY ([EmployeeID]),
    CONSTRAINT [UQ_Organisation_Employee_OrgId] UNIQUE ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[EmployeeCode])
);

CREATE TABLE [Organisation].[Division] (
    [DivisionID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [Code] nvarchar(100) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_Division] PRIMARY KEY ([DivisionID]),
    CONSTRAINT [UQ_Organisation_Division_OrgId] UNIQUE ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[Code])
);

CREATE TABLE [Organisation].[Team] (
    [TeamID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [DivisionID] bigint NOT NULL,
    [Code] nvarchar(100) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_Team] PRIMARY KEY ([TeamID]),
    CONSTRAINT [UQ_Organisation_Team_OrgId] UNIQUE ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    UNIQUE ([OrganisationID],[DivisionID],[Code])
);

CREATE TABLE [Organisation].[Project] (
    [ProjectID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [DivisionID] bigint NOT NULL,
    [Code] nvarchar(100) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_Project] PRIMARY KEY ([ProjectID]),
    CONSTRAINT [UQ_Organisation_Project_OrgId] UNIQUE ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    UNIQUE ([OrganisationID],[DivisionID],[Code])
);

CREATE TABLE [Organisation].[DivisionMember] (
    [DivisionMemberID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [DivisionID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [ValidFromUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ValidToUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_DivisionMember] PRIMARY KEY ([DivisionMemberID]),
    CONSTRAINT [UQ_Organisation_DivisionMember_OrgId] UNIQUE ([OrganisationID],[DivisionMemberID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK (ValidToUtc IS NULL OR ValidToUtc > ValidFromUtc)
);

CREATE TABLE [Organisation].[TeamMember] (
    [TeamMemberID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TeamID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [ValidFromUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ValidToUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_TeamMember] PRIMARY KEY ([TeamMemberID]),
    CONSTRAINT [UQ_Organisation_TeamMember_OrgId] UNIQUE ([OrganisationID],[TeamMemberID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK (ValidToUtc IS NULL OR ValidToUtc > ValidFromUtc)
);

CREATE TABLE [Organisation].[ProjectMember] (
    [ProjectMemberID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ProjectID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [ValidFromUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ValidToUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_ProjectMember] PRIMARY KEY ([ProjectMemberID]),
    CONSTRAINT [UQ_Organisation_ProjectMember_OrgId] UNIQUE ([OrganisationID],[ProjectMemberID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK (ValidToUtc IS NULL OR ValidToUtc > ValidFromUtc)
);

CREATE TABLE [Organisation].[ProjectTeam] (
    [ProjectTeamID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ProjectID] bigint NOT NULL,
    [TeamID] bigint NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_ProjectTeam] PRIMARY KEY ([ProjectTeamID]),
    CONSTRAINT [UQ_Organisation_ProjectTeam_OrgId] UNIQUE ([OrganisationID],[ProjectTeamID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    UNIQUE ([OrganisationID],[ProjectID],[TeamID])
);

CREATE TABLE [Organisation].[ReportingRelationship] (
    [ReportingRelationshipID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ManagerEmployeeID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [DivisionID] bigint NULL,
    [ValidFromUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ValidToUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Organisation_ReportingRelationship] PRIMARY KEY ([ReportingRelationshipID]),
    CONSTRAINT [UQ_Organisation_ReportingRelationship_OrgId] UNIQUE ([OrganisationID],[ReportingRelationshipID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[ManagerEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    CHECK (ManagerEmployeeID <> EmployeeID),
    CHECK ((CASE WHEN TeamID IS NULL THEN 0 ELSE 1 END + CASE WHEN ProjectID IS NULL THEN 0 ELSE 1 END + CASE WHEN DivisionID IS NULL THEN 0 ELSE 1 END)=1),
    CHECK (ValidToUtc IS NULL OR ValidToUtc > ValidFromUtc)
);

CREATE TABLE [Identity].[UserAccount] (
    [UserAccountID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [LoginIdentifier] nvarchar(100) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [PermissionVersion] bigint NOT NULL DEFAULT 1,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Identity_UserAccount] PRIMARY KEY ([UserAccountID]),
    CONSTRAINT [UQ_Identity_UserAccount_OrgId] UNIQUE ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[LoginIdentifier])
);

CREATE TABLE [Identity].[UserDevice] (
    [UserDeviceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [InstallationKey] uniqueidentifier NOT NULL,
    [Platform] varchar(12) NOT NULL,
    [LastSeenAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RevokedAtUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Identity_UserDevice] PRIMARY KEY ([UserDeviceID]),
    CONSTRAINT [UQ_Identity_UserDevice_OrgId] UNIQUE ([OrganisationID],[UserDeviceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    UNIQUE ([OrganisationID],[InstallationKey]),
    CHECK (Platform IN ('ios','android'))
);

CREATE TABLE [Identity].[OtpChallenge] (
    [OtpChallengeID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ChallengeKey] uniqueidentifier NOT NULL DEFAULT NEWID(),
    [UserAccountID] bigint NULL,
    [IdentifierHash] binary(32) NOT NULL,
    [CodeMac] binary(32) NOT NULL,
    [ExpiresAtUtc] datetime2(3) NOT NULL,
    [Attempts] int NOT NULL DEFAULT 0,
    [ConsumedAtUtc] datetime2(3) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Identity_OtpChallenge] PRIMARY KEY ([OtpChallengeID]),
    CONSTRAINT [UQ_Identity_OtpChallenge_OrgId] UNIQUE ([OrganisationID],[OtpChallengeID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    UNIQUE ([ChallengeKey]),
    CHECK (Attempts >= 0),
    CHECK (ExpiresAtUtc > CreatedAtUtc)
);

CREATE TABLE [AccessControl].[Role] (
    [RoleID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [Code] varchar(80) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [IsSystem] bit NOT NULL DEFAULT 0,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_AccessControl_Role] PRIMARY KEY ([RoleID]),
    CONSTRAINT [UQ_AccessControl_Role_OrgId] UNIQUE ([OrganisationID],[RoleID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[Code])
);

CREATE TABLE [AccessControl].[Permission] (
    [PermissionID] bigint IDENTITY(1,1) NOT NULL,
    [Code] varchar(100) NOT NULL,
    [Description] nvarchar(200) NOT NULL,
    CONSTRAINT [PK_AccessControl_Permission] PRIMARY KEY ([PermissionID]),
    UNIQUE ([Code])
);

CREATE TABLE [AccessControl].[RolePermission] (
    [RolePermissionID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [RoleID] bigint NOT NULL,
    [PermissionID] bigint NOT NULL,
    CONSTRAINT [PK_AccessControl_RolePermission] PRIMARY KEY ([RolePermissionID]),
    CONSTRAINT [UQ_AccessControl_RolePermission_OrgId] UNIQUE ([OrganisationID],[RolePermissionID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[RoleID]) REFERENCES [AccessControl].[Role] ([OrganisationID],[RoleID]),
    FOREIGN KEY ([PermissionID]) REFERENCES [AccessControl].[Permission] ([PermissionID]),
    UNIQUE ([OrganisationID],[RoleID],[PermissionID])
);

CREATE TABLE [AccessControl].[RoleAssignment] (
    [RoleAssignmentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [RoleID] bigint NOT NULL,
    [ScopeKind] varchar(16) NOT NULL,
    [DivisionID] bigint NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [GrantedByEmployeeID] bigint NULL,
    [ValidFromUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ValidToUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_AccessControl_RoleAssignment] PRIMARY KEY ([RoleAssignmentID]),
    CONSTRAINT [UQ_AccessControl_RoleAssignment_OrgId] UNIQUE ([OrganisationID],[RoleAssignmentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[RoleID]) REFERENCES [AccessControl].[Role] ([OrganisationID],[RoleID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[GrantedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK ((ScopeKind IN ('Organisation','Self') AND DivisionID IS NULL AND TeamID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Division' AND DivisionID IS NOT NULL AND TeamID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Team' AND TeamID IS NOT NULL AND DivisionID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Project' AND ProjectID IS NOT NULL AND DivisionID IS NULL AND TeamID IS NULL)),
    CHECK (ValidToUtc IS NULL OR ValidToUtc > ValidFromUtc)
);

CREATE TABLE [AccessControl].[AdminDelegation] (
    [AdminDelegationID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [AdminRoleAssignmentID] bigint NOT NULL,
    [PermissionID] bigint NOT NULL,
    [ScopeKind] varchar(16) NOT NULL,
    [DivisionID] bigint NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [GrantedByEmployeeID] bigint NOT NULL,
    [ExpiresAtUtc] datetime2(3) NULL,
    [RevokedAtUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_AccessControl_AdminDelegation] PRIMARY KEY ([AdminDelegationID]),
    CONSTRAINT [UQ_AccessControl_AdminDelegation_OrgId] UNIQUE ([OrganisationID],[AdminDelegationID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[AdminRoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    FOREIGN KEY ([PermissionID]) REFERENCES [AccessControl].[Permission] ([PermissionID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[GrantedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK ((ScopeKind='Organisation' AND DivisionID IS NULL AND TeamID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Division' AND DivisionID IS NOT NULL AND TeamID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Team' AND TeamID IS NOT NULL AND DivisionID IS NULL AND ProjectID IS NULL) OR (ScopeKind='Project' AND ProjectID IS NOT NULL AND DivisionID IS NULL AND TeamID IS NULL))
);

CREATE TABLE [Identity].[UserSession] (
    [UserSessionID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [UserDeviceID] bigint NOT NULL,
    [RoleAssignmentID] bigint NULL,
    [RefreshFamily] uniqueidentifier NOT NULL,
    [RefreshTokenHash] binary(32) NOT NULL,
    [ExpiresAtUtc] datetime2(3) NOT NULL,
    [RevokedAtUtc] datetime2(3) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ReplacedBySessionID] bigint NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Identity_UserSession] PRIMARY KEY ([UserSessionID]),
    CONSTRAINT [UQ_Identity_UserSession_OrgId] UNIQUE ([OrganisationID],[UserSessionID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID],[UserDeviceID]) REFERENCES [Identity].[UserDevice] ([OrganisationID],[UserDeviceID]),
    FOREIGN KEY ([OrganisationID],[RoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    UNIQUE ([RefreshTokenHash])
);

CREATE TABLE [Work].[TaskStatusMaster] (
    [TaskStatusMasterID] bigint IDENTITY(1,1) NOT NULL,
    [Code] varchar(32) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [IsClosed] bit NOT NULL DEFAULT 0,
    CONSTRAINT [PK_Work_TaskStatusMaster] PRIMARY KEY ([TaskStatusMasterID]),
    UNIQUE ([Code])
);

CREATE TABLE [Work].[TaskPriorityMaster] (
    [TaskPriorityMasterID] bigint IDENTITY(1,1) NOT NULL,
    [Code] varchar(16) NOT NULL,
    [Name] nvarchar(200) NOT NULL,
    [Rank] int NOT NULL,
    CONSTRAINT [PK_Work_TaskPriorityMaster] PRIMARY KEY ([TaskPriorityMasterID]),
    UNIQUE ([Code])
);

CREATE TABLE [Work].[AssignmentBatch] (
    [AssignmentBatchID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [CreatedByEmployeeID] bigint NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Work_AssignmentBatch] PRIMARY KEY ([AssignmentBatchID]),
    CONSTRAINT [UQ_Work_AssignmentBatch_OrgId] UNIQUE ([OrganisationID],[AssignmentBatchID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[CreatedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID])
);

CREATE TABLE [Work].[TaskRecurrence] (
    [TaskRecurrenceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [CreatedByEmployeeID] bigint NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Description] nvarchar(max) NULL,
    [PriorityID] bigint NOT NULL,
    [WorkflowCode] varchar(60) NOT NULL DEFAULT 'standard',
    [WorkflowVersion] int NOT NULL DEFAULT 1,
    [Frequency] varchar(16) NOT NULL,
    [Interval] int NOT NULL DEFAULT 1,
    [WeekdayMask] tinyint NULL,
    [StartLocalDate] date NOT NULL,
    [StartLocalTime] time(0) NOT NULL,
    [EndLocalDate] date NULL,
    [TimeZone] nvarchar(64) NOT NULL,
    [DueOffsetMinutes] int NOT NULL,
    [EstimatedDurationMinutes] int NULL,
    [NextRunAtUtc] datetime2(3) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [LeaseToken] uniqueidentifier NULL,
    [LeaseUntilUtc] datetime2(3) NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Work_TaskRecurrence] PRIMARY KEY ([TaskRecurrenceID]),
    CONSTRAINT [UQ_Work_TaskRecurrence_OrgId] UNIQUE ([OrganisationID],[TaskRecurrenceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[CreatedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([PriorityID]) REFERENCES [Work].[TaskPriorityMaster] ([TaskPriorityMasterID]),
    CHECK (Frequency IN ('Daily','Weekly','Monthly')),
    CHECK ([Interval] > 0),
    CHECK (DueOffsetMinutes > 0),
    CHECK (EstimatedDurationMinutes IS NULL OR EstimatedDurationMinutes > 0),
    CHECK (EndLocalDate IS NULL OR EndLocalDate >= StartLocalDate)
);

CREATE TABLE [Work].[RecurrenceTarget] (
    [RecurrenceTargetID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskRecurrenceID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [DivisionID] bigint NOT NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Work_RecurrenceTarget] PRIMARY KEY ([RecurrenceTargetID]),
    CONSTRAINT [UQ_Work_RecurrenceTarget_OrgId] UNIQUE ([OrganisationID],[RecurrenceTargetID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskRecurrenceID]) REFERENCES [Work].[TaskRecurrence] ([OrganisationID],[TaskRecurrenceID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    UNIQUE ([OrganisationID],[TaskRecurrenceID],[EmployeeID],[DivisionID],[TeamID],[ProjectID])
);

CREATE TABLE [Work].[Task] (
    [TaskID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [Title] nvarchar(200) NOT NULL,
    [Description] nvarchar(max) NULL,
    [DivisionID] bigint NOT NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [CreatedByEmployeeID] bigint NOT NULL,
    [OriginalAssignedByEmployeeID] bigint NOT NULL,
    [CurrentAssigneeEmployeeID] bigint NOT NULL,
    [AssignmentBatchID] bigint NULL,
    [TaskRecurrenceID] bigint NULL,
    [ParentTaskID] bigint NULL,
    [StatusID] bigint NOT NULL,
    [PriorityID] bigint NOT NULL,
    [WorkflowCode] varchar(60) NOT NULL DEFAULT 'standard',
    [WorkflowVersion] int NOT NULL DEFAULT 1,
    [ProgressPercentage] tinyint NOT NULL DEFAULT 0,
    [BlockerReason] nvarchar(1000) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [AssignedAtUtc] datetime2(3) NOT NULL,
    [DueAtUtc] datetime2(3) NOT NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [EstimatedDurationMinutes] int NULL,
    [CompletedAtUtc] datetime2(3) NULL,
    [IsArchived] bit NOT NULL DEFAULT 0,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Work_Task] PRIMARY KEY ([TaskID]),
    CONSTRAINT [UQ_Work_Task_OrgId] UNIQUE ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    FOREIGN KEY ([OrganisationID],[CreatedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[OriginalAssignedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[CurrentAssigneeEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[AssignmentBatchID]) REFERENCES [Work].[AssignmentBatch] ([OrganisationID],[AssignmentBatchID]),
    FOREIGN KEY ([OrganisationID],[TaskRecurrenceID]) REFERENCES [Work].[TaskRecurrence] ([OrganisationID],[TaskRecurrenceID]),
    FOREIGN KEY ([StatusID]) REFERENCES [Work].[TaskStatusMaster] ([TaskStatusMasterID]),
    FOREIGN KEY ([PriorityID]) REFERENCES [Work].[TaskPriorityMaster] ([TaskPriorityMasterID]),
    CHECK (ProgressPercentage BETWEEN 0 AND 100),
    CHECK (DueAtUtc >= AssignedAtUtc),
    CHECK (EstimatedDurationMinutes IS NULL OR EstimatedDurationMinutes > 0)
);

CREATE TABLE [Work].[TaskAssignment] (
    [TaskAssignmentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [AssignedByEmployeeID] bigint NOT NULL,
    [AssignedToEmployeeID] bigint NOT NULL,
    [ActorRoleAssignmentID] bigint NULL,
    [DivisionID] bigint NOT NULL,
    [TeamID] bigint NULL,
    [ProjectID] bigint NULL,
    [AssignedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [EndedAtUtc] datetime2(3) NULL,
    [Reason] nvarchar(1000) NULL,
    CONSTRAINT [PK_Work_TaskAssignment] PRIMARY KEY ([TaskAssignmentID]),
    CONSTRAINT [UQ_Work_TaskAssignment_OrgId] UNIQUE ([OrganisationID],[TaskAssignmentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[AssignedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[AssignedToEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[ActorRoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    FOREIGN KEY ([OrganisationID],[DivisionID]) REFERENCES [Organisation].[Division] ([OrganisationID],[DivisionID]),
    FOREIGN KEY ([OrganisationID],[TeamID]) REFERENCES [Organisation].[Team] ([OrganisationID],[TeamID]),
    FOREIGN KEY ([OrganisationID],[ProjectID]) REFERENCES [Organisation].[Project] ([OrganisationID],[ProjectID]),
    CHECK (EndedAtUtc IS NULL OR EndedAtUtc >= AssignedAtUtc)
);

CREATE TABLE [Work].[TaskStatusHistory] (
    [TaskStatusHistoryID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [ActorEmployeeID] bigint NOT NULL,
    [ActorRoleAssignmentID] bigint NULL,
    [FromStatusID] bigint NULL,
    [ToStatusID] bigint NOT NULL,
    [ActionCode] varchar(40) NOT NULL,
    [PreviousProgress] tinyint NULL,
    [NewProgress] tinyint NOT NULL,
    [Reason] nvarchar(1000) NULL,
    [OccurredAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [CorrelationID] uniqueidentifier NOT NULL,
    CONSTRAINT [PK_Work_TaskStatusHistory] PRIMARY KEY ([TaskStatusHistoryID]),
    CONSTRAINT [UQ_Work_TaskStatusHistory_OrgId] UNIQUE ([OrganisationID],[TaskStatusHistoryID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[ActorEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[ActorRoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    FOREIGN KEY ([FromStatusID]) REFERENCES [Work].[TaskStatusMaster] ([TaskStatusMasterID]),
    FOREIGN KEY ([ToStatusID]) REFERENCES [Work].[TaskStatusMaster] ([TaskStatusMasterID]),
    CHECK (NewProgress BETWEEN 0 AND 100),
    CHECK (PreviousProgress IS NULL OR PreviousProgress BETWEEN 0 AND 100)
);

CREATE TABLE [Work].[TaskReview] (
    [TaskReviewID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [ReviewerEmployeeID] bigint NOT NULL,
    [ReviewKind] varchar(16) NOT NULL,
    [Decision] varchar(16) NOT NULL,
    [Reason] nvarchar(1000) NULL,
    [OccurredAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Work_TaskReview] PRIMARY KEY ([TaskReviewID]),
    CONSTRAINT [UQ_Work_TaskReview_OrgId] UNIQUE ([OrganisationID],[TaskReviewID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[ReviewerEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK (ReviewKind IN ('Review','QA')),
    CHECK (Decision IN ('Approved','Rejected'))
);

CREATE TABLE [Work].[TaskReviewAssignment] (
    [TaskReviewAssignmentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [ReviewerEmployeeID] bigint NOT NULL,
    [ReviewKind] varchar(16) NOT NULL,
    [AssignedByEmployeeID] bigint NOT NULL,
    [AssignedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [EndedAtUtc] datetime2(3) NULL,
    CONSTRAINT [PK_Work_TaskReviewAssignment] PRIMARY KEY ([TaskReviewAssignmentID]),
    CONSTRAINT [UQ_Work_TaskReviewAssignment_OrgId] UNIQUE ([OrganisationID],[TaskReviewAssignmentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[ReviewerEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[AssignedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    CHECK (ReviewKind IN ('Review','QA')),
    CHECK (EndedAtUtc IS NULL OR EndedAtUtc >= AssignedAtUtc)
);

CREATE TABLE [Work].[TaskComment] (
    [TaskCommentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [AuthorEmployeeID] bigint NOT NULL,
    [Body] nvarchar(2000) NOT NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [IsRedacted] bit NOT NULL DEFAULT 0,
    CONSTRAINT [PK_Work_TaskComment] PRIMARY KEY ([TaskCommentID]),
    CONSTRAINT [UQ_Work_TaskComment_OrgId] UNIQUE ([OrganisationID],[TaskCommentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[AuthorEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID])
);

CREATE TABLE [Work].[TaskOccurrence] (
    [TaskOccurrenceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [RecurrenceTargetID] bigint NOT NULL,
    [ScheduledAtUtc] datetime2(3) NOT NULL,
    [TaskID] bigint NULL,
    [Outcome] varchar(16) NOT NULL,
    [Reason] nvarchar(1000) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Work_TaskOccurrence] PRIMARY KEY ([TaskOccurrenceID]),
    CONSTRAINT [UQ_Work_TaskOccurrence_OrgId] UNIQUE ([OrganisationID],[TaskOccurrenceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[RecurrenceTargetID]) REFERENCES [Work].[RecurrenceTarget] ([OrganisationID],[RecurrenceTargetID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    UNIQUE ([OrganisationID],[RecurrenceTargetID],[ScheduledAtUtc]),
    CHECK ((Outcome='Created' AND TaskID IS NOT NULL) OR (Outcome='Skipped' AND TaskID IS NULL))
);

CREATE TABLE [FileStorage].[FileMetadata] (
    [FileMetadataID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [OwnerEmployeeID] bigint NOT NULL,
    [StorageKey] nvarchar(300) NOT NULL,
    [OriginalName] nvarchar(200) NOT NULL,
    [ContentType] nvarchar(150) NOT NULL,
    [SizeBytes] bigint NOT NULL,
    [Sha256] binary(32) NULL,
    [State] varchar(20) NOT NULL,
    [DurationSeconds] int NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_FileStorage_FileMetadata] PRIMARY KEY ([FileMetadataID]),
    CONSTRAINT [UQ_FileStorage_FileMetadata_OrgId] UNIQUE ([OrganisationID],[FileMetadataID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[OwnerEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[StorageKey]),
    CHECK (State IN ('PendingUpload','PendingScan','Ready','Rejected','Deleted')),
    CHECK (SizeBytes >= 0)
);

CREATE TABLE [FileStorage].[UploadSession] (
    [UploadSessionID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [FileMetadataID] bigint NOT NULL,
    [UploadKey] uniqueidentifier NOT NULL DEFAULT NEWID(),
    [ExpiresAtUtc] datetime2(3) NOT NULL,
    [FinalizedAtUtc] datetime2(3) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_FileStorage_UploadSession] PRIMARY KEY ([UploadSessionID]),
    CONSTRAINT [UQ_FileStorage_UploadSession_OrgId] UNIQUE ([OrganisationID],[UploadSessionID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[FileMetadataID]) REFERENCES [FileStorage].[FileMetadata] ([OrganisationID],[FileMetadataID]),
    UNIQUE ([UploadKey])
);

CREATE TABLE [Work].[TaskAttachment] (
    [TaskAttachmentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskID] bigint NOT NULL,
    [FileMetadataID] bigint NOT NULL,
    [AddedByEmployeeID] bigint NOT NULL,
    [AddedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Work_TaskAttachment] PRIMARY KEY ([TaskAttachmentID]),
    CONSTRAINT [UQ_Work_TaskAttachment_OrgId] UNIQUE ([OrganisationID],[TaskAttachmentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]),
    FOREIGN KEY ([OrganisationID],[FileMetadataID]) REFERENCES [FileStorage].[FileMetadata] ([OrganisationID],[FileMetadataID]),
    FOREIGN KEY ([OrganisationID],[AddedByEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[TaskID],[FileMetadataID])
);

CREATE TABLE [Work].[RecurrenceAttachment] (
    [RecurrenceAttachmentID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [TaskRecurrenceID] bigint NOT NULL,
    [FileMetadataID] bigint NOT NULL,
    CONSTRAINT [PK_Work_RecurrenceAttachment] PRIMARY KEY ([RecurrenceAttachmentID]),
    CONSTRAINT [UQ_Work_RecurrenceAttachment_OrgId] UNIQUE ([OrganisationID],[RecurrenceAttachmentID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[TaskRecurrenceID]) REFERENCES [Work].[TaskRecurrence] ([OrganisationID],[TaskRecurrenceID]),
    FOREIGN KEY ([OrganisationID],[FileMetadataID]) REFERENCES [FileStorage].[FileMetadata] ([OrganisationID],[FileMetadataID]),
    UNIQUE ([OrganisationID],[TaskRecurrenceID],[FileMetadataID])
);

CREATE TABLE [Attendance].[AttendancePunch] (
    [AttendancePunchID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [SourceCode] varchar(40) NOT NULL,
    [ExternalPunchKey] nvarchar(150) NOT NULL,
    [PunchedAtUtc] datetime2(3) NOT NULL,
    [PunchKind] varchar(10) NOT NULL,
    [ImportedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Attendance_AttendancePunch] PRIMARY KEY ([AttendancePunchID]),
    CONSTRAINT [UQ_Attendance_AttendancePunch_OrgId] UNIQUE ([OrganisationID],[AttendancePunchID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[SourceCode],[ExternalPunchKey]),
    CHECK (PunchKind IN ('In','Out','Unknown'))
);

CREATE TABLE [Attendance].[AttendanceRecord] (
    [AttendanceRecordID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [BusinessDate] date NOT NULL,
    [CheckInAtUtc] datetime2(3) NULL,
    [CheckOutAtUtc] datetime2(3) NULL,
    [StatusCode] varchar(16) NOT NULL,
    [SourceCode] varchar(40) NOT NULL,
    [IsFinal] bit NOT NULL DEFAULT 0,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Attendance_AttendanceRecord] PRIMARY KEY ([AttendanceRecordID]),
    CONSTRAINT [UQ_Attendance_AttendanceRecord_OrgId] UNIQUE ([OrganisationID],[AttendanceRecordID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[EmployeeID],[BusinessDate]),
    CHECK (StatusCode IN ('Present','Late','Absent','Leave','Off','Unknown')),
    CHECK (CheckOutAtUtc IS NULL OR CheckInAtUtc IS NULL OR CheckOutAtUtc >= CheckInAtUtc)
);

CREATE TABLE [Attendance].[LeaveRecord] (
    [LeaveRecordID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [StartDate] date NOT NULL,
    [EndDate] date NOT NULL,
    [SourceCode] varchar(40) NOT NULL,
    [ExternalLeaveKey] nvarchar(150) NOT NULL,
    [StatusCode] varchar(20) NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Attendance_LeaveRecord] PRIMARY KEY ([LeaveRecordID]),
    CONSTRAINT [UQ_Attendance_LeaveRecord_OrgId] UNIQUE ([OrganisationID],[LeaveRecordID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[SourceCode],[ExternalLeaveKey]),
    CHECK (EndDate >= StartDate)
);

CREATE TABLE [Attendance].[ImportCheckpoint] (
    [ImportCheckpointID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [SourceCode] varchar(40) NOT NULL,
    [CursorValue] nvarchar(500) NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Attendance_ImportCheckpoint] PRIMARY KEY ([ImportCheckpointID]),
    CONSTRAINT [UQ_Attendance_ImportCheckpoint_OrgId] UNIQUE ([OrganisationID],[ImportCheckpointID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[SourceCode])
);

CREATE TABLE [System].[AuditLog] (
    [AuditLogID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ActorEmployeeID] bigint NULL,
    [ActorRoleAssignmentID] bigint NULL,
    [ResourceType] varchar(40) NOT NULL,
    [ResourceID] bigint NOT NULL,
    [ActionCode] varchar(80) NOT NULL,
    [SafeDetailsJson] nvarchar(max) NULL,
    [OccurredAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [CorrelationID] uniqueidentifier NOT NULL,
    CONSTRAINT [PK_System_AuditLog] PRIMARY KEY ([AuditLogID]),
    CONSTRAINT [UQ_System_AuditLog_OrgId] UNIQUE ([OrganisationID],[AuditLogID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[ActorEmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    FOREIGN KEY ([OrganisationID],[ActorRoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    CHECK (SafeDetailsJson IS NULL OR ISJSON(SafeDetailsJson)=1)
);

CREATE TABLE [System].[OutboxMessage] (
    [OutboxMessageID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EventID] uniqueidentifier NOT NULL DEFAULT NEWID(),
    [EventType] varchar(80) NOT NULL,
    [SchemaVersion] int NOT NULL DEFAULT 1,
    [AggregateID] bigint NOT NULL,
    [PayloadJson] nvarchar(max) NOT NULL,
    [OccurredAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [NextAttemptAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [AttemptCount] int NOT NULL DEFAULT 0,
    [State] varchar(16) NOT NULL DEFAULT 'Pending',
    [LeaseToken] uniqueidentifier NULL,
    [LeaseUntilUtc] datetime2(3) NULL,
    [CompletedAtUtc] datetime2(3) NULL,
    [LastError] nvarchar(1000) NULL,
    [CorrelationID] uniqueidentifier NOT NULL,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_System_OutboxMessage] PRIMARY KEY ([OutboxMessageID]),
    CONSTRAINT [UQ_System_OutboxMessage_OrgId] UNIQUE ([OrganisationID],[OutboxMessageID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([EventID]),
    CHECK (ISJSON(PayloadJson)=1),
    CHECK (AttemptCount >= 0),
    CHECK (State IN ('Pending','Processing','Completed','DeadLetter'))
);

CREATE TABLE [System].[ConsumerInbox] (
    [ConsumerInboxID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [ConsumerCode] varchar(80) NOT NULL,
    [EventID] uniqueidentifier NOT NULL,
    [ProcessedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_System_ConsumerInbox] PRIMARY KEY ([ConsumerInboxID]),
    CONSTRAINT [UQ_System_ConsumerInbox_OrgId] UNIQUE ([OrganisationID],[ConsumerInboxID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[ConsumerCode],[EventID])
);

CREATE TABLE [System].[ScheduledJob] (
    [ScheduledJobID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [JobKey] nvarchar(200) NOT NULL,
    [JobType] varchar(60) NOT NULL,
    [PayloadJson] nvarchar(max) NOT NULL,
    [NextRunAtUtc] datetime2(3) NOT NULL,
    [LeaseToken] uniqueidentifier NULL,
    [LeaseUntilUtc] datetime2(3) NULL,
    [State] varchar(16) NOT NULL DEFAULT 'Pending',
    [AttemptCount] int NOT NULL DEFAULT 0,
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_System_ScheduledJob] PRIMARY KEY ([ScheduledJobID]),
    CONSTRAINT [UQ_System_ScheduledJob_OrgId] UNIQUE ([OrganisationID],[ScheduledJobID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[JobKey]),
    CHECK (ISJSON(PayloadJson)=1),
    CHECK (State IN ('Pending','Processing','Completed','DeadLetter'))
);

CREATE TABLE [System].[IdempotencyRecord] (
    [IdempotencyRecordID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [RoleAssignmentID] bigint NOT NULL,
    [OperationCode] varchar(80) NOT NULL,
    [RequestKey] varchar(100) NOT NULL,
    [RequestHash] binary(32) NOT NULL,
    [ResponseStatus] int NULL,
    [ResponseJson] nvarchar(max) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [ExpiresAtUtc] datetime2(3) NOT NULL,
    CONSTRAINT [PK_System_IdempotencyRecord] PRIMARY KEY ([IdempotencyRecordID]),
    CONSTRAINT [UQ_System_IdempotencyRecord_OrgId] UNIQUE ([OrganisationID],[IdempotencyRecordID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID],[RoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    UNIQUE ([OrganisationID],[UserAccountID],[RoleAssignmentID],[OperationCode],[RequestKey]),
    CHECK (ResponseJson IS NULL OR ISJSON(ResponseJson)=1)
);

CREATE TABLE [Notification].[Notification] (
    [NotificationID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [EventID] uniqueidentifier NOT NULL,
    [EventType] varchar(80) NOT NULL,
    [ResourceType] varchar(40) NOT NULL,
    [ResourceID] bigint NOT NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Notification_Notification] PRIMARY KEY ([NotificationID]),
    CONSTRAINT [UQ_Notification_Notification_OrgId] UNIQUE ([OrganisationID],[NotificationID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[EventID])
);

CREATE TABLE [Notification].[NotificationRecipient] (
    [NotificationRecipientID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [NotificationID] bigint NOT NULL,
    [EmployeeID] bigint NOT NULL,
    [ReadAtUtc] datetime2(3) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Notification_NotificationRecipient] PRIMARY KEY ([NotificationRecipientID]),
    CONSTRAINT [UQ_Notification_NotificationRecipient_OrgId] UNIQUE ([OrganisationID],[NotificationRecipientID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[NotificationID]) REFERENCES [Notification].[Notification] ([OrganisationID],[NotificationID]),
    FOREIGN KEY ([OrganisationID],[EmployeeID]) REFERENCES [Organisation].[Employee] ([OrganisationID],[EmployeeID]),
    UNIQUE ([OrganisationID],[NotificationID],[EmployeeID])
);

CREATE TABLE [Notification].[DeviceToken] (
    [DeviceTokenID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserDeviceID] bigint NOT NULL,
    [Provider] varchar(20) NOT NULL,
    [TokenCiphertext] varbinary(max) NOT NULL,
    [TokenHash] binary(32) NOT NULL,
    [IsActive] bit NOT NULL DEFAULT 1,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Notification_DeviceToken] PRIMARY KEY ([DeviceTokenID]),
    CONSTRAINT [UQ_Notification_DeviceToken_OrgId] UNIQUE ([OrganisationID],[DeviceTokenID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserDeviceID]) REFERENCES [Identity].[UserDevice] ([OrganisationID],[UserDeviceID]),
    UNIQUE ([OrganisationID],[Provider],[TokenHash])
);

CREATE TABLE [Notification].[DeliveryAttempt] (
    [DeliveryAttemptID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [NotificationRecipientID] bigint NOT NULL,
    [DeviceTokenID] bigint NOT NULL,
    [AttemptNo] int NOT NULL,
    [State] varchar(16) NOT NULL,
    [NextAttemptAtUtc] datetime2(3) NULL,
    [ProviderMessageID] nvarchar(200) NULL,
    [SafeError] nvarchar(500) NULL,
    [CreatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Notification_DeliveryAttempt] PRIMARY KEY ([DeliveryAttemptID]),
    CONSTRAINT [UQ_Notification_DeliveryAttempt_OrgId] UNIQUE ([OrganisationID],[DeliveryAttemptID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[NotificationRecipientID]) REFERENCES [Notification].[NotificationRecipient] ([OrganisationID],[NotificationRecipientID]),
    FOREIGN KEY ([OrganisationID],[DeviceTokenID]) REFERENCES [Notification].[DeviceToken] ([OrganisationID],[DeviceTokenID]),
    UNIQUE ([OrganisationID],[NotificationRecipientID],[DeviceTokenID],[AttemptNo]),
    CHECK (AttemptNo > 0),
    CHECK (State IN ('Pending','Accepted','Failed','DeadLetter'))
);

CREATE TABLE [Settings].[UserPreference] (
    [UserPreferenceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [PreferenceJson] nvarchar(max) NOT NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Settings_UserPreference] PRIMARY KEY ([UserPreferenceID]),
    CONSTRAINT [UQ_Settings_UserPreference_OrgId] UNIQUE ([OrganisationID],[UserPreferenceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    UNIQUE ([OrganisationID],[UserAccountID]),
    CHECK (ISJSON(PreferenceJson)=1)
);

CREATE TABLE [Settings].[DashboardPreference] (
    [DashboardPreferenceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [RoleAssignmentID] bigint NOT NULL,
    [WidgetOrderJson] nvarchar(max) NOT NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Settings_DashboardPreference] PRIMARY KEY ([DashboardPreferenceID]),
    CONSTRAINT [UQ_Settings_DashboardPreference_OrgId] UNIQUE ([OrganisationID],[DashboardPreferenceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID],[RoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    UNIQUE ([OrganisationID],[UserAccountID],[RoleAssignmentID]),
    CHECK (ISJSON(WidgetOrderJson)=1)
);

CREATE TABLE [Settings].[Favourite] (
    [FavouriteID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [RoleAssignmentID] bigint NOT NULL,
    [ResourceType] varchar(30) NOT NULL,
    [ResourceID] bigint NOT NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Settings_Favourite] PRIMARY KEY ([FavouriteID]),
    CONSTRAINT [UQ_Settings_Favourite_OrgId] UNIQUE ([OrganisationID],[FavouriteID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID],[RoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    UNIQUE ([OrganisationID],[UserAccountID],[RoleAssignmentID],[ResourceType],[ResourceID]),
    CHECK (ResourceType IN ('Employee','Division','Team','Project','Task'))
);

CREATE TABLE [Settings].[RecentResource] (
    [RecentResourceID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [UserAccountID] bigint NOT NULL,
    [RoleAssignmentID] bigint NOT NULL,
    [ResourceType] varchar(30) NOT NULL,
    [ResourceID] bigint NOT NULL,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT [PK_Settings_RecentResource] PRIMARY KEY ([RecentResourceID]),
    CONSTRAINT [UQ_Settings_RecentResource_OrgId] UNIQUE ([OrganisationID],[RecentResourceID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    FOREIGN KEY ([OrganisationID],[UserAccountID]) REFERENCES [Identity].[UserAccount] ([OrganisationID],[UserAccountID]),
    FOREIGN KEY ([OrganisationID],[RoleAssignmentID]) REFERENCES [AccessControl].[RoleAssignment] ([OrganisationID],[RoleAssignmentID]),
    UNIQUE ([OrganisationID],[UserAccountID],[RoleAssignmentID],[ResourceType],[ResourceID]),
    CHECK (ResourceType IN ('Employee','Division','Team','Project','Task'))
);

CREATE TABLE [Settings].[FeatureFlag] (
    [FeatureFlagID] bigint IDENTITY(1,1) NOT NULL,
    [OrganisationID] bigint NOT NULL,
    [Code] varchar(80) NOT NULL,
    [IsEnabled] bit NOT NULL DEFAULT 0,
    [UpdatedAtUtc] datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    [RowVersion] rowversion NOT NULL,
    CONSTRAINT [PK_Settings_FeatureFlag] PRIMARY KEY ([FeatureFlagID]),
    CONSTRAINT [UQ_Settings_FeatureFlag_OrgId] UNIQUE ([OrganisationID],[FeatureFlagID]),
    FOREIGN KEY ([OrganisationID]) REFERENCES [Organisation].[Organisation] ([OrganisationID]),
    UNIQUE ([OrganisationID],[Code])
);
ALTER TABLE [Work].[Task] ADD FOREIGN KEY ([OrganisationID],[ParentTaskID]) REFERENCES [Work].[Task] ([OrganisationID],[TaskID]);
ALTER TABLE [Identity].[UserSession] ADD FOREIGN KEY ([OrganisationID],[ReplacedBySessionID]) REFERENCES [Identity].[UserSession] ([OrganisationID],[UserSessionID]);
CREATE UNIQUE INDEX [UX_DivisionMember_Current] ON [Organisation].[DivisionMember] ([OrganisationID],[EmployeeID],[DivisionID]) WHERE [ValidToUtc] IS NULL;
CREATE UNIQUE INDEX [UX_TeamMember_Current] ON [Organisation].[TeamMember] ([OrganisationID],[EmployeeID],[TeamID]) WHERE [ValidToUtc] IS NULL;
CREATE UNIQUE INDEX [UX_ProjectMember_Current] ON [Organisation].[ProjectMember] ([OrganisationID],[EmployeeID],[ProjectID]) WHERE [ValidToUtc] IS NULL;
CREATE UNIQUE INDEX [UX_TaskAssignment_Current] ON [Work].[TaskAssignment] ([OrganisationID],[TaskID]) WHERE [EndedAtUtc] IS NULL;
CREATE UNIQUE INDEX [UX_Employee_External] ON [Organisation].[Employee] ([OrganisationID],[ExternalSource],[ExternalEmployeeKey]) WHERE [ExternalSource] IS NOT NULL AND [ExternalEmployeeKey] IS NOT NULL;
CREATE INDEX [IX_Task_ScopePeriod] ON [Work].[Task] ([OrganisationID],[DivisionID],[AssignedAtUtc],[TaskID]) INCLUDE ([StatusID],[CurrentAssigneeEmployeeID],[DueAtUtc],[IsArchived]);
CREATE INDEX [IX_Task_Owner] ON [Work].[Task] ([OrganisationID],[CurrentAssigneeEmployeeID],[StatusID],[DueAtUtc],[TaskID]);
CREATE INDEX [IX_Task_TeamPeriod] ON [Work].[Task] ([OrganisationID],[TeamID],[AssignedAtUtc],[TaskID]) INCLUDE ([StatusID],[IsArchived]);
CREATE INDEX [IX_Task_ProjectPeriod] ON [Work].[Task] ([OrganisationID],[ProjectID],[AssignedAtUtc],[TaskID]) INCLUDE ([StatusID],[IsArchived]);
CREATE INDEX [IX_TaskStatusHistory_Time] ON [Work].[TaskStatusHistory] ([OrganisationID],[TaskID],[OccurredAtUtc] DESC,[TaskStatusHistoryID] DESC);
CREATE INDEX [IX_TaskComment_Time] ON [Work].[TaskComment] ([OrganisationID],[TaskID],[CreatedAtUtc] DESC,[TaskCommentID] DESC);
CREATE INDEX [IX_Attendance_Date] ON [Attendance].[AttendanceRecord] ([OrganisationID],[BusinessDate],[StatusCode],[EmployeeID]);
CREATE INDEX [IX_Outbox_Claim] ON [System].[OutboxMessage] ([State],[NextAttemptAtUtc],[LeaseUntilUtc],[OutboxMessageID]);
CREATE INDEX [IX_Recurrence_Due] ON [Work].[TaskRecurrence] ([IsActive],[NextRunAtUtc],[LeaseUntilUtc]);
CREATE INDEX [IX_Notification_Inbox] ON [Notification].[NotificationRecipient] ([OrganisationID],[EmployeeID],[CreatedAtUtc] DESC,[NotificationRecipientID] DESC) INCLUDE ([ReadAtUtc]);
COMMIT;
END TRY
BEGIN CATCH
IF @@TRANCOUNT > 0 ROLLBACK;
THROW;
END CATCH;
