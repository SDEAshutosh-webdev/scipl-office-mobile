# Phase 2 — Paste into Antigravity

Read AGENTS.md, .agents/rules/*.md, STATUS.md and Phase 2 in REMEDIATION-QUEUE.md. We are already in Phase 2. Inspect existing Phase 1/2 reports and current changes; do not restart Phase 1 or overwrite verified progress. If a genuine unresolved build or security blocker prevents safe work, report it and stop at that gate.

Continue only unfinished Phase 2 tasks: remove direct mock imports from screens, route employee/team/project/admin repositories through the central API client, introduce missing task/dashboard/attendance/division repositories and presentation hooks, remove hardcoded task identity filters, and enforce module boundaries. Keep the existing UI and development mock experience. Use the same transport path for mock and real APIs; no production fallback. Preserve existing contract behavior unless a minimal jointly approved change is required; full contract alignment belongs to Phase 3.

Work on one bounded slice at a time. Verify typecheck, lint, relevant tests, transport selection and affected screen behavior. Record actual results and update STATUS.md. Save docs/audits/PHASE-02-REMEDIATION-REPORT.md. Do not upgrade RN, install unrelated native libraries, add features, redesign UI or start Phase 3. Stop for review when Phase 2 is complete or blocked.

## Resume prompt
Read AGENTS.md, workspace rules, STATUS.md and Phase 2 in REMEDIATION-QUEUE.md. Verify recorded progress against current code. Resume only the next unfinished approved Phase 2 task; preserve completed fixes. Run checks, update status and stop at the review gate.
