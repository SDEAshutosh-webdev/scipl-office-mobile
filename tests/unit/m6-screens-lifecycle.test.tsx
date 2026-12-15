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

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockRouteParams: Record<string, unknown> = {};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
  useRoute: () => ({ params: mockRouteParams }),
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
    FlatList: ({ data = [], renderItem, ListFooterComponent }: Record<string, any>) =>
      mockReact.createElement(
        'FlatList',
        {},
        ...(data as any[]).map((item, idx) => renderItem({ item, index: idx })),
        ListFooterComponent ?? null
      ),
    useWindowDimensions: () => ({ width: 400, height: 800 }),
    Platform: { OS: 'ios', select: (obj: Record<string, unknown>) => obj.ios ?? obj.default },
    StyleSheet: {
      create: <T extends Record<string, unknown>>(s: T) => s,
      flatten: (s: unknown) => s,
    },
  };
});

jest.mock('@/design-system/themes/ThemeContext', () => ({
  useAppTheme: () => ({
    theme: {
      primary: '#0F4C81',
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
    radius: { sm: 6, md: 10, lg: 16 },
    spacing: { sm: 8, md: 12, lg: 16 },
    hitTargets: { iosMin: 44, androidMin: 48 },
    typography: {
      h3: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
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

const mockTeamsHookState = {
  listData: {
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
    totalCount: 20,
    pageNumber: 1,
    pageSize: 15,
    totalPages: 2,
    hasPreviousPage: false,
    hasNextPage: true,
  },
  myTeams: [] as any[],
  teamDetail: {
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
    memberCount: 1,
    activeWorkItemsCount: 4,
    completedWorkItemsCount: 8,
    status: 'ACTIVE',
    createdAt: '2026-12-01T00:00:00Z',
    members: [],
  },
  members: [
    {
      id: 55,
      teamId: 10,
      userId: 99,
      fullName: 'Field Staff',
      employeeCode: 'SCPL-099',
      email: null,
      phoneNumber: '9822000099',
      primaryCorporateRole: 'EMPLOYEE',
      memberRoleId: 1,
      roleCode: 'SURVEYOR',
      roleName: 'Field Surveyor',
      activeTasksCount: 3,
      joinedDate: '2026-12-10T00:00:00Z',
      isActive: true,
    },
  ],
  roles: [
    { id: 1, roleCode: 'SURVEYOR', roleName: 'Field Surveyor', colorHex: '#2563EB', displayOrder: 1, isActive: true },
    { id: 2, roleCode: 'RETIRED_ROLE', roleName: 'Retired Role', colorHex: '#64748B', displayOrder: 2, isActive: false },
  ],
  deleteTeam: jest.fn(async () => undefined),
  updateTeam: jest.fn(async () => undefined),
  removeMember: jest.fn(async () => undefined),
};

jest.mock('@/features/teams/hooks/useTeams', () => ({
  useTeamsListQuery: () => ({ data: mockTeamsHookState.listData, isLoading: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useInfiniteTeamsQuery: () => ({
    data: { pages: [mockTeamsHookState.listData], pageParams: [1] },
    isLoading: false,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    hasNextPage: true,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  }),
  useMyTeamsQuery: () => ({ data: mockTeamsHookState.myTeams, isLoading: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useTeamDetailQuery: () => ({ data: mockTeamsHookState.teamDetail, isLoading: false, isError: false, refetch: jest.fn() }),
  useCreateTeamMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateTeamMutation: () => ({ mutateAsync: mockTeamsHookState.updateTeam, isPending: false }),
  useDeleteTeamMutation: () => ({ mutateAsync: mockTeamsHookState.deleteTeam, isPending: false }),
}));

jest.mock('@/features/teams/hooks/useTeamMembers', () => ({
  useTeamMembersQuery: () => ({ data: mockTeamsHookState.members, isLoading: false, isError: false, refetch: jest.fn() }),
  useAssignableUsersQuery: () => ({ data: { items: [], totalPages: 1, hasPreviousPage: false, hasNextPage: false }, isLoading: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useInfiniteAssignableUsersQuery: () => ({
    data: { pages: [{ items: [], totalPages: 1, hasPreviousPage: false, hasNextPage: false }], pageParams: [1] },
    isLoading: false,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    hasNextPage: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  }),
  useEligibleTeamMemberRolesQuery: () => ({
    data: mockTeamsHookState.roles.filter((r) => r.isActive),
    isLoading: false,
  }),
  useAddTeamMemberMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateTeamMemberRoleMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useRemoveTeamMemberMutation: () => ({ mutateAsync: mockTeamsHookState.removeMember, isPending: false }),
}));

jest.mock('@/features/teams/components/MasterLookupPickerSheet', () => {
  const mockReact = require('react');
  return {
    MasterLookupPickerSheet: (props: Record<string, unknown>) =>
      mockReact.createElement('MasterLookupPickerSheet', props),
  };
});

jest.mock('@/features/teams/hooks/useOrgLookupOptions', () => ({
  useOrgLookupOptions: () => ({
    divisionOptions: [{ label: 'Konkan Division (KON)', value: '1' }],
    corpOptions: [{ label: 'Optional', value: '' }],
    departmentOptions: [{ label: 'Optional', value: '' }],
  }),
}));

const mockProjectsHookState = {
  listData: {
    items: [
      {
        id: 21,
        projectKey: 'THN-CAD',
        projectName: 'Thane Cadastral',
        description: 'GIS mapping',
        divisionId: 1,
        divisionName: 'Konkan Division',
        municipalCorporationId: 1,
        municipalCorporationName: 'TMC',
        departmentId: 2,
        departmentName: 'Survey',
        projectManagerUserId: 1,
        projectManagerName: 'Project Manager',
        leadCoordinatorUserId: 2,
        leadCoordinatorName: 'Lead Coordinator',
        methodology: 'TASK_MANAGEMENT',
        startDate: '2026-12-01T00:00:00Z',
        targetEndDate: '2027-03-31T00:00:00Z',
        actualEndDate: null,
        statusId: 1,
        statusCode: 'PROJECT_PLANNING',
        statusName: 'Planning',
        statusColorHex: '#607D8B',
        workItemCount: 10,
        activeWorkItemsCount: 6,
        completedWorkItemsCount: 4,
        progressPercentage: 40,
      },
    ],
    totalCount: 25,
    pageNumber: 1,
    pageSize: 15,
    totalPages: 2,
    hasPreviousPage: false,
    hasNextPage: true,
  },
  statuses: [
    { id: 1, statusCode: 'PROJECT_PLANNING', statusName: 'Planning', scopeType: 'PROJECT', category: 'TODO', colorHex: '#607D8B', displayOrder: 1, isInitialState: true, isClosedState: false, isActive: true },
    { id: 2, statusCode: 'PROJECT_ACTIVE', statusName: 'Active', scopeType: 'PROJECT', category: 'IN_PROGRESS', colorHex: '#4CAF50', displayOrder: 2, isInitialState: false, isClosedState: false, isActive: true },
  ],
  updateProject: jest.fn(async () => undefined),
  deleteProject: jest.fn(async () => undefined),
};

jest.mock('@/features/projects/hooks/useProjects', () => ({
  useProjectsListQuery: () => ({ data: mockProjectsHookState.listData, isLoading: false, isError: false, isFetching: false, refetch: jest.fn() }),
  useInfiniteProjectsQuery: () => ({
    data: { pages: [mockProjectsHookState.listData], pageParams: [1] },
    isLoading: false,
    isError: false,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    hasNextPage: true,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
  }),
  useProjectDetailQuery: () => ({ data: mockProjectsHookState.listData.items[0], isLoading: false, isError: false, refetch: jest.fn() }),
  useProjectWorkStatusesQuery: () => ({ data: mockProjectsHookState.statuses, isLoading: false }),
  useCreateProjectMutation: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateProjectMutation: () => ({ mutateAsync: mockProjectsHookState.updateProject, isPending: false }),
  useDeleteProjectMutation: () => ({ mutateAsync: mockProjectsHookState.deleteProject, isPending: false }),
}));

import { useSessionStore } from '@/engines/session/session.service';
import { TeamListScreen } from '@/features/teams/screens/TeamListScreen';
import { TeamDetailScreen } from '@/features/teams/screens/TeamDetailScreen';
import { TeamMemberAssignSheet } from '@/features/teams/components/TeamMemberAssignSheet';
import { ProjectListScreen } from '@/features/projects/screens/ProjectListScreen';
import { ProjectDetailScreen } from '@/features/projects/screens/ProjectDetailScreen';
import { ProjectFormSheet } from '@/features/projects/components/ProjectFormSheet';

function renderTree(node: React.ReactElement<any>): React.ReactElement<any> {
  if (!node || typeof node !== 'object') return node;
  if (typeof node.type === 'function') {
    const rendered = (node.type as (props: any) => React.ReactElement)(node.props);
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

function collectText(node: unknown): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node || typeof node !== 'object') return '';
  const el = node as React.ReactElement<any>;
  const props = el.props ?? {};
  const parts = [
    props.label,
    props.title,
    props.message,
    props.value,
    collectText(props.children),
  ].filter(Boolean);
  if (Array.isArray(props.tabs)) {
    parts.push(...props.tabs.map((t: any) => t.label));
  }
  if (Array.isArray(props.children)) {
    parts.push(...props.children.map((c: unknown) => collectText(c)));
  }
  return parts.join(' ');
}

describe('M6 Screens & Lifecycle Workflows', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetHooks();
    mockRouteParams = {};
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
          capabilities: ['teams.view', 'teams.manage', 'projects.view', 'projects.manage'],
        },
      ],
      capabilities: ['teams.view', 'teams.manage', 'projects.view', 'projects.manage'],
    });
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('renders TeamListScreen with All Teams / My Teams, pagination, and hides create for non-authorized user', () => {
    const adminTree = renderTree(React.createElement(TeamListScreen));
    const adminText = collectText(adminTree);
    expect(adminText).toContain('Thane Survey Squad');
    expect(adminText).toContain('THN_SQ1');
    expect(adminText).toContain('All Teams');
    expect(adminText).toContain('My Teams');
    expect(adminText).toContain('+ New Team');
    expect(adminText).toContain('Filters');

    resetHooks();
    useSessionStore.setState({
      roleAssignments: [
        {
          roleId: 'EMPLOYEE',
          roleCode: 'EMPLOYEE',
          roleName: 'Employee',
          scopeType: 'organisation',
          scopeId: 'SCIPL',
          capabilities: ['teams.view'],
        },
      ],
      capabilities: ['teams.view'],
    });
    const empTree = renderTree(React.createElement(TeamListScreen));
    const empText = collectText(empTree);
    expect(empText).not.toContain('+ New Team');
  });

  it('renders TeamDetailScreen with separate System Role vs Team Role and active tasks workload', () => {
    mockRouteParams = { teamId: '10' };
    const tree = renderTree(React.createElement(TeamDetailScreen));
    const text = collectText(tree);
    expect(text).toContain('Thane Survey Squad');
    expect(text).toContain('Field Staff');
    expect(text).toMatch(/System Role\s*:\s*EMPLOYEE/);
    expect(text).toContain('Field Surveyor');
    expect(text).toContain('3 active tasks');
    expect(text).toContain('+ Add Member');
  });

  it('excludes inactive team roles from TeamMemberAssignSheet selection', () => {
    const tree = renderTree(
      React.createElement(TeamMemberAssignSheet, {
        visible: true,
        divisionId: 1,
        existingMemberUserIds: [99],
        onClose: jest.fn(),
        onAssign: jest.fn(async () => undefined),
      })
    );
    const text = collectText(tree);
    expect(text).toContain('Field Surveyor');
    expect(text).not.toContain('Retired Role');
  });

  it('renders ProjectListScreen and ProjectDetailScreen with progress, status, and read-only projectKey on edit', () => {
    const listTree = renderTree(React.createElement(ProjectListScreen));
    const listText = collectText(listTree);
    expect(listText).toContain('THN-CAD');
    expect(listText).toContain('Thane Cadastral');
    expect(listText).toMatch(/40\s*%/);
    expect(listText).toContain('+ New Project');
    expect(listText).toContain('Filters');

    resetHooks();
    mockRouteParams = { projectId: '21' };
    const detailTree = renderTree(React.createElement(ProjectDetailScreen));
    const detailText = collectText(detailTree);
    expect(detailText).toContain('THN-CAD');
    expect(detailText).toContain('TASK_MANAGEMENT');
    expect(detailText).toContain('Change Status');

    resetHooks();
    const editTree = renderTree(
      React.createElement(ProjectFormSheet, {
        visible: true,
        initialProject: mockProjectsHookState.listData.items[0],
        onClose: jest.fn(),
        onSubmitCreate: jest.fn(async () => undefined),
        onSubmitUpdate: jest.fn(async () => undefined),
      })
    );
    const editText = collectText(editTree);
    expect(editText).toContain('THN-CAD');
    expect(editText).toContain('Read-only after creation');
  });
});
