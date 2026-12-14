---
trigger: always_on
description: SCIPL full-stack continuity, M0-M7 roadmap, review gates and evidence handover
---
# Project continuity and full-stack delivery

- **Permanent Agent Startup Workflow:** Every new agent session must:
  1. Read root `AGENTS.md`.
  2. Read applicable active `.agents/rules/*.md` files.
  3. Read current `docs/agent-workflow/STATUS.md`.
  4. Read current `docs/agent-workflow/TECHNICAL-LEAD-HANDOVER.md`.
  5. Read the authorized milestone in `docs/agent-workflow/REMEDIATION-QUEUE.md`.
  6. Inspect actual source and Git status across `proapp`, `DirectorDashboard-BackEnd`, and `DirectorDashboard-Database`.
  7. Understand backend and database contracts for the current task.
  8. Resume only unfinished authorized work.
  9. Run relevant checks.
  10. Update continuity after completing the task.
- **Source of Truth:** Current source code and actual `DirectorDashboard-BackEnd` / `DirectorDashboard-Database` contracts supersede historical provisional contracts and obsolete phase roadmaps. Historical archives (`docs/agent-workflow/HANDOVER-ARCHIVE.md`) preserve history without forcing every new session to re-read old phase logs.
- **Execution Discipline:** Never automatically restart project discovery, never self-approve a milestone, and stop when a genuine security, data integrity, or contract blocker prevents safe continuation. Do not repeatedly ask the Product Owner questions already answered in approved documentation.
- **Combined Milestones:** For an explicitly authorised combined cycle (e.g., M0/M1), automatically continue between internal acceptance gates after checks pass, and stop at the combined Technical Lead review gate.
- **Incremental Backend Integration Workflow:** Whenever a new backend revision/ZIP is delivered: (1) identify revision & affected APIs, (2) inspect changed source & contracts, (3) identify affected frontend consumers, (4) align DTOs/repositories, (5) integrate functionality, (6) verify actual API behavior, (7) update regression tests, and (8) update `API-READINESS-REGISTER.md` and continuity docs. Do not request backend architecture rewrites to preserve outdated frontend assumptions.
- **Git & Repository Hygiene:** Preserve unrelated working-tree changes. Do not reset, force-push, enable CI/CD, or alter repository policies. Do not modify `DirectorDashboard-BackEnd` or `DirectorDashboard-Database` without separate authorization.
- **Honest Evidence:** Distinguish `PASS`, `FAIL`, `BLOCKED`, and `NOT TESTED`. Never conflate compilation or mocked tests with live backend or physical-device verification. Never include secrets, tokens, or employee-sensitive data in logs or review packages.
