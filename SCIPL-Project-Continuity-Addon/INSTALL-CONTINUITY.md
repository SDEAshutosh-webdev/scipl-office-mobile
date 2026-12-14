# Install & Synchronize Continuity Add-On (`v2.0.0`)

This package keeps fresh Antigravity conversations aligned with the current full-stack `proapp` baseline without relying on prior chat history.

## Safe Synchronization

1. **Target the actual repository root** (containing `package.json`, `.agents/`, and `docs/agent-workflow/`).
2. **Compare before copying:** Inspect `.agents/rules/project-continuity.md` and `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md` in the target repo. Never blindly overwrite newer verification evidence, newer commits, or newer Technical Lead decisions.
3. **Verify Always On metadata:** Confirm `.agents/rules/project-continuity.md` has `trigger: always_on` YAML frontmatter and is active in Antigravity IDE **Customizations > Rules**.
4. **Preserve historical archive:** Older Phase 1–6 progress entries belong in `docs/agent-workflow/HANDOVER-ARCHIVE.md`; keep `TECHNICAL-LEAD-HANDOVER.md` concise and focused on the active milestone (`M0 + M1` pending Technical Lead review).

## Fresh Session Startup (10 Steps)

1. Read root `AGENTS.md`.
2. Read all active `.agents/rules/*.md` files.
3. Read `docs/agent-workflow/STATUS.md`.
4. Read `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`.
5. Read the authorized milestone in `docs/agent-workflow/REMEDIATION-QUEUE.md`.
6. Inspect actual source and Git status across `proapp`, `DirectorDashboard-BackEnd`, and `DirectorDashboard-Database`.
7. Understand backend and database contracts for the current task.
8. Resume only unfinished authorized work (do not start `M2` without explicit authorization).
9. Run relevant checks.
10. Update continuity files before stopping.
