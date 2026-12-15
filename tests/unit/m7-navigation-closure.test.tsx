import React from 'react';

const mockHookState = {
  slots: [] as unknown[],
  effectDeps: [] as Array<readonly unknown[] | undefined>,
  cleanups: [] as Array<(() => void) | void>,
  cursor: 0,
};

function resetHooks() {
  for (const fn of mockHookState.cleanups) {
    if (typeof fn === 'function') fn();
  }
  mockHookState.slots.length = 0;
  mockHookState.effectDeps.length = 0;
  mockHookState.cleanups.length = 0;
  mockHookState.cursor = 0;
}

function beginRender() {
  mockHookState.cursor = 0;
}

function mockDepsChanged(a: readonly unknown[] | undefined, b: readonly unknown[] | undefined): boolean {
  if (!a || !b) return true;
  if (a.length !== b.length) return true;
  return a.some((v, i) => !Object.is(v, b[i]));
}

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = typeof init === 'function' ? (init as () => unknown)() : init;
      }
      const setState = (val: unknown) => {
        mockHookState.slots[idx] = typeof val === 'function' ? (val as any)(mockHookState.slots[idx]) : val;
      };
      return [mockHookState.slots[idx], setState];
    },
    useRef: (init: unknown) => {
      const idx = mockHookState.cursor++;
      if (!(idx in mockHookState.slots)) {
        mockHookState.slots[idx] = { current: init };
      }
      return mockHookState.slots[idx];
    },
    useEffect: (fn: () => void | (() => void), deps?: readonly unknown[]) => {
      const idx = mockHookState.cursor++;
      const prev = mockHookState.effectDeps[idx];
      if (mockDepsChanged(prev, deps)) {
        if (typeof mockHookState.cleanups[idx] === 'function') {
          mockHookState.cleanups[idx]?.();
        }
        mockHookState.effectDeps[idx] = deps;
        mockHookState.cleanups[idx] = fn();
      }
    },
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useReducer: (_r: unknown, init: unknown) => [init, jest.fn()],
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { AccessibilityInfo, Animated, Platform } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { mapBackendUserToUnifiedProfile, type UserSummaryDto } from '@/contracts/backendAuth';
import { secureStorage } from '@/core/storage/secureStorage';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import {
  clearMemoryNavPreferencesForTesting,
  usePreferencesStore,
} from '@/engines/preferences/preferences.service';
import { useSessionStore } from '@/engines/session/session.service';
import { AdaptiveDockBar } from '@/navigation/AdaptiveDockBar';
import { useDockScrollHandler, useDockVisibilityStore } from '@/navigation/dockVisibility';
import { linkingConfig } from '@/navigation/linking.config';
import { canAccessRoute, resolveDockNavigation } from '@/navigation/navigationRegistry';
import { RouteGuard } from '@/navigation/RouteGuard';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { radius } from '@/design-system/tokens/radius';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 24, bottom: 20, left: 0, right: 0 })),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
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

function makeUser(perms: UserSummaryDto['permissions'] = []): UserSummaryDto {
  return {
    id: 501,
    employeeCode: 'EMP501',
    fullName: 'Meera Joshi',
    mobileNo: '9988776655',
    role: 'MANAGER',
    divisionId: 2,
    sourceSystem: 'SCIPL',
    activeCompanies: ['SCIPL'],
    permissions: perms,
    teams: [],
  };
}

function createNestedTabProps(tabName: string, nestedName: string = 'TaskList') {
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
  const routes = names.map((name) =>
    name === tabName
      ? { key: `${name}-key`, name, state: { index: 0, routes: [{ name: nestedName }] } }
      : { key: `${name}-key`, name }
  );
  const index = Math.max(0, routes.findIndex((r) => r.name === tabName));
  return {
    state: { index, routes, key: 'tab', routeNames: names, type: 'tab', stale: false, history: [] },
    descriptors: {},
    navigation: { navigate: jest.fn(), emit: jest.fn(() => ({ defaultPrevented: false })) },
    insets: { top: 0, bottom: 20, left: 0, right: 0 },
  } as any;
}

describe('M7 Navigation Functional Closure (Mounted Effects & Security)', () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    resetHooks();
    clearMemoryNavPreferencesForTesting();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    i18n.setLanguage('en');
    usePreferencesStore.getState().syncScope(null, null);
    usePreferencesStore.getState().resetNavigationPreferences();
    useDockVisibilityStore.getState().resetScrollTracking();
    useNotificationStore.setState({ unreadCount: 0 });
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

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { value: originalPlatformOs, configurable: true });
  });

  it('1 & 2. Backend-seeded TASKS_PROJECTS/TEAMS_STAFF authorize Projects & Teams, and explicit empty [] permissions never fall back', () => {
    const seededUser = makeUser([
      {
        screenCode: 'TASKS_PROJECTS',
        screenName: 'Tasks & Projects',
        module: 'TASKS',
        routePath: '/tasks',
        displayOrder: 20,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canExport: false,
      },
      {
        screenCode: 'TEAMS_STAFF',
        screenName: 'Teams & Staff',
        module: 'TEAMS',
        routePath: '/teams',
        displayOrder: 30,
        canView: true,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canExport: false,
      },
    ]);

    const authorized = mapBackendUserToUnifiedProfile(seededUser);
    const nav = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: authorized.organisationId,
      screenPermissions: authorized.screenPermissions,
      canSee: (c) => authorized.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });
    expect(nav.allAuthorised.map((i) => i.id)).toEqual([
      'HomeTab',
      'TasksTab',
      'ProjectsTab',
      'PeopleTab',
      'TeamsTab',
      'ProfileTab',
    ]);

    // Explicit empty [] from /api/Auth/permissions must NOT restore user.permissions!
    const revoked = mapBackendUserToUnifiedProfile(seededUser, []);
    expect(revoked.screenPermissions).toEqual([]);
    expect(revoked.effectiveCapabilities).toEqual([]);
    const revokedNav = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: revoked.organisationId,
      screenPermissions: revoked.screenPermissions,
      canSee: (c) => revoked.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });
    expect(revokedNav.allAuthorised.map((i) => i.id)).toEqual(['HomeTab', 'ProfileTab']);
  });

  it('3. Redirects active tab via real useEffect when permission is revoked mid-session and blocks RouteGuard', () => {
    const profileWithProjects = mapBackendUserToUnifiedProfile(
      makeUser([
        {
          screenCode: 'TASKS_PROJECTS',
          screenName: 'Tasks & Projects',
          module: 'TASKS',
          routePath: '/tasks',
          displayOrder: 20,
          canView: true,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canExport: false,
        },
      ])
    );

    useSessionStore.setState({
      isAuthenticated: true,
      isRestoring: false,
      accountId: profileWithProjects.accountId,
      organisationId: profileWithProjects.organisationId,
      sessionSource: 'real',
      profile: profileWithProjects,
      roleAssignments: profileWithProjects.roleAssignments,
      permissionGeneration: 1,
      canSee: (c) => profileWithProjects.effectiveCapabilities.includes(c),
      canAccess: () => false,
    });

    const props = createNestedTabProps('ProjectsTab', 'ProjectList');
    beginRender();
    expandElement(<AdaptiveDockBar {...props} />);
    expect(props.navigation.navigate).not.toHaveBeenCalled();

    // Revoke TASKS_PROJECTS mid-session
    const revokedProfile = mapBackendUserToUnifiedProfile(makeUser([]), []);
    useSessionStore.setState({
      profile: revokedProfile,
      roleAssignments: revokedProfile.roleAssignments,
      permissionGeneration: 2,
      canSee: () => false,
    });

    beginRender();
    expandElement(<AdaptiveDockBar {...props} />);
    expect(props.navigation.navigate).toHaveBeenCalledWith('HomeTab');

    beginRender();
    const guarded = expandElement(
      <RouteGuard routeName="ProjectsTab" onGoHome={jest.fn()}>
        <></>
      </RouteGuard>
    );
    expect(findAllByTestId(guarded, 'route-guard-denied-ProjectsTab')).toHaveLength(1);
  });

  it('4. Blocks removed EmployeeManagement legacy deep link and has no duplicate teams/:teamId path', () => {
    expect(
      canAccessRoute('EmployeeManagement', {
        isAuthenticated: true,
        organisationId: 'SCIPL',
        sessionSource: 'real',
        isMasterAdmin: true,
        isSuperAdmin: true,
        canSee: () => true,
        canAccess: () => true,
      })
    ).toBe(false);

    const screens = (linkingConfig.config?.screens as any)?.Main?.screens;
    expect(screens.TeamsTab.screens.TeamDetail).toBe('teams/:teamId');
    expect(screens.PeopleTab.screens.TeamDetail).toBeUndefined();
  });

  it('5. Persists native preferences via secureStorage across restart and fixes autoCollapseDock toggle', async () => {
    const storeMap = new Map<string, string>();
    jest.spyOn(secureStorage, 'saveNavPreferences').mockImplementation(async (k, v) => {
      storeMap.set(k, v);
    });
    jest.spyOn(secureStorage, 'getNavPreferences').mockImplementation(async (k) => storeMap.get(k) ?? null);

    const prefs = usePreferencesStore.getState();
    prefs.syncScope('acc-501', 'SCIPL');
    prefs.setAlwaysShowDock(true);
    expect(usePreferencesStore.getState().autoCollapseDock).toBe(false);

    // Toggling autoCollapseDock back to true must clear alwaysShowDock
    prefs.setAutoCollapseDock(true);
    expect(usePreferencesStore.getState().alwaysShowDock).toBe(false);
    expect(usePreferencesStore.getState().autoCollapseDock).toBe(true);

    prefs.setPreferredNavOrder(['ProjectsTab', 'TasksTab']);

    // Simulate app restart
    clearMemoryNavPreferencesForTesting();
    prefs.syncScope(null, null);
    prefs.syncScope('acc-501', 'SCIPL');
    await prefs.restoreScopedPreferences('acc-501', 'SCIPL');

    expect(usePreferencesStore.getState().preferredNavOrder).toEqual(['ProjectsTab', 'TasksTab']);
    expect(usePreferencesStore.getState().autoCollapseDock).toBe(true);
  });

  it('6, 7 & 8. Scroll handler collapses/expands active tab, ignores background tab, resets on nested transition, and hides from a11y', () => {
    let activeHandler: ReturnType<typeof useDockScrollHandler> | null = null;
    const ScrollProbe: React.FC = () => {
      activeHandler = useDockScrollHandler();
      return null;
    };

    // Background (unfocused) tab scroll must be ignored
    (NavigationContext as any)._currentValue = { isFocused: () => false };
    beginRender();
    expandElement(<ScrollProbe />);
    activeHandler!.onScroll({
      nativeEvent: { contentOffset: { y: 120 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 800 } },
    } as any);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);

    // Focused tab downward scroll collapses, upward scroll expands
    (NavigationContext as any)._currentValue = { isFocused: () => true };
    beginRender();
    expandElement(<ScrollProbe />);
    activeHandler!.onScroll({
      nativeEvent: { contentOffset: { y: 10 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 800 } },
    } as any);
    activeHandler!.onScroll({
      nativeEvent: { contentOffset: { y: 140 }, contentSize: { height: 2000 }, layoutMeasurement: { height: 800 } },
    } as any);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(true);

    // Collapsed dock is excluded from accessibility focus
    const profile = mapBackendUserToUnifiedProfile(makeUser([]));
    useSessionStore.setState({
      isAuthenticated: true,
      isRestoring: false,
      accountId: profile.accountId,
      organisationId: profile.organisationId,
      sessionSource: 'real',
      profile,
      canSee: () => false,
      canAccess: () => false,
    });
    const tabProps = createNestedTabProps('TasksTab', 'TaskList');
    beginRender();
    const collapsedTree = expandElement(<AdaptiveDockBar {...tabProps} />);
    const dockBar = findAllByTestId(collapsedTree, 'adaptive-dock-bar')[0];
    expect(dockBar.props.accessibilityElementsHidden).toBe(true);
    expect(dockBar.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(findAllByTestId(collapsedTree, 'dock-expand-handle')).toHaveLength(1);

    // Nested screen transition (TaskList -> TaskDetail) resets dock visibility
    const nestedProps = createNestedTabProps('TasksTab', 'TaskDetail');
    beginRender();
    expandElement(<AdaptiveDockBar {...nestedProps} />);
    expect(useDockVisibilityStore.getState().isCollapsed).toBe(false);

    (NavigationContext as any)._currentValue = undefined;
  });
});
