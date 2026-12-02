# Section 11 — SQL Server Database Schema & Migration Blueprint

**Classification:** Proposed Reference Schema (Subject to Phase 6A/6B Existing-DB Discovery)

## Key Domain Tables Required by 2026-12-02 Decisions
- **`WorkflowTemplates` & `TaskTypeWorkflowMappings`** (`PDR-02`): Versioned templates, configurable task-type-to-template mappings, pinned `WorkflowVersion` on `Tasks`.
- **`PrioritySuggestionPolicies`** (`PDR-03`): Organisation-level configurable day thresholds; `Tasks` persists `SuggestedPriority`, `EffectivePriority`, `IsPriorityOverridden`, `PriorityOverrideReason`.
- **`SodPolicies`** (`PDR-04`): Explicit approved exception configuration (off by default).
- **`WorkingCalendars` & `CalendarHolidays`** (`PDR-05`): `WorkingDaysMask`/array, holiday dates, conflict policy, `RecurrenceSchedules`, `RecurrenceOccurrences` (unique `(ScheduleId, OccurrenceKey)`).
- **`TaskChangeRequests`** (`PDR-07`): `Id`, `TaskId`, `RequestType` (`Hold` | `Extension`), `Status`, `RequestedByEmployeeId`, `RequestedDueAtUtc`, `Reason`, `DecidedByEmployeeId`, `DecidedAtUtc`, `RowVersion`.
- **`AssignmentBatches`** (`PDR-09`): `Id`, `OrganisationId`, `CreatedByEmployeeId`, `CreatedAtUtc`; `Tasks.AssignmentBatchId` FK.
- **`FinancialScopeAggregates` & `FinancialScopeSnapshots`** (`PDR-10`): Aggregate read-model projections keyed by `(OrganisationId, ScopeType, ScopeId, Period)` — zero individual employee salary columns (`PDR-01` pending).
- **`AuditLogs` & `OutboxMessages`**: Immutable actor-attributed audit trail and transactional outbox.
