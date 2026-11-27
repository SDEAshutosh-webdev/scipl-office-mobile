# SQL Server database handoff

The 53-table reference DDL is a proposed standalone development schema, not an approved migration against existing SCIPL/NTIS/Payroll databases. The data dictionary is generated from the same table definitions. Neither script has been executed on a real SQL Server instance in this environment.

## Files and order
1. `001-reference-schema.sql` creates nine schemas and tables, FK/check/unique constraints, rowversions and starter indexes. Guarded to database `SCIPL_Office_Dev`; run only against an empty, disposable database after human review. Non-idempotent initial DDL, no destructive statements.
2. `002-reference-catalog-seed.sql` inserts status, priority and permission codes only; idempotent catalog seed, no users, credentials, actual employee data or default superadmin.
3. `003-query-patterns.sql` illustrates scoped KPI and outbox claim patterns; examples only, not deployed procedures.
4. `data-dictionary.md` lists exact proposed columns/types and constraints. `relationships.md` describes module ownership and aggregate invariants.

## Migration and integrity
Use SQL Server version supported by hosting and .NET EF provider. Choose one migration authority (EF migration or SQL migration project) and ensure CLR property type/nullable/default/rowversion matches SQL. Run on isolated real SQL Server and validate forward migration, upgrade from previous schema, transaction rollback, representative query plans, foreign keys and constraints. Use `bigint` identities and decimal-string JSON IDs. Never accept an OrganisationID or actor from an untrusted client. All scoped records include org and composite FKs where possible. Do not infer team/project relationship from names. Domain service enforces cross-row invariants not captured by DDL: role grants and session/account ownership, team/project division coherence, membership validity and non-overlapping time ranges, reviewer relation, admin delegation envelope, legal workflow transitions, attachment readiness/ownership, task batch/recurrence consistency, valid historical reassignment, notification device/recipient ownership. Enforce checks inside transactions as appropriate. Add further database constraints and indexes after integration review. Keep original assignment provenance and immutable audit. No automatic cascade delete of business history.

## Source-of-truth approval
Map authoritative employee IDs, attendance and HR integration before creating parallel masters. Do not import real data or run this script against existing organisation databases. Establish a vetted admin bootstrap flow using existing identity infrastructure, audit and human approval. Never seed demo OTP or passwords into prod. Proposed security retention and physical backup/restore must be approved.
