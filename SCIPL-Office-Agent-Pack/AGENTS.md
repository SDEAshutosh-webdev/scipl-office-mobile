# SCIPL Office | Full-Stack Frontend Engineering Instructions

## Mission

Maintain a production-grade React Native Android, iOS, and Web employee and executive workspace for 1,000+ employees, aligned with the active `DirectorDashboard-BackEnd` (.NET 10) and `DirectorDashboard-Database` (SQL Server) repositories.

Preserve existing working features, approved architecture, and compact user experience.

SCIPL Office uses a real API-driven frontend. Runtime mock business data, fake API responses, development mock login, synthetic identities, and hardcoded master records or operational metrics are prohibited. Isolated automated test fixtures in `tests/` are the only approved exception.

SCIPL Office supports English and Marathi as first-class languages. Every new user-facing feature must include both translations using the reactive localization architecture.

## Ownership

- **Frontend developer** owns the React Native (`src/`, `web/`, `android/`, `ios/`, `tests/`) frontend source.
- **Backend developer** owns `DirectorDashboard-BackEnd`.
- **Database developer / authorized backend developer** owns `DirectorDashboard-Database` (strictly **Database-First** SQL Server schema ownership; zero EF Core code-first migrations).
- The frontend agent may inspect backend and SQL source to understand contracts, DTOs, constraints, and permissions.
- Do not independently modify `DirectorDashboard-BackEnd` or `DirectorDashboard-Database` during frontend work. Coordinate contract changes with the responsible developer.

## Instruction and Context Management

- Every new agent session must:
  1. Read root `AGENTS.md`.
  2. Read all active `.agents/rules/*.md` files (with `trigger: always_on` metadata).
  3. Read `docs/agent-workflow/STATUS.md`.
  4. Read `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`.
  5. Read the authorized milestone in `docs/agent-workflow/REMEDIATION-QUEUE.md`.
  6. Inspect actual source and Git status across `proapp`, `DirectorDashboard-BackEnd`, and `DirectorDashboard-Database`.
  7. Understand backend and database contracts for the current task.
  8. Resume only unfinished authorized work.
  9. Run relevant checks.
  10. Update continuity after completing the task.
- Root `AGENTS.md`, `.agents/rules/`, and `docs/agent-workflow/` are the canonical source of engineering instructions; `SCIPL-Antigravity-Workspace-Rules`, `SCIPL-Office-Agent-Pack`, and `SCIPL-Project-Continuity-Addon` are maintained as synchronized distributions from this canonical root.
- Current full-stack source code and actual backend/database contracts supersede historical provisional contracts and obsolete phase roadmaps.
- Preserve historical reports (`docs/agent-workflow/HANDOVER-ARCHIVE.md`) as history, not current implementation authority.
- Never depend exclusively on previous conversation history or repeatedly ask questions already answered in approved documentation.

## Execution and Approval Gates

- Execute only the explicitly authorised milestone or bounded development cycle.
- For an explicitly authorised combined cycle (such as M0/M1), automatically continue between internal checkpoints after their mandatory acceptance criteria pass; stop at the combined review gate.
- Never advance beyond the authorised scope or self-approve a milestone.
- If a genuine security, data integrity, or contract blocker prevents safe continuation, stop and report the blocker.
- Preserve unrelated developer changes. Never reset, discard, or overwrite unrelated work.
- Create recoverable Git checkpoints for significant implementation tasks.
- Obtain approval for major refactors, dependency upgrades, destructive operations, or releases unless already authorised within scope.

## Architecture

- React Native (Bare Community CLI) remains the primary frontend framework.
- Preserve native Android, iOS, and current React Native Web (`web/`) support.
- Preserve TypeScript strict mode, React Native New Architecture, Hermes, and Metro.
- Preserve React Navigation, TanStack Query, Zustand, and existing React Hook Form + Zod validation infrastructure.
- Maintain feature-first modular architecture (`src/app`, `navigation`, `core`, `design-system`, `engines`, `native`, `features`, `shared`, `contracts`, `i18n`).
- Use typed repositories and centralized Axios transport (`src/core/api/client.ts`) and single `API_BASE_URL` environment resolution (`src/core/config/index.ts`, via Babel/Vite `.env` injection; no platform-specific API URL overrides, never hardcoding `localhost` or `10.0.2.2` in production builds).
- Reuse existing native engines and platform adapters (`src/engines/`, `src/native/adapters/`).
- Enforce the 300-line source-file budget (`npm run check:size`) for new and refactored handwritten TypeScript/TSX files, with only documented exceptions.
- Render icons through `AppIcon` (`lucide-react-native` + `react-native-svg`) and shared `src/design-system/` primitives; never leave placeholder icon wrappers or mock Profile data.
- Hide development playgrounds and debug routes behind `__DEV__`; navigate directly to the authorized application after real login (no mandatory biometric onboarding); request device permissions contextually; support optional Keychain-backed native biometric/device-credential app lock in Profile Settings (disabled by default, skipped on web).
- Do not introduce Expo, Expo Router, TanStack Router, WebView-based application screens, or another competing application architecture.
- Prefer SOLID, KISS, and DRY; avoid unnecessary abstractions and duplicated feature infrastructure.

## Real API Policy

- The backend is authoritative for identity, permissions, business rules, and business data.
- Integrate actual backend endpoints and DTOs (`ApiResponse<T>`, `PagedResult<T>`, `BaseQueryParameters`, Auth, Masters, RBAC).
- Do not invent provisional endpoints when an actual backend contract exists.
- No runtime mock business data, no fake API success, no runtime mock login, no simulated production authorization, and no hardcoded master records or operational statistics.
- Missing or unimplemented APIs must produce honest unavailable states.

## Localization

- English and Marathi are mandatory for every new feature.
- Use the existing reactive localization architecture (`useTranslation`, `useLanguageStore`, `src/i18n/en.json`, `src/i18n/mr.json`).
- Translate labels, validation messages, errors, menus, accessibility descriptions, and status indicators.
- Preserve stable business identifiers and original user-generated or backend-authored master names.
- No raw translation keys or raw server exceptions in production UI.

## UI/UX

- Use the existing approved product design system (`src/design-system/`).
- Preserve established compact visual hierarchy, typography, themes, navigation, and interaction patterns.
- Design for actual employee and administrator workflows; avoid generic AI-generated dashboards, oversized cards, and database-record-style layouts.
- Support accessibility, responsive mobile layouts, and web adaptation.
- Every visible action must work or have an explicit unavailable/disabled state.
- Do not create a separate Super Admin application.

## Security

- Backend authorization is authoritative (`B01`–`B07` accepted by Product Owner).
- Frontend navigation and action permissions must reflect actual server authorization (`ADMIN` and `SUPER_ADMIN` for Organisation Masters per `AuthPolicies.AdminOrSuperAdmin`; `SUPER_ADMIN` for RBAC matrix/permissions via `/api/Auth/permissions`).
- Consume actual backend `ApiResponse<T>` error envelopes, page-based `PagedResult<T>`, and scheduled midnight permanent deletion (`MarkedForDeletion`) without inventing client-side `RowVersion`/`If-Match` or `UnifiedUserProfile` demands.
- Do not fabricate administrative permissions or trust synthetic identities.
- Preserve protected credential storage (`secureStorage`) and session/query-cache isolation.
- Clear sensitive queries and screen state on logout, account/org switch, or revoked access.
- Never expose confidential information in logs, test screenshots, or review packages.

## Native Engine and Lifecycle Rules

All native engines must consistently implement explicit operation ownership, session/workspace generation protection, safe cancellation and resource release, controlled concurrent operations, native callback ownership validation, rejection of stale asynchronous results, lifecycle handling (app lock, logout, account/org switching, background transitions), accurate native success/failure reporting, and graceful handling of unavailable hardware/permissions.

## Verification and Evidence

Before completing each bounded task or milestone:

- Run TypeScript (`npm run typecheck`), ESLint (`npm run lint`), relevant unit/component tests and full Jest regression (`npm test -- --no-coverage`), web build (`npm run web:build`), Metro release bundle, and applicable Android Debug/Release builds.
- Verify live flows against a secured development backend when available; if unavailable or backend security gate is pending, mark live integration BLOCKED honestly.
- Capture actual commands, exit codes, and results; distinguish PASS, FAIL, BLOCKED, and NOT TESTED.
- Never claim verification without supporting evidence.

## Context Continuity and Handover

After every completed bounded task or milestone:

- Update `docs/agent-workflow/STATUS.md` with implementation progress, revisions, and evidence.
- Update `docs/agent-workflow/REMEDIATION-QUEUE.md` with remaining milestones and dependencies.
- Update `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md` with current decisions, contracts, blockers, verification results, and the next authorised action.
- Stop at the approved review gate. Never self-approve a milestone or production release.
