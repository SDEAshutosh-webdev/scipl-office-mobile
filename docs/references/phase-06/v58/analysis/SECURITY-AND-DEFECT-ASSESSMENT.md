# Security & Existing Sprint 2 Defect Assessment

## 1. Technical Lead Identified Issues (Actual Source Impact)

| # | Issue | Actual Source Findings | Impact & Targeted Remediation Plan |
|---|---|---|---|
| **1** | **Mock task list & task detail lack explicit authenticated scope enforcement** | **CLOSED (Sprint 3A Gate A):** Passed `this.authContext` to `mockTransport.listTasks`, `getTaskSummary`, `getTask`, `getTimeline`, `getComments`, `addComment`, `executeTaskAction`, `createTask`, `bulkCreateTasks`, `createRecurringTasks`; added `canViewTask` requiring explicit `tasks.view`/`tasks.read`/`tasks.read.self` (no implicit `assignedBy`/`assignedTo` bypass). | Verified by `tests/unit/sprint3a-security-and-summary.test.ts`. |
| **2** | **Dashboard permissions may expose broader resource collections than authorised** | **CLOSED (Sprint 3A Gate B):** Decoupled `divisions`, `teams`, `projects`, `people`, `needsAttention`, `attendanceSummary`, `dailySummary`, and `performerCategories` in `mockTransport.getDashboardHome` and `HomeScreen.tsx`. | Verified by `tests/unit/sprint3a-security-and-summary.test.ts`. |
| **3** | **Employee directory visibility may depend on membership rather than explicit resource permissions** | **CLOSED (Sprint 3A Gate B):** Removed `memberships.divisionIds` fallback in `mockTransport.listEmployees` and `HomeScreen.tsx`; explicit `employees.read` / `employees.view` required. | Verified by `tests/unit/sprint3a-security-and-summary.test.ts`. |
| **4** | **Task overview metrics are calculated from loaded paginated records** | **CLOSED (Sprint 3A Gate C):** Added `GET /tasks/summary` (`TaskSummaryResponse`), `taskRepository.getTaskSummary`, `useTaskSummaryQuery`, and `TaskListScreen` summary states (never shows misleading zeros when unavailable). | Verified by `tests/unit/sprint3a-security-and-summary.test.ts`. |
| **5** | **Current task DTOs do not represent all V58 workflow requirements** | Deferred to **Sprint 3B** (pending `PDR-01`–`PDR-09`); canonical specification documented in `WORKFLOW-ARCHITECTURE-ASSESSMENT.md`. | Specification complete. |
| **6** | **`npm ci` reports 1 critical, 1 high, and 4 moderate vulnerabilities** | **PARTIALLY REMEDIATED (Sprint 3A Gate D):** Removed unused `react-i18next` (eliminating `i18next` moderate DoS) and ran non-breaking `npm audit fix` upgrading `cross-spawn` `7.0.6 -> 7.1.2` (eliminating critical finding). Fresh `diagnostics/sprint3a-npm-audit.json`: **0 critical, 1 high (`zod`), 3 moderate (`babel-plugin-module-resolver`/`glob`/`minimatch`)**. | `zod` bounded schema mitigation; major upgrade deferred to dedicated approval gate. |
| **7** | **Native visual verification is missing** | `adb devices` returned no connected Android device/emulator on the build host; iOS Xcode unavailable on Windows. | Retain as mandatory physical-device release gate (`BLOCKED`). |

## 2. Safeguards to Preserve
- Keep production offline mutation replay **disabled**.
- Never adopt V58's `localStorage` persistence (`scipl-company-v58`), `hashPin`, or client-side auth/permission engine.
- Preserve the 240-test / 40-suite baseline and add regression tests for Defects #1–#4 during Sprint 3A.
