# Data Dictionary — DirectorDashboard-Database (TaskAppDb, rev fabd638)

> **Generated directly from:** DirectorDashboard-Database/src/sql/modules/01_DirectorDashBoard/01_base_schema.sql
> **Schema:** [dbo] (34 tables; INT IDENTITY(1,1) NOT FOR REPLICATION primary keys; zero UNIQUEIDENTIFIER columns; Database-First).

## Table Summary

| Table | Columns | Active/Deletion Flags | RowVersion | Temporal |
|---|---:|---|---|---|
| [dbo].[ConfigurationDefinitions] | 17 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[ConfigurationValues] | 16 | IsActive / MarkedForDeletion | Yes | Yes (ConfigurationValuesHistory) |
| [dbo].[ClientConfigBundles] | 13 | IsActive / MarkedForDeletion | No | No |
| [dbo].[FeatureFlags] | 16 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[Divisions] | 13 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[Departments] | 13 | IsActive / MarkedForDeletion | No | No |
| [dbo].[MunicipalCorporations] | 16 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[Roles] | 13 | IsActive / MarkedForDeletion | No | No |
| [dbo].[Permissions] | 11 | IsActive / MarkedForDeletion | No | No |
| [dbo].[RolePermissions] | 10 | IsActive / MarkedForDeletion | No | No |
| [dbo].[Screens] | 8 | IsActive / — | No | No |
| [dbo].[RoleScreenPermissions] | 11 | IsActive / — | No | No |
| [dbo].[Users] | 31 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[UserCompanyAccounts] | 18 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[UserDeviceSessions] | 15 | IsActive / MarkedForDeletion | No | No |
| [dbo].[UserScopeBindings] | 14 | IsActive / MarkedForDeletion | No | No |
| [dbo].[AuthorityDelegations] | 16 | IsActive / MarkedForDeletion | No | No |
| [dbo].[SecurityAuditLogs] | 14 | IsActive / — | No | No |
| [dbo].[WorkStatuses] | 18 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkItemTypes] | 13 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkPriorities] | 15 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkSeverities] | 15 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkDependencyTypes] | 13 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkHistoryChangeTypes] | 14 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[TeamMemberRoles] | 14 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[Teams] | 17 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[TeamMembers] | 14 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[TeamRolePermissions] | 19 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[TaskSubScreens] | 15 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkProjects] | 22 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkItems] | 45 | IsActive / MarkedForDeletion | Yes | No |
| [dbo].[WorkItemDependencies] | 10 | IsActive / MarkedForDeletion | No | No |
| [dbo].[WorkItemChecklists] | 14 | IsActive / MarkedForDeletion | No | No |
| [dbo].[WorkItemHistory] | 10 | IsActive / — | No | No |

### [dbo].[ConfigurationDefinitions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| ConfigKey | NVARCHAR(100) NOT NULL | NOT NULL |
| Category | NVARCHAR(50) NOT NULL | NOT NULL |
| DataType | NVARCHAR(30) NOT NULL | NOT NULL |
| DefaultValue | NVARCHAR(MAX) NOT NULL | NOT NULL |
| ValidationRegex | NVARCHAR(300) NULL | NULL |
| Description | NVARCHAR(500) NOT NULL | NOT NULL |
| IsClientExposed | BIT NOT NULL CONSTRAINT [DF_ConfigurationDefinitions_IsClientExposed] DEFAULT (0) | NOT NULL |
| RequiresRestart | BIT NOT NULL CONSTRAINT [DF_ConfigurationDefinitions_RequiresRestart] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_ConfigurationDefinitions_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_ConfigurationDefinitions_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_ConfigurationDefinitions_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_ConfigurationDefinitions: PRIMARY KEY CLUSTERED ([Id])
- UQ_ConfigurationDefinitions_ConfigKey: UNIQUE ([ConfigKey])

### [dbo].[ConfigurationValues]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| DefinitionId | INT NOT NULL | NOT NULL |
| ScopeLevel | NVARCHAR(20) NOT NULL | NOT NULL |
| ScopeId | INT NULL | NULL |
| ConfigValue | NVARCHAR(MAX) NOT NULL | NOT NULL |
| Version | INT NOT NULL CONSTRAINT [DF_ConfigurationValues_Version] DEFAULT (1) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_ConfigurationValues_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_ConfigurationValues_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_ConfigurationValues_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedDate | DATETIME NOT NULL CONSTRAINT [DF_ConfigurationValues_UpdatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| SysStartTime | DATETIME2(0) GENERATED ALWAYS AS ROW START NOT NULL | NOT NULL |
| SysEndTime | DATETIME2(0) GENERATED ALWAYS AS ROW END NOT NULL | NOT NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_ConfigurationValues: PRIMARY KEY CLUSTERED ([Id])
- UQ_ConfigurationValues_Scope: UNIQUE ([DefinitionId], [ScopeLevel], [ScopeId])
- FK_ConfigurationValues_ConfigurationDefinitions: FOREIGN KEY ([DefinitionId]) REFERENCES [dbo].[ConfigurationDefinitions]([Id]) ON DELETE CASCADE

### [dbo].[ClientConfigBundles]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| Platform | NVARCHAR(30) NOT NULL | NOT NULL |
| BundleVersion | NVARCHAR(30) NOT NULL | NOT NULL |
| BundleHashSha256 | NVARCHAR(64) NOT NULL | NOT NULL |
| PublishedAtUtc | DATETIME2(3) NOT NULL CONSTRAINT [DF_ClientConfigBundles_PublishedAtUtc] DEFAULT (GETDATE()) | NOT NULL |
| PublishedBy | NVARCHAR(100) NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_ClientConfigBundles_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_ClientConfigBundles_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_ClientConfigBundles_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_ClientConfigBundles: PRIMARY KEY CLUSTERED ([Id])
- UQ_ClientConfigBundles_Platform: UNIQUE ([Platform])

### [dbo].[FeatureFlags]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| FlagKey | NVARCHAR(100) NOT NULL | NOT NULL |
| IsEnabled | BIT NOT NULL CONSTRAINT [DF_FeatureFlags_IsEnabled] DEFAULT (0) | NOT NULL |
| RolloutPercentage | INT NOT NULL CONSTRAINT [DF_FeatureFlags_RolloutPercentage] DEFAULT (100) | NOT NULL |
| AllowedRoleTiers | NVARCHAR(200) NULL | NULL |
| TargetDivisionIdsJson | NVARCHAR(MAX) NULL | NULL |
| Description | NVARCHAR(500) NOT NULL | NOT NULL |
| ExpirationDateUtc | DATETIME2(3) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_FeatureFlags_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_FeatureFlags_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_FeatureFlags_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedDate | DATETIME NOT NULL CONSTRAINT [DF_FeatureFlags_UpdatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_FeatureFlags: PRIMARY KEY CLUSTERED ([Id])
- UQ_FeatureFlags_FlagKey: UNIQUE ([FlagKey])
- CK_FeatureFlags_RolloutPercentage: CHECK ([RolloutPercentage] BETWEEN 0 AND 100)
- CK_FeatureFlags_TargetDivisionIdsJson: CHECK ([TargetDivisionIdsJson] IS NULL OR ISJSON([TargetDivisionIdsJson]) = 1)

### [dbo].[Divisions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| Name | NVARCHAR(100) NOT NULL | NOT NULL |
| Code | NVARCHAR(10) NOT NULL | NOT NULL |
| HeadquartersCity | NVARCHAR(100) NOT NULL | NOT NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_Divisions_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Divisions_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Divisions_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Divisions_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| CreatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| UpdatedBy | INT NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_Divisions: PRIMARY KEY CLUSTERED ([Id])
- UQ_Divisions_Code: UNIQUE ([Code])
- UQ_Divisions_Name: UNIQUE ([Name])

### [dbo].[Departments]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| Code | NVARCHAR(30) NOT NULL | NOT NULL |
| Name | NVARCHAR(100) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NULL | NULL |
| StandardStaffRatio | DECIMAL(5, 2) NOT NULL CONSTRAINT [DF_Departments_StandardStaffRatio] DEFAULT (0.20) | NOT NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_Departments_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Departments_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Departments_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Departments_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_Departments: PRIMARY KEY CLUSTERED ([Id])
- UQ_Departments_Code: UNIQUE ([Code])

### [dbo].[MunicipalCorporations]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| DivisionId | INT NOT NULL | NOT NULL |
| CorporationName | NVARCHAR(150) NOT NULL | NOT NULL |
| ShortCode | NVARCHAR(20) NOT NULL | NOT NULL |
| District | NVARCHAR(100) NOT NULL | NOT NULL |
| HeadOfficeAddress | NVARCHAR(300) NULL | NULL |
| GstNumber | NVARCHAR(20) NULL | NULL |
| PanNumber | NVARCHAR(15) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_MunicipalCorporations_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_MunicipalCorporations_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_MunicipalCorporations_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_MunicipalCorporations: PRIMARY KEY CLUSTERED ([Id])
- UQ_MunicipalCorporations_ShortCode: UNIQUE ([ShortCode])
- FK_MunicipalCorporations_Divisions: FOREIGN KEY ([DivisionId]) REFERENCES [dbo].[Divisions]([Id])

### [dbo].[Roles]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| RoleTier | INT NOT NULL | NOT NULL |
| RoleCode | NVARCHAR(50) NOT NULL | NOT NULL |
| RoleName | NVARCHAR(100) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NOT NULL | NOT NULL |
| IsSystemRole | BIT NOT NULL CONSTRAINT [DF_Roles_IsSystemRole] DEFAULT (1) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Roles_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Roles_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Roles_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_Roles: PRIMARY KEY CLUSTERED ([Id])
- UQ_Roles_RoleCode: UNIQUE ([RoleCode])

### [dbo].[Permissions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| PermissionCode | NVARCHAR(100) NOT NULL | NOT NULL |
| Module | NVARCHAR(50) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Permissions_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Permissions_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Permissions_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_Permissions: PRIMARY KEY CLUSTERED ([Id])
- UQ_Permissions_PermissionCode: UNIQUE ([PermissionCode])

### [dbo].[RolePermissions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| RoleId | INT NOT NULL | NOT NULL |
| PermissionId | INT NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_RolePermissions_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_RolePermissions_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_RolePermissions_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_RolePermissions: PRIMARY KEY CLUSTERED ([Id])
- UQ_RolePermissions_Role_Permission: UNIQUE ([RoleId], [PermissionId])
- FK_RolePermissions_Roles: FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Roles]([Id]) ON DELETE CASCADE
- FK_RolePermissions_Permissions: FOREIGN KEY ([PermissionId]) REFERENCES [dbo].[Permissions]([Id]) ON DELETE CASCADE

### [dbo].[Screens]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| ScreenCode | NVARCHAR(50) NOT NULL | NOT NULL |
| ScreenName | NVARCHAR(100) NOT NULL | NOT NULL |
| Module | NVARCHAR(50) NOT NULL | NOT NULL |
| RoutePath | NVARCHAR(150) NOT NULL | NOT NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_Screens_DisplayOrder] DEFAULT (1) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Screens_IsActive] DEFAULT (1) | NOT NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Screens_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |

**Constraints:**
- PK_Screens: PRIMARY KEY CLUSTERED ([Id])
- UQ_Screens_ScreenCode: UNIQUE ([ScreenCode])

### [dbo].[RoleScreenPermissions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| RoleId | INT NOT NULL | NOT NULL |
| ScreenId | INT NOT NULL | NOT NULL |
| CanView | BIT NOT NULL CONSTRAINT [DF_RSP_CanView] DEFAULT (0) | NOT NULL |
| CanCreate | BIT NOT NULL CONSTRAINT [DF_RSP_CanCreate] DEFAULT (0) | NOT NULL |
| CanEdit | BIT NOT NULL CONSTRAINT [DF_RSP_CanEdit] DEFAULT (0) | NOT NULL |
| CanDelete | BIT NOT NULL CONSTRAINT [DF_RSP_CanDelete] DEFAULT (0) | NOT NULL |
| CanExport | BIT NOT NULL CONSTRAINT [DF_RSP_CanExport] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_RSP_IsActive] DEFAULT (1) | NOT NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_RSP_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_RoleScreenPermissions: PRIMARY KEY CLUSTERED ([Id])
- FK_RSP_Roles: FOREIGN KEY ([RoleId]) REFERENCES [dbo].[Roles]([Id]) ON DELETE CASCADE
- FK_RSP_Screens: FOREIGN KEY ([ScreenId]) REFERENCES [dbo].[Screens]([Id]) ON DELETE CASCADE
- UQ_RSP_Role_Screen: UNIQUE ([RoleId], [ScreenId])

### [dbo].[Users]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| EmployeeCode | NVARCHAR(50) NOT NULL | NOT NULL |
| FullName | NVARCHAR(150) NOT NULL | NOT NULL |
| Email | NVARCHAR(150) NULL | NULL |
| PhoneNumber | NVARCHAR(20) NOT NULL | NOT NULL |
| PasswordHash | NVARCHAR(MAX) NULL | NULL |
| PrimaryRoleId | INT NOT NULL | NOT NULL |
| WorkMode | NVARCHAR(30) NOT NULL CONSTRAINT [DF_Users_WorkMode] DEFAULT ('FIELD_SITE') | NOT NULL |
| HomeDivisionId | INT NOT NULL | NOT NULL |
| AdministrativeManagerId | INT NULL | NULL |
| OperationalSiteManagerId | INT NULL | NULL |
| DeviceUuid | NVARCHAR(100) NULL | NULL |
| DeviceModel | NVARCHAR(100) NULL | NULL |
| IsBiometricLoginEnabled | BIT NOT NULL CONSTRAINT [DF_Users_IsBiometricLoginEnabled] DEFAULT (0) | NOT NULL |
| SourceSystem | NVARCHAR(20) NOT NULL CONSTRAINT [DF_Users_SourceSystem] DEFAULT ('LOCAL') | NOT NULL |
| ExternalUserId | NVARCHAR(50) NULL | NULL |
| ExternalCompany | NVARCHAR(20) NULL | NULL |
| CurrentDepartmentName | NVARCHAR(150) NULL | NULL |
| CurrentProjectName | NVARCHAR(200) NULL | NULL |
| LastSyncedAtUtc | DATETIME2(3) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Users_IsActive] DEFAULT (1) | NOT NULL |
| IsSuspended | BIT NOT NULL CONSTRAINT [DF_Users_IsSuspended] DEFAULT (0) | NOT NULL |
| SuspensionReason | NVARCHAR(300) NULL | NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Users_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Users_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| LastLoginAtUtc | DATETIME2(3) NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_Users: PRIMARY KEY CLUSTERED ([Id])
- UQ_Users_EmployeeCode: UNIQUE ([EmployeeCode])
- FK_Users_Roles: FOREIGN KEY ([PrimaryRoleId]) REFERENCES [dbo].[Roles]([Id])
- FK_Users_Divisions: FOREIGN KEY ([HomeDivisionId]) REFERENCES [dbo].[Divisions]([Id])
- FK_Users_AdminManager: FOREIGN KEY ([AdministrativeManagerId]) REFERENCES [dbo].[Users]([Id])
- FK_Users_SiteManager: FOREIGN KEY ([OperationalSiteManagerId]) REFERENCES [dbo].[Users]([Id])

### [dbo].[UserCompanyAccounts]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| UserId | INT NOT NULL | NOT NULL |
| CompanyCode | NVARCHAR(10) NOT NULL | NOT NULL |
| ExternalEmpCode | NVARCHAR(50) NOT NULL | NOT NULL |
| Designation | NVARCHAR(100) NULL | NULL |
| Department | NVARCHAR(100) NULL | NULL |
| LeftDate | DATETIME NULL | NULL |
| ExternalUserTypeId | INT NULL | NULL |
| ExternalRoleName | NVARCHAR(50) NULL | NULL |
| LastSyncedAtUtc | DATETIME2(3) NOT NULL CONSTRAINT [DF_UserCompanyAccounts_LastSyncedAtUtc] DEFAULT (GETDATE()) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_UserCompanyAccounts_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_UserCompanyAccounts_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_UserCompanyAccounts_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_UserCompanyAccounts: PRIMARY KEY CLUSTERED ([Id])
- FK_UserCompanyAccounts_Users: FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users]([Id]) ON DELETE CASCADE
- UQ_UserCompanyAccounts_User_Company: UNIQUE ([UserId], [CompanyCode])

### [dbo].[UserDeviceSessions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| UserId | INT NOT NULL | NOT NULL |
| RefreshTokenHash | NVARCHAR(256) NOT NULL | NOT NULL |
| DeviceUuid | NVARCHAR(100) NOT NULL | NOT NULL |
| AppVersion | NVARCHAR(30) NOT NULL | NOT NULL |
| IpAddress | NVARCHAR(45) NOT NULL | NOT NULL |
| ExpiresAtUtc | DATETIME2(3) NOT NULL | NOT NULL |
| IsRevoked | BIT NOT NULL CONSTRAINT [DF_UserDeviceSessions_IsRevoked] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_UserDeviceSessions_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_UserDeviceSessions_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_UserDeviceSessions_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_UserDeviceSessions: PRIMARY KEY CLUSTERED ([Id])
- FK_UserDeviceSessions_Users: FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users]([Id]) ON DELETE CASCADE

### [dbo].[UserScopeBindings]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| UserId | INT NOT NULL | NOT NULL |
| ScopeType | NVARCHAR(30) NOT NULL | NOT NULL |
| ScopeEntityId | INT NOT NULL | NOT NULL |
| CanWrite | BIT NOT NULL CONSTRAINT [DF_UserScopeBindings_CanWrite] DEFAULT (0) | NOT NULL |
| CanApprove | BIT NOT NULL CONSTRAINT [DF_UserScopeBindings_CanApprove] DEFAULT (0) | NOT NULL |
| AssignedAtUtc | DATETIME2(3) NOT NULL CONSTRAINT [DF_UserScopeBindings_AssignedAtUtc] DEFAULT (GETDATE()) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_UserScopeBindings_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_UserScopeBindings_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_UserScopeBindings_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_UserScopeBindings: PRIMARY KEY CLUSTERED ([Id])
- UQ_UserScopeBindings_Scope: UNIQUE ([UserId], [ScopeType], [ScopeEntityId])
- FK_UserScopeBindings_Users: FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users]([Id]) ON DELETE CASCADE

### [dbo].[AuthorityDelegations]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| DelegatorUserId | INT NOT NULL | NOT NULL |
| DelegateeUserId | INT NOT NULL | NOT NULL |
| EffectiveFromUtc | DATETIME2(3) NOT NULL | NOT NULL |
| EffectiveUntilUtc | DATETIME2(3) NOT NULL | NOT NULL |
| HandoverReason | NVARCHAR(300) NOT NULL | NOT NULL |
| IsRevoked | BIT NOT NULL CONSTRAINT [DF_AuthorityDelegations_IsRevoked] DEFAULT (0) | NOT NULL |
| RevokedAtUtc | DATETIME2(3) NULL | NULL |
| ApprovedByDirectorId | INT NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_AuthorityDelegations_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_AuthorityDelegations_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_AuthorityDelegations_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_AuthorityDelegations: PRIMARY KEY CLUSTERED ([Id])
- FK_AuthorityDelegations_Delegator: FOREIGN KEY ([DelegatorUserId]) REFERENCES [dbo].[Users]([Id])
- FK_AuthorityDelegations_Delegatee: FOREIGN KEY ([DelegateeUserId]) REFERENCES [dbo].[Users]([Id])
- FK_AuthorityDelegations_ApprovedByDirector: FOREIGN KEY ([ApprovedByDirectorId]) REFERENCES [dbo].[Users]([Id])
- CK_AuthorityDelegations_Window: CHECK ([EffectiveUntilUtc] > [EffectiveFromUtc])

### [dbo].[SecurityAuditLogs]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| UserId | INT NULL | NULL |
| ActionType | NVARCHAR(100) NOT NULL | NOT NULL |
| ResourceTarget | NVARCHAR(100) NOT NULL | NOT NULL |
| IpAddress | NVARCHAR(45) NOT NULL | NOT NULL |
| UserAgent | NVARCHAR(300) NULL | NULL |
| GeoCoordinates | NVARCHAR(50) NULL | NULL |
| PayloadSummary | NVARCHAR(MAX) NULL | NULL |
| TimestampUtc | DATETIME2(3) NOT NULL CONSTRAINT [DF_SecurityAuditLogs_TimestampUtc] DEFAULT (GETDATE()) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_SecurityAuditLogs_IsActive] DEFAULT (1) | NOT NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_SecurityAuditLogs_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_SecurityAuditLogs: PRIMARY KEY CLUSTERED ([Id])
- FK_SecurityAuditLogs_Users: FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users]([Id]) ON DELETE SET NULL

### [dbo].[WorkStatuses]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| StatusCode | NVARCHAR(50) NOT NULL | NOT NULL |
| StatusName | NVARCHAR(100) NOT NULL | NOT NULL |
| ScopeType | NVARCHAR(30) NOT NULL CONSTRAINT [DF_WorkStatuses_ScopeType] DEFAULT ('WORK_ITEM') | NOT NULL |
| Category | NVARCHAR(30) NOT NULL | NOT NULL |
| ColorHex | NVARCHAR(10) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkStatuses_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsInitialState | BIT NOT NULL CONSTRAINT [DF_WorkStatuses_IsInitialState] DEFAULT (0) | NOT NULL |
| IsClosedState | BIT NOT NULL CONSTRAINT [DF_WorkStatuses_IsClosedState] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkStatuses_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkStatuses_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| Description | NVARCHAR(300) NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkStatuses_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkStatuses: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkStatuses_Code_Scope: UNIQUE ([StatusCode], [ScopeType])
- CK_WorkStatuses_Scope: CHECK ([ScopeType] IN ('WORK_ITEM', 'PROJECT'))
- CK_WorkStatuses_Category: CHECK ([Category] IN ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED'))

### [dbo].[WorkItemTypes]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| TypeCode | NVARCHAR(30) NOT NULL | NOT NULL |
| TypeName | NVARCHAR(100) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkItemTypes_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkItemTypes_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkItemTypes_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkItemTypes_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkItemTypes: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkItemTypes_TypeCode: UNIQUE ([TypeCode])
- CK_WorkItemTypes_TypeCode: CHECK ([TypeCode] IN ('TASK', 'SUBTASK', 'BUG', 'FIELD_ACTIVITY'))

### [dbo].[WorkPriorities]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| PriorityCode | NVARCHAR(20) NOT NULL | NOT NULL |
| PriorityName | NVARCHAR(50) NOT NULL | NOT NULL |
| PriorityLevel | INT NOT NULL CONSTRAINT [DF_WorkPriorities_PriorityLevel] DEFAULT (1) | NOT NULL |
| ColorHex | NVARCHAR(10) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkPriorities_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkPriorities_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkPriorities_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| Description | NVARCHAR(300) NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkPriorities_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkPriorities: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkPriorities_PriorityCode: UNIQUE ([PriorityCode])

### [dbo].[WorkSeverities]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| SeverityCode | NVARCHAR(20) NOT NULL | NOT NULL |
| SeverityName | NVARCHAR(50) NOT NULL | NOT NULL |
| SeverityLevel | INT NOT NULL CONSTRAINT [DF_WorkSeverities_SeverityLevel] DEFAULT (1) | NOT NULL |
| ColorHex | NVARCHAR(10) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkSeverities_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkSeverities_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkSeverities_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| Description | NVARCHAR(300) NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkSeverities_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkSeverities: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkSeverities_SeverityCode: UNIQUE ([SeverityCode])

### [dbo].[WorkDependencyTypes]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| TypeCode | NVARCHAR(30) NOT NULL | NOT NULL |
| TypeName | NVARCHAR(100) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkDependencyTypes_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkDependencyTypes_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkDependencyTypes_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkDependencyTypes_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkDependencyTypes: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkDependencyTypes_TypeCode: UNIQUE ([TypeCode])

### [dbo].[WorkHistoryChangeTypes]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| ChangeTypeCode | NVARCHAR(40) NOT NULL | NOT NULL |
| ChangeTypeName | NVARCHAR(100) NOT NULL | NOT NULL |
| Category | NVARCHAR(50) NULL | NULL |
| Description | NVARCHAR(300) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkHistoryChangeTypes_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkHistoryChangeTypes_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkHistoryChangeTypes_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkHistoryChangeTypes_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkHistoryChangeTypes: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkHistoryChangeTypes_ChangeTypeCode: UNIQUE ([ChangeTypeCode])

### [dbo].[TeamMemberRoles]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| RoleCode | NVARCHAR(30) NOT NULL | NOT NULL |
| RoleName | NVARCHAR(100) NOT NULL | NOT NULL |
| Description | NVARCHAR(300) NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_TeamMemberRoles_DisplayOrder] DEFAULT (0) | NOT NULL |
| ColorHex | NVARCHAR(10) NOT NULL CONSTRAINT [DF_TeamMemberRoles_ColorHex] DEFAULT ('#94A3B8') | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_TeamMemberRoles_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_TeamMemberRoles_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_TeamMemberRoles_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_TeamMemberRoles: PRIMARY KEY CLUSTERED ([Id])
- UQ_TeamMemberRoles_RoleCode: UNIQUE ([RoleCode])

### [dbo].[Teams]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| TeamCode | NVARCHAR(50) NOT NULL | NOT NULL |
| TeamName | NVARCHAR(150) NOT NULL | NOT NULL |
| DivisionId | INT NOT NULL | NOT NULL |
| MunicipalCorporationId | INT NULL | NULL |
| DepartmentId | INT NULL | NULL |
| ManagerUserId | INT NOT NULL | NOT NULL |
| LeadUserId | INT NOT NULL | NOT NULL |
| Description | NVARCHAR(500) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_Teams_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_Teams_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_Teams_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_Teams: PRIMARY KEY CLUSTERED ([Id])
- UQ_Teams_TeamCode: UNIQUE ([TeamCode])
- FK_Teams_Divisions: FOREIGN KEY ([DivisionId]) REFERENCES [dbo].[Divisions]([Id])
- FK_Teams_MunicipalCorporations: FOREIGN KEY ([MunicipalCorporationId]) REFERENCES [dbo].[MunicipalCorporations]([Id])
- FK_Teams_Departments: FOREIGN KEY ([DepartmentId]) REFERENCES [dbo].[Departments]([Id])
- FK_Teams_ManagerUser: FOREIGN KEY ([ManagerUserId]) REFERENCES [dbo].[Users]([Id])
- FK_Teams_LeadUser: FOREIGN KEY ([LeadUserId]) REFERENCES [dbo].[Users]([Id])

### [dbo].[TeamMembers]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| TeamId | INT NOT NULL | NOT NULL |
| UserId | INT NOT NULL | NOT NULL |
| MemberRoleId | INT NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_TeamMembers_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_TeamMembers_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| JoinedDate | DATE NOT NULL CONSTRAINT [DF_TeamMembers_JoinedDate] DEFAULT (CONVERT(DATE, GETDATE())) | NOT NULL |
| LeftDate | DATE NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_TeamMembers_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_TeamMembers: PRIMARY KEY CLUSTERED ([Id])
- UQ_TeamMembers_Team_User_Role: UNIQUE ([TeamId], [UserId], [MemberRoleId])
- FK_TeamMembers_Teams: FOREIGN KEY ([TeamId]) REFERENCES [dbo].[Teams]([Id]) ON DELETE CASCADE
- FK_TeamMembers_Users: FOREIGN KEY ([UserId]) REFERENCES [dbo].[Users]([Id])
- FK_TeamMembers_TeamMemberRoles: FOREIGN KEY ([MemberRoleId]) REFERENCES [dbo].[TeamMemberRoles]([Id])

### [dbo].[TeamRolePermissions]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| TeamMemberRoleId | INT NOT NULL | NOT NULL |
| SubScreenCode | NVARCHAR(50) NOT NULL | NOT NULL |
| SubScreenName | NVARCHAR(100) NOT NULL | NOT NULL |
| CanView | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanView] DEFAULT (0) | NOT NULL |
| CanCreate | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanCreate] DEFAULT (0) | NOT NULL |
| CanEdit | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanEdit] DEFAULT (0) | NOT NULL |
| CanDelete | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanDelete] DEFAULT (0) | NOT NULL |
| CanAssign | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanAssign] DEFAULT (0) | NOT NULL |
| CanVerify | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanVerify] DEFAULT (0) | NOT NULL |
| CanClose | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_CanClose] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_TeamRolePerms_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_TeamRolePerms_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_TeamRolePermissions: PRIMARY KEY CLUSTERED ([Id])
- UQ_TeamRolePermissions_Role_Screen: UNIQUE ([TeamMemberRoleId], [SubScreenCode])
- FK_TeamRolePermissions_TeamMemberRoles: FOREIGN KEY ([TeamMemberRoleId]) REFERENCES [dbo].[TeamMemberRoles]([Id]) ON DELETE CASCADE

### [dbo].[TaskSubScreens]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| SubScreenCode | NVARCHAR(50) NOT NULL | NOT NULL |
| SubScreenName | NVARCHAR(100) NOT NULL | NOT NULL |
| Module | NVARCHAR(50) NOT NULL | NOT NULL |
| RoutePath | NVARCHAR(150) NOT NULL | NOT NULL |
| SupportedActions | NVARCHAR(200) NOT NULL | NOT NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_TaskSubScreens_DisplayOrder] DEFAULT (1) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_TaskSubScreens_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_TaskSubScreens_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_TaskSubScreens_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| CreatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| UpdatedBy | INT NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_TaskSubScreens: PRIMARY KEY CLUSTERED ([Id])
- UQ_TaskSubScreens_SubScreenCode: UNIQUE ([SubScreenCode])

### [dbo].[WorkProjects]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| ProjectKey | NVARCHAR(20) NOT NULL | NOT NULL |
| ProjectName | NVARCHAR(150) NOT NULL | NOT NULL |
| Description | NVARCHAR(MAX) NULL | NULL |
| DivisionId | INT NOT NULL | NOT NULL |
| MunicipalCorporationId | INT NULL | NULL |
| DepartmentId | INT NULL | NULL |
| ProjectManagerUserId | INT NULL | NULL |
| LeadCoordinatorUserId | INT NULL | NULL |
| Methodology | NVARCHAR(30) NOT NULL CONSTRAINT [DF_WorkProjects_Methodology] DEFAULT ('TASK_MANAGEMENT') | NOT NULL |
| StartDate | DATE NULL | NULL |
| TargetEndDate | DATE NULL | NULL |
| ActualEndDate | DATE NULL | NULL |
| StatusId | INT NOT NULL | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkProjects_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkProjects_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkProjects_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkProjects: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkProjects_ProjectKey: UNIQUE ([ProjectKey])
- FK_WorkProjects_Divisions: FOREIGN KEY ([DivisionId]) REFERENCES [dbo].[Divisions]([Id])
- FK_WorkProjects_MunicipalCorporations: FOREIGN KEY ([MunicipalCorporationId]) REFERENCES [dbo].[MunicipalCorporations]([Id])
- FK_WorkProjects_Departments: FOREIGN KEY ([DepartmentId]) REFERENCES [dbo].[Departments]([Id])
- FK_WorkProjects_ProjectManager: FOREIGN KEY ([ProjectManagerUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkProjects_LeadCoordinator: FOREIGN KEY ([LeadCoordinatorUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkProjects_WorkStatuses: FOREIGN KEY ([StatusId]) REFERENCES [dbo].[WorkStatuses]([Id])
- CK_WorkProjects_Methodology: CHECK ([Methodology] = 'TASK_MANAGEMENT')
- CK_WorkProjects_Dates: CHECK ([TargetEndDate] IS NULL OR [StartDate] IS NULL OR [TargetEndDate] >= [StartDate])

### [dbo].[WorkItems]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| ProjectId | INT NOT NULL | NOT NULL |
| ParentWorkItemId | INT NULL | NULL |
| ItemKey | NVARCHAR(40) NOT NULL | NOT NULL |
| ItemTypeId | INT NOT NULL | NOT NULL |
| Title | NVARCHAR(250) NOT NULL | NOT NULL |
| Description | NVARCHAR(MAX) NULL | NULL |
| AcceptanceCriteria | NVARCHAR(MAX) NULL | NULL |
| StatusId | INT NOT NULL | NOT NULL |
| PriorityId | INT NOT NULL | NOT NULL |
| SeverityId | INT NULL | NULL |
| EstimatedHours | DECIMAL(7, 2) NULL | NULL |
| ActualHours | DECIMAL(7, 2) NULL | NULL |
| TargetQuantity | DECIMAL(12, 2) NULL | NULL |
| CompletedQuantity | DECIMAL(12, 2) NULL | NULL |
| TeamId | INT NULL | NULL |
| ManagerUserId | INT NULL | NULL |
| LeadUserId | INT NULL | NULL |
| AssigneeUserId | INT NULL | NULL |
| TesterUserId | INT NULL | NULL |
| ReporterUserId | INT NOT NULL | NOT NULL |
| IsLeadOwnTask | BIT NOT NULL CONSTRAINT [DF_WorkItems_IsLeadOwnTask] DEFAULT (0) | NOT NULL |
| ReopenCount | INT NOT NULL CONSTRAINT [DF_WorkItems_ReopenCount] DEFAULT (0) | NOT NULL |
| LeadReviewCount | INT NOT NULL CONSTRAINT [DF_WorkItems_LeadReviewCount] DEFAULT (0) | NOT NULL |
| TestingCycleCount | INT NOT NULL CONSTRAINT [DF_WorkItems_TestingCycleCount] DEFAULT (0) | NOT NULL |
| StartDate | DATE NULL | NULL |
| DueDate | DATE NOT NULL CONSTRAINT [DF_WorkItems_DueDate] DEFAULT (DATEADD(DAY, 7, CONVERT(DATE, GETDATE()))) | NOT NULL |
| SubmittedToLeadDate | DATETIME NULL | NULL |
| ForwardedToTesterDate | DATETIME NULL | NULL |
| LastReopenedDate | DATETIME NULL | NULL |
| LastReopenedByUserId | INT NULL | NULL |
| ReopenReason | NVARCHAR(500) NULL | NULL |
| CompletedDate | DATETIME NULL | NULL |
| IsBlocked | BIT NOT NULL CONSTRAINT [DF_WorkItems_IsBlocked] DEFAULT (0) | NOT NULL |
| BlockedReason | NVARCHAR(500) NULL | NULL |
| Tags | NVARCHAR(500) NULL | NULL |
| MetadataJson | NVARCHAR(MAX) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkItems_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkItems_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkItems_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |
| RowVersion | ROWVERSION NOT NULL | NOT NULL |

**Constraints:**
- PK_WorkItems: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkItems_ProjectKey: UNIQUE ([ProjectId], [ItemKey])
- UQ_WorkItems_Id_Project: UNIQUE ([Id], [ProjectId])
- FK_WorkItems_WorkProjects: FOREIGN KEY ([ProjectId]) REFERENCES [dbo].[WorkProjects]([Id])
- FK_WorkItems_ParentWorkItems: FOREIGN KEY ([ParentWorkItemId], [ProjectId]) REFERENCES [dbo].[WorkItems]([Id], [ProjectId])
- FK_WorkItems_WorkItemTypes: FOREIGN KEY ([ItemTypeId]) REFERENCES [dbo].[WorkItemTypes]([Id])
- FK_WorkItems_WorkPriorities: FOREIGN KEY ([PriorityId]) REFERENCES [dbo].[WorkPriorities]([Id])
- FK_WorkItems_WorkSeverities: FOREIGN KEY ([SeverityId]) REFERENCES [dbo].[WorkSeverities]([Id])
- FK_WorkItems_Teams: FOREIGN KEY ([TeamId]) REFERENCES [dbo].[Teams]([Id])
- FK_WorkItems_ManagerUser: FOREIGN KEY ([ManagerUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_LeadUser: FOREIGN KEY ([LeadUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_AssigneeUser: FOREIGN KEY ([AssigneeUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_TesterUser: FOREIGN KEY ([TesterUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_ReporterUser: FOREIGN KEY ([ReporterUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_LastReopenedByUser: FOREIGN KEY ([LastReopenedByUserId]) REFERENCES [dbo].[Users]([Id])
- FK_WorkItems_WorkStatuses: FOREIGN KEY ([StatusId]) REFERENCES [dbo].[WorkStatuses]([Id])
- CK_WorkItems_NotOwnParent: CHECK ([ParentWorkItemId] IS NULL OR [ParentWorkItemId] <> [Id])
- CK_WorkItems_Hours: CHECK (([EstimatedHours] IS NULL OR [EstimatedHours] >= 0) AND ([ActualHours] IS NULL OR [ActualHours] >= 0))
- CK_WorkItems_Quantities: CHECK (([TargetQuantity] IS NULL OR [TargetQuantity] >= 0) AND ([CompletedQuantity] IS NULL OR [CompletedQuantity] >= 0))
- CK_WorkItems_Dates: CHECK ([StartDate] IS NULL OR [DueDate] >= [StartDate])
- CK_WorkItems_Metrics: CHECK ([ReopenCount] >= 0 AND [LeadReviewCount] >= 0 AND [TestingCycleCount] >= 0)
- CK_WorkItems_MetadataJson: CHECK ([MetadataJson] IS NULL OR ISJSON([MetadataJson]) = 1)

### [dbo].[WorkItemDependencies]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| PredecessorItemId | INT NOT NULL | NOT NULL |
| SuccessorItemId | INT NOT NULL | NOT NULL |
| DependencyTypeId | INT NOT NULL | NOT NULL |
| Notes | NVARCHAR(500) NULL | NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkItemDependencies_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkItemDependencies_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkItemDependencies_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |

**Constraints:**
- PK_WorkItemDependencies: PRIMARY KEY CLUSTERED ([Id])
- UQ_WorkItemDependencies_Pair: UNIQUE ([PredecessorItemId], [SuccessorItemId], [DependencyTypeId])
- FK_WorkItemDependencies_Predecessor: FOREIGN KEY ([PredecessorItemId]) REFERENCES [dbo].[WorkItems]([Id])
- FK_WorkItemDependencies_Successor: FOREIGN KEY ([SuccessorItemId]) REFERENCES [dbo].[WorkItems]([Id])
- FK_WorkItemDependencies_WorkDependencyTypes: FOREIGN KEY ([DependencyTypeId]) REFERENCES [dbo].[WorkDependencyTypes]([Id])
- CK_WorkItemDependencies_NoSelf: CHECK ([PredecessorItemId] <> [SuccessorItemId])

### [dbo].[WorkItemChecklists]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| WorkItemId | INT NOT NULL | NOT NULL |
| Title | NVARCHAR(300) NOT NULL | NOT NULL |
| IsCompleted | BIT NOT NULL CONSTRAINT [DF_WorkItemChecklists_IsCompleted] DEFAULT (0) | NOT NULL |
| CompletedByUserId | INT NULL | NULL |
| CompletedDate | DATETIME NULL | NULL |
| DisplayOrder | INT NOT NULL CONSTRAINT [DF_WorkItemChecklists_DisplayOrder] DEFAULT (0) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkItemChecklists_IsActive] DEFAULT (1) | NOT NULL |
| MarkedForDeletion | BIT NOT NULL CONSTRAINT [DF_WorkItemChecklists_MarkedForDeletion] DEFAULT (0) | NOT NULL |
| MarkedForDeletionDate | DATETIME NULL | NULL |
| CreatedBy | INT NULL | NULL |
| CreatedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkItemChecklists_CreatedDate] DEFAULT (GETDATE()) | NOT NULL |
| UpdatedBy | INT NULL | NULL |
| UpdatedDate | DATETIME NULL | NULL |

**Constraints:**
- PK_WorkItemChecklists: PRIMARY KEY CLUSTERED ([Id])
- FK_WorkItemChecklists_WorkItems: FOREIGN KEY ([WorkItemId]) REFERENCES [dbo].[WorkItems]([Id]) ON DELETE CASCADE
- FK_WorkItemChecklists_Users: FOREIGN KEY ([CompletedByUserId]) REFERENCES [dbo].[Users]([Id])

### [dbo].[WorkItemHistory]

| Column | Definition | Nullability |
|---|---|---|
| Id | INT IDENTITY(1,1) NOT FOR REPLICATION NOT NULL | NOT NULL |
| WorkItemId | INT NOT NULL | NOT NULL |
| ChangedByUserId | INT NULL | NULL |
| ChangeTypeId | INT NOT NULL | NOT NULL |
| FieldName | NVARCHAR(100) NULL | NULL |
| OldValue | NVARCHAR(MAX) NULL | NULL |
| NewValue | NVARCHAR(MAX) NULL | NULL |
| ChangeNote | NVARCHAR(2000) NULL | NULL |
| ChangedDate | DATETIME NOT NULL CONSTRAINT [DF_WorkItemHistory_ChangedDate] DEFAULT (GETDATE()) | NOT NULL |
| IsActive | BIT NOT NULL CONSTRAINT [DF_WorkItemHistory_IsActive] DEFAULT (1) | NOT NULL |

**Constraints:**
- PK_WorkItemHistory: PRIMARY KEY CLUSTERED ([Id])
- FK_WorkItemHistory_WorkItems: FOREIGN KEY ([WorkItemId]) REFERENCES [dbo].[WorkItems]([Id])
- FK_WorkItemHistory_Users: FOREIGN KEY ([ChangedByUserId]) REFERENCES [dbo].[Users]([Id]) ON DELETE SET NULL
- FK_WorkItemHistory_WorkHistoryChangeTypes: FOREIGN KEY ([ChangeTypeId]) REFERENCES [dbo].[WorkHistoryChangeTypes]([Id])

## Nonclustered Indexes (24)

| Index | Table | Definition |
|---|---|---|
| IX_TeamRolePermissions_Role_Screen | [dbo].[TeamRolePermissions] | ([TeamMemberRoleId], [SubScreenCode], [IsActive]) INCLUDE ([CanView], [CanCreate], [CanEdit], [CanDelete], [CanAssign], [CanVerify], [CanClose]) |
| IX_ClientConfigBundles_Platform | [dbo].[ClientConfigBundles] | ([Platform]) INCLUDE ([BundleHashSha256], [PublishedAtUtc]) |
| IX_Divisions_Dashboard | [dbo].[Divisions] | ([IsActive], [MarkedForDeletion]) INCLUDE ([Id], [Name], [Code], [DisplayOrder]) |
| IX_UserDeviceSessions_Token_Active | [dbo].[UserDeviceSessions] | ([RefreshTokenHash], [IsRevoked], [ExpiresAtUtc]) INCLUDE ([UserId], [DeviceUuid]) |
| IX_WorkStatuses_ScopeOrder | [dbo].[WorkStatuses] | ([ScopeType], [IsActive], [DisplayOrder]) INCLUDE ([StatusCode], [StatusName], [Category], [ColorHex], [IsClosedState]) |
| IX_WorkItemTypes_Order | [dbo].[WorkItemTypes] | ([IsActive], [DisplayOrder]) INCLUDE ([TypeCode], [TypeName]) |
| IX_WorkPriorities_Level | [dbo].[WorkPriorities] | ([IsActive], [PriorityLevel]) INCLUDE ([PriorityCode], [PriorityName], [ColorHex]) |
| IX_WorkSeverities_Level | [dbo].[WorkSeverities] | ([IsActive], [SeverityLevel]) INCLUDE ([SeverityCode], [SeverityName], [ColorHex]) |
| IX_WorkDependencyTypes_Order | [dbo].[WorkDependencyTypes] | ([IsActive], [DisplayOrder]) INCLUDE ([TypeCode], [TypeName]) |
| IX_WorkHistoryChangeTypes_Order | [dbo].[WorkHistoryChangeTypes] | ([IsActive], [DisplayOrder]) INCLUDE ([ChangeTypeCode], [ChangeTypeName], [Category]) |
| IX_WorkProjects_DivisionCorporation | [dbo].[WorkProjects] | ([DivisionId], [MunicipalCorporationId], [StatusId]) INCLUDE ([ProjectKey], [ProjectName], [Methodology], [IsActive]) |
| IX_WorkItems_ProjectStatus | [dbo].[WorkItems] | ([ProjectId], [StatusId]) INCLUDE ([ItemKey], [Title], [ItemTypeId], [PriorityId], [AssigneeUserId], [IsBlocked]) |
| IX_WorkItems_AssigneeStatus | [dbo].[WorkItems] | ([AssigneeUserId], [StatusId]) INCLUDE ([ProjectId], [ItemKey], [Title], [PriorityId], [DueDate], [IsBlocked]) |
| IX_WorkItems_DueDateStatus | [dbo].[WorkItems] | ([DueDate], [StatusId]) INCLUDE ([ProjectId], [ItemKey], [Title], [ItemTypeId], [PriorityId], [AssigneeUserId], [LeadUserId], [CompletedDate]) |
| IX_WorkItemDependencies_Successor | [dbo].[WorkItemDependencies] | ([SuccessorItemId], [DependencyTypeId]) |
| IX_WorkItemChecklists_WorkItem | [dbo].[WorkItemChecklists] | ([WorkItemId], [DisplayOrder]) INCLUDE ([Title], [IsCompleted]) |
| IX_WorkItemHistory_ItemChangedDate | [dbo].[WorkItemHistory] | ([WorkItemId], [ChangedDate] DESC) INCLUDE ([ChangedByUserId], [ChangeTypeId], [FieldName]) |
| IX_TeamMemberRoles_Order | [dbo].[TeamMemberRoles] | ([IsActive], [DisplayOrder]) INCLUDE ([RoleCode], [RoleName]) |
| IX_Teams_ManagerLead | [dbo].[Teams] | ([ManagerUserId], [LeadUserId]) INCLUDE ([TeamCode], [TeamName], [IsActive]) |
| IX_TeamMembers_User | [dbo].[TeamMembers] | ([UserId], [TeamId], [MemberRoleId]) INCLUDE ([IsActive]) |
| IX_WorkItems_LeadStatus | [dbo].[WorkItems] | ([LeadUserId], [StatusId]) INCLUDE ([TeamId], [IsLeadOwnTask], [AssigneeUserId], [TesterUserId], [ReopenCount]) |
| IX_WorkItems_TesterStatus | [dbo].[WorkItems] | ([TesterUserId], [StatusId]) INCLUDE ([ReporterUserId], [ReopenCount], [TestingCycleCount], [LastReopenedDate]) |
| IX_WorkItems_Reporter | [dbo].[WorkItems] | ([ReporterUserId], [StatusId]) INCLUDE ([ItemKey], [Title], [LeadUserId], [AssigneeUserId], [CreatedDate]) |
| IX_WorkItems_TeamAssigneeStatus | [dbo].[WorkItems] | ([TeamId], [AssigneeUserId], [StatusId]) INCLUDE ([ItemKey], [Title], [ReopenCount], [LeadReviewCount]) |
