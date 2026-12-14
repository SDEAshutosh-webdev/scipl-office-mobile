import { MainTabParamList } from './navigation.types';

export type DockScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';

export type DockDestinationId = keyof MainTabParamList;

export interface DockDestinationDefinition {
  id: DockDestinationId;
  labelKey: string;
  iconName: string;
  priority: number;
  availableInCurrentBuild: boolean;
  /** Baseline authenticated destination (Home, Profile). */
  alwaysVisible?: boolean;
  /** Visible when user holds ANY of these explicit capabilities. */
  anyCapability?: string[];
  badgeSource?: 'alerts';
}

export interface DockAuthSnapshot {
  isAuthenticated: boolean;
  organisationId: string | null;
  sessionSource?: 'real' | null;
  isMasterAdmin?: boolean;
  isSuperAdmin?: boolean;
  canSee: (capability: string) => boolean;
  canAccess: (
    capability: string,
    targetScopeType: DockScopeType,
    targetScopeId?: string | null,
    targetOrgId?: string | null
  ) => boolean;
}

export interface ResolvedDockItem extends DockDestinationDefinition {
  badgeCount?: number;
}

export interface ResolvedDockNavigation {
  allAuthorised: ResolvedDockItem[];
  primaryItems: ResolvedDockItem[];
  overflowItems: ResolvedDockItem[];
  hasOverflow: boolean;
  safeFallbackRoute: DockDestinationId;
}

export const MAX_PRIMARY_DOCK_SLOTS = 5;

export const DOCK_DESTINATION_REGISTRY: DockDestinationDefinition[] = [
  {
    id: 'HomeTab',
    labelKey: 'nav.home',
    iconName: 'Home',
    priority: 10,
    availableInCurrentBuild: true,
    alwaysVisible: true,
  },
  {
    id: 'TasksTab',
    labelKey: 'nav.tasks',
    iconName: 'CheckSquare',
    priority: 20,
    availableInCurrentBuild: true,
    anyCapability: [
      'tasks.read.self',
      'tasks.read',
      'tasks.view',
      'tasks.assign',
      'tasks.assign.bulk',
      'tasks.manage',
    ],
  },
  {
    id: 'AttendanceTab',
    labelKey: 'nav.attendance',
    iconName: 'Calendar',
    priority: 30,
    availableInCurrentBuild: true,
    anyCapability: [
      'attendance.view',
      'attendance.read',
      'attendance.read.self',
      'attendance.manage',
    ],
  },
  {
    id: 'PeopleTab',
    labelKey: 'nav.people',
    iconName: 'Users',
    priority: 40,
    availableInCurrentBuild: true,
    anyCapability: ['employees.read', 'employees.view'],
  },
  {
    id: 'AlertsTab',
    labelKey: 'nav.alerts',
    iconName: 'Bell',
    priority: 50,
    availableInCurrentBuild: true,
    anyCapability: ['notifications.view', 'notifications.read', 'alerts.view'],
    badgeSource: 'alerts',
  },
  {
    id: 'CompareTab',
    labelKey: 'nav.compare',
    iconName: 'BarChart2',
    priority: 60,
    availableInCurrentBuild: true,
    anyCapability: ['analytics.compare', 'analytics.view'],
  },
  {
    id: 'TrendsTab',
    labelKey: 'nav.trends',
    iconName: 'TrendingUp',
    priority: 70,
    availableInCurrentBuild: true,
    anyCapability: ['analytics.trends', 'analytics.view'],
  },
  {
    id: 'ProfileTab',
    labelKey: 'nav.profile',
    iconName: 'User',
    priority: 80,
    availableInCurrentBuild: true,
    alwaysVisible: true,
  },
];

/**
 * Capability requirements for both top-level tabs and nested routes/deep links.
 * Empty array or undefined means baseline authenticated access.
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
  AssignTask: ['tasks.assign', 'tasks.create', 'tasks.manage'],
  BulkAssign: ['tasks.assign.bulk', 'tasks.assign_bulk', 'tasks.assign'],
  RecurringAssign: ['tasks.assign', 'tasks.schedule', 'tasks.manage'],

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
  TeamList: ['teams.view', 'teams.read', 'teams.manage'],
  TeamDetail: ['teams.view', 'teams.read', 'teams.manage'],
  ProjectList: ['projects.view', 'projects.read', 'projects.manage'],
  ProjectDetail: ['projects.view', 'projects.read', 'projects.manage'],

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
  MastersHub: ['masters.super_admin'],
  DivisionMaster: ['masters.super_admin'],
  DepartmentMaster: ['masters.super_admin'],
  MunicipalCorporationMaster: ['masters.super_admin'],
  RoleMaster: ['masters.super_admin'],
  ScreenMaster: ['masters.super_admin'],
  RoleScreenPermissions: ['masters.super_admin'],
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

const UNAVAILABLE_ROUTES = new Set<string>();
const BASELINE_AUTHENTICATED_ROUTES = new Set<string>([
  'HomeTab',
  'Home',
  'ProfileTab',
  'ProfileSettings',
  'ComponentPlayground',
]);

/**
 * Independent route-level capability guard (never relies on dock visibility).
 * Fails closed for unknown or unregistered routes.
 */
export function canAccessRoute(routeName: string, auth: DockAuthSnapshot): boolean {
  if (!auth.isAuthenticated) {
    return false;
  }
  if (UNAVAILABLE_ROUTES.has(routeName)) {
    return false;
  }
  if (BASELINE_AUTHENTICATED_ROUTES.has(routeName)) {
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
    // Unknown protected route fails closed
    return false;
  }
  return required.some((cap) => auth.canSee(cap));
}

/**
 * Resolves deduplicated, capability-driven dock destinations for the active unified session.
 * Multi-role users receive the union of all authorised destinations.
 * Enforces a maximum of 5 dock slots: when >5 authorised destinations exist,
 * slots 1..4 hold the highest-priority items and slot 5 becomes the "More" overflow trigger.
 */
export function resolveDockNavigation(
  auth: DockAuthSnapshot,
  unreadAlertsCount: number = 0
): ResolvedDockNavigation {
  if (!auth.isAuthenticated) {
    return {
      allAuthorised: [],
      primaryItems: [],
      overflowItems: [],
      hasOverflow: false,
      safeFallbackRoute: 'HomeTab',
    };
  }

  const seen = new Set<DockDestinationId>();
  const authorised: ResolvedDockItem[] = [];

  const sorted = [...DOCK_DESTINATION_REGISTRY].sort((a, b) => a.priority - b.priority);

  for (const def of sorted) {
    if (seen.has(def.id)) {
      continue;
    }
    if (!def.availableInCurrentBuild) {
      continue;
    }

    const permitted = def.alwaysVisible
      ? true
      : Boolean(def.anyCapability && def.anyCapability.some((cap) => auth.canSee(cap)));

    if (!permitted) {
      continue;
    }

    seen.add(def.id);
    authorised.push({
      ...def,
      badgeCount:
        def.badgeSource === 'alerts' && unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
    });
  }

  const hasOverflow = authorised.length > MAX_PRIMARY_DOCK_SLOTS;
  const primaryItems = hasOverflow
    ? authorised.slice(0, MAX_PRIMARY_DOCK_SLOTS - 1)
    : authorised;
  const overflowItems = hasOverflow ? authorised.slice(MAX_PRIMARY_DOCK_SLOTS - 1) : [];

  return {
    allAuthorised: authorised,
    primaryItems,
    overflowItems,
    hasOverflow,
    safeFallbackRoute: primaryItems[0]?.id || 'HomeTab',
  };
}
