# ADR 0002: Feature-First Modular Architecture & Zero-Duplication Role System

## Status
Accepted

## Context
The enterprise system serves diverse roles (Managing Director, Super Admin, Executive Directors, Site Supervisors, Team Leads, Quality Officers, Field Technicians). Creating duplicate screen copies per role leads to maintenance sprawl, bug bifurcation, and inconsistent UX.

## Decision
We adopted a **Feature-First MVVM Modular Architecture** where:
1. Every business feature owns its `screens/`, `components/`, `hooks/`, `repositories/`, and `types/` under `src/features/<feature>/`.
2. All shared primitives, compound components, form controls, and layouts reside in `src/design-system/` with **zero imports from business features**.
3. **Zero Screen Duplication**: A single unified `HomeScreen`, `TaskListScreen`, and `TaskDetailScreen` serve all roles.
4. Access control is strictly **capability-driven** (`sessionService.hasCapability(...)`) rather than role-branching in UI code. The server returns authorized `capabilities` and permitted `allowedActions` for tasks.

## Consequences
- **Positive**: Reusable screens that dynamically adapt to permissions returned by the backend.
- **Positive**: Clean module boundaries strictly validated by ESLint and Jest architecture tests.
- **Trade-off**: Screens must be designed generically to accommodate varying scope breadths (Global, Division, Team).
