# SCIPL Office — Project Rediscovery & Technical Lead Handover

**Date:** 2026-12-14  
**Repository:** `https://github.com/SDEAshutosh-webdev/scipl-office-mobile.git` (`main` @ `2778a3f2ec35b5984bf30a3385d51b7cc947a805`)  
**Scope:** Strictly read-only inspection, analysis, fresh verification, and Technical Lead handover packaging. Zero source/business-logic/dependency modifications were made.

## Reading Order for the Technical Lead

1. [01-EXECUTIVE-SUMMARY.md](./01-EXECUTIVE-SUMMARY.md) — High-level verdict, critical discoveries since `54c2f82`, mock-removal impact, and backend readiness.
2. [02-CURRENT-GIT-BASELINE.md](./02-CURRENT-GIT-BASELINE.md) — Branch, commit history, uncommitted working-tree delta, and freeze-status reality check.
3. [03-ACTUAL-PROJECT-STRUCTURE.md](./03-ACTUAL-PROJECT-STRUCTURE.md) — Actual source, test, web, Android, iOS, and docs layout.
4. [04-ARCHITECTURE-AND-DEPENDENCIES.md](./04-ARCHITECTURE-AND-DEPENDENCIES.md) — RN `0.88.1` / React `19.3.0` / New Architecture / Hermes, dependency diagram, and architectural deviations.
5. [05-MOCK-DATA-REMOVAL-AUDIT.md](./05-MOCK-DATA-REMOVAL-AUDIT.md) — **Highest priority:** exact inventory of removed vs. remaining dev-mock paths and resulting broken/empty states.
6. [06-API-AND-BACKEND-READINESS.md](./06-API-AND-BACKEND-READINESS.md) — Complete endpoint inventory (47+ HTTP calls) and classification.
7. [07-SCREEN-AND-INTERACTION-INVENTORY.md](./07-SCREEN-AND-INTERACTION-INVENTORY.md) — Screen-by-screen audit of all 26 screens.
8. [08-AUTHENTICATION-AND-RBAC-AUDIT.md](./08-AUTHENTICATION-AND-RBAC-AUDIT.md) — Unified session, scoped RBAC, `devMockLogin` capability mismatch, and cache isolation.
9. [09-TASK-AND-WORKFLOW-ENGINE.md](./09-TASK-AND-WORKFLOW-ENGINE.md) — `src/shared/workflow/` templates, canonical actions, SoD, batches, and department extensibility.
10. [10-NATIVE-CAPABILITY-STATUS.md](./10-NATIVE-CAPABILITY-STATUS.md) — Android/iOS/Web native engines classification.
11. [11-PRODUCT-DECISION-ALIGNMENT.md](./11-PRODUCT-DECISION-ALIGNMENT.md) — Alignment of `PDR-01`..`PDR-10` and documentation contradictions.
12. [12-LATEST-DESIGN-GAP-MATRIX.md](./12-LATEST-DESIGN-GAP-MATRIX.md) — Current code vs. 12 latest Director Performance App requirements.
13. [13-SECURITY-AND-TECHNICAL-DEBT.md](./13-SECURITY-AND-TECHNICAL-DEBT.md) — Evidence-backed security findings, `npm audit`, and technical debt.
14. [14-TEST-AND-BUILD-VERIFICATION.md](./14-TEST-AND-BUILD-VERIFICATION.md) — Fresh execution results (`tsc`, `eslint`, `jest`, Metro, `web:build`, `doctor`, `npm audit`, Android Gradle).
15. [15-OPEN-QUESTIONS-AND-BLOCKERS.md](./15-OPEN-QUESTIONS-AND-BLOCKERS.md) — Unresolved subordinate business rules, contract gaps, and hardware/backend blockers.
16. [16-RECOMMENDED-NEXT-STEPS.md](./16-RECOMMENDED-NEXT-STEPS.md) — Sequenced strategy options for Technical Lead decision.
17. [17-TECHNICAL-LEAD-HANDOVER.md](./17-TECHNICAL-LEAD-HANDOVER.md) — Formal handover ledger, evidence index, and review gate checklist.

## Evidence & Source Snapshot

- `evidence/` contains fresh command logs (`typecheck.log`, `lint.log`, `jest.log`, `metro-bundle.log`, `web-build.log`, `doctor.log`, `adb-devices.log`, `npm-audit.json`, `android-gradle.log`), Git diffs (`git-diff-since-54c2f82.patch`, `git-diff-uncommitted.patch`), `package.json`, `package-lock.json`, sanitised `.env` (`env-sanitised.txt`), key source excerpts (`evidence/source-excerpts/`), and a sanitised source snapshot (`evidence/source-snapshot/`).
- `SHA256-MANIFEST.txt` lists SHA-256 checksums for all files in this package using repository-relative paths.
