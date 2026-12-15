import type { ScreenPermissionDto } from '@/contracts/backendAuth';
import type { MainTabParamList } from './navigation.types';
import { SCREEN_CODES } from './screenCodes';

export type DockScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';
export type DockDestinationId = keyof MainTabParamList;

export interface DockAuthSnapshot {
  isAuthenticated: boolean;
  isRestoring?: boolean;
  organisationId: string | null;
  sessionSource?: 'real' | null;
  isMasterAdmin?: boolean;
  isSuperAdmin?: boolean;
  screenPermissions?: readonly ScreenPermissionDto[];
  canSee: (capability: string) => boolean;
  canAccess: (
    capability: string,
    targetScopeType: DockScopeType,
    targetScopeId?: string | null,
    targetOrgId?: string | null
  ) => boolean;
}

/**
 * Capability requirements for both top-level tabs and nested routes/deep links.
 * Null means baseline authenticated access.
 */
export const ROUTE_CAPABILITY_MATRIX: Record<string, string[] | null> = {
  HomeTab: null,
  Home: null,
  ProfileTab: null,
  ProfileSettings: null,
  ...(__DEV__ ? { ComponentPlayground: null } : {}),

  TasksTab: [
    'tasks.read.self',
    'tasks.read',
    'tasks.view',
    'tasks.assign',
    'tasks.assign.bulk',
    'tasks.manage',
  ],
  TaskList: [
    'tasks.read.self',
    'tasks.read',
    'tasks.view',
    'tasks.assign',
    'tasks.assign.bulk',
    'tasks.manage',
  ],
  TaskDetail: [
    'tasks.read.self',
    'tasks.read',
    'tasks.view',
    'tasks.assign',
    'tasks.assign.bulk',
    'tasks.manage',
  ],
  // Squad roles (e.g. LEAD) can create tasks without a system-level create flag, so the route
  // follows task visibility; AssignTaskScreen enforces the create permission itself.
  AssignTask: ['tasks.create', 'tasks.read', 'tasks.assign', 'tasks.manage'],
  BulkAssign: ['tasks.assign.bulk', 'tasks.assign_bulk', 'tasks.assign'],
  RecurringAssign: ['tasks.assign', 'tasks.schedule', 'tasks.manage'],

  TeamsTab: ['teams.view', 'teams.read', 'teams.manage'],
  TeamList: ['teams.view', 'teams.read', 'teams.manage'],
  TeamDetail: ['teams.view', 'teams.read', 'teams.manage'],

  ProjectsTab: ['projects.view', 'projects.read', 'projects.manage'],
  ProjectList: ['projects.view', 'projects.read', 'projects.manage'],
  ProjectDetail: ['projects.view', 'projects.read', 'projects.manage'],

  AttendanceTab: [
    'attendance.view',
    'attendance.read',
    'attendance.read.self',
    'attendance.manage',
  ],
  Attendance: [
    'attendance.view',
    'attendance.read',
    'attendance.read.self',
    'attendance.manage',
  ],

  PeopleTab: ['employees.read', 'employees.view'],
  EmployeeDirectory: ['employees.read', 'employees.view'],
  EmployeeDetail: ['employees.read', 'employees.view'],

  DivisionDetail: ['divisions.view', 'divisions.read', 'dashboard.view'],

  AlertsTab: ['notifications.view', 'notifications.read', 'alerts.view'],
  NotificationInbox: ['notifications.view', 'notifications.read', 'alerts.view'],

  CompareTab: ['analytics.compare', 'analytics.view'],
  TrendsTab: ['analytics.trends', 'analytics.view'],

  AdminMatrix: [
    'roles.read',
    'roles.manage',
    'employees.manage',
    'org.units.manage',
    'delegations.read',
    'delegations.manage',
    'admins.manage_delegations',
    'audit.view',
    'config.manage',
    'admin.view',
    'admin.manage',
  ],
  AuditLog: ['audit.view', 'admin.audit.view'],
  OrgManagement: ['org.units.manage', 'divisions.manage', 'teams.manage', 'projects.manage'],
  EmployeeManagement: ['employees.manage'],
  RoleManagement: ['roles.read', 'roles.manage'],
  DelegationManagement: ['delegations.read', 'delegations.manage', 'admins.manage_delegations'],

  MastersTab: ['masters.super_admin', 'masters.view', 'roles.read', 'config.manage'],
  MastersHub: ['masters.super_admin'],
  DivisionMaster: ['masters.super_admin'],
  DepartmentMaster: ['masters.super_admin'],
  MunicipalCorporationMaster: ['masters.super_admin'],
  RoleMaster: ['masters.super_admin'],
  ScreenMaster: ['masters.super_admin'],
  RoleScreenPermissions: ['masters.super_admin'],
  TeamMemberRoleMaster: ['masters.super_admin'],
  TeamRolePermissions: ['masters.super_admin'],
  WorkStatusMaster: ['masters.super_admin'],
  WorkItemTypeMaster: ['masters.super_admin'],
  WorkPriorityMaster: ['masters.super_admin'],
  WorkSeverityMaster: ['masters.super_admin'],
  WorkDependencyTypeMaster: ['masters.super_admin'],
  WorkHistoryChangeTypeMaster: ['masters.super_admin'],
};

const MASTER_ADMIN_ROUTES = new Set<string>([
  'MastersHub',
  'DivisionMaster',
  'DepartmentMaster',
  'MunicipalCorporationMaster',
  'RoleMaster',
  'ScreenMaster',
  'TeamMemberRoleMaster',
  'TeamRolePermissions',
  'WorkStatusMaster',
  'WorkItemTypeMaster',
  'WorkPriorityMaster',
  'WorkSeverityMaster',
  'WorkDependencyTypeMaster',
  'WorkHistoryChangeTypeMaster',
]);

const SUPER_ADMIN_ONLY_ROUTES = new Set<string>([
  'RoleScreenPermissions',
]);

const UNAVAILABLE_ROUTES = new Set<string>(['EmployeeManagement']);
const BASELINE_AUTHENTICATED_ROUTES = new Set<string>([
  'HomeTab',
  'Home',
  'ProfileTab',
  'ProfileSettings',
  'ComponentPlayground',
  // GET /api/Notifications only ever returns the signed-in user's own inbox.
  'NotificationInbox',
]);

const ROUTE_SCREEN_CODE_MAP: Record<string, string[]> = {
  HomeTab: SCREEN_CODES.home,
  Home: SCREEN_CODES.home,
  ProfileTab: SCREEN_CODES.profile,
  ProfileSettings: SCREEN_CODES.profile,
  TasksTab: SCREEN_CODES.tasks,
  TaskList: SCREEN_CODES.tasks,
  TaskDetail: SCREEN_CODES.tasks,
  TeamsTab: SCREEN_CODES.teams,
  TeamList: SCREEN_CODES.teams,
  TeamDetail: SCREEN_CODES.teams,
  ProjectsTab: SCREEN_CODES.projects,
  ProjectList: SCREEN_CODES.projects,
  ProjectDetail: SCREEN_CODES.projects,
  AttendanceTab: SCREEN_CODES.attendance,
  Attendance: SCREEN_CODES.attendance,
  PeopleTab: SCREEN_CODES.people,
  EmployeeDirectory: SCREEN_CODES.people,
  EmployeeDetail: SCREEN_CODES.people,
  AlertsTab: SCREEN_CODES.alerts,
  CompareTab: SCREEN_CODES.compare,
  TrendsTab: SCREEN_CODES.trends,
};

/**
 * Independent route-level capability guard (never relies on dock visibility).
 * Fails closed for unknown, unauthenticated, or restoring routes.
 */
export function canAccessRoute(routeName: string, auth: DockAuthSnapshot): boolean {
  if (!auth.isAuthenticated || auth.isRestoring) {
    return false;
  }
  if (UNAVAILABLE_ROUTES.has(routeName)) {
    return false;
  }
  if (BASELINE_AUTHENTICATED_ROUTES.has(routeName)) {
    const mappedCodes = ROUTE_SCREEN_CODE_MAP[routeName];
    if (mappedCodes && auth.screenPermissions && auth.screenPermissions.length > 0) {
      const codeSet = new Set(mappedCodes);
      const matches = auth.screenPermissions.filter((p) =>
        codeSet.has(p.screenCode?.trim().toUpperCase())
      );
      if (matches.length > 0 && !matches.some((m) => m.canView)) {
        return false;
      }
    }
    return true;
  }
  if (SUPER_ADMIN_ONLY_ROUTES.has(routeName)) {
    return auth.sessionSource === 'real' && Boolean(auth.isSuperAdmin);
  }
  if (MASTER_ADMIN_ROUTES.has(routeName)) {
    return auth.sessionSource === 'real' && Boolean(auth.isMasterAdmin ?? auth.isSuperAdmin);
  }
  const required = ROUTE_CAPABILITY_MATRIX[routeName];
  if (!required || required.length === 0) {
    return false;
  }
  if (routeName === 'MastersTab') {
    const isAdmin = auth.sessionSource === 'real' && Boolean(auth.isMasterAdmin ?? auth.isSuperAdmin);
    if (isAdmin) return true;
  }
  const mappedCodes = ROUTE_SCREEN_CODE_MAP[routeName];
  if (mappedCodes && auth.screenPermissions) {
    const codeSet = new Set(mappedCodes);
    const hasScreenView = auth.screenPermissions.some(
      (p) => codeSet.has(p.screenCode?.trim().toUpperCase()) && p.canView
    );
    if (hasScreenView) return true;
  }
  return required.some((cap) => auth.canSee(cap));
}
