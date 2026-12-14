# SCIPL Office — Full-Stack Frontend Prompt

Use this prompt when resuming frontend work in `proapp` alongside `DirectorDashboard-BackEnd` and `DirectorDashboard-Database`:

1. Read root `AGENTS.md`, all `.agents/rules/*.md` (`trigger: always_on`), `docs/agent-workflow/STATUS.md`, `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`, and `docs/agent-workflow/REMEDIATION-QUEUE.md`.
2. Inspect `git status` across `proapp`, `DirectorDashboard-BackEnd`, and `DirectorDashboard-Database`.
3. Inspect the actual backend controllers/DTOs in `DirectorDashboard-BackEnd` and SQL tables in `DirectorDashboard-Database` for the authorized milestone only.
4. Preserve feature-first modular architecture, strict TypeScript, central Axios `apiClient` + `backendEnvelope.ts`, TanStack Query, Zustand, React Hook Form + Zod, native engine adapters, and English + Marathi (`en.json` / `mr.json`) parity.
5. Never introduce runtime mock business data, fake API success, or unapproved provisional endpoints. Keep `ENABLE_DEV_MOCK_LOGIN` strictly `__DEV__`-only.
6. Run `npm run typecheck`, `npm run lint`, `npm test -- --no-coverage`, `npm run web:build`, Metro release bundle, and Android Debug/Release builds; update continuity files and stop at the authorized review gate.
