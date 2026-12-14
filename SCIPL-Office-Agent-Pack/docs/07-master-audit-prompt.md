# Full-Stack Feature Audit Prompt

Use this prompt to audit a single authorized milestone or feature slice (for example, M0/M1):

1. Read root `AGENTS.md`, active `.agents/rules/*.md` (`trigger: always_on`), `docs/agent-workflow/STATUS.md`, `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`, and `docs/agent-workflow/REMEDIATION-QUEUE.md`.
2. Inspect `git status` and actual source across `proapp`, `DirectorDashboard-BackEnd`, and `DirectorDashboard-Database` for the scoped feature only.
3. Verify:
   - DTOs, envelope unwrapping (`ApiResponse<T>`, `PagedResult<T>`), and form validation match actual backend/SQL constraints.
   - Server-authoritative RBAC and `RouteGuard` enforcement (no frontend-fabricated privileges; dev login isolated).
   - No runtime mock business data or hardcoded master records.
   - English and Marathi (`en.json`, `mr.json`) key parity and Devanagari rendering.
   - Focused Jest unit/component tests, `tsc --noEmit`, `eslint`, `web:build`, Metro bundle, and Android builds pass with fresh logs.
4. Report PASS, FAIL, BLOCKED, and NOT TESTED honestly with file/line evidence and update continuity files. Do not trigger broad architecture rewrites or start unauthorized milestones.
