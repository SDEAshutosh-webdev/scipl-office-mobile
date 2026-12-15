import type { ScreenPermissionDto } from '@/contracts/backendAuth';
import {
  canAccessRoute,
  DockAuthSnapshot,
  DockDestinationId,
  DockScopeType,
  ROUTE_CAPABILITY_MATRIX,
} from './routeCapabilities';

export { canAccessRoute, ROUTE_CAPABILITY_MATRIX };
export type { DockAuthSnapshot, DockDestinationId, DockScopeType };

export type DockDestinationGroup = 'workspace' | 'insights' | 'administration' | 'profile';

export interface DockDestinationDefinition {
  id: DockDestinationId;
  labelKey: string;
  iconName: string;
  priority: number;
  group: DockDestinationGroup;
  availableInCurrentBuild: boolean;
  /** Baseline authenticated destination (Home, Profile). */
  alwaysVisible?: boolean;
  /** Backend ScreenPermissionDto.screenCode identifiers mapped to this local route. */
  screenCodes?: string[];
  /** Backend ScreenPermissionDto.module identifiers mapped to this local route. */
  modules?: string[];
  /** Visible when user holds ANY of these explicit capabilities. */
  anyCapability?: string[];
  badgeSource?: 'alerts';
}

export interface ResolvedDockItem extends DockDestinationDefinition {
  badgeCount?: number;
  effectiveOrder: number;
}

export interface DockNavigationPreferences {
  preferredNavOrder?: readonly DockDestinationId[];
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
    group: 'workspace',
    availableInCurrentBuild: true,
    alwaysVisible: true,
    screenCodes: ['DASHBOARD', 'HOME', 'OVERVIEW'],
    modules: ['DASHBOARD'],
  },
  {
    id: 'TasksTab',
    labelKey: 'nav.tasks',
    iconName: 'CheckSquare',
    priority: 20,
    group: 'workspace',
    availableInCurrentBuild: true,
    screenCodes: ['TASKS', 'TASKS_PROJECTS', 'MY_TASKS'],
    modules: ['TASKS'],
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
    group: 'workspace',
    availableInCurrentBuild: true,
    screenCodes: ['ATTENDANCE', 'ATTENDANCE_PULSE'],
    modules: ['ATTENDANCE'],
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
    group: 'workspace',
    availableInCurrentBuild: true,
    screenCodes: ['TEAMS_STAFF', 'PEOPLE', 'EMPLOYEES', 'DIRECTORY'],
    modules: ['PEOPLE'],
    anyCapability: ['employees.read', 'employees.view'],
  },
  {
    id: 'TeamsTab',
    labelKey: 'nav.teams',
    iconName: 'UsersRound',
    priority: 45,
    group: 'workspace',
    availableInCurrentBuild: true,
    screenCodes: ['TEAMS', 'TEAMS_STAFF'],
    modules: ['TEAMS'],
    anyCapability: ['teams.view', 'teams.read', 'teams.manage'],
  },
  {
    id: 'ProjectsTab',
    labelKey: 'nav.projects',
    iconName: 'FolderKanban',
    priority: 48,
    group: 'workspace',
    availableInCurrentBuild: true,
    screenCodes: ['PROJECTS'],
    modules: ['PROJECTS'],
    anyCapability: ['projects.view', 'projects.read', 'projects.manage'],
  },
  {
    id: 'AlertsTab',
    labelKey: 'nav.alerts',
    iconName: 'Bell',
    priority: 50,
    group: 'insights',
    availableInCurrentBuild: true,
    screenCodes: ['NOTIFICATIONS', 'ALERTS'],
    modules: ['NOTIFICATIONS'],
    anyCapability: ['notifications.view', 'notifications.read', 'alerts.view'],
    badgeSource: 'alerts',
  },
  {
    id: 'CompareTab',
    labelKey: 'nav.compare',
    iconName: 'BarChart2',
    priority: 60,
    group: 'insights',
    availableInCurrentBuild: true,
    screenCodes: ['REPORTS', 'REPORTS_ANALYTICS', 'COMPARE'],
    modules: ['ANALYTICS', 'REPORTS'],
    anyCapability: ['analytics.compare', 'analytics.view'],
  },
  {
    id: 'TrendsTab',
    labelKey: 'nav.trends',
    iconName: 'TrendingUp',
    priority: 70,
    group: 'insights',
    availableInCurrentBuild: true,
    screenCodes: ['REPORTS_ANALYTICS', 'TRENDS'],
    modules: ['ANALYTICS', 'REPORTS'],
    anyCapability: ['analytics.trends', 'analytics.view'],
  },
  {
    id: 'MastersTab',
    labelKey: 'nav.masters',
    iconName: 'SlidersHorizontal',
    priority: 75,
    group: 'administration',
    availableInCurrentBuild: true,
    screenCodes: ['MASTERS', 'SYSTEM_CONFIG', 'SECURITY_RBAC', 'MASTERS_HUB'],
    modules: ['MASTERS'],
    anyCapability: ['masters.super_admin', 'masters.view', 'roles.read', 'config.manage'],
  },
  {
    id: 'ProfileTab',
    labelKey: 'nav.profile',
    iconName: 'User',
    priority: 80,
    group: 'profile',
    availableInCurrentBuild: true,
    alwaysVisible: true,
    screenCodes: ['PROFILE', 'SETTINGS'],
    modules: ['PROFILE'],
  },
];

function findMatchingScreenPermissions(
  def: DockDestinationDefinition,
  screenPermissions: readonly ScreenPermissionDto[]
): ScreenPermissionDto[] {
  const codeSet = new Set((def.screenCodes ?? []).map((c) => c.toUpperCase()));
  const modSet = new Set((def.modules ?? []).map((m) => m.toUpperCase()));
  return screenPermissions.filter((perm) => {
    const code = perm.screenCode?.trim().toUpperCase();
    const mod = perm.module?.trim().toUpperCase();
    return (code && codeSet.has(code)) || (mod && modSet.has(mod));
  });
}

function isDestinationAuthorised(
  def: DockDestinationDefinition,
  auth: DockAuthSnapshot
): { permitted: boolean; backendOrder?: number } {
  const screenPerms = auth.screenPermissions;
  if (screenPerms && screenPerms.length > 0) {
    const matches = findMatchingScreenPermissions(def, screenPerms);
    const viewable = matches.filter((m) => m.canView);
    const backendOrder =
      viewable.length > 0
        ? Math.min(...viewable.map((m) => (m.displayOrder > 0 ? m.displayOrder : def.priority)))
        : undefined;

    if (def.alwaysVisible) {
      // Baseline authenticated route unless explicitly denied in backend matrix
      const explicitlyDenied = matches.length > 0 && viewable.length === 0;
      return { permitted: !explicitlyDenied, backendOrder };
    }

    if (viewable.length > 0) {
      return { permitted: true, backendOrder };
    }
    const hasCap = Boolean(def.anyCapability?.some((cap) => auth.canSee(cap)));
    return { permitted: hasCap, backendOrder };
  }

  if (def.alwaysVisible) {
    return { permitted: true };
  }
  const hasCap = Boolean(def.anyCapability?.some((cap) => auth.canSee(cap)));
  return { permitted: hasCap };
}

/**
 * Resolves deduplicated, backend-driven dock destinations for the active unified session.
 * Never grants access from user preferences or unimplemented server route strings.
 * Enforces a maximum of 5 dock slots: when >5 authorised destinations exist,
 * slots 1..4 hold the highest-priority items and slot 5 becomes the "More" overflow trigger.
 */
export function resolveDockNavigation(
  auth: DockAuthSnapshot,
  unreadAlertsCount: number = 0,
  preferences?: DockNavigationPreferences
): ResolvedDockNavigation {
  if (!auth.isAuthenticated || auth.isRestoring || !auth.organisationId) {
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
  const preferredOrder = preferences?.preferredNavOrder ?? [];

  for (const def of DOCK_DESTINATION_REGISTRY) {
    if (seen.has(def.id) || !def.availableInCurrentBuild) continue;
    const { permitted, backendOrder } = isDestinationAuthorised(def, auth);
    if (!permitted) continue;

    seen.add(def.id);
    authorised.push({
      ...def,
      effectiveOrder: backendOrder ?? def.priority,
      badgeCount:
        def.badgeSource === 'alerts' && unreadAlertsCount > 0 ? unreadAlertsCount : undefined,
    });
  }

  authorised.sort((a, b) => {
    const prefIdxA = preferredOrder.indexOf(a.id);
    const prefIdxB = preferredOrder.indexOf(b.id);
    if (prefIdxA !== -1 && prefIdxB !== -1) return prefIdxA - prefIdxB;
    if (prefIdxA !== -1) return -1;
    if (prefIdxB !== -1) return 1;
    if (a.effectiveOrder !== b.effectiveOrder) return a.effectiveOrder - b.effectiveOrder;
    return a.priority - b.priority;
  });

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
    safeFallbackRoute: primaryItems[0]?.id || 'ProfileTab',
  };
}
