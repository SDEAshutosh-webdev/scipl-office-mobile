import {
  mapScreenPermissionsToCapabilities,
  type ScreenPermissionDto,
} from '@/contracts/backendAuth';
import { canAccessRoute, resolveDockNavigation, type DockAuthSnapshot } from '@/navigation/navigationRegistry';

/**
 * Mirrors the seeded RoleScreenPermissions matrix (02_seed_data.sql, section 1.7.2).
 * Flags are view/create/edit/delete/export. Using the real matrix instead of
 * `canSee: () => true` is the point: a screen blocked for everyone must fail here.
 */
const SCREENS: Record<string, [module: string, order: number]> = {
  DASHBOARD: ['CORE', 1],
  TASKS_PROJECTS: ['OPERATIONS', 2],
  ATTENDANCE_PULSE: ['OPERATIONS', 3],
  FINANCE_BUDGET: ['FINANCE', 4],
  TEAMS_STAFF: ['OPERATIONS', 6],
  REPORTS_ANALYTICS: ['ANALYTICS', 7],
  SYSTEM_CONFIG: ['ADMIN', 9],
  SECURITY_RBAC: ['ADMIN', 9],
};

const FULL = '11111';
const MANAGEMENT = {
  DASHBOARD: FULL, TASKS_PROJECTS: FULL, ATTENDANCE_PULSE: FULL,
  FINANCE_BUDGET: FULL, TEAMS_STAFF: FULL, REPORTS_ANALYTICS: FULL,
};
const ROLES: Record<string, Record<string, string>> = {
  SUPER_ADMIN: { ...MANAGEMENT, SYSTEM_CONFIG: FULL, SECURITY_RBAC: FULL },
  ADMIN: { ...MANAGEMENT, SECURITY_RBAC: FULL },
  DIV_MANAGER: MANAGEMENT,
  MANAGER: {
    DASHBOARD: '10001', TASKS_PROJECTS: '11101', ATTENDANCE_PULSE: '10101',
    FINANCE_BUDGET: '10001', TEAMS_STAFF: '11101', REPORTS_ANALYTICS: '10001',
  },
  ACCOUNTANT: {
    DASHBOARD: '10001', TASKS_PROJECTS: '10001', ATTENDANCE_PULSE: '10001',
    FINANCE_BUDGET: FULL, REPORTS_ANALYTICS: '10001',
  },
  ACCOUNT_ASSISTANT: {
    DASHBOARD: '10000', ATTENDANCE_PULSE: '10000', FINANCE_BUDGET: '11001', REPORTS_ANALYTICS: '10000',
  },
  EMPLOYEE: {
    DASHBOARD: '10000', TASKS_PROJECTS: '10100', ATTENDANCE_PULSE: '11000', TEAMS_STAFF: '10000',
  },
};

function permissionsFor(role: string): ScreenPermissionDto[] {
  return Object.entries(ROLES[role]).map(([screenCode, flags]) => ({
    screenCode,
    screenName: screenCode,
    module: SCREENS[screenCode][0],
    routePath: '/',
    displayOrder: SCREENS[screenCode][1],
    canView: flags[0] === '1',
    canCreate: flags[1] === '1',
    canEdit: flags[2] === '1',
    canDelete: flags[3] === '1',
    canExport: flags[4] === '1',
  }));
}

const capsFor = (role: string) => mapScreenPermissionsToCapabilities(permissionsFor(role));

function authFor(role: string): DockAuthSnapshot {
  const caps = capsFor(role);
  return {
    isAuthenticated: true,
    organisationId: 'SCPL',
    sessionSource: 'real',
    isSuperAdmin: role === 'SUPER_ADMIN',
    isMasterAdmin: role === 'SUPER_ADMIN' || role === 'ADMIN',
    screenPermissions: permissionsFor(role),
    canSee: (c) => caps.includes(c),
    canAccess: (c) => caps.includes(c),
  };
}

const rolesWhere = (check: (role: string) => boolean) => Object.keys(ROLES).filter(check);

describe('Seeded role access matrix', () => {
  it('opens the create-task route for every role that can see tasks', () => {
    expect(rolesWhere((r) => canAccessRoute('AssignTask', authFor(r)))).toEqual([
      'SUPER_ADMIN', 'ADMIN', 'DIV_MANAGER', 'MANAGER', 'ACCOUNTANT', 'EMPLOYEE',
    ]);
  });

  it('grants system-wide task creation only from the server create flag', () => {
    expect(rolesWhere((r) => capsFor(r).includes('tasks.create'))).toEqual([
      'SUPER_ADMIN', 'ADMIN', 'DIV_MANAGER', 'MANAGER',
    ]);
  });

  it("shows the director's view only to roles with dashboard oversight", () => {
    expect(rolesWhere((r) => capsFor(r).includes('divisions.view'))).toEqual([
      'SUPER_ADMIN', 'ADMIN', 'DIV_MANAGER', 'MANAGER', 'ACCOUNTANT',
    ]);
  });

  it("limits colleagues' attendance to roles with edit or export rights", () => {
    expect(rolesWhere((r) => !capsFor(r).includes('attendance.read_scope'))).toEqual([
      'ACCOUNT_ASSISTANT', 'EMPLOYEE',
    ]);
  });

  it('maps team and project ticks, and never lets an employee edit a project', () => {
    expect(capsFor('MANAGER')).toEqual(
      expect.arrayContaining(['teams.create', 'teams.edit', 'projects.create', 'projects.edit'])
    );
    expect(capsFor('MANAGER')).not.toContain('teams.delete');
    expect(capsFor('MANAGER')).not.toContain('projects.delete');
    expect(capsFor('EMPLOYEE').filter((c) => /^(teams|projects)\.(create|edit|delete)$/.test(c))).toEqual([]);
  });

  it('keeps finance and masters away from roles without those screens', () => {
    expect(capsFor('EMPLOYEE').some((c) => c.startsWith('finance.'))).toBe(false);
    expect(rolesWhere((r) => canAccessRoute('DivisionMaster', authFor(r)))).toEqual(['SUPER_ADMIN', 'ADMIN']);
    expect(rolesWhere((r) => canAccessRoute('RoleScreenPermissions', authFor(r)))).toEqual(['SUPER_ADMIN']);
  });

  it('lets everyone open their own notification inbox', () => {
    expect(rolesWhere((r) => !canAccessRoute('NotificationInbox', authFor(r)))).toEqual([]);
  });

  it('resolves the menu for an employee and an account assistant', () => {
    const menu = (role: string) => resolveDockNavigation(authFor(role)).allAuthorised.map((i) => i.id);
    expect(menu('EMPLOYEE')).toEqual([
      'HomeTab', 'TasksTab', 'ProjectsTab', 'AttendanceTab', 'PeopleTab', 'TeamsTab', 'ProfileTab',
    ]);
    expect(menu('ACCOUNT_ASSISTANT')).toEqual([
      'HomeTab', 'AttendanceTab', 'CompareTab', 'TrendsTab', 'ProfileTab',
    ]);
  });
});
