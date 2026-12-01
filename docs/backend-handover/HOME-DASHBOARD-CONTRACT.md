# SCIPL Office — Executive Home Dashboard Backend Handover Specification

**Status:** Frontend Implemented (Development Mock API Only — Phase 6 Sprint 1)  
**Target Contract Approval:** Phase 6A  
**Target Implementation:** Phase 6B

---

## 1. Executive Home Overview (`GET /dashboard/home`)

### Feature Name
Executive Home Dashboard (`HomeScreen.tsx`)

### Covered Widgets
1. **Executive Header & Scope Context** (Role-based heading, date context, unread notification count, employee profile link).
2. **Unified Task Assignment Card** (`QuickActionCard.tsx`: employee search by name/initials, native voice capture trigger, `Assign task`, `My tasks` open-action count).
3. **Period & Division Presentation Filters** (`PeriodSelector` + `FilterChips` for `today | week | month | custom` and optional `divisionId`).
4. **Operational KPI Section** (`KpiStrip` in exact sequence: `Total`, `Open`, `Closed`, `Hold`, `Reopen`, `Done %`).
5. **Division Performance Grid** (`DivisionCard.tsx`: division name, code, leadership, employee count, open workload, completion %, attention indicator).
6. **Operational Overview** (`DailySummaryRow`, Attendance summary, `Needs your attention` urgent tasks, `Projects & Sites`, `Team Highlights`, `Performance & Division Preview`).

### Data Requirements
- Authenticated unified employee profile (`/me`) with `accountId`, `employeeId`, `organisationId`, `roleAssignments[]`, `memberships`, and `effectiveCapabilities[]`.
- Scoped dashboard aggregation filtered by `period` (or `from`/`to`/`timeZone`) and optional `divisionId` presentation filter.
- Strictly excludes financial, salary, budget, and cost data.

### Proposed API Endpoint
`GET /api/v1/dashboard/home`

### Request Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `period` | `'today' \| 'week' \| 'month' \| 'custom'` | No (default `'today'`) | Aggregation period preset |
| `from` | ISO-8601 UTC string | Conditional (`custom`) | Start timestamp for custom range |
| `to` | ISO-8601 UTC string | Conditional (`custom`) | End timestamp for custom range |
| `timeZone` | IANA string (e.g. `'Asia/Kolkata'`) | No | Client timezone for date bucketing |
| `divisionId` | string | No | Optional presentation filter; server must still enforce actor's scoped permissions |

### Response DTO (`DashboardResponse`)
```json
{
  "period": "today",
  "asOfUtc": "2026-12-01T05:00:00.000Z",
  "taskSummary": {
    "total": 42,
    "open": 12,
    "closed": 24,
    "hold": 4,
    "reopened": 2,
    "completionPercentage": 57
  },
  "attendanceSummary": {
    "totalRecords": 100,
    "uniqueEmployeeCount": 100,
    "present": 86,
    "late": 6,
    "absent": 3,
    "leave": 5,
    "off": 0,
    "unknown": 0,
    "unit": "employees"
  },
  "dailySummary": {
    "assignedToday": 5,
    "dueToday": 4,
    "myActions": 7
  },
  "divisions": ["DivisionItem"],
  "teams": ["TeamItem"],
  "projects": ["ProjectItem"],
  "people": ["EmployeeItem"],
  "needsAttention": ["TaskItem"]
}
```

### Scoped Permission Requirements
- `dashboard.view` required for endpoint access.
- `divisions.view`: required to return organisation/scoped `divisions[]`. Ordinary employees without `divisions.view` receive scoped personal/team metrics only.
- `tasks.view`: required for `taskSummary`, `dailySummary`, and `needsAttention[]`.
- `attendance.view`: required for `attendanceSummary`.
- `tasks.assign`: required on client to show `Assign task` actions; backend `POST /tasks` must independently enforce `tasks.assign` for the target scope.

### Validation Rules
- Reject unauthenticated requests (`401`).
- Reject `x-organisation-id` mismatch against authenticated `organisationId` (`403`).
- Validate `period` enum and `from <= to` when `custom` is used (`400`).
- If `divisionId` is supplied for a division outside the actor's `roleAssignments` / `memberships`, return `403` (fail closed).

### Error and Empty States
- **Loading:** Skeleton placeholders for header, quick-assign card, KPI grid, and division grid.
- **Error:** `ErrorState` with retry action when no cached data is available.
- **Offline:** Non-blocking warning banner displaying cached TanStack Query data.
- **Empty:** `EmptyState` for zero urgent tasks ("All caught up") and zero visible divisions ("No divisions visible").

### Business Rules Requiring Approval (Phase 6A)
1. Official server-side formula for `completionPercentage` and division attention thresholds.
2. Whether `needsAttention` includes overdue tasks across all delegated scopes or only `Urgent` priority.
3. Scoped visibility rules for `people[]` quick-search suggestions for non-executive managers.

---

## 2. AI Insights Widget (`IAIInsightsProvider` Boundary)

### Feature Name
AI Insights Preview (`AIInsightsCard.tsx`)

### Current Status
- Implemented strictly behind typed `IAIInsightsProvider` (`src/features/dashboard/providers/aiInsights.provider.ts`).
- Development mock provider (`devMockAIInsightsProvider`) is active **only** when `__DEV__ && appConfig.useMockApi` and is explicitly badged `"Development Mock Data · Simulated Insights"`.
- Disabled (`isSimulated: false`, `items: []`) in production/real API mode.

### Proposed Future Endpoint (Optional / Deferred)
`GET /api/v1/dashboard/insights` (requires `dashboard.view` and backend-approved insight generation rules; no external AI provider calls from mobile).
