import React from 'react';

const mockHookState = {
  slots: [] as unknown[],
  effectDeps: [] as Array<readonly unknown[] | undefined>,
  cursor: 0,
};

function resetHooks() {
  mockHookState.slots.length = 0;
  mockHookState.effectDeps.length = 0;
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
        mockHookState.slots[idx] = typeof val === 'function' ? val(mockHookState.slots[idx]) : val;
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
    useEffect: (fn: () => void, deps?: readonly unknown[]) => {
      const idx = mockHookState.cursor++;
      const prev = mockHookState.effectDeps[idx];
      if (mockDepsChanged(prev, deps)) {
        mockHookState.effectDeps[idx] = deps ? [...deps] : undefined;
        fn();
      }
    },
    useLayoutEffect: (fn: () => void, deps?: readonly unknown[]) => {
      const idx = mockHookState.cursor++;
      const prev = mockHookState.effectDeps[idx];
      if (mockDepsChanged(prev, deps)) {
        mockHookState.effectDeps[idx] = deps ? [...deps] : undefined;
        fn();
      }
    },
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
}));

jest.mock('react-native', () => {
  const mockReact = require('react');
  const mk = (name: string) =>
    ({ children, ...props }: Record<string, unknown>) =>
      mockReact.createElement(name, props, children as React.ReactNode);
  return {
    View: mk('View'),
    Text: mk('Text'),
    ScrollView: mk('ScrollView'),
    Pressable: mk('Pressable'),
    Modal: mk('Modal'),
    TextInput: mk('TextInput'),
    ActivityIndicator: mk('ActivityIndicator'),
    FlatList: ({ data = [], renderItem, ListFooterComponent, onEndReached }: Record<string, any>) =>
      mockReact.createElement(
        'FlatList',
        { onEndReached },
        ...(data as any[]).map((item, idx) => renderItem({ item, index: idx })),
        ListFooterComponent ?? null
      ),
    useWindowDimensions: () => ({ width: 400, height: 800 }),
    Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default },
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (s: unknown) => s,
      hairlineWidth: 1,
      absoluteFillObject: {},
    },
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      primary: '#0F4C81',
      onPrimary: '#FFFFFF',
      background: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceSubtle: '#F1F5F9',
      border: '#CBD5E1',
      text: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      danger: '#DC2626',
      dangerLight: '#FEE2E2',
      warning: '#D97706',
      success: '#16A34A',
      info: '#0284C7',
    },
    radius: { xs: 4, sm: 6, md: 8, lg: 12, card: 12, hero: 16, sheet: 20 },
    spacing: { sm: 8, md: 12, lg: 16 },
    hitTargets: { iosMin: 44, androidMin: 48 },
    typography: {
      h3: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
      body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
      bodyMedium: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
      label: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
      caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
    },
  }),
}));

jest.mock('@/design-system/primitives/AppIcon', () => {
  const mockReact = require('react');
  return {
    AppIcon: (props: Record<string, unknown>) => mockReact.createElement('AppIcon', props),
  };
});

const mockFetchNextTeams = jest.fn();
const mockTeamsInfiniteState = {
  data: {
    pages: [
      {
        items: [
          {
            id: 10,
            teamCode: 'THN_SQ1',
            teamName: 'Thane Survey Squad',
            divisionId: 1,
            divisionName: 'Konkan Division',
            managerUserId: 1,
            managerName: 'Division Manager',
            leadUserId: 2,
            leadName: 'Team Lead',
            description: 'Field team',
            memberCount: 2,
            activeWorkItemsCount: 4,
            completedWorkItemsCount: 8,
            status: 'ACTIVE',
            createdAt: '2026-12-01T00:00:00Z',
            members: [],
          },
        ],
        totalCount: 30,
        pageNumber: 1,
        pageSize: 20,
        totalPages: 2,
        hasPreviousPage: false,
        hasNextPage: true,
      },
    ],
    pageParams: [1],
  },
  isLoading: false,
  isError: true,
  isFetching: false,
  isFetchingNextPage: false,
  isFetchNextPageError: true,
  hasNextPage: true,
  fetchNextPage: mockFetchNextTeams,
  refetch: jest.fn(),
};

jest.mock('@/features/teams/hooks/useTeams', () => ({
  useInfiniteTeamsQuery: () => mockTeamsInfiniteState,
  useMyTeamsQuery: () => ({ data: [], isLoading: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useCreateTeamMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateTeamMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));

jest.mock('@/features/teams/hooks/useTeamMembers', () => ({
  useTeamMembersQuery: () => ({ data: undefined, isLoading: false }),
  useInfiniteAssignableUsersQuery: () => ({
    data: { pages: [], pageParams: [] },
    isLoading: false,
    isError: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    hasNextPage: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  }),
}));

jest.mock('@/features/teams/hooks/useOrgLookupOptions', () => ({
  useOrgLookupOptions: () => ({
    divisionOptions: [],
    corpOptions: [],
    departmentOptions: [],
  }),
}));

const mockFetchNextLookup = jest.fn();
jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    useInfiniteQuery: () => ({
      data: {
        pages: [
          {
            items: [{ id: 1, label: 'Konkan Division', subtitle: 'KON' }],
            pageNumber: 1,
            pageSize: 25,
            totalCount: 40,
            totalPages: 2,
            hasPreviousPage: false,
            hasNextPage: true,
          },
        ],
      },
      isLoading: false,
      isError: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      hasNextPage: true,
      fetchNextPage: mockFetchNextLookup,
      refetch: jest.fn(),
    }),
  };
});

import { FilterBottomSheet } from '@/design-system/components/FilterBottomSheet';
import { TeamListScreen } from '@/features/teams/screens/TeamListScreen';
import { MasterLookupPickerSheet } from '@/features/teams/components/MasterLookupPickerSheet';
import { useSessionStore } from '@/engines/session/session.service';

function renderTree(node: React.ReactElement<any>): React.ReactElement<any> {
  if (!node || typeof node !== 'object') return node;
  if (typeof node.type === 'function') {
    const rendered = (node.type as (props: any) => React.ReactElement<any>)(node.props);
    return renderTree(rendered);
  }
  const children = node.props?.children;
  if (Array.isArray(children)) {
    return React.cloneElement(
      node,
      node.props,
      ...children.map((c) => (React.isValidElement(c) ? renderTree(c) : c))
    );
  }
  if (React.isValidElement(children)) {
    return React.cloneElement(node, node.props, renderTree(children));
  }
  return node;
}

function findElements(
  node: unknown,
  predicate: (el: React.ReactElement<any>) => boolean,
  acc: Array<React.ReactElement<any>> = []
): Array<React.ReactElement<any>> {
  if (!node || typeof node !== 'object') return acc;
  const el = node as React.ReactElement<any>;
  if (predicate(el)) acc.push(el);
  const children = el.props?.children;
  if (Array.isArray(children)) {
    for (const c of children) findElements(c, predicate, acc);
  } else if (React.isValidElement(children)) {
    findElements(children, predicate, acc);
  }
  return acc;
}

describe('UX V2.1 Interaction & Regression Flows', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetHooks();
    jest.clearAllMocks();
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      accountId: 'acc-1',
      organisationId: 'SCIPL',
      permissionGeneration: 1,
      roleAssignments: [
        {
          roleId: 'ADMIN',
          roleCode: 'ADMIN',
          roleName: 'Admin',
          scopeType: 'organisation',
          scopeId: 'SCIPL',
          capabilities: ['teams.view', 'teams.manage'],
        },
      ],
      capabilities: ['teams.view', 'teams.manage'],
    });
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('preserves pending selections across parent re-renders and supports Apply, Reset, and Cancel', () => {
    const onApply = jest.fn();
    const onClose = jest.fn();
    const groups = [
      {
        id: 'status',
        label: 'Status',
        options: [
          { key: 'ALL', label: 'All' },
          { key: 'ACTIVE', label: 'Active' },
          { key: 'ARCHIVED', label: 'Archived' },
        ],
      },
    ];

    let tree = renderTree(
      React.createElement(FilterBottomSheet, {
        visible: true,
        groups,
        appliedValues: { status: 'ALL' },
        defaultValues: { status: 'ALL' },
        onApply,
        onClose,
      })
    );

    // Select 'ACTIVE' radio option
    const activeRadio = findElements(
      tree,
      (el) => el.props?.accessibilityRole === 'radio' && el.props?.accessibilityState?.checked === false
    )[0];
    expect(activeRadio).toBeDefined();
    activeRadio.props.onPress();

    // Re-render with new object reference for appliedValues (unrelated parent re-render)
    mockHookState.cursor = 0;
    tree = renderTree(
      React.createElement(FilterBottomSheet, {
        visible: true,
        groups,
        appliedValues: { status: 'ALL' },
        defaultValues: { status: 'ALL' },
        onApply,
        onClose,
      })
    );

    // Pending selection 'ACTIVE' must still be checked!
    const checkedRadios = findElements(
      tree,
      (el) => el.props?.accessibilityRole === 'radio' && el.props?.accessibilityState?.checked === true
    );
    expect(checkedRadios).toHaveLength(1);

    // Click Reset -> reverts pending to 'ALL' (AppButton wraps Pressable with accessibilityLabel/children)
    const resetBtn = findElements(
      tree,
      (el) => el.props?.accessibilityRole === 'button' && JSON.stringify(el.props.children).includes('Reset')
    )[0];
    expect(resetBtn).toBeDefined();
    resetBtn.props.onPress();

    // Click Apply Filters -> submits 'ALL' and closes
    mockHookState.cursor = 0;
    tree = renderTree(
      React.createElement(FilterBottomSheet, {
        visible: true,
        groups,
        appliedValues: { status: 'ALL' },
        defaultValues: { status: 'ALL' },
        onApply,
        onClose,
      })
    );
    const applyBtn = findElements(
      tree,
      (el) => el.props?.accessibilityRole === 'button' && JSON.stringify(el.props.children).includes('Apply Filters')
    )[0];
    expect(applyBtn).toBeDefined();
    applyBtn.props.onPress();
    expect(onApply).toHaveBeenCalledWith({ status: 'ALL' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('retains loaded records and provides inline retry when next-page infinite-scroll request fails', () => {
    const tree = renderTree(React.createElement(TeamListScreen));

    // Loaded page-1 record is still rendered despite isError + isFetchNextPageError
    const flatLists = findElements(tree, (el) => el.type === 'FlatList');
    expect(flatLists.length).toBeGreaterThanOrEqual(1);

    // Prevent duplicate fetch when isFetchNextPageError is true
    flatLists[0].props.onEndReached();
    expect(mockFetchNextTeams).not.toHaveBeenCalled();

    // Inline retry button in ListFooterStatus calls fetchNextPage
    const retryButtons = findElements(
      tree,
      (el) => el.props?.accessibilityRole === 'button' && !el.props?.accessibilityLabel
    );
    const retryBtn = retryButtons.find((b) =>
      JSON.stringify(b.props.children).includes('Tap to retry')
    );
    expect(retryBtn).toBeDefined();
    retryBtn!.props.onPress();
    expect(mockFetchNextTeams).toHaveBeenCalledTimes(1);
  });

  it('loads additional lookup pages beyond initial page in MasterLookupPickerSheet', () => {
    const tree = renderTree(
      React.createElement(MasterLookupPickerSheet, {
        visible: true,
        kind: 'divisions',
        title: 'Division',
        selectedId: 1,
        onSelect: jest.fn(),
        onClose: jest.fn(),
      })
    );

    const flatLists = findElements(tree, (el) => el.type === 'FlatList');
    expect(flatLists).toHaveLength(1);
    flatLists[0].props.onEndReached();
    expect(mockFetchNextLookup).toHaveBeenCalledTimes(1);
  });
});
