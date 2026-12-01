import { MainTabParamList } from './navigation.types';

export type DockScopeType = 'organisation' | 'division' | 'team' | 'project' | 'self';

export type DockDestinationId = keyof MainTabParamList;

export interface DockDestinationDefinition {
  id: DockDestinationId;
  labelKey: string;
  iconName: string;
  priority: number;
  availableInCurrentBuild: boolean;
  /** If true, always visible to any authenticated employee. */
  alwaysVisible?: boolean;
  /** Visible when user holds ANY of these capabilities across any active scope. */
  anyCapability?: string[];
  /** Visible when user holds executive org-level dashboard/division scope. */
  requiresExecutiveOrgScope?: boolean;
  /** Hidden from primary executive dock when executive org-level scope is active (accessible via Profile/Home or overflow). */
  hideWhenExecutiveOrgScope?: boolean;
  badgeSource?: 'alerts';
}

export interface DockAuthSnapshot {
  isAuthenticated: boolean;
  organisationId: string | null;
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
  isExecutiveNav: boolean;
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
    alwaysVisible: true,
  },
  {
    id: 'CompareTab',
    labelKey: 'nav.compare',
    iconName: 'BarChart2',
    priority: 30,
    availableInCurrentBuild: false,
    requiresExecutiveOrgScope: true,
  },
  {
    id: 'TrendsTab',
    labelKey: 'nav.trends',
    iconName: 'TrendingUp',
    priority: 40,
    availableInCurrentBuild: false,
    requiresExecutiveOrgScope: true,
  },
  {
    id: 'AlertsTab',
    labelKey: 'nav.alerts',
    iconName: 'Bell',
    priority: 50,
    availableInCurrentBuild: true,
    requiresExecutiveOrgScope: true,
    badgeSource: 'alerts',
  },
  {
    id: 'PeopleTab',
    labelKey: 'nav.people',
    iconName: 'Users',
    priority: 60,
    availableInCurrentBuild: true,
    anyCapability: ['employees.read', 'employees.view'],
    hideWhenExecutiveOrgScope: true,
  },
  {
    id: 'AttendanceTab',
    labelKey: 'nav.attendance',
    iconName: 'Calendar',
    priority: 70,
    availableInCurrentBuild: true,
    alwaysVisible: true,
    hideWhenExecutiveOrgScope: true,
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
 * Resolves deduplicated, capability-driven dock destinations for the active unified session.
 * Enforces a maximum of 5 dock slots: when more than 5 authorised destinations exist,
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
      isExecutiveNav: false,
      safeFallbackRoute: 'HomeTab',
    };
  }

  const orgId = auth.organisationId;
  const isExecutiveNav =
    auth.canAccess('dashboard.view', 'organisation', orgId, orgId) ||
    auth.canAccess('divisions.view', 'organisation', orgId, orgId);

  const seen = new Set<DockDestinationId>();
  const authorised: ResolvedDockItem[] = [];

  const sorted = [...DOCK_DESTINATION_REGISTRY].sort((a, b) => a.priority - b.priority);

  for (const def of sorted) {
    if (seen.has(def.id)) {
      continue;
    }

    if (def.requiresExecutiveOrgScope && !isExecutiveNav) {
      continue;
    }

    if (def.hideWhenExecutiveOrgScope && isExecutiveNav) {
      continue;
    }

    let permitted = Boolean(def.alwaysVisible);
    if (!permitted && def.anyCapability && def.anyCapability.length > 0) {
      permitted = def.anyCapability.some((cap) => auth.canSee(cap));
    }
    if (!permitted && def.requiresExecutiveOrgScope && isExecutiveNav) {
      permitted = true;
    }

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
    isExecutiveNav,
    safeFallbackRoute: primaryItems[0]?.id || 'HomeTab',
  };
}
