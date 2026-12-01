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
