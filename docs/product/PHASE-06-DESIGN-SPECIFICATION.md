# SCIPL Office — Phase 6 Design Specification & Traceability

**Date:** 2026-11-30 | **Baseline Commit:** `9035296` | **Status:** Checkpoint 6.0 Complete

## 1. Reference Packages
1. `docs/references/phase-06/UNIFIED-WORKSPACE-ARCHITECTURE-REVIEW.zip` (extracted to `extracted/architecture/`)
2. `docs/references/phase-06/Home — iPhone 16 Pro iPhone 17 (402×874)-html (1).zip` (extracted to `extracted/claude-design/Main.dc.html`, primary visual/interaction baseline)
3. `Director Performance App.html` (supplementary bundled artboards: Home 402×874, Home standard, Division × parameter comparison, Employee drill-down)

## 2. Screen Inventory & Existing-vs-Proposed Mapping

| Prototype / App Screen | Existing RN Screen | Phase 6 Disposition | Notes |
|---|---|---|---|
| Login / OTP | `LoginScreen.tsx` | **KEEP / ADAPT** | Direct navigation to Home after auth; no workspace selection. |
| Workspace Select | `WorkspaceSelectScreen.tsx` | **REMOVE** | Replaced by unified organisational workspace. |
| Unified Executive Home | `HomeScreen.tsx` | **ADAPT** | Director-style header, month/date & division filters, unified task assignment card, 6-KPI strip (Total, Open, Closed, Hold, Reopen, Done %), Division performance, Project/site overview, Attention items, Team highlights, Alerts, Trends, Division parameter comparison. |
| My Tasks / Task List | `TaskListScreen.tsx` | **ADAPT** | Personal + delegated tasks, filtering, sorting, grouping. |
| Assign Task | `AssignTaskScreen.tsx` | **ADAPT** | Employee search by name/initials, multiple assignees, workload preview, priority, deadline, days required, attachments, recurrence, voice-assisted input (with review/confirmation). |
| Task Detail | `TaskDetailScreen.tsx` | **ADAPT** | Progress, comments, activity timeline, hold reason, completion, reopen, reminders, deadline extension interface. |
| Division Detail | `DivisionDetailScreen.tsx` | **ADAPT** | Tasks & workload first, leadership, employee summaries, attendance, teams, projects, targets. |
| Team Detail | `TeamDetailScreen.tsx` | **ADAPT** | Team leadership, members, tasks, progress, attendance, performance parameters. |
| Project Detail | `ProjectDetailScreen.tsx` | **ADAPT** | PM, coordinator, assigned employees/teams, project tasks, deadlines, status. |
| Employee Profile | `EmployeeDetailScreen.tsx` | **ADAPT** | Designation, roles & memberships, assigned/delegated tasks, attendance, performance, calendar, activity, permitted actions. |
| Leadership Comparison | New / `AdminMatrixScreen.tsx` | **ADAPT** | Division directors, PMs, team leads, office coordinators, approved operational metrics. |
| Admin & Settings | `AdminMatrixScreen.tsx`, `SettingsScreen.tsx` | **KEEP** | Employee onboarding, team/project/role/permission management, app lock, dark mode, sound, haptics, sign out. |

## 3. Design Tokens & Typography
- **Font:** `Plus Jakarta Sans` (SIL Open Font License 1.1) + Marathi Devanagari system/Noto fallback.
- **Responsive:** Never hardcode `402px` width; use `Dimensions`/safe-area/flexbox responsive layouts.
- **Themes:** Light & Dark mode semantic tokens preserved in `src/design-system/tokens.ts`.

## 4. Excluded Prototype Features & Phase 6A Backend Dependencies
- **Excluded:** Finance, salary, cost, and budget sections (strictly prohibited).
- **Simulated in Prototype -> Typed Boundaries Only:**
  - AI Insights & Alerts: Visual components + typed `IAIInsightsProvider` boundary with dev fixtures; no hardcoded production analysis or external AI calls.
  - Voice: Existing `voiceService` + `IVoiceTranscriptionProvider` (clear fallback to manual input when transcription is unavailable).
  - Official KPIs/Scores: Backend-authoritative; never computed via prototype formulas in production.
