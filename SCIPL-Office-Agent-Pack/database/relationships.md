# Database Relationships — `DirectorDashboard-Database` (`TaskAppDb`, rev `fabd638`)

> **Source:** `DirectorDashboard-Database/src/sql/modules/01_DirectorDashBoard/01_base_schema.sql`  
> **Schema:** `[dbo]` (Database-First SQL Server). All primary keys are `INT IDENTITY(1,1) NOT FOR REPLICATION`.

## Foreign Key Matrix

| Child Table | FK Column | Parent Table | Constraint |
|---|---|---|---|
| `ConfigurationValues` | `DefinitionId` | `ConfigurationDefinitions(Id)` | `FK_ConfigurationValues_ConfigurationDefinitions` (`ON DELETE CASCADE`) |
| `MunicipalCorporations` | `DivisionId` | `Divisions(Id)` | `FK_MunicipalCorporations_Divisions` |
| `RolePermissions` | `RoleId`, `PermissionId` | `Roles(Id)`, `Permissions(Id)` | `FK_RolePermissions_Roles`, `FK_RolePermissions_Permissions` (`ON DELETE CASCADE`) |
| `RoleScreenPermissions` | `RoleId`, `ScreenId` | `Roles(Id)`, `Screens(Id)` | `FK_RSP_Roles`, `FK_RSP_Screens` (`ON DELETE CASCADE`) |
| `Users` | `PrimaryRoleId`, `HomeDivisionId`, `AdministrativeManagerId`, `OperationalSiteManagerId` | `Roles(Id)`, `Divisions(Id)`, `Users(Id)` | `FK_Users_Roles`, `FK_Users_Divisions`, `FK_Users_AdminManager`, `FK_Users_SiteManager` |
| `UserCompanyAccounts` | `UserId` | `Users(Id)` | `FK_UserCompanyAccounts_Users` (`ON DELETE CASCADE`) |
| `UserDeviceSessions` | `UserId` | `Users(Id)` | `FK_UserDeviceSessions_Users` (`ON DELETE CASCADE`) |
| `UserScopeBindings` | `UserId` | `Users(Id)` | `FK_UserScopeBindings_Users` (`ON DELETE CASCADE`) |
| `AuthorityDelegations` | `DelegatorUserId`, `DelegateeUserId`, `ApprovedByDirectorId` | `Users(Id)` | `FK_AuthorityDelegations_Delegator`, `FK_AuthorityDelegations_Delegatee`, `FK_AuthorityDelegations_ApprovedByDirector` |
| `SecurityAuditLogs` | `UserId` | `Users(Id)` | `FK_SecurityAuditLogs_Users` |
| `Teams` | `DivisionId`, `MunicipalCorporationId`, `DepartmentId`, `ManagerUserId`, `LeadUserId` | `Divisions(Id)`, `MunicipalCorporations(Id)`, `Departments(Id)`, `Users(Id)` | `FK_Teams_*` |
| `TeamMembers` | `TeamId`, `UserId`, `MemberRoleId` | `Teams(Id)`, `Users(Id)`, `TeamMemberRoles(Id)` | `FK_TeamMembers_*` |
| `TeamRolePermissions` | `TeamMemberRoleId` | `TeamMemberRoles(Id)` | `FK_TeamRolePermissions_TeamMemberRoles` (`ON DELETE CASCADE`) |
| `WorkProjects` | `DivisionId`, `MunicipalCorporationId`, `DepartmentId`, `ProjectManagerUserId`, `LeadCoordinatorUserId`, `StatusId` | `Divisions(Id)`, `MunicipalCorporations(Id)`, `Departments(Id)`, `Users(Id)`, `WorkStatuses(Id)` | `FK_WorkProjects_*` |
| `WorkItems` | `ProjectId`, `ParentWorkItemId`, `ItemTypeId`, `PriorityId`, `SeverityId`, `TeamId`, `ManagerUserId`, `LeadUserId`, `AssigneeUserId`, `TesterUserId`, `ReporterUserId`, `LastReopenedByUserId`, `StatusId` | `WorkProjects(Id)`, `WorkItems(Id,ProjectId)`, `WorkItemTypes(Id)`, `WorkPriorities(Id)`, `WorkSeverities(Id)`, `Teams(Id)`, `Users(Id)`, `WorkStatuses(Id)` | `FK_WorkItems_*` |
| `WorkItemDependencies` | `PredecessorItemId`, `SuccessorItemId`, `DependencyTypeId` | `WorkItems(Id)`, `WorkDependencyTypes(Id)` | `FK_WorkItemDependencies_*` |
| `WorkItemChecklists` | `WorkItemId`, `CompletedByUserId` | `WorkItems(Id)`, `Users(Id)` | `FK_WorkItemChecklists_*` |
| `WorkItemHistory` | `WorkItemId`, `ChangedByUserId`, `ChangeTypeId` | `WorkItems(Id)`, `Users(Id)`, `WorkHistoryChangeTypes(Id)` | `FK_WorkItemHistory_*` |

## Entity-Relationship Diagram

```mermaid
erDiagram
    Divisions ||--o{ MunicipalCorporations : "DivisionId"
    Divisions ||--o{ Users : "HomeDivisionId"
    Divisions ||--o{ Teams : "DivisionId"
    Divisions ||--o{ WorkProjects : "DivisionId"
    Departments ||--o{ Teams : "DepartmentId"
    Departments ||--o{ WorkProjects : "DepartmentId"
    MunicipalCorporations ||--o{ Teams : "MunicipalCorporationId"
    MunicipalCorporations ||--o{ WorkProjects : "MunicipalCorporationId"
    Roles ||--o{ Users : "PrimaryRoleId"
    Roles ||--o{ RolePermissions : "RoleId"
    Permissions ||--o{ RolePermissions : "PermissionId"
    Roles ||--o{ RoleScreenPermissions : "RoleId"
    Screens ||--o{ RoleScreenPermissions : "ScreenId"
    Users ||--o{ UserCompanyAccounts : "UserId"
    Users ||--o{ UserDeviceSessions : "UserId"
    Users ||--o{ UserScopeBindings : "UserId"
    Users ||--o{ TeamMembers : "UserId"
    Teams ||--o{ TeamMembers : "TeamId"
    TeamMemberRoles ||--o{ TeamMembers : "MemberRoleId"
    TeamMemberRoles ||--o{ TeamRolePermissions : "TeamMemberRoleId"
    WorkProjects ||--o{ WorkItems : "ProjectId"
    Teams ||--o{ WorkItems : "TeamId"
    WorkItems ||--o{ WorkItemDependencies : "Predecessor/Successor"
    WorkItems ||--o{ WorkItemChecklists : "WorkItemId"
    WorkItems ||--o{ WorkItemHistory : "WorkItemId"
    ConfigurationDefinitions ||--o{ ConfigurationValues : "DefinitionId"
```

## M1 Master Dependency Notes

- `Divisions` has no parent FK.
- `Departments` is an independent master table with no `DivisionId` FK.
- `MunicipalCorporations` requires a valid `DivisionId` (`FK_MunicipalCorporations_Divisions`) and is referenced by `Teams` and `WorkProjects`.
