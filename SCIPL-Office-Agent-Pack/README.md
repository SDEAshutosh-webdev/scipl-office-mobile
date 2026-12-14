# SCIPL Office | Engineering Reference Pack

- **Package Version:** `2.1.0`
- **Updated:** `2026-12-14`
- **Canonical Source Paths:** Root `AGENTS.md`, `.agents/rules/*.md`, `docs/agent-workflow/`, `DirectorDashboard-BackEnd/`, `DirectorDashboard-Database/`
- **Source Revisions:** Frontend `b17cc7e` (+ M0/M1), Backend `de0121a`, Database `fabd638`
- **Applicable Milestone:** `M0 + M1` (Super Admin Organisation Masters — submitted for Technical Lead review)
- **Known Limitations:** Live backend E2E, backend `[Authorize(Roles = "SUPER_ADMIN")]` hardening (`M1-F03`), physical Android runtime, and iOS Xcode verification (`M1-F04`) remain `BLOCKED`.

## Full-Stack Stack

- **Frontend (`proapp`):** Bare React Native Community CLI `0.88.1`, React `19.3.0`, strict TypeScript, New Architecture, Hermes, Metro, React Navigation, TanStack Query, Zustand, React Hook Form + Zod, `react-native-web` (`web/`), English & Marathi (`en-IN`, `mr-IN`).
- **Backend (`DirectorDashboard-BackEnd`):** ASP.NET Core .NET 10 Clean Architecture (`TaskApp.Api`, `TaskApp.Application`, `TaskApp.Core`, `TaskApp.Infrastructure`, `TaskApp.Worker`), JWT Bearer + OTP authentication, `ApiResponse<T>`, `PagedResult<T>`, `BaseQueryParameters`.
- **Database (`DirectorDashboard-Database`):** SQL Server **Database-First** schema (`TaskAppDb`, `INT IDENTITY(1,1)` PKs) federated with read-only external SCPL (`payroll_db`) and SSPL (`sspl_16102026`) databases.

## Contents

- `AGENTS.md`, `START-HERE-PROMPT.md`: Synchronized from canonical root.
- `backend/`: Source-backed `.NET 10` backend architecture, workflows, and worker notes.
- `contracts/`: Source-backed API endpoint inventory and `ApiResponse<T>` / `PagedResult<T>` contract authority.
- `database/`: Source-backed SQL Server schema overview (`archive/database-draft/` holds Nov 2026 reference drafts — never execute).
- `mobile/`: React Native + Web architecture, design system, and native engine boundaries.
- `delivery/`: Current M0–M7 feature-based roadmap and package validation checklist.
- `qa/`: M0/M1 acceptance criteria and verification gates.
- `docs/`, `ux-reference/`: Product, access-control, security, metrics, and visual references.
- `archive/`: Preserved November 2026 provisional OpenAPI and SQL drafts (historical reference only).

## Change History

- `2.0.0` (2026-12-14): Synchronized with `proapp` (`b17cc7e` + M0/M1), `DirectorDashboard-BackEnd` (`de0121a`), and `DirectorDashboard-Database` (`fabd638`); archived obsolete Nov 2026 OpenAPI/SQL drafts; updated roadmap to M0–M7.
- `1.0.0` (2026-11-27): Initial pre-backend engineering blueprint.
