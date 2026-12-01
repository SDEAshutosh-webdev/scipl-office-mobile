# Screen & Navigation Comparison: Current RN App vs. V58

## 1. Navigation Architecture
- **Current RN App (`src/navigation/`):**
  - `RootNavigator` -> `AuthNavigator` (`Login`), `AppLockScreen`, `MainTabNavigator`.
  - `MainTabNavigator` uses a floating safe-area tab bar (`Home, Compare, Trends, Alerts, Tasks` for org-scoped users; capability-driven `Home, Tasks, People, Attendance, Profile` for others).
  - `HomeNavigator`, `TaskNavigator`, `PeopleNavigator`, `ProfileNavigator` handle stack drill-downs (`DivisionDetail`, `TeamDetail`, `ProjectDetail`, `EmployeeDetail`, `TaskDetail`, `AssignTask`, `BulkAssign`, `RecurringAssign`, `AdminMatrix`, `AuditLog`, `ProfileSettings`).
- **V58 PWA (`index.html`):**
  - Single-page DOM router (`tab`, `detail`, `div`, `empSel`, `modal`) with 5 main executive tabs (`Home`, `Compare`, `Trends`, `Alerts`, `Tasks`) plus modal sheets for `Login/OTP/PIN`, `Task Form`, `Task Detail`, `Admin (Roles/People/Units)`, and `Settings`.
- **Alignment Recommendation:**
  - **KEEP** React Navigation stack/tab architecture completely.
  - Add a **Review / Approvals Queue** segment inside `TaskNavigator` (`TaskListScreen` or dedicated `ReviewQueueScreen`) rather than creating separate top-level tabs.
  - Keep `CompareTab` and `TrendsTab` disabled until their dedicated analytics sprint; keep `ProfileTab` / `AttendanceTab` reachable from Home header/attendance card for executive users.

## 2. Gate E Source-Based V58 Interactive Inspection Evidence
- **Headless Browser Interactive Capture:** `BLOCKED` (Playwright is not installed in the environment; headless Edge captures only unauthenticated `v58-initial-402x874.png` and `v58-desktop-1280x900.png` Login views).
- **Verified from `docs/references/phase-06/v58/extracted/index.html`:**
  - **MD / Manager / Employee Home:** `paint()` (`@990728`), `roleKey58()` (`@502300`), `switch58()` (`@502617`) — single UI adapting to role scope without workspace switching.
  - **Task Assignment & Quick Assign:** `qaApply()` (`@918994`) & `taskForm58()` (`@504836`) — voice/text quick assign, multi-recipient selection, workflow template selection, days-required auto-priority (`prioByDays`).
  - **Task Acceptance & Details:** `task58()` (`@503213`), `mutate()` (`@275982`) — explicit `accept` (`assigned -> accepted`), `start` (`accepted -> working`), checklist/dependency/subtask submit gate.
  - **Review & Approval Queues:** `taskBoard()` (`@937080`), `taskBoard2()` (`@946195`), `stagePerm` (`@268792`) — stage-specific queues (`review`, `qa`, `qc`, `approval`, `verification`).
  - **Hold & Extension Requests:** `actions()` (`@270939`) — `requestHold`/`approveHold`/`denyHold` and `requestExtension`/`approveExtension`/`denyExtension`.
  - **Employee & Org Navigation:** `unitsView()` (`@499348`), `goEmp()` (`@929273`).
  - **Administration & Settings:** `admin()` (`@488585`), `roles()` (`@489215`), `settings()` (`@486223`).
