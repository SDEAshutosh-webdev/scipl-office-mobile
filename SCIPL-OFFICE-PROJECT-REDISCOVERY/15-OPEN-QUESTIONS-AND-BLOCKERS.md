# 15 — Open Questions and Blockers

## 1. Unresolved Product & Subordinate Business Rules

1. **`PDR-01` (Pending):** Confirm permanent exclusion vs. future read-only ERP integration for payroll/payslips.
2. **`PDR-08` (Pending):** Decide whether checklist/dependency/subtask completion hard-blocks `submit` or emits a confirmation warning.
3. **Selfie-Attendance Policy (Latest Design #9):**
   - What is the exact definition of **"pending tasks"** (`Assigned` + `Accepted` + `InProgress` + `Hold`, or `Overdue` only)?
   - How is **"under their responsibility"** determined (direct reporting manager vs. division/team lead)?
   - What is the **attendance exception/override policy** if a manager is blocked from selfie check-in?
4. **Workforce Utilisation & Headcount (Latest Design #6, #8):**
   - Exact definition of **"unutilised staff"** (zero active tasks, below threshold, leave/holiday exclusions).
   - Exact definition of **"extra employees"** (unassigned headcount vs. over-budget headcount).
5. **Financial & ERP Boundaries (`PDR-10`, Latest Design #7):**
   - Exact accounting/ERP source system, fiscal-year cutoffs, recovery calculation formula, and project/team cost allocation rules.
6. **Survey / GIS / QC Domain Metrics (Latest Design #3–5):**
   - Authoritative definitions and formulas for division-wise numbering, survey, assisted, unassisted, plots, houses, QC, major mistakes, and minor mistakes.
7. **Department-Specific Workflows (Latest Design #11):**
   - Exact stage sequences and capability mappings for Site, GIS, HR, and IT departments.

## 2. Technical & Environment Blockers

1. **No Backend Server:** `API_BASE_URL` (`https://api.office.scipl.internal/api/v1`) is unreachable; no ASP.NET Core / SQL Server implementation exists.
2. **Physical Android Device / Emulator:** `adb devices -l` returned zero attached devices; physical runtime, camera, mic, biometrics, and audible/haptic feedback are **BLOCKED**.
3. **iOS Build & Runtime:** **BLOCKED** on Windows host (requires macOS + Xcode + CocoaPods).
4. **Uncommitted Working Tree & Missing Backend Kit ZIP:** 9 modified files + 2 untracked files + deleted `SCIPL-OFFICE-BACKEND-DEVELOPMENT-KIT.zip` need explicit disposition.
5. **Test Suite Deficit:** 37 test suites were deleted in `2778a3f`; only 16 unit suites (89 tests) remain.
