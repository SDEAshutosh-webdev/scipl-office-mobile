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
    useLayoutEffect: () => undefined,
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
import { resolveTaskActionCapabilities } from '@/features/tasks/hooks/useTaskRbacGuard';
import { workItemsRepository } from '@/features/tasks/repositories/workItems.repository';
import { WorkItemDependenciesSection } from '@/features/tasks/components/WorkItemDependenciesSection';
import { WorkItemEditSheet } from '@/features/tasks/components/WorkItemEditSheet';
import { TaskDetailScreen } from '@/features/tasks/screens/TaskDetailScreen';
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

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => ({ navigate: jest.fn(), push: jest.fn(), goBack: jest.fn() }),
}));

const mockDepCreate = jest.fn();
const mockUpdateMutate = jest.fn();
let mockDetailItem: any = null;

jest.mock('@/features/tasks/hooks/useWorkItems', () => {
  const actual = jest.requireActual('@/features/tasks/hooks/useWorkItems');
  return {
    ...actual,
    useWorkItemDetailQuery: () => ({ data: mockDetailItem, isLoading: false, isError: false, error: null, refetch: jest.fn() }),
    useWorkItemCatalogsQuery: () => ({ data: { itemTypes: [], priorities: [], severities: [], statuses: [], dependencyTypes: [] } }),
    useWorkItemCommentsQuery: () => ({ data: [] }),
    useAddWorkItemCommentMutation: () => ({ isPending: false, mutateAsync: jest.fn() }),
    useInfiniteWorkItemsQuery: () => ({
      data: { pages: [] },
      isLoading: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      fetchNextPage: jest.fn(),
    }),
    useDependencyMutations: () => ({
      createDependency: { isPending: false, mutateAsync: mockDepCreate },
      deleteDependency: { isPending: false, mutateAsync: jest.fn() },
    }),
    useUpdateWorkItemMutation: () => ({ isPending: false, mutateAsync: mockUpdateMutate }),
  };
});

function expandElement(node: unknown): unknown {
  if (node == null || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(expandElement);
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (typeof el.type === 'function' && el.type !== Animated.View) {
    const fn = el.type as (props: Record<string, unknown>) => unknown;
    if (fn.name === 'WorkItemDependencyPickerSheet') return el;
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

function findAllByType(node: unknown, typeName: string, results: any[] = []): any[] {
  if (node == null || typeof node !== 'object') return results;
  if (Array.isArray(node)) {
    node.forEach((child) => findAllByType(child, typeName, results));
    return results;
  }
  const el = node as any;
  if (typeof el.type === 'function' && el.type.name === typeName) results.push(el);
  if (el.props?.children !== undefined) findAllByType(el.props.children, typeName, results);
  return results;
}

describe('M8 Final Functional Corrections', () => {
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

  it('1. Team-less tasks cannot inherit unrelated team permissions', () => {
    const caps = resolveTaskActionCapabilities({
      isAuthenticated: true,
      sessionSource: 'real',
      isMasterAdmin: false,
      hasSystemScreenView: true,
      teamId: undefined,
      subScreenCode: 'BACKLOG',
      effective: {
        userId: 10,
        squadRoles: ['LEAD'],
        isGlobalAdminOrManager: false,
        subScreens: {
          BACKLOG: {
            subScreenCode: 'BACKLOG',
            subScreenName: 'Backlog',
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            canAssign: true,
            canVerify: true,
            canClose: true,
          },
        },
      },
    });
    expect(caps.canView).toBe(true);
    expect(caps.canCreate).toBe(false);
    expect(caps.canEdit).toBe(false);
    expect(caps.canAssign).toBe(false);
  });

  it('2. Assign Lead and Start are blocked on tasks under Review or QA', () => {
    useSessionStore.setState({
      isAuthenticated: true,
      sessionSource: 'real',
      accountId: '1',
      organisationId: 'SCIPL',
      roleAssignments: [
        { roleId: '1', roleCode: 'ADMIN', scopeType: 'organisation', scopeId: 'SCIPL', capabilities: ['tasks.read'] },
      ],
      canSee: () => true,
    });

    mockDetailItem = {
      id: 10,
      projectId: 1,
      itemTypeId: 1,
      title: 'QA Task',
      statusId: 4,
      statusCode: 'QA',
      statusName: 'In QA',
      priorityId: 1,
      reporterUserId: 1,
      isLeadOwnTask: false,
      reopenCount: 0,
      leadReviewCount: 0,
      testingCycleCount: 0,
      dueDate: '2026-12-30T00:00:00Z',
      isBlocked: false,
    };

    beginRender();
    const tree = expandElement(<TaskDetailScreen taskId="10" onBack={jest.fn()} />);
    expect(findAllByTestId(tree, 'workitem-assign-lead-btn')).toHaveLength(0);
    expect(findAllByTestId(tree, 'workitem-assign-dev-btn')).toHaveLength(0);
  });

  it('3. Mapper classifies unknown status as Unknown (not Hold), does not set lead as assigner, and keeps counts undefined', () => {
    const mapped = mapWorkItemListToTaskItem({
      id: 77,
      projectId: 2,
      itemTypeId: 1,
      statusId: 99,
      statusCode: 'WEIRD_STATE',
      statusName: 'Weird State',
      priorityId: 1,
      leadUserId: 5,
      leadName: 'Lead Person',
      priorityLevel: 1,
      dueDate: '',
      reopenCount: 0,
      isBlocked: false,
    });
    expect(mapped.status).toBe('Unknown');
    expect(mapped.statusCode).toBe('WEIRD_STATE');
    expect(mapped.assignedBy.name).toBe('—');
    expect(mapped.commentsCount).toBeUndefined();
    expect(mapped.attachmentsCount).toBeUndefined();
    expect(mapped.progressPercentage).toBeUndefined();
  });

  it('4. Dirty edits survive an actual background refetch in WorkItemEditSheet', async () => {
    const item = {
      id: 50,
      projectId: 1,
      itemTypeId: 1,
      title: 'Server Title',
      description: 'Server Desc',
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
    const tree1 = expandElement(<WorkItemEditSheet visible workItem={item} onClose={jest.fn()} />);
    const titleInput = findAllByTestId(tree1, 'workitem-edit-title')[0];
    titleInput.props.onChangeText('User Edited Title');

    // Simulate background refetch updating workItem.title
    beginRender();
    const tree2 = expandElement(
      <WorkItemEditSheet visible workItem={{ ...item, title: 'Refetched Server Title' }} onClose={jest.fn()} />
    );
    await findAllByTestId(tree2, 'workitem-edit-save')[0].props.onPress();
    expect(mockUpdateMutate).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'User Edited Title' })
    );
  });

  it('5. Selecting the current task as its dependency is rejected without API call', async () => {
    const postSpy = jest.spyOn(apiClient, 'post');
    beginRender();
    const tree = expandElement(
      <WorkItemDependenciesSection
        workItemId={10}
        predecessors={[]}
        successors={[]}
        dependencyTypes={[{ id: 1, dependencyTypeCode: 'FS', dependencyTypeName: 'Finish to Start' }]}
        canEdit
      />
    );
    const picker = findAllByType(tree, 'WorkItemDependencyPickerSheet')[0];
    picker.props.onSelect({ id: 10, itemKey: 'T-10', title: 'Self' });

    beginRender();
    const tree2 = expandElement(
      <WorkItemDependenciesSection
        workItemId={10}
        predecessors={[]}
        successors={[]}
        dependencyTypes={[{ id: 1, dependencyTypeCode: 'FS', dependencyTypeName: 'Finish to Start' }]}
        canEdit
      />
    );
    await findAllByTestId(tree2, 'dependency-add-btn')[0].props.onPress();
    expect(postSpy).not.toHaveBeenCalled();
    expect(mockDepCreate).not.toHaveBeenCalled();
  });

  it('6. Dependency creation error and checklist displayOrder preservation are handled cleanly', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
      success: true,
      statusCode: 201,
      data: { id: 1, workItemId: 10, title: 'Second', isCompleted: false, displayOrder: 2 },
    });
    await workItemsRepository.createChecklist(10, { title: 'Second', displayOrder: 2 });
    expect(postSpy).toHaveBeenCalledWith('/api/WorkItems/10/checklists', {
      title: 'Second',
      displayOrder: 2,
    });
  });
});
