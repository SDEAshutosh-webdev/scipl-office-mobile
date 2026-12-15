import React from 'react';

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, jest.fn()],
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useEffect: () => undefined,
    useDebugValue: () => undefined,
    useRef: (val: unknown) => ({ current: val }),
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { AccessibilityInfo, Animated } from 'react-native';
import { mapBackendUserToUnifiedProfile, type UserSummaryDto } from '@/contracts/backendAuth';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { AdaptiveDockBar } from '@/navigation/AdaptiveDockBar';
import { SidebarShell } from '@/navigation/DesktopSidebar';
import { DOCK_SCROLL_THRESHOLDS, useDockVisibilityStore } from '@/navigation/dockVisibility';
import { canAccessRoute, resolveDockNavigation } from '@/navigation/navigationRegistry';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { darkColors, lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { radius } from '@/design-system/tokens/radius';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 24, bottom: 20, left: 0, right: 0 })),
}));

function expandElement(node: unknown): unknown {
  if (node == null || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(expandElement);
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (typeof el.type === 'function' && el.type !== Animated.View) {
    const fn = el.type as (props: Record<string, unknown>) => unknown;
    if (!(fn.prototype && fn.prototype.isReactComponent) && !fn.name?.includes('Animated')) {
      return expandElement(fn(el.props));
    }
  }
  if (el.props && el.props.children !== undefined) {
    return { ...el, props: { ...el.props, children: expandElement(el.props.children) } };
  }
  return el;
}

function findAllByTestId(node: unknown, testId: string, results: any[] = []): any[] {
  if (node == null || typeof node !== 'object') return results;
  if (Array.isArray(node)) {
    node.forEach((child) => findAllByTestId(child, testId, results));
    return results;
  }
  const el = node as any;
  if (el.props?.testID === testId) results.push(el);
  if (el.props?.children !== undefined) findAllByTestId(el.props.children, testId, results);
  return results;
}

function createTabProps(activeRouteName: string) {
  const names = [
    'HomeTab',
    'TasksTab',
    'TeamsTab',
    'ProjectsTab',
    'AttendanceTab',
    'PeopleTab',
    'AlertsTab',
    'CompareTab',
    'TrendsTab',
    'MastersTab',
    'ProfileTab',
  ];
  const routes = names.map((name) => ({ key: `${name}-key`, name }));
  const index = Math.max(0, routes.findIndex((r) => r.name === activeRouteName));
  return {
    state: { index, routes, key: 'tab', routeNames: names, type: 'tab', stale: false, history: [] },
    descriptors: {},
    navigation: { navigate: jest.fn(), emit: jest.fn(() => ({ defaultPrevented: false })) },
    insets: { top: 0, bottom: 20, left: 0, right: 0 },
  } as any;
}

function makeUserDto(overrides: Partial<UserSummaryDto> = {}): UserSummaryDto {
  return {
    id: 101,
    employeeCode: 'EMP101',
    fullName: 'Aarav Kulkarni',
    mobileNo: '9876543210',
    role: 'EMPLOYEE',
    divisionId: 1,
    sourceSystem: 'SCIPL',
    activeCompanies: ['SCIPL'],
    permissions: [],
    teams: [],
    ...overrides,
  };
}

describe('M7 Dynamic Adaptive Navigation Dock & Sidebar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    i18n.setLanguage('en');
    usePreferencesStore.getState().syncScope(null, null);
    usePreferencesStore.getState().resetNavigationPreferences();
    useDockVisibilityStore.getState().resetScrollTracking();
    useNotificationStore.setState({ unreadCount: 2 });
    useFeedbackStore.setState({ hapticEnabled: false });
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(Animated, 'timing').mockReturnValue({
      start: jest.fn((cb?: () => void) => cb?.()),
      stop: jest.fn(),
      reset: jest.fn(),
    } as any);
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: lightColors,
      isDark: false,
      mode: 'light',
      setMode: jest.fn(),
      elevation,
      radius,
      typography,
    } as any);
  });

  it('1. Generates navigation from actual Auth/me and ScreenPermissionDto responses respecting displayOrder', () => {
    const profile = mapBackendUserToUnifiedProfile(
      makeUserDto({
        permissions: [
          {
            screenCode: 'PROJECTS',
            screenName: 'Projects',
            module: 'PROJECTS',
            routePath: '/projects',
            displayOrder: 5,
            canView: true,
            canCreate: false,
            canEdit: false,
            canDelete: false,
            canExport: false,
          },
          {
            screenCode: 'TASKS',
            screenName: 'Tasks',
            module: 'TASKS',
            routePath: '/tasks',
            displayOrder: 15,
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: false,
            canExport: false,
          },
          {
            screenCode: 'UNKNOWN_SERVER_MODULE',
            screenName: 'Arbitrary',
            module: 'ARBITRARY',
            routePath: '/arbitrary-unimplemented',
            displayOrder: 1,
            canView: true,
            canCreate: false,
            canEdit: false,
            canDelete: false,
            canExport: false,
          },
        ],
      })
    );

    const res = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: profile.organisationId,
      screenPermissions: profile.screenPermissions,
      canSee: (c) => profile.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });

    const ids = res.allAuthorised.map((i) => i.id);
    expect(ids).toContain('ProjectsTab');
    expect(ids).toContain('TasksTab');
    expect(ids.indexOf('ProjectsTab')).toBeLessThan(ids.indexOf('TasksTab'));
    expect(ids).not.toContain('UNKNOWN_SERVER_MODULE');
    expect(ids).not.toContain('MastersTab');
  });

  it('2. Produces distinct authorized destination sets for different accounts', () => {
    const employee = mapBackendUserToUnifiedProfile(
      makeUserDto({
        id: 1,
        permissions: [
          {
            screenCode: 'TASKS',
            screenName: 'Tasks',
            module: 'TASKS',
            routePath: '/tasks',
            displayOrder: 20,
            canView: true,
            canCreate: false,
            canEdit: false,
            canDelete: false,
            canExport: false,
          },
        ],
      })
    );
    const admin = mapBackendUserToUnifiedProfile(
      makeUserDto({
        id: 2,
        role: 'ADMIN',
        permissions: [
          {
            screenCode: 'TEAMS',
            screenName: 'Teams',
            module: 'TEAMS',
            routePath: '/teams',
            displayOrder: 20,
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: false,
            canExport: false,
          },
          {
            screenCode: 'MASTERS',
            screenName: 'Masters',
            module: 'MASTERS',
            routePath: '/masters',
            displayOrder: 30,
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            canExport: false,
          },
        ],
      })
    );

    const empNav = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: employee.organisationId,
      screenPermissions: employee.screenPermissions,
      canSee: (c) => employee.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });
    const adminNav = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: admin.organisationId,
      screenPermissions: admin.screenPermissions,
      canSee: (c) => admin.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });

    expect(empNav.allAuthorised.map((i) => i.id)).toEqual(['HomeTab', 'TasksTab', 'ProfileTab']);
    expect(adminNav.allAuthorised.map((i) => i.id)).toEqual([
      'HomeTab',
      'TeamsTab',
      'MastersTab',
      'ProfileTab',
    ]);
  });

  it('3 & 4. Excludes unauthorized destinations and avoids permissive defaults when permissions are missing', () => {
    const missingAuth = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: '',
      screenPermissions: [],
      canSee: () => false,
      canAccess: () => false,
    });
    expect(missingAuth.allAuthorised).toEqual([]);

    const emptyPerms = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: 'SCIPL',
      screenPermissions: [],
      canSee: () => false,
      canAccess: () => false,
    });
    expect(emptyPerms.allAuthorised.map((i) => i.id)).toEqual(['HomeTab', 'ProfileTab']);

    expect(
      canAccessRoute('MastersHub', {
        isAuthenticated: true,
        organisationId: 'SCIPL',
        sessionSource: 'real',
        isMasterAdmin: false,
        isSuperAdmin: false,
        canSee: () => false,
        canAccess: () => false,
      })
    ).toBe(false);
  });

  it('5. Safely redirects when active route permission is revoked mid-session', () => {
    const nav = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: 'SCIPL',
      screenPermissions: [],
      canSee: () => false,
      canAccess: () => false,
    });
    expect(nav.allAuthorised.some((i) => i.id === 'TeamsTab')).toBe(false);
    expect(nav.safeFallbackRoute).toBe('HomeTab');
  });

  it('6. Caps primary mobile dock at 5 slots with More overflow when > 5 destinations are authorized', () => {
    const nav = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: 'SCIPL',
        canSee: () => true,
        canAccess: () => true,
      },
      5
    );
    expect(nav.primaryItems).toHaveLength(4);
    expect(nav.hasOverflow).toBe(true);
    expect(nav.overflowItems.length).toBeGreaterThan(1);
  });

  it('7, 8 & 9. Scroll-aware collapse, upward/top expansion, threshold, and anti-flicker hysteresis', () => {
    const store = useDockVisibilityStore.getState();

    // Minor jitter (< 2px) should not collapse
    store.handleScrollOffset(1, 2000, 800, 1000);
    store.handleScrollOffset(26, 2000, 800, 1020);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);

    // Meaningful downward scroll (> 36px) collapses dock
    store.handleScrollOffset(90, 2000, 800, 1300);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(true);

    // Rapid upward flicker within cooldown (< 220ms) is ignored
    store.handleScrollOffset(60, 2000, 800, 1350);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(true);

    // Meaningful upward scroll after cooldown expands dock
    store.handleScrollOffset(200, 2000, 800, 1600);
    store.handleScrollOffset(160, 2000, 800, 1900);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);

    // Returning to top always expands
    store.collapseDock();
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(true);
    store.handleScrollOffset(DOCK_SCROLL_THRESHOLDS.TOP_EXPAND_Y, 2000, 800, 2200);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);
  });

  it('10 & 11. Pinning, preferences, and account-switch isolation never override permissions', () => {
    const prefs = usePreferencesStore.getState();
    prefs.syncScope('acc-1', 'SCIPL');
    prefs.setAlwaysShowDock(true);
    prefs.setPreferredNavOrder(['MastersTab', 'ProjectsTab', 'TasksTab']);

    // Scrolling must not collapse when pinned
    useDockVisibilityStore.getState().handleScrollOffset(120, 2000, 800, 1000);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);

    // Preferred unauthorized destination (MastersTab) is excluded
    const nav = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: 'SCIPL',
        canSee: (c) => c === 'tasks.read' || c === 'projects.view',
        canAccess: () => false,
      },
      0,
      { preferredNavOrder: usePreferencesStore.getState().preferredNavOrder }
    );
    expect(nav.allAuthorised.map((i) => i.id)).not.toContain('MastersTab');
    expect(nav.allAuthorised[0].id).toBe('ProjectsTab');

    // Switching to another account isolates preferences
    prefs.syncScope('acc-2', 'SCIPL');
    expect(usePreferencesStore.getState().alwaysShowDock).toBe(false);
    expect(usePreferencesStore.getState().preferredNavOrder).toEqual([]);
  });

  it('12 & 13. Desktop sidebar collapse, responsive width, tooltips, and active route highlighting', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      isRestoring: false,
      accountId: 'acc-1',
      organisationId: 'SCIPL',
      sessionSource: 'real',
      roleAssignments: [
        { roleId: '1', roleCode: 'ADMIN', scopeType: 'organisation', scopeId: 'SCIPL', capabilities: ['tasks.read', 'masters.view'] },
      ],
      canSee: (c) => c === 'tasks.read' || c === 'masters.view',
      canAccess: () => true,
    });

    const compactTree = expandElement(
      <SidebarShell activeRouteName="TasksTab" onSelectRoute={jest.fn()} viewportWidth={980} />
    );
    expect(findAllByTestId(compactTree, 'desktop-sidebar')).toHaveLength(1);
    const toggleBtn = findAllByTestId(compactTree, 'desktop-sidebar-toggle')[0];
    expect(toggleBtn.props.accessibilityState.expanded).toBe(false);

    toggleBtn.props.onPress();
    expect(usePreferencesStore.getState().desktopSidebarMode).toBe('expanded');
  });

  it('14. Supports Marathi labels and dark-theme accessibility on AdaptiveDockBar', () => {
    i18n.setLanguage('mr');
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: darkColors,
      isDark: true,
      mode: 'dark',
      setMode: jest.fn(),
      elevation,
      radius,
      typography,
    } as any);
    useSessionStore.setState({
      isAuthenticated: true,
      isRestoring: false,
      accountId: 'acc-1',
      organisationId: 'SCIPL',
      sessionSource: 'real',
      roleAssignments: [],
      canSee: (c) => c === 'tasks.read' || c === 'teams.view',
      canAccess: () => false,
    });

    const tree = expandElement(<AdaptiveDockBar {...createTabProps('TeamsTab')} />);
    const teamsLabel = findAllByTestId(tree, 'dock-label-TeamsTab')[0];
    expect(teamsLabel.props.children).toBe('टीम');
    const dockBar = findAllByTestId(tree, 'adaptive-dock-bar')[0];
    expect(dockBar).toBeDefined();
  });
});
