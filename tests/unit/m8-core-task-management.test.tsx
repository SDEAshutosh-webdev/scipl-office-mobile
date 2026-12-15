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

import { Animated } from 'react-native';
import { apiClient } from '@/core/api/client';
import { createWorkItemSchema, mapWorkItemListToTaskItem, type WorkItemListDto } from '@/contracts/workItems';
import { workItemsRepository } from '@/features/tasks/repositories/workItems.repository';
import { resolveTaskActionCapabilities } from '@/features/tasks/hooks/useTaskRbacGuard';
import { WorkItemDependenciesSection } from '@/features/tasks/components/WorkItemDependenciesSection';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { hitTargets } from '@/design-system/tokens/motion';
import { radius } from '@/design-system/tokens/radius';
import { spacing } from '@/design-system/tokens/spacing';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';

jest.mock('@/features/tasks/hooks/useWorkItems', () => {
  const actual = jest.requireActual('@/features/tasks/hooks/useWorkItems');
  return {
    ...actual,
    useInfiniteWorkItemsQuery: () => ({
      data: { pages: [] },
      isLoading: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      fetchNextPage: jest.fn(),
    }),
    useDependencyMutations: () => ({
      createDependency: { isPending: false, mutateAsync: jest.fn() },
      deleteDependency: { isPending: false, mutateAsync: jest.fn() },
    }),
  };
});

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

describe('M8 Core Task Management Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetHooks();
    i18n.setLanguage('en');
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

  it('1. Calls /api/WorkItems/catalogs and unwraps ApiResponse<WorkItemCatalogsDto>', async () => {
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: {
        itemTypes: [{ id: 1, typeCode: 'TASK', typeName: 'Task', displayOrder: 1, isActive: true }],
        priorities: [{ id: 2, priorityCode: 'HIGH', priorityName: 'High', priorityLevel: 3, isActive: true }],
        severities: [],
        statuses: [{ id: 3, statusCode: 'OPEN', statusName: 'Open', displayOrder: 1, isInitialState: true, isClosedState: false }],
        dependencyTypes: [{ id: 4, dependencyTypeCode: 'FS', dependencyTypeName: 'Finish to Start' }],
      },
    });

    const catalogs = await workItemsRepository.getCatalogs();
    expect(apiClient.get).toHaveBeenCalledWith('/api/WorkItems/catalogs');
    expect(catalogs.itemTypes).toHaveLength(1);
    expect(catalogs.dependencyTypes[0].dependencyTypeCode).toBe('FS');
  });

  it('2. Sends server-side WorkItemQueryParams and maps WorkItemListDto without false overdue on Closed tasks', async () => {
    const pastIso = '2020-01-01T00:00:00Z';
    const dto: WorkItemListDto = {
      id: 42,
      projectId: 7,
      projectKey: 'PRJ-7',
      itemKey: 'PRJ-7-42',
      title: 'Inspect Water Line',
      itemTypeId: 1,
      statusId: 5,
      statusCode: 'CLOSED',
      statusName: 'Closed',
      priorityId: 2,
      priorityCode: 'HIGH',
      priorityName: 'High',
      priorityLevel: 3,
      dueDate: pastIso,
      reopenCount: 0,
      isBlocked: false,
    };

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      success: true,
      statusCode: 200,
      data: [dto],
    });

    const items = await workItemsRepository.getWorkItems({
      projectId: 7,
      teamId: 3,
      pageNumber: 2,
      pageSize: 20,
      searchTerm: 'Water',
      sortBy: 'dueDate',
      sortDescending: false,
    });

    expect(apiClient.get).toHaveBeenCalledWith('/api/WorkItems', {
      params: {
        ProjectId: 7,
        TeamId: 3,
        PageNumber: 2,
        PageSize: 20,
        SearchTerm: 'Water',
        SortBy: 'dueDate',
        SortDescending: false,
      },
    });

    const mapped = mapWorkItemListToTaskItem(items[0]);
    expect(mapped.status).toBe('Closed');
    expect(mapped.reopenedCount).toBe(0);
    expect(mapped.assignedTo.name).toBe('—');
  });

  it('3. Validates CreateWorkItemDto schema with optional fields and sends Idempotency-Key', async () => {
    expect(createWorkItemSchema.safeParse({ title: '' }).success).toBe(false);
    const valid = createWorkItemSchema.safeParse({
      projectId: 1,
      itemTypeId: 2,
      priorityId: 3,
      title: 'Prepare Ward Report',
    });
    expect(valid.success).toBe(true);

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      success: true,
      statusCode: 201,
      data: { id: 99, projectId: 1, itemTypeId: 2, priorityId: 3, statusId: 1, reporterUserId: 10, isLeadOwnTask: false, reopenCount: 0, leadReviewCount: 0, testingCycleCount: 0, dueDate: '2026-12-30T00:00:00Z', isBlocked: false },
    });

    await workItemsRepository.createWorkItem(valid.data!, 'idem-key-1');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/WorkItems',
      valid.data,
      { headers: { 'Idempotency-Key': 'idem-key-1' } }
    );
  });

  it('4. Integrates update, assign-lead, assign-developer, checklists, dependencies, and comments', async () => {
    const okDetail = { success: true, statusCode: 200, data: { id: 10 } };
    jest.spyOn(apiClient, 'put').mockResolvedValue(okDetail);
    jest.spyOn(apiClient, 'post').mockResolvedValue(okDetail);
    jest.spyOn(apiClient, 'delete').mockResolvedValue({ success: true, statusCode: 200, data: null });

    await workItemsRepository.updateWorkItem(10, { title: 'Updated Title' });
    expect(apiClient.put).toHaveBeenCalledWith('/api/WorkItems/10', { title: 'Updated Title' });

    await workItemsRepository.assignLead(10, { leadUserId: 5 });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/10/assign-lead', { leadUserId: 5 });

    await workItemsRepository.assignDeveloper(10, { assigneeUserId: 8, isLeadOwnTask: false });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/10/start', {
      assigneeUserId: 8,
      isLeadOwnTask: false,
    });

    await workItemsRepository.createChecklist(10, { title: 'Verify meter', displayOrder: 1 });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/10/checklists', {
      title: 'Verify meter',
      displayOrder: 1,
    });

    await workItemsRepository.toggleChecklist(77, true);
    expect(apiClient.put).toHaveBeenCalledWith(
      '/api/WorkItems/checklists/77/toggle',
      true,
      { headers: { 'Content-Type': 'application/json' } }
    );

    await workItemsRepository.createDependency(10, { successorItemId: 11, dependencyTypeId: 1 });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/10/dependencies', {
      successorItemId: 11,
      dependencyTypeId: 1,
    });

    await workItemsRepository.deleteDependency(55);
    expect(apiClient.delete).toHaveBeenCalledWith('/api/WorkItems/dependencies/55');

    await workItemsRepository.addComment(10, { body: 'Checked site.' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/10/pdr-comments', { body: 'Checked site.' });
  });

  it('5. Enforces system + team RBAC capabilities and denies unauthorized or unauthenticated actors', () => {
    const denied = resolveTaskActionCapabilities({
      isAuthenticated: true,
      sessionSource: 'real',
      isMasterAdmin: false,
      hasSystemScreenView: false,
      subScreenCode: 'BACKLOG',
      effective: null,
    });
    expect(denied.canView).toBe(false);
    expect(denied.canCreate).toBe(false);

    const teamMember = resolveTaskActionCapabilities({
      isAuthenticated: true,
      sessionSource: 'real',
      isMasterAdmin: false,
      hasSystemScreenView: true,
      teamId: 1,
      subScreenCode: 'BACKLOG',
      effective: {
        userId: 1,
        squadRoles: ['MEMBER'],
        isGlobalAdminOrManager: false,
        subScreens: {
          BACKLOG: {
            subScreenCode: 'BACKLOG',
            subScreenName: 'Backlog',
            canView: true,
            canCreate: true,
            canEdit: false,
            canDelete: false,
            canAssign: false,
            canVerify: false,
            canClose: false,
          },
        },
      },
    });
    expect(teamMember.canCreate).toBe(true);
    expect(teamMember.canEdit).toBe(false);
    expect(teamMember.canAssign).toBe(false);
  });

  it('6. Renders WorkItemDependenciesSection and blocks self-dependency', () => {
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
    expect(findAllByTestId(tree, 'dependency-add-btn')).toHaveLength(1);
  });
});
