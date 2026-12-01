# Design vs. Business Rules Separation

This document records how visual prototypes in `docs/references/phase-06/latest-design-team/` are adapted to comply with SCIPL Office security, architecture, and product rules.

## 1. Strictly Excluded Features (Never Implement)

The design description (`Director Performance App · design description.md`) and prototype HTML include financial/compensation items that are **prohibited** in SCIPL Office mobile:
- Salary, payroll, compensation, or pay-slip views
- Budget, expenditure, recovery, or staff-cost-share metrics
- Any financial KPIs or cost-per-employee calculations

## 2. Provisional / Non-Authoritative Prototype Logic

The prototype embeds client-side JavaScript heuristics that **must not** become hardcoded production business rules:
- Weighted 14-parameter scoring formula (e.g., `weighted sum / weights`, `≥75` / `60–74` / `<60` rating bands)
- Unofficial client-side employee rankings or "Top/Watch/Needs Attention" classifications derived locally
- Automatic priority assignment based on due-date thresholds
- Fixed 4-division assumptions (`Sales & Marketing`, `Project Execution`, `Engineering & Design`, `Operations & Support`) — production data must come from backend contracts (`DashboardResponse`)
- Client-side workload thresholds (`<65%`, `65-80%`, `>80%`)

All official KPIs, scores, permissions, task states, and actor/assignee scopes remain **backend-authoritative**. In Sprint 1 development mock mode, provisional operational indicators are served via `mockTransport.ts` behind `DashboardResponse` contracts and clearly marked provisional.

## 3. Navigation, Identity & Platform Rules

- **No WebView / Expo / Web React:** All screens are native React Native components using shared `src/design-system/` primitives.
- **Unified Employee Session:** Single authenticated employee session with multiple scoped roles (`roleAssignments`). Filters (period, department, division) are presentation-only and never reset authentication or native engines.
- **Native Engine Reuse:** Voice search reuses `voice.service.ts`; toast/sound/haptic feedback reuses the central feedback engine.
- **Responsive Layout:** Do not hardcode the `402px` prototype width; support narrow phones, standard phones, tablets, light/dark mode, EN/MR localization, and accessibility text scaling.
