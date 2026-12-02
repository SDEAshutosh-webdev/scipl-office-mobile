import React from 'react';

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [
      typeof init === 'function' ? (init as () => unknown)() : init,
      jest.fn(),
    ],
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useEffect: () => undefined,
    useDebugValue: () => undefined,
    useRef: (val: unknown) => ({ current: val }),
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { i18n } from '@/i18n';
import { claudePalette, darkColors, lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { radius } from '@/design-system/tokens/radius';
import { fontFamilies, tabularNums } from '@/design-system/tokens/typography';
import { motion, hitTargets } from '@/design-system/tokens/motion';
import { FilterChips } from '@/design-system/components/FilterChips';
import { KpiStrip } from '@/design-system/components/KpiStrip';
import { QuickActionCard } from '@/features/dashboard/components/QuickActionCard';
import { DivisionCard } from '@/features/dashboard/components/DivisionCard';
import { OperationalOverviewSection } from '@/features/dashboard/components/OperationalOverviewSection';
import { AIInsightsCard } from '@/features/dashboard/components/AIInsightsCard';
import { HomeScreen } from '@/features/dashboard/screens/HomeScreen';
import { useDashboardFilterStore } from '@/features/dashboard/stores/dashboardFilter.store';
import { devMockAIInsightsProvider } from '@/features/dashboard/providers/aiInsights.provider';
import { sessionService, useSessionStore } from '@/engines/session/session.service';
import { MOCK_PROFILES } from '@/core/auth/mockProfiles.dev';
import { appConfig } from '@/core/config';
import { DashboardResponse } from '@/contracts/models';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import * as dashboardHooks from '@/features/dashboard/hooks/useDashboard';
import * as taskHooks from '@/features/tasks/hooks/useTasks';
import * as voiceHook from '@/engines/voice/useVoiceRecording';
import * as syncStore from '@/engines/sync/sync.service';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children?: React.ReactNode }) => children,
}));

const MOCK_DASHBOARD: DashboardResponse = {
  period: 'today',
  asOfUtc: '2026-12-01T05:00:00.000Z',
  taskSummary: {
    total: 42,
    open: 12,
    closed: 24,
    hold: 4,
    reopened: 2,
    completionPercentage: 57,
  },
  attendanceSummary: {
    totalRecords: 100,
    uniqueEmployeeCount: 100,
    present: 86,
    late: 6,
    absent: 3,
    leave: 5,
    off: 0,
    unknown: 0,
    unit: 'employees',
  },
  dailySummary: {
    assignedToday: 5,
    dueToday: 4,
    myActions: 7,
  },
  divisions: [
    {
      id: 'div-a',
      name: 'Pune Division',
      code: 'PUNE',
      peopleCount: 45,
      teamsCount: 4,
      projectsCount: 3,
      taskKpis: { total: 22, open: 6, closed: 14, hold: 1, reopened: 1, completionPercentage: 64 },
      attendanceKpis: {
        totalRecords: 45,
        uniqueEmployeeCount: 45,
        present: 40,
        late: 2,
        absent: 1,
        leave: 2,
        off: 0,
        unknown: 0,
        unit: 'employees',
      },
      leader: { id: 'emp-dm-01', name: 'Anita Deshmukh', designation: 'Division Manager' },
    },
    {
      id: 'div-b',
      name: 'Konkan Division',
      code: 'KONK',
      peopleCount: 35,
      teamsCount: 3,
      projectsCount: 2,
      taskKpis: { total: 20, open: 6, closed: 10, hold: 3, reopened: 1, completionPercentage: 50 },
      attendanceKpis: {
        totalRecords: 35,
        uniqueEmployeeCount: 35,
        present: 30,
        late: 3,
        absent: 1,
        leave: 1,
        off: 0,
        unknown: 0,
        unit: 'employees',
      },
      leader: { id: 'emp-dm-02', name: 'Vikram Patil', designation: 'Division Manager' },
    },
  ],
  teams: [
    {
      id: 'team-1',
      name: 'Survey Alpha',
      divisionId: 'div-a',
      divisionName: 'Pune Division',
      lead: { id: 'emp-tl-01', name: 'Rohan Kulkarni' },
      memberCount: 12,
      openTasksCount: 4,
    },
  ],
  projects: [
    {
      id: 'proj-a',
      name: 'GIS Property Tax',
      divisionId: 'div-a',
      divisionName: 'Pune Division',
      manager: { id: 'emp-pm-01', name: 'Sneha Joshi' },
      memberCount: 18,
      completionPercentage: 78,
    },
  ],
  people: [
    {
      id: 'emp-tl-01',
      employeeCode: 'SC-101',
      name: 'Rohan Kulkarni',
      designation: 'Team Lead',
      divisionId: 'div-a',
      divisionName: 'Pune Division',
      todayAttendance: 'Present',
      openTasksCount: 4,
      closedTasksCount: 12,
    },
  ],
  needsAttention: [
    {
      id: 'tsk-1',
      title: 'Verify ward boundary survey',
      description: 'Urgent field check',
      status: 'InProgress',
      priority: 'Urgent',
      progressPercentage: 45,
      assignedBy: { id: 'emp-md-01', name: 'Rajesh Sharma (MD)' },
      assignedTo: { id: 'emp-tl-01', name: 'Rohan Kulkarni' },
      dueAtUtc: '2026-12-02T12:00:00.000Z',
      assignedAtUtc: '2026-12-01T06:00:00.000Z',
      allowedActions: ['progress', 'submit'],
      attachmentsCount: 0,
      commentsCount: 1,
      rowVersion: 'v1',
    },
  ],
};

/**
 * Lightweight recursive React element evaluator for functional components in unit tests
 * without requiring react-test-renderer.
 */
function expandElement(node: unknown): unknown {
  if (node == null || typeof node !== 'object') {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(expandElement);
  }
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (typeof el.type === 'function') {
    const fn = el.type as (props: Record<string, unknown>) => unknown;
    // Only invoke pure functional components (skip class components / RN host components)
    if (!(fn.prototype && fn.prototype.isReactComponent)) {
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

function collectText(node: unknown): string[] {
  if (node == null || typeof node === 'boolean') return [];
  if (typeof node === 'string' || typeof node === 'number') return [String(node)];
  if (Array.isArray(node)) return node.flatMap(collectText);
  if (typeof node === 'object' && 'props' in (node as Record<string, unknown>)) {
    const props = (node as { props?: { children?: unknown } }).props;
    return collectText(props?.children);
  }
  return [];
}

function findElements(
  node: unknown,
  predicate: (el: React.ReactElement<Record<string, unknown>>) => boolean
): Array<React.ReactElement<Record<string, unknown>>> {
  if (node == null || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap((n) => findElements(n, predicate));
  const el = node as React.ReactElement<Record<string, unknown>>;
  const results: Array<React.ReactElement<Record<string, unknown>>> = [];
  if (predicate(el)) results.push(el);
  if (el.props?.children !== undefined) {
    results.push(...findElements(el.props.children, predicate));
  }
  return results;
}

describe('Phase 6 Checkpoint C & D — Shared Design System & Executive Home Dashboard', () => {
  const originalUseMock = appConfig.useMockApi;

  const mockTheme = (isDark = false) => {
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: isDark ? darkColors : lightColors,
      mode: isDark ? 'dark' : 'light',
      isDark,
      setMode: jest.fn(),
      spacing: { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 },
      typography: {} as themeCtx.ThemeContextValue['typography'],
      radius,
      motion,
      hitTargets,
      elevation,
    });
  };

  beforeEach(async () => {
    appConfig.useMockApi = true;
    i18n.setLanguage('en');
    useDashboardFilterStore.getState().resetFilters();
    await useSessionStore.getState().signOut();
    jest.restoreAllMocks();
    mockTheme(false);
  });

  afterEach(async () => {
    syncStore.useSyncStore.getState().setOnlineStatus(true);
    i18n.setLanguage('en');
    appConfig.useMockApi = originalUseMock;
  });

  it('provides Claude semantic tokens, elevation, Plus Jakarta Sans & Marathi fallbacks, and light/dark themes', () => {
    expect(claudePalette.indigo).toBe('#5B5BD6');
    expect(claudePalette.navy).toBe('#0F1B33');
    expect(lightColors.accent).toBe('#5B5BD6');
    expect(darkColors.accent).toBe('#818CF8');
    expect(elevation.hero.elevation).toBeGreaterThan(elevation.card.elevation as number);
    expect(radius.hero).toBe(22);
    expect(fontFamilies.sans).toBeTruthy();
    expect(fontFamilies.marathiFallback).toBeTruthy();
    expect(tabularNums.fontVariant).toEqual(['tabular-nums']);
  });

  it('renders MD Home with 6 KPIs in exact order, divisions, overview sections, and simulated AI insights badge', async () => {
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'ref', source: 'mock' },
      MOCK_PROFILES['acc-md-01']
    );

    jest.spyOn(dashboardHooks, 'useDashboardHomeQuery').mockReturnValue({
      data: MOCK_DASHBOARD,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardHomeQuery>);

    jest.spyOn(taskHooks, 'useReviewQueueSummaryQuery').mockReturnValue({
      data: {
        totalPending: 2,
        reviewStageCount: 1,
        qaStageCount: 1,
        approvalStageCount: 0,
        verificationStageCount: 0,
        pendingHoldRequestsCount: 0,
        pendingExtensionRequestsCount: 0,
      },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof taskHooks.useReviewQueueSummaryQuery>);

    jest.spyOn(dashboardHooks, 'useDashboardInsightsQuery').mockReturnValue({
      data: {
        isSimulated: true,
        sourceLabel: 'Development Mock Data · Simulated Insights',
        items: [
          {
            id: 'ins-1',
            kicker: 'WORKLOAD',
            title: 'Pune Division lead check',
            body: 'Review open hold items.',
            tone: 'warning',
          },
        ],
      },
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardInsightsQuery>);

    const tree = expandElement(
      React.createElement(HomeScreen, {
        onNavigateAssign: jest.fn(),
        onNavigateTasks: jest.fn(),
        onSelectTask: jest.fn(),
        onSelectDivision: jest.fn(),
        onSelectEmployee: jest.fn(),
        onNavigateAttendance: jest.fn(),
        onNavigateNotifications: jest.fn(),
        onNavigateProfile: jest.fn(),
      })
    );

    const allText = collectText(tree).join(' | ');
    expect(allText).toContain('Director’s View');
    expect(allText).toContain('Pune Division');
    expect(allText).toContain('Konkan Division');
    expect(allText).toContain('GIS Property Tax');
    expect(allText).toContain('Survey Alpha');
    expect(allText).toContain('Development Mock Data · Simulated Insights');

    const kpiOrder = ['TOTAL', 'OPEN', 'CLOSED', 'HOLD', 'REOPEN', 'DONE %'].map((l) =>
      allText.toUpperCase().indexOf(l)
    );
    for (let i = 1; i < kpiOrder.length; i++) {
      expect(kpiOrder[i]).toBeGreaterThan(kpiOrder[i - 1]);
    }
  });

  it('restricts ordinary employee visibility and hides executive-only controls', async () => {
    const ordinaryEmployee = {
      ...MOCK_PROFILES['acc-md-01'],
      accountId: 'acc-emp-01',
      employeeId: 'emp-01',
      displayName: 'Suresh Kale',
      designation: 'Surveyor',
      roleAssignments: [
        {
          roleId: 'role-emp',
          roleCode: 'EMPLOYEE',
          roleName: 'Employee',
          scopeType: 'self' as const,
          scopeId: 'emp-01',
          capabilities: ['dashboard.view', 'tasks.view', 'attendance.view'],
        },
      ],
      memberships: {
        organisationId: 'org-scipl',
        divisionIds: [],
        teamIds: ['team-1'],
        projectIds: [],
      },
      effectiveCapabilities: ['dashboard.view', 'tasks.view', 'attendance.view'],
    };
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-emp-01_1', refreshToken: 'ref', source: 'mock' },
      ordinaryEmployee
    );

    jest.spyOn(dashboardHooks, 'useDashboardHomeQuery').mockReturnValue({
      data: MOCK_DASHBOARD,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardHomeQuery>);

    jest.spyOn(taskHooks, 'useReviewQueueSummaryQuery').mockReturnValue({
      data: {
        totalPending: 2,
        reviewStageCount: 1,
        qaStageCount: 1,
        approvalStageCount: 0,
        verificationStageCount: 0,
        pendingHoldRequestsCount: 0,
        pendingExtensionRequestsCount: 0,
      },
      isLoading: false,
      isError: false,
      error: null,
    } as unknown as ReturnType<typeof taskHooks.useReviewQueueSummaryQuery>);

    jest.spyOn(dashboardHooks, 'useDashboardInsightsQuery').mockReturnValue({
      data: undefined,
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardInsightsQuery>);
    jest.spyOn(taskHooks, 'useReviewQueueSummaryQuery').mockReturnValue({
      data: undefined,
    } as unknown as ReturnType<typeof taskHooks.useReviewQueueSummaryQuery>);

    const tree = expandElement(
      React.createElement(HomeScreen, {
        onNavigateAssign: jest.fn(),
        onNavigateTasks: jest.fn(),
        onSelectTask: jest.fn(),
        onSelectDivision: jest.fn(),
        onNavigateAttendance: jest.fn(),
      })
    );

    const allText = collectText(tree).join(' | ');
    expect(allText).toContain('My Workspace');
    expect(allText).toContain('Scoped to your assigned role permissions');
    expect(allText).not.toContain('Director’s View');
  });

  it('supports employee search, KPI navigation, voice action, and filter updates without resetting sessionGeneration', async () => {
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'ref', source: 'mock' },
      MOCK_PROFILES['acc-md-01']
    );

    const onNavigateAssign = jest.fn();
    const onNavigateTasks = jest.fn();
    const onMicPress = jest.fn();
    const initialGen = sessionService.getSessionGeneration();

    const qaTree = expandElement(
      React.createElement(QuickActionCard, {
        searchQuery: 'RK',
        onSearchChange: jest.fn(),
        onMicPress,
        onAssignPress: onNavigateAssign,
        onMyTasksPress: () => onNavigateTasks('assignedByMe'),
        employees: MOCK_DASHBOARD.people,
        canAssign: true,
        myTasksCount: 7,
      })
    );
    expect(collectText(qaTree).join(' ')).toContain('Rohan Kulkarni');

    const assignBtns = findElements(
      qaTree,
      (el) => el.props?.accessibilityLabel === 'Assign task to Rohan Kulkarni'
    );
    expect(assignBtns).toHaveLength(1);
    (assignBtns[0].props.onPress as () => void)();
    expect(onNavigateAssign).toHaveBeenCalledWith('emp-tl-01');

    const micBtns = findElements(qaTree, (el) => el.props?.accessibilityLabel === 'Voice search');
    expect(micBtns).toHaveLength(1);
    (micBtns[0].props.onPress as () => void)();
    expect(onMicPress).toHaveBeenCalled();

    const kpiTree = expandElement(
      React.createElement(KpiStrip, {
        variant: 'grid',
        items: [
          { key: 'total', label: 'Total', value: 42, onPress: () => onNavigateTasks('all') },
          { key: 'open', label: 'Open', value: 12, tone: 'info', onPress: () => onNavigateTasks('all') },
        ],
      })
    );
    const openBtns = findElements(kpiTree, (el) => el.props?.accessibilityLabel === 'Open: 12');
    expect(openBtns).toHaveLength(1);
    (openBtns[0].props.onPress as () => void)();
    expect(onNavigateTasks).toHaveBeenCalledWith('all');

    useDashboardFilterStore.getState().setDivisionId('div-a');
    expect(useDashboardFilterStore.getState().divisionId).toBe('div-a');
    expect(sessionService.getSessionGeneration()).toBe(initialGen);
  });

  it('renders ErrorState on failure, EmptyState when empty, offline banner, dark mode, and Marathi localization', async () => {
    await useSessionStore.getState().activateSession(
      { accessToken: 'mock_jwt_token_acc-md-01_1', refreshToken: 'ref', source: 'mock' },
      MOCK_PROFILES['acc-md-01']
    );

    jest.spyOn(dashboardHooks, 'useDashboardHomeQuery').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Network down'),
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardHomeQuery>);
    jest.spyOn(dashboardHooks, 'useDashboardInsightsQuery').mockReturnValue({
      data: undefined,
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardInsightsQuery>);
    jest.spyOn(taskHooks, 'useReviewQueueSummaryQuery').mockReturnValue({
      data: undefined,
    } as unknown as ReturnType<typeof taskHooks.useReviewQueueSummaryQuery>);

    const errTree = expandElement(
      React.createElement(HomeScreen, {
        onNavigateAssign: jest.fn(),
        onNavigateTasks: jest.fn(),
        onSelectTask: jest.fn(),
        onSelectDivision: jest.fn(),
        onNavigateAttendance: jest.fn(),
      })
    );
    expect(collectText(errTree).join(' ')).toContain('Unable to load dashboard');

    // Marathi + Dark mode + Offline + Empty lists
    i18n.setLanguage('mr');
    mockTheme(true);
    syncStore.useSyncStore.getState().setOnlineStatus(false);
    jest.spyOn(voiceHook, 'useVoiceRecording').mockReturnValue({
      recorder: { state: 'idle', error: undefined },
      toggleRecording: jest.fn(),
    } as never);
    jest.spyOn(dashboardHooks, 'useDashboardHomeQuery').mockReturnValue({
      data: {
        ...MOCK_DASHBOARD,
        divisions: [],
        needsAttention: [],
        projects: [],
        teams: [],
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof dashboardHooks.useDashboardHomeQuery>);

    const mrTree = expandElement(
      React.createElement(HomeScreen, {
        onNavigateAssign: jest.fn(),
        onNavigateTasks: jest.fn(),
        onSelectTask: jest.fn(),
        onSelectDivision: jest.fn(),
        onNavigateAttendance: jest.fn(),
      })
    );
    const mrText = collectText(mrTree).join(' ');
    expect(mrText).toContain('संचालक दृष्टिकोन');
    expect(mrText).toContain('ऑफलाइन मोड');
    expect(mrText).toContain('All caught up');
  });

  it('renders FilterChips, DivisionCard, OperationalOverviewSection, and disables AIInsightsCard when not simulated', async () => {
    const chipSelect = jest.fn();
    const chipsTree = expandElement(
      React.createElement(FilterChips, {
        options: [
          { key: 'all', label: 'All', count: 2 },
          { key: 'div-a', label: 'PUNE', count: 6, tone: 'accent' },
        ],
        selectedKey: 'all',
        onSelect: chipSelect,
      })
    );
    expect(collectText(chipsTree).join(' ')).toContain('PUNE');

    const divTree = expandElement(
      React.createElement(DivisionCard, {
        division: MOCK_DASHBOARD.divisions[0],
        onPress: jest.fn(),
      })
    );
    expect(collectText(divTree).join(' ')).toContain('Pune Division');
    expect(collectText(divTree).join(' ')).toContain('Anita Deshmukh');

    const overviewTree = expandElement(
      React.createElement(OperationalOverviewSection, {
        projects: MOCK_DASHBOARD.projects,
        teams: MOCK_DASHBOARD.teams,
        divisions: MOCK_DASHBOARD.divisions,
        performerCategories: [
          {
            id: 'perf_1',
            categoryLabel: 'Top Performer',
            employeeId: 'emp-tl-01',
            employeeName: 'Rohan Kulkarni',
            designation: 'Team Lead',
            divisionId: 'div-a',
            divisionName: 'Pune Division',
            metricLabel: 'Provisional fixture',
            isProvisional: true,
          },
        ],
        overallCompletionPct: 67,
        projectsTitle: 'Projects & Sites',
        teamsTitle: 'Team Highlights',
        trendTitle: 'Performance & Division Preview',
      })
    );
    const overviewText = collectText(overviewTree).join(' ');
    expect(overviewText).toContain('GIS Property Tax');
    expect(overviewText).toContain('Maharashtra · Operational Overview');
    expect(overviewText).toContain('Provisional operational summary');
    expect(overviewText).toContain('Rohan Kulkarni');
    expect(overviewText.toLowerCase()).not.toMatch(/salary|payroll|staff cost share/);

    appConfig.useMockApi = false;
    const res = await devMockAIInsightsProvider.getInsights({
      organisationId: 'org-scipl',
      period: 'today',
    });
    expect(res.isSimulated).toBe(false);
    expect(res.items).toEqual([]);

    const emptyInsightsTree = expandElement(
      React.createElement(AIInsightsCard, { title: 'AI Insights', insights: res })
    );
    expect(emptyInsightsTree).toBeNull();
  });
});
