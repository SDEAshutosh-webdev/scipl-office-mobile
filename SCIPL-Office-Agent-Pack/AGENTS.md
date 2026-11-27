# Mandatory engineering instructions for AI agents

## Workflow
- First inspect repository structure, README, package versions, existing auth, employee/attendance integrations, DB migrations and CI. If no repos exist, report greenfield assumptions. Do not invent existing services or credentials.
- Produce an inventory of implemented/missing/conflicting items, a dependency and risk table, and an incremental plan. Ask human approval for unresolved security, integration, KPI, workflow and deployment decisions. Do not implement in the initial planning pass.
- After approval, implement one vertical slice at a time. Keep changes local; update tests, docs, OpenAPI, migration and changelog in the same PR. Never rewrite unrelated modules or replace working behavior for convenience.
- Never copy the prototype's global JavaScript, demo login, fake permissions, session-only attachment handling or PWA audio workaround into native production code.

## Non-negotiables
1. Bare RN Community CLI, strict TypeScript, New Architecture, Hermes, Metro, React Navigation. No Expo or Expo Router. TanStack Query for server state, not routing. Use a tested version matrix and lockfile. Do not install libraries blindly.
2. One dashboard and navigation registry, capability-based composition. No role-specific screen forks; no hardcoded employee or role names for authorization.
3. Reuse semantic tokens, primitives, shared forms and layouts; check the component catalogue before adding UI. Screens compose views and hooks. No direct Axios, native sound, SQL or permission implementation in screen components.
4. Import boundaries enforced by lint and architecture tests. Features expose a public index. Shared and core cannot import features. Native adapters are behind interfaces. Keep business logic in its owning module, no generic mega-services.
5. API server is authoritative for scoped access, workflow, validation, recurrence, attendance and KPIs. Never trust actor ID, role, tenant, status, progress or recipient scope from the client. Frontend capability hiding is UX only.
6. Immutable audit/assignment history, optimistic concurrency, idempotent writes, transactional outbox, private attachments; no public storage buckets. No success feedback until durable commit. No raw secrets, OTP, token or sensitive data in logs.
7. Preserve V51 requirements: compact native UI, one-row task KPI order, task-first division details, inline search/mic and two buttons, visible assigner, full files/timeline/comments, Sathi toasts, native sounds/haptics, low-click flow. Do not reintroduce payroll/finance.
8. All strings via i18n. Support reduced motion, accessible labels and touch targets, light/dark/theme variants. Use server pagination and virtualized lists. No loading all employees/tasks on launch.
9. Every permission change, bulk operation, recurring schedule and sensitive transition must have validation and appropriate review. Never bypass confirmations or fake success. Direct single assignment returns to previous screen with toast.
10. No destructive migration or production deployment without human approval. Tests must be real: report failures and unverified physical devices. Never claim builds/tests that were not run.

## Before marking a story complete
- Acceptance scenarios pass; typecheck/lint/tests/builds as applicable; changed API contracts regenerate clients; migration tested on isolated SQL Server; negative permission and concurrency cases included; visual and native tests on representative devices; docs/ADR updated; report residual risks.
- PR response: summary, changed files, evidence, risks, rollback, tests run and not run, APPROVE/NOT APPROVE recommendation for review.
