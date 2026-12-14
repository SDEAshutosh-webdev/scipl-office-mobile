#!/usr/bin/env node
/**
 * SCIPL Office — Source-File Size Budget Checker (300 physical lines default).
 * Prevents new handwritten TypeScript/TSX files from exceeding 300 lines
 * while tracking grandfathered exceptions scheduled for bounded refactoring.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const MAX_LINES = 300;

// Documented grandfathered exceptions (Gate S5 inventory).
// New files or refactored files must stay <= 300 lines.
const DOCUMENTED_EXCEPTIONS = new Map([
  ['src/features/dashboard/screens/HomeScreen.tsx', 902],
  ['src/features/tasks/screens/AssignTaskScreen.tsx', 813],
  ['src/features/masters/screens/RoleScreenPermissionsScreen.tsx', 764],
  ['src/shared/workflow/workflowEngine.ts', 683],
  ['src/engines/voice/voice.service.ts', 666],
  ['src/engines/offline/offline.service.ts', 658],
  ['src/features/masters/screens/WorkStatusMasterScreen.tsx', 651],
  ['src/features/tasks/screens/TaskDetailScreen.tsx', 650],
  ['src/features/masters/screens/MunicipalCorporationMasterScreen.tsx', 619],
  ['src/engines/attachments/attachment.service.ts', 616],
  ['src/features/masters/components/LevelColorMasterView.tsx', 601],
  ['src/contracts/models.ts', 600],
  ['src/features/tasks/screens/TaskListScreen.tsx', 586],
  ['src/engines/sync/sync.service.ts', 541],
  ['src/features/masters/screens/DepartmentMasterScreen.tsx', 534],
  ['src/features/masters/screens/WorkHistoryChangeTypeMasterScreen.tsx', 526],
  ['src/navigation/AdaptiveDockBar.tsx', 523],
  ['src/features/masters/screens/RoleMasterScreen.tsx', 517],
  ['src/features/masters/components/CodeNameDescOrderMasterView.tsx', 514],
  ['src/features/masters/screens/DivisionMasterScreen.tsx', 504],
  ['src/features/masters/screens/ScreenMasterScreen.tsx', 491],
  ['src/features/divisions/screens/DivisionDetailScreen.tsx', 466],
  ['src/features/administration/screens/RoleManagementScreen.tsx', 436],
  ['src/features/tasks/hooks/useTasks.ts', 420],
  ['src/features/masters/screens/MastersHubScreen.tsx', 378],
  ['src/features/administration/screens/EmployeeManagementScreen.tsx', 365],
  ['src/contracts/taskConfig.ts', 363],
  ['src/engines/feedback/feedback.service.ts', 362],
  ['src/core/query/keys.ts', 357],
  ['src/features/attendance/screens/AttendanceScreen.tsx', 355],
  ['src/features/masters/components/MasterListShell.tsx', 354],
  ['src/navigation/navigationRegistry.ts', 348],
  ['src/features/masters/hooks/useRbac.ts', 337],
  ['src/features/administration/screens/OrgManagementScreen.tsx', 334],
  ['src/features/dashboard/components/OperationalOverviewSection.tsx', 330],
  ['src/features/dashboard/components/QuickActionCard.tsx', 324],
  ['src/features/employees/components/ScopedEmployeeSearchPicker.tsx', 323],
  ['src/features/administration/screens/AdminMatrixScreen.tsx', 319],
  ['src/features/masters/hooks/useMasters.ts', 313],
  ['src/features/notifications/screens/NotificationInboxScreen.tsx', 304],
  ['src/features/employees/screens/EmployeeDetailScreen.tsx', 302],
  ['src/design-system/playground/ComponentPlaygroundScreen.tsx', 302],
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const violations = [];
for (const file of walk(SRC_DIR)) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/).length;
  if (lines > MAX_LINES) {
    const allowed = DOCUMENTED_EXCEPTIONS.get(rel);
    if (!allowed || lines > allowed) {
      violations.push({ rel, lines, allowed: allowed ?? MAX_LINES });
    }
  }
}

if (violations.length > 0) {
  console.error('Source-size budget violations (> 300 lines without exception):');
  for (const v of violations) {
    console.error(`  - ${v.rel}: ${v.lines} lines (limit: ${v.allowed})`);
  }
  process.exit(1);
}

console.log(`Source-size budget check passed (${DOCUMENTED_EXCEPTIONS.size} documented exceptions).`);
