# Database Authority (`DirectorDashboard-Database`, rev `fabd638`)

- **Model:** Strictly **Database-First** SQL Server (`TaskAppDb`), versioned in `DirectorDashboard-Database/src/sql/`. Zero EF Core code-first migrations (`dotnet ef migrations add` is prohibited).
- **Key Conventions:** Standard `[dbo]` schema, `INT IDENTITY(1,1) NOT FOR REPLICATION` primary keys (zero `UNIQUEIDENTIFIER`), `IsActive BIT`, `MarkedForDeletion BIT`, `RowVersion ROWVERSION` where applicable.
- **External Federation:** Read-only integration with SCPL (`payroll_db`) and SSPL (`sspl_16102026`).

## M1 Tables (`01_DirectorDashBoard/01_base_schema.sql`)

| Table | Key Columns & Constraints |
|---|---|
| `[dbo].[Divisions]` | `Id` (PK), `Name` (`NVARCHAR(100)`, `UQ_Divisions_Name`), `Code` (`NVARCHAR(10)`, `UQ_Divisions_Code`), `HeadquartersCity` (`NVARCHAR(100)`), `DisplayOrder` (`INT`), `IsActive`, `MarkedForDeletion` |
| `[dbo].[Departments]` | `Id` (PK), `Code` (`NVARCHAR(30)`, `UQ_Departments_Code`), `Name` (`NVARCHAR(100)`), `Description` (`NVARCHAR(300)`), `StandardStaffRatio` (`DECIMAL(5,2)` default `0.20`), `DisplayOrder` (`INT`), `IsActive`, `MarkedForDeletion` (independent; no Division FK) |
| `[dbo].[MunicipalCorporations]` | `Id` (PK), `DivisionId` (FK -> `[dbo].[Divisions]([Id])`), `CorporationName` (`NVARCHAR(150)`), `ShortCode` (`NVARCHAR(20)`, `UQ_MunicipalCorporations_ShortCode`), `District` (`NVARCHAR(100)`), `HeadOfficeAddress` (`NVARCHAR(300)`), `GstNumber` (`NVARCHAR(20)`), `PanNumber` (`NVARCHAR(15)`), `IsActive`, `MarkedForDeletion` |

> **Archive Warning:** Historical November 2026 SQL drafts have been moved to `../archive/database-draft/`. Never execute archived scripts against any live or development database.
