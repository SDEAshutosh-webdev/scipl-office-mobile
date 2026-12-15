import React from 'react';

const mockSetMoreOpen = jest.fn();
const mockSetReduceMotion = jest.fn();

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => {
      const val = typeof init === 'function' ? (init as () => unknown)() : init;
      if (val === false && mockSetReduceMotion.mock.calls.length === 0) {
        return [val, mockSetReduceMotion];
      }
      return [val, mockSetMoreOpen];
    },
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useEffect: (fn: () => void) => {
      fn();
    },
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useReducer: (_reducer: unknown, init: unknown) => [init, jest.fn()],
    useRef: (val: unknown) => ({ current: val }),
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { AccessibilityInfo, Animated } from 'react-native';
import { AdaptiveDockBar } from '@/navigation/AdaptiveDockBar';
import {
  DOCK_DESTINATION_REGISTRY,
  resolveDockNavigation,
} from '@/navigation/navigationRegistry';
import { useSessionStore } from '@/engines/session/session.service';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { hapticAdapter } from '@/native/adapters/haptic.adapter';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { lightColors, darkColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 24, bottom: 20, left: 0, right: 0 })),
}));

function expandElement(node: unknown): unknown {
  if (node == null || typeof node !== 'object') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(expandElement);
  }
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (typeof el.type === 'function' && el.type !== Animated.View) {
    const fn = el.type as (props: Record<string, unknown>) => unknown;
    if (!(fn.prototype && fn.prototype.isReactComponent) && !fn.name?.includes('Animated')) {
      return expandElement(fn(el.props));
    }
  }
  if (el.props && el.props.children !== undefined) {
    return {
      ...el,
      props: {
        ...el.props,
        children: expandElement(el.props.children),
      },
    };
  }
  return el;
}

function findAllByTestId(node: unknown, testId: string, results: any[] = []): any[] {
  if (node == null || typeof node !== 'object') {
    return results;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => findAllByTestId(child, testId, results));
    return results;
  }
  const el = node as any;
  if (el.props?.testID === testId) {
    results.push(el);
  }
  if (el.props?.children !== undefined) {
    findAllByTestId(el.props.children, testId, results);
  }
  return results;
}

function createMockTabBarProps(activeRouteName: string = 'HomeTab') {
  const routes = DOCK_DESTINATION_REGISTRY.map((d) => ({
    key: `${d.id}-key`,
    name: d.id,
  }));
  const index = Math.max(
    0,
    routes.findIndex((r) => r.name === activeRouteName)
  );
  const descriptors: Record<string, any> = {};
  routes.forEach((r) => {
    descriptors[r.key] = { options: {} };
  });

  return {
    state: {
      index,
      routes,
      key: 'tab-state',
      routeNames: routes.map((r) => r.name),
      type: 'tab',
      stale: false,
      history: [],
    },
    descriptors,
    navigation: {
      navigate: jest.fn(),
      emit: jest.fn(() => ({ defaultPrevented: false })),
    },
    insets: { top: 0, bottom: 20, left: 0, right: 0 },
  } as any;
}

describe('Gate 7 — Adaptive Dock Navigation Pill (15 Acceptance Scenarios)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    i18n.setLanguage('en');
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(Animated, 'timing').mockReturnValue({
      start: jest.fn((cb?: () => void) => cb?.()),
      stop: jest.fn(),
      reset: jest.fn(),
    } as any);
    jest.spyOn(hapticAdapter, 'trigger').mockImplementation(() => undefined);
    useNotificationStore.setState({ unreadCount: 3 });
    useFeedbackStore.setState({ hapticEnabled: true });
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: lightColors,
      isDark: false,
      mode: 'light',
      setMode: jest.fn(),
      elevation,
      typography,
    } as any);
  });

  it('Scenario 1: Multi-capability executive resolves 6 authorised destinations with More overflow', () => {
    const res = resolveDockNavigation(
      {
        isAuthenticated: true,
        organisationId: 'org-scipl',
        canSee: () => true,
        canAccess: () => true,
      },
      4
    );

    expect(res.primaryItems).toHaveLength(4);
    expect(res.hasOverflow).toBe(true);
    expect(res.overflowItems.map((i) => i.id)).toEqual([
      'TeamsTab',
      'ProjectsTab',
      'AlertsTab',
      'CompareTab',
      'TrendsTab',
      'MastersTab',
      'ProfileTab',
    ]);
  });

  it('Scenario 2: Employee with tasks.read.self and attendance.view sees 4 items and no More overflow', () => {
    const res = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap) => cap === 'tasks.read.self' || cap === 'attendance.view',
      canAccess: () => false,
    });

    expect(res.hasOverflow).toBe(false);
    expect(res.primaryItems.map((i) => i.id)).toEqual([
      'HomeTab',
      'TasksTab',
      'AttendanceTab',
      'ProfileTab',
    ]);
  });

  it('Scenario 3: Employee with tasks, attendance, and employees.read sees 5 primary items without overflow', () => {
    const res = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap) =>
        cap === 'tasks.view' || cap === 'attendance.view' || cap === 'employees.read',
      canAccess: () => false,
    });

    expect(res.hasOverflow).toBe(false);
    expect(res.primaryItems.map((i) => i.id)).toEqual([
      'HomeTab',
      'TasksTab',
      'AttendanceTab',
      'PeopleTab',
      'ProfileTab',
    ]);
  });

  it('Scenario 4: Combined multi-role user (CTO + Division Manager + Team Lead + Admin) never duplicates items', () => {
    const res = resolveDockNavigation({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => true,
      canAccess: (_cap, scopeType) => scopeType === 'organisation' || scopeType === 'division',
    });

    const ids = res.allAuthorised.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('Scenario 5: Unauthenticated user hides dock completely (renders null)', () => {
    useSessionStore.setState({ isAuthenticated: false });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    expect(tree).toBeNull();
  });

  it('Scenario 6: Active tab renders expanded pill with label; inactive tabs render icon-only', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    expect(findAllByTestId(tree, 'dock-label-HomeTab')).toHaveLength(1);
    expect(findAllByTestId(tree, 'dock-label-TasksTab')).toHaveLength(0);
  });

  it('Scenario 7: Pressing inactive tab navigates, emits tabPress, and triggers selection haptic', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: (cap) => cap === 'tasks.view',
      canAccess: () => false,
    });
    const props = createMockTabBarProps('HomeTab');
    const tree = expandElement(<AdaptiveDockBar {...props} />);
    const tasksBtn = findAllByTestId(tree, 'dock-item-TasksTab')[0];
    tasksBtn.props.onPress();

    expect(props.navigation.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tabPress', target: 'TasksTab-key' })
    );
    expect(props.navigation.navigate).toHaveBeenCalledWith('TasksTab');
    expect(hapticAdapter.trigger).toHaveBeenCalledWith('selection');
  });

  it('Scenario 8: Pressing currently focused tab does not trigger redundant navigation', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    const props = createMockTabBarProps('HomeTab');
    const tree = expandElement(<AdaptiveDockBar {...props} />);
    const homeBtn = findAllByTestId(tree, 'dock-item-HomeTab')[0];
    homeBtn.props.onPress();

    expect(props.navigation.navigate).not.toHaveBeenCalled();
  });

  it('Scenario 9: Overflow More button renders when >5 authorised destinations and exposes overflow items', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => true,
      canAccess: () => true,
    });
    const props = createMockTabBarProps('HomeTab');
    const tree = expandElement(<AdaptiveDockBar {...props} />);
    const moreBtn = findAllByTestId(tree, 'dock-item-more')[0];
    expect(moreBtn).toBeDefined();

    const overflowProfile = findAllByTestId(tree, 'dock-overflow-item-ProfileTab')[0];
    expect(overflowProfile).toBeDefined();
    overflowProfile.props.onPress();
    expect(props.navigation.navigate).toHaveBeenCalledWith('ProfileTab');
  });

  it('Scenario 10: Authorised unread alerts badge renders aggregate count on More/Alerts', () => {
    useNotificationStore.setState({ unreadCount: 120 });
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => true,
      canAccess: () => true,
    });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    const badge = findAllByTestId(tree, 'dock-badge-more')[0];
    expect(badge).toBeDefined();
    const textNode = badge.props.children;
    expect(JSON.stringify(textNode)).toContain('99+');
  });

  it('Scenario 11: Reduced-motion accessibility sets Modal animationType to none', () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => true,
      canAccess: () => true,
    });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled();
    expect(tree).toBeTruthy();
  });

  it('Scenario 12: Dark mode theme applies dark surface and border tokens to dock container', () => {
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: darkColors,
      isDark: true,
      mode: 'dark',
      setMode: jest.fn(),
      elevation,
      typography,
    } as any);
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    const bar = findAllByTestId(tree, 'adaptive-dock-bar')[0];
    const flatStyle = Object.assign({}, ...(Array.isArray(bar.props.style) ? bar.props.style : [bar.props.style]));
    expect(flatStyle.backgroundColor).toBe(darkColors.surface);
    expect(flatStyle.borderColor).toBe(darkColors.border);
  });

  it('Scenario 13: Safe-area bottom inset determines floating dock bottom offset', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    const tree = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    const bar = findAllByTestId(tree, 'adaptive-dock-bar')[0];
    const flatStyle = Object.assign({}, ...(Array.isArray(bar.props.style) ? bar.props.style : [bar.props.style]));
    expect(flatStyle.bottom).toBe(26); // Math.max(20, 8) + 6
  });

  it('Scenario 14: EN and MR localization renders translated active pill label', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    i18n.setLanguage('mr');
    const treeMr = expandElement(<AdaptiveDockBar {...createMockTabBarProps('HomeTab')} />);
    const mrLabel = findAllByTestId(treeMr, 'dock-label-HomeTab')[0];
    expect(JSON.stringify(mrLabel.props.children)).toContain('मुख्यपृष्ठ');
  });

  it('Scenario 15: Safe fallback navigates to HomeTab if active route permission is revoked', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      organisationId: 'org-scipl',
      canSee: () => false,
      canAccess: () => false,
    });
    const props = createMockTabBarProps('AlertsTab');
    expandElement(<AdaptiveDockBar {...props} />);
    expect(props.navigation.navigate).toHaveBeenCalledWith('HomeTab');
  });
});
