# Design Traceability Matrix

Mapping of `docs/references/phase-06/latest-design-team/` artboards and sections to native React Native screens and Phase 6 sprint scope.

## Artboard Mapping

| Artboard / Source | Native Screen / Component | Sprint Status | Notes |
|---|---|---|---|
| `Main.dc.html` — Header, Period & Department Filters | `HomeScreen.tsx` + `PeriodSelector` + `FilterChips` | **Sprint 1 (Active)** | Role-based header ("Director's View" / capability-driven), profile & notifications, period + department presentation filters |
| `Main.dc.html` — Hero Search + Mic + Quick Actions | `HomeScreen.tsx` + `SearchBar` + `QuickActionCard` | **Sprint 1 (Active)** | Native Voice Engine (`voice.service.ts`) integration, Assign Task & My Tasks actions |
| `Main.dc.html` — Tasks KPI 6-card Grid | `KpiStrip` (`variant="grid"`) | **Sprint 1 (Active)** | Fixed order: Total, Open, Closed, Hold, Reopen, Done % |
| `Main.dc.html` — Performer Tiles & Org Score Card | `OperationalOverviewSection.tsx` | **Sprint 1 (Active)** | Provisional/dev-fixture metrics only; backend-authoritative KPI definitions |
| `Main.dc.html` — Daily Pulse & Today's Attendance | `HomeScreen.tsx` / `OperationalOverviewSection.tsx` | **Sprint 1 (Active)** | Expandable Daily pulse + compact attendance strip |
| `Main.dc.html` — Needs Your Attention & Alerts Preview | `HomeScreen.tsx` + `AIInsightsCard` (Alerts boundary) | **Sprint 1 (Active)** | Actionable counts + dev-mock gated AI insights preview |
| `Main.dc.html` — 4-Division Grid | `DivisionCard.tsx` (2-col responsive grid) | **Sprint 1 (Active)** | Soft division tint surfaces, tap -> `DivisionDetail` |
| `Main.dc.html` — Key Personnel & Operational Lists | `HorizontalCardList` + `OperationalOverviewSection.tsx` | **Sprint 1 (Active)** | People rail, teams, projects, priority tasks |
| `Main.dc.html` — Executive Bottom Nav (`Home`, `Compare`, `Trends`, `Alerts`, `Tasks`) | `HomeScreen.tsx` / `HomeNavigator.tsx` | **Partial (Sprint 1 + Later Sprints)** | `Home`, `Alerts` (`NotificationInbox`), `Tasks` (`AssignTask`/`MyTasks`) live in Sprint 1; `Compare` & `Trends` deferred to subsequent sprints |
| `Standard.dc.html` — Standard Density Home Variant | `HomeScreen.tsx` (responsive density reference) | **Reference Only** | Informs compact typography & Android/narrow-screen density |
| `Compare.dc.html` — Division × Parameter Comparison | Planned `CompareScreen` | **Deferred (Later Sprint)** | Not implemented in Sprint 1 |
| `Employee.dc.html` — Employee Drill-Down | `EmployeeDetailScreen.tsx` | **Sprint 2+ Enhancement** | Existing `EmployeeDetailScreen` preserved in Sprint 1 |
| `Director Performance App (1).html` | Full-flow interactive reference | **Reference Only** | Secondary reference; financial/salary parameters excluded |

## Captured Verification Screenshots (`screenshots/`)

- `main-402x874.png` (115,087 bytes)
- `standard-390x844.png` (34,458 bytes)
- `compare-390x900.png` (61,019 bytes)
- `employee-390x844.png` (44,183 bytes)
