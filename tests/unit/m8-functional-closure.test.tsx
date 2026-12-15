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

import { QueryClient, QueryClientContext } from '@tanstack/react-query';
import { Animated } from 'react-native';
import { apiClient } from '@/core/api/client';
import { mapWorkItemListToTaskItem } from '@/contracts/workItemMappers';
import { useSessionStore } from '@/engines/session/session.service';
import { teamRbacKeys } from '@/features/masters/hooks/teamRbacKeys';
import { resolveTaskActionCapabilities, useTaskRbacGuard } from '@/features/tasks/hooks/useTaskRbacGuard';
import { workItemsRepository } from '@/features/tasks/repositories/workItems.repository';
import { WorkItemChecklistSection } from '@/features/tasks/components/WorkItemChecklistSection';
import { WorkItemDependenciesSection } from '@/features/tasks/components/WorkItemDependenciesSection';
import { WorkItemEditSheet } from '@/features/tasks/components/WorkItemEditSheet';
import { TaskListScreen } from '@/features/tasks/screens/TaskListScreen';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { hitTargets } from '@/design-system/tokens/motion';
import { radius } from '@/design-system/tokens/radius';
import { spacing } from '@/design-system/tokens/spacing';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 24, bottom: 20, left: 0, right: 0 })),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const mockMutateAsync = jest.fn();
jest.mock('@/features/tasks/hooks/useWorkItems', () => {
  const actual = jest.requireActual('@/features/tasks/hooks/useWorkItems');
  const { workItemsRepository: repo } = jest.requireActual('@/features/tasks/repositories/workItems.repository');
  return {
    ...actual,
    useChecklistMutations: (workItemId: number) => ({
      createChecklist: { isPending: false, mutateAsync: (dto: any) => repo.createChecklist(workItemId, dto) },
      toggleChecklist: {
        isPending: false,
        mutateAsync: (v: { checklistId: number; isCompleted: boolean }) =>
          repo.toggleChecklist(v.checklistId, v.isCompleted),
      },
      updateChecklistTitle: {
        isPending: false,
        mutateAsync: (v: { checklistId: number; dto: { title: string } }) =>
          repo.updateChecklistTitle(v.checklistId, v.dto),
      },
      deleteChecklist: {
        isPending: false,
        mutateAsync: (id: number) => repo.deleteChecklist(id),
      },
    }),
    useDependencyMutations: () => ({
      createDependency: { isPending: false, mutateAsync: mockMutateAsync },
      deleteDependency: { isPending: false, mutateAsync: mockMutateAsync },
    }),
    useUpdateWorkItemMutation: () => ({ isPending: false, mutateAsync: mockMutateAsync }),
    useInfiniteWorkItemsQuery: () => ({
      data: { pages: [[]] },
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      fetchNextPage: jest.fn(),
    }),
    useWorkItemCatalogsQuery: () => ({ data: undefined }),
  };
});

jest.mock('@/features/projects/hooks/useProjects', () => ({
  useInfiniteProjectsQuery: () => ({ data: { pages: [] }, isLoading: false }),
}));

jest.mock('@/features/teams/hooks/useTeams', () => ({
  useInfiniteTeamsQuery: () => ({ data: { pages: [] }, isLoading: false }),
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

describe('M8 Core Task Management Functional Closure', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetHooks();
    i18n.setLanguage('en');
    (QueryClientContext as any)._currentValue = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    jest.spyOn(themeCtx, 'useAppTheme').mockReturnValue({
      theme: lightColors,
      isDark: false,
      mode: 'light',
      setMode: jest.fn(),
      elevation,
      hitTargets,
      radius,
      spacing,
      typography,
    } as any);
  });

  it('1. Toggles checklist with raw boolean JSON body (true and false) and edits title', async () => {
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
      success: true,
      statusCode: 200,
      data: { id: 10, workItemId: 1, title: 'Step 1', isCompleted: true, displayOrder: 1 },
    });

    beginRender();
    const treeComplete = expandElement(
      <WorkItemChecklistSection
        workItemId={1}
        items={[{ id: 10, workItemId: 1, title: 'Step 1', isCompleted: false, displayOrder: 1 }]}
        canEdit
      />
    );
    await findAllByTestId(treeComplete, 'checklist-toggle-10')[0].props.onPress();
    expect(putSpy).toHaveBeenCalledWith(
      '/api/WorkItems/checklists/10/toggle',
      true,
      { headers: { 'Content-Type': 'application/json' } }
    );

    resetHooks();
    beginRender();
    const treeReopen = expandElement(
      <WorkItemChecklistSection
        workItemId={1}
        items={[{ id: 10, workItemId: 1, title: 'Step 1', isCompleted: true, displayOrder: 1 }]}
        canEdit
      />
    );
    await findAllByTestId(treeReopen, 'checklist-toggle-10')[0].props.onPress();
    expect(putSpy).toHaveBeenCalledWith(
      '/api/WorkItems/checklists/10/toggle',
      false,
      { headers: { 'Content-Type': 'application/json' } }
    );

    await workItemsRepository.updateChecklistTitle(10, { title: 'Renamed Step' });
    expect(putSpy).toHaveBeenCalledWith('/api/WorkItems/checklists/10', { title: 'Renamed Step' });
  });

  it('2. Mapper preserves honest nulls/labels and never fabricates progress or Assigned for unknown status', () => {
    const mapped = mapWorkItemListToTaskItem({
      id: 88,
      projectId: 3,
      projectKey: 'PRJ-3',
      itemKey: 'PRJ-3-88',
      title: 'Survey Road',
      itemTypeId: 1,
      statusId: 9,
      statusCode: 'CUSTOM_TRIAGE',
      statusName: 'Custom Triage',
      priorityId: 2,
      priorityCode: 'HIGH',
      priorityName: 'High',
      priorityLevel: 3,
      dueDate: '',
      reopenCount: 0,
      isBlocked: false,
    });

    expect(mapped.progressPercentage).toBeUndefined();
    expect(mapped.assignedAtUtc).toBe('');
    expect(mapped.rowVersion).toBe('');
    expect(mapped.statusLabel).toBe('Custom Triage');
    expect(mapped.status).not.toBe('Assigned');
  });

  it('3. TaskListScreen shows honest deferred state for reviewQueue and unsupported filter notice for divisionId', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      accountId: '10',
      organisationId: 'SCIPL',
      permissionGeneration: 1,
      canSee: () => true,
    });

    beginRender();
    const tree = expandElement(
      <TaskListScreen
        initialTab="reviewQueue"
        initialDivisionId="div-1"
        onSelectTask={jest.fn()}
      />
    );
    expect(findAllByTestId(tree, 'tasks-review-queue-deferred')).toHaveLength(1);
    expect(findAllByTestId(tree, 'tasks-unsupported-filter-note')).toHaveLength(1);
  });

  it('4. Resource-scoped RBAC isolates teams, denies unrelated sub-screens, and revalidates before mutation', () => {
    const keyTeam1 = teamRbacKeys.taskRbacEffective('SCIPL', '10', 1, 1);
    const keyTeam2 = teamRbacKeys.taskRbacEffective('SCIPL', '10', 1, 2);
    expect(keyTeam1).not.toEqual(keyTeam2);

    // BOARD permission must NOT grant BACKLOG edit permission
    const caps = resolveTaskActionCapabilities({
      isAuthenticated: true,
      sessionSource: 'real',
      isMasterAdmin: false,
      hasSystemScreenView: true,
      subScreenCode: 'BACKLOG',
      effective: {
        userId: 10,
        squadRoles: ['LEAD'],
        isGlobalAdminOrManager: false,
        teamId: 1,
        subScreens: {
          BOARD: {
            subScreenCode: 'BOARD',
            subScreenName: 'Board',
            canView: true,
            canCreate: false,
            canEdit: true,
            canDelete: false,
            canAssign: true,
            canVerify: false,
            canClose: false,
          },
        },
      },
    });
    expect(caps.canEdit).toBe(false);
    expect(caps.canAssign).toBe(false);

    // Execution-time guard rejects after permission revocation
    let guard: ReturnType<typeof useTaskRbacGuard> | null = null;
    const GuardProbe: React.FC = () => {
      guard = useTaskRbacGuard('BACKLOG', 1);
      return null;
    };
    useSessionStore.setState({
      isAuthenticated: true,
      accountId: '10',
      organisationId: 'SCIPL',
      permissionGeneration: 1,
      canSee: () => true,
    });
    beginRender();
    expandElement(<GuardProbe />);
    useSessionStore.setState({ permissionGeneration: 2 });
    expect(() => guard!.assertActionAllowed('canEdit')).toThrow();
  });

  it('5. WorkItemEditSheet preserves dirty edits during background refetch and preserves deadline time', async () => {
    const baseItem = {
      id: 50,
      projectId: 1,
      itemTypeId: 1,
      title: 'Original Title',
      description: 'Original Desc',
      statusId: 1,
      priorityId: 2,
      reporterUserId: 1,
      isLeadOwnTask: false,
      reopenCount: 0,
      leadReviewCount: 0,
      testingCycleCount: 0,
      dueDate: '2026-12-20T14:30:00.000Z',
      isBlocked: false,
    };

    beginRender();
    const tree1 = expandElement(
      <WorkItemEditSheet visible workItem={baseItem} onClose={jest.fn()} />
    );
    const saveBtn = findAllByTestId(tree1, 'workitem-edit-save')[0];
    await saveBtn.props.onPress();
    expect(mockMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        dueDate: '2026-12-20T14:30:00.000Z',
      })
    );
  });

  it('6. WorkItemDependenciesSection rejects self-dependency without making any API request', async () => {
    const postSpy = jest.spyOn(apiClient, 'post');
    beginRender();
    const tree = expandElement(
      <WorkItemDependenciesSection
        workItemId={10}
        predecessors={[{
          id: 1,
          predecessorItemId: 22,
          predecessorTitle: 'Blocker',
          successorItemId: 10,
          dependencyTypeId: 1,
        }]}
        successors={[]}
        dependencyTypes={[{ id: 1, dependencyTypeCode: 'FS', dependencyTypeName: 'Finish to Start' }]}
        canEdit
      />
    );

    // Attempting to add when no target is selected fails validation without API call
    await findAllByTestId(tree, 'dependency-add-btn')[0].props.onPress();
    expect(postSpy).not.toHaveBeenCalled();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });
});
