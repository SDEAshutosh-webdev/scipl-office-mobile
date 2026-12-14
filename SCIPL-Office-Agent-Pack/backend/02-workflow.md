# Workflow & Task State (`DirectorDashboard-BackEnd`, rev `de0121a`)

## Implemented Backend Schema & Controllers

- **Database Tables (`01_base_schema.sql`):** `WorkStatuses` (`ScopeType IN ('WORK_ITEM', 'PROJECT')`, `Category IN ('TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED')`), `WorkItemTypes` (`TASK`, `SUBTASK`, `BUG`, `FIELD_ACTIVITY`), `WorkPriorities`, `WorkSeverities`, `WorkDependencyTypes`, `WorkHistoryChangeTypes`, `WorkProjects`, `WorkItems`, `WorkItemDependencies`, `WorkItemChecklists`, `WorkItemHistory`.
- **Controllers (`TaskApp.Api/Controllers/`):** `WorkItemsController`, `WorkItemsController.Features`, `WorkProjectsController`, `WorkStatusesController`, `WorkItemTypesController`, `WorkPrioritiesController`, `WorkSeveritiesController`, `WorkDependencyTypesController`, `WorkHistoryChangeTypesController`, `TaskRbacController`.
- **Status:** Task configuration catalogues are planned for **M3** and Teams/Projects/WorkItems alignment for **M6** (not yet authorized).

## Proposed / Pending Verification

- Frontend `src/shared/workflow/workflowEngine.ts` and `workflowTemplates.ts` contain earlier frontend workflow definitions that remain **pending backend alignment** in M3/M6. Do not treat unverified frontend workflow stages as authoritative backend state transitions.
