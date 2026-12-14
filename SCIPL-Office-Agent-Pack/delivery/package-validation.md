# Package Validation & Verification Evidence

## Current Package Verification (`v2.1.0`, 2026-12-14)

- **Package Synchronization (`node scripts/sync-agent-packages.mjs --verify`):** Verified normalized content equality across all canonical-to-package pairs, `trigger: always_on` YAML frontmatter on all 5 workspace rules, and fresh SHA-256 `MANIFEST.sha256` files for all 3 distribution packages.
- **Latest M0/M1 Build & Test Evidence (`proapp` rev `b17cc7e` + M0/M1, 2026-12-14):**
  - `npm run typecheck`: **PASS** (exit `0`)
  - `npm run lint`: **PASS** (exit `0`)
  - `npm test -- --no-coverage`: **PASS** (**24/24 suites, 135/135 tests**, exit `0`)
  - `npm run web:build`: **PASS** (exit `0`)
  - Metro Android release bundle: **PASS** (exit `0`)
  - Android Debug & Release Gradle: **PASS** (exit `0`, `BUILD SUCCESSFUL in 1m 13s`)
  - Live Backend E2E (`M1-F03`) & Physical Android/iOS (`M1-F04`): **BLOCKED**

> **Historical Note (2026-11-27 Edition 1.0):** Earlier November 2026 validation checklists in this file predated the active full-stack repositories and are superseded by the current M0/M1 evidence above.
