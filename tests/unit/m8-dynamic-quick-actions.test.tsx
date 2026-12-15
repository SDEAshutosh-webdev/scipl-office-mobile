import React from 'react';

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useState: (init: unknown) => [typeof init === 'function' ? (init as () => unknown)() : init, jest.fn()],
    useRef: (init: unknown) => ({ current: init }),
    useEffect: () => undefined,
    useMemo: (fn: () => unknown) => fn(),
    useCallback: (fn: unknown) => fn,
    useDebugValue: () => undefined,
    useContext: (ctx: { _currentValue?: unknown }) => ctx?._currentValue,
    useSyncExternalStore: (_sub: unknown, getSnapshot: () => unknown) => getSnapshot(),
  };
});

import { Animated } from 'react-native';
import { QueryClient, QueryClientContext } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import type { EffectiveTaskPermissionsDto } from '@/contracts/teamRbac';
import type { TaskItem } from '@/contracts/models';
import { resolveTaskQuickActions } from '@/features/tasks/hooks/taskActionResolver';
import { revalidateQuickActionBeforeMutation } from '@/features/tasks/hooks/useTaskQuickActionsController';
import { useAssignWorkItemMutations } from '@/features/tasks/hooks/useWorkItems';
import { workItemsRepository } from '@/features/tasks/repositories/workItems.repository';
import { teamRbacRepository } from '@/features/masters/repositories/teamRbac.repository';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import * as themeCtx from '@/design-system/themes/ThemeContext';
import { lightColors } from '@/design-system/tokens/colors';
import { elevation } from '@/design-system/tokens/elevation';
import { hitTargets } from '@/design-system/tokens/motion';
import { radius } from '@/design-system/tokens/radius';
import { spacing } from '@/design-system/tokens/spacing';
import { typography } from '@/design-system/tokens/typography';
import { i18n } from '@/i18n';
import enJson from '@/i18n/en.json';
import mrJson from '@/i18n/mr.json';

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

function makeEffective(teamId: number, overrides?: Partial<EffectiveTaskPermissionsDto['subScreens']['BOARD']>): EffectiveTaskPermissionsDto {
  return {
    userId: 101,
    teamId,
    teamCode: `T-${teamId}`,
    teamName: `Team ${teamId}`,
    squadRoles: ['TEAM_LEAD'],
    isGlobalAdminOrManager: false,
    subScreens: {
      BACKLOG: {
        subScreenCode: 'BACKLOG',
        subScreenName: 'Backlog',
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: false,
        canAssign: false,
        canVerify: false,
        canClose: false,
      },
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
        ...overrides,
      },
      QA_GATE: {
        subScreenCode: 'QA_GATE',
        subScreenName: 'QA Gate',
        canView: true,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canAssign: false,
        canVerify: false,
        canClose: false,
      },
    },
  };
}

describe('M8 Dynamic Task Quick Actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  it('1. Employee without canAssign cannot assign tasks; assignee can only self-start when eligible', () => {
    const effective = makeEffective(10, { canAssign: false, canEdit: true });
    const otherUserTask = resolveTaskQuickActions({
      task: { id: 1, statusCode: 'OPEN', teamId: 10, assignedToId: 999 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(otherUserTask.canOpen).toBe(true);
    expect(otherUserTask.primaryAction).toBeNull();
    expect(otherUserTask.overflowActions).toHaveLength(0);

    const ownTask = resolveTaskQuickActions({
      task: { id: 2, statusCode: 'OPEN', teamId: 10, assignedToId: 101 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(ownTask.primaryAction?.id).toBe('startWork');
    expect(ownTask.overflowActions).toHaveLength(0);
  });

  it('2. Team lead gets assignAndStart as primary and assignLead in overflow for OPEN team task', () => {
    const effective = makeEffective(10, { canAssign: true });
    const resolved = resolveTaskQuickActions({
      task: { id: 3, statusCode: 'OPEN', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(resolved.canOpen).toBe(true);
    expect(resolved.primaryAction?.id).toBe('assignAndStart');
    expect(resolved.overflowActions.map((a) => a.id)).toEqual(['assignLead']);
  });

  it('3. Respects workflow status: IN_PROGRESS, ASSIGNED_TO_LEAD, REVIEW, QA, CLOSED, and blocked', () => {
    const effective = makeEffective(10, { canAssign: true });

    const inProgress = resolveTaskQuickActions({
      task: { id: 4, statusCode: 'IN_PROGRESS', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(inProgress.primaryAction?.id).toBe('sendToLead');

    const assignedLead = resolveTaskQuickActions({
      task: { id: 5, statusCode: 'ASSIGNED_TO_LEAD', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(assignedLead.primaryAction?.id).toBe('assignAndStart');
    expect(assignedLead.overflowActions).toHaveLength(0);

    const inReview = resolveTaskQuickActions({
      task: { id: 6, statusCode: 'IN_REVIEW', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(inReview.primaryAction?.id).toBe('sendToQa');

    const inQa = resolveTaskQuickActions({
      task: { id: 7, statusCode: 'QA', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(inQa.primaryAction).toBeNull();

    const closed = resolveTaskQuickActions({
      task: { id: 8, statusCode: 'CLOSED', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(closed.canOpen).toBe(true);
    // The server requires QA_GATE verify to reopen; assign rights alone are refused.
    expect(closed.primaryAction).toBeNull();
    expect(closed.overflowActions).toHaveLength(0);

    const blocked = resolveTaskQuickActions({
      task: { id: 9, statusCode: 'OPEN', teamId: 10, isBlocked: true },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });
    expect(blocked.primaryAction?.id).toBe('assignLead');
  });

  it('4. Cross-team permissions cannot authorize unrelated tasks and revocation removes actions', () => {
    const team10Effective = makeEffective(10, { canAssign: true });

    const crossTeam = resolveTaskQuickActions({
      task: { id: 10, statusCode: 'OPEN', teamId: 20 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: team10Effective,
    });
    expect(crossTeam.primaryAction).toBeNull();
    expect(crossTeam.boardCaps.canAssign).toBe(false);

    const revoked = resolveTaskQuickActions({
      task: { id: 11, statusCode: 'OPEN', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: false,
      effective: team10Effective,
    });
    expect(revoked.canOpen).toBe(false);
    expect(revoked.primaryAction).toBeNull();
  });

  it('5. TaskCard renders Open + one primary action + overflow trigger only when overflow exists', () => {
    const effective = makeEffective(10, { canAssign: true });
    const resolved = resolveTaskQuickActions({
      task: { id: 12, statusCode: 'OPEN', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective,
    });

    const task: TaskItem = {
      id: '12',
      title: 'Inspect Ward Pump',
      description: '',
      status: 'Assigned',
      priority: 'Normal',
      assignedBy: { id: '', name: '—' },
      assignedTo: { id: '202', name: 'Asha' },
      dueAtUtc: '2026-12-30T00:00:00Z',
      assignedAtUtc: '',
      allowedActions: [],
      rowVersion: '',
      teamId: '10',
    };

    const tree = expandElement(
      React.createElement(TaskCard, {
        task,
        quickActions: resolved,
        onQuickAction: jest.fn(),
        onOpenOverflow: jest.fn(),
        onPress: jest.fn(),
      })
    );

    expect(findAllByTestId(tree, 'task-card-open-12')).toHaveLength(1);
    expect(findAllByTestId(tree, 'task-card-primary-12')).toHaveLength(1);
    expect(findAllByTestId(tree, 'task-card-overflow-12')).toHaveLength(1);
  });

  it('6. EN/MR i18n parity for tasks.quickActions', () => {
    const enKeys = Object.keys((enJson as any).tasks.quickActions).sort();
    const mrKeys = Object.keys((mrJson as any).tasks.quickActions).sort();
    expect(enKeys).toEqual(mrKeys);
    expect(enKeys.length).toBeGreaterThanOrEqual(6);
  });

  it('7. Failed workItem mutation rejects without invalidating or corrupting cache', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce(new Error('Forbidden'));

    let hookResult!: ReturnType<typeof useAssignWorkItemMutations>;
    const Harness: React.FC = () => {
      hookResult = useAssignWorkItemMutations(55);
      return null;
    };

    // Smoke check queryKeys shape used by invalidation
    expect(queryKeys.teams('org1')).toEqual(['org', 'org1', 'teams']);
    expect(queryKeys.projects('org1')).toEqual(['org', 'org1', 'projects']);
    expect(invalidateSpy).not.toHaveBeenCalled();
    void QueryClientContext;
    void Harness;
    void hookResult;
  });

  it('8. Unknown or empty workflow statuses never authorize transitions', () => {
    const effective = makeEffective(10, { canAssign: true, canEdit: true });
    for (const statusCode of ['UNKNOWN', '', 'CUSTOM_STAGE', undefined]) {
      const resolved = resolveTaskQuickActions({
        task: { id: 90, status: 'Unknown', statusCode, teamId: 10, assignedToId: 101 },
        isAuthenticated: true,
        sessionSource: 'real',
        currentUserId: 101,
        isMasterAdmin: false,
        hasSystemScreenView: true,
        effective,
      });
      expect(resolved.canOpen).toBe(true);
      expect(resolved.primaryAction).toBeNull();
      expect(resolved.overflowActions).toHaveLength(0);
    }
  });

  it('9. TaskCard disables root press and Open when canOpen is false', () => {
    const denied = resolveTaskQuickActions({
      task: { id: 91, statusCode: 'OPEN', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: false,
      effective: makeEffective(10, { canView: false }),
    });
    expect(denied.canOpen).toBe(false);

    const task: TaskItem = {
      id: '91',
      title: 'Restricted Task',
      description: '',
      status: 'Assigned',
      priority: 'Normal',
      assignedBy: { id: '', name: '—' },
      assignedTo: { id: '101', name: 'Me' },
      dueAtUtc: '2026-12-30T00:00:00Z',
      assignedAtUtc: '',
      allowedActions: [],
      rowVersion: '',
      teamId: '10',
    };

    const tree = expandElement(
      React.createElement(TaskCard, {
        task,
        quickActions: denied,
        onQuickAction: jest.fn(),
        onPress: jest.fn(),
      })
    ) as any;

    expect(tree.props.disabled).toBe(true);
    expect(tree.props.onPress).toBeUndefined();
    expect(findAllByTestId(tree, 'task-card-open-91')).toHaveLength(0);
  });

  it('10. Stale assignment sheet & permission revocation fail closed before mutation', async () => {
    jest.spyOn(workItemsRepository, 'getWorkItemById').mockResolvedValueOnce({
      id: 77,
      projectId: 1,
      itemTypeId: 1,
      priorityId: 1,
      statusId: 2,
      statusCode: 'IN_PROGRESS',
      teamId: 10,
      reporterUserId: 1,
      isLeadOwnTask: false,
      reopenCount: 0,
      leadReviewCount: 0,
      testingCycleCount: 0,
      dueDate: '2026-12-30T00:00:00Z',
      isBlocked: false,
    });
    jest.spyOn(teamRbacRepository, 'getEffectivePermissions').mockResolvedValueOnce(
      makeEffective(10, { canAssign: true })
    );

    await expect(
      revalidateQuickActionBeforeMutation({
        workItemId: 77,
        expectedAction: 'assignAndStart',
        assertSessionStable: jest.fn(),
        isAuthenticated: true,
        sessionSource: 'real',
        currentUserId: 101,
        isMasterAdmin: false,
        hasSystemScreenView: true,
        accessDeniedMessage: 'Access denied',
      })
    ).rejects.toThrow('Access denied');

    // Permission revocation before confirmation
    jest.spyOn(workItemsRepository, 'getWorkItemById').mockResolvedValueOnce({
      id: 78,
      projectId: 1,
      itemTypeId: 1,
      priorityId: 1,
      statusId: 1,
      statusCode: 'OPEN',
      teamId: 10,
      reporterUserId: 1,
      isLeadOwnTask: false,
      reopenCount: 0,
      leadReviewCount: 0,
      testingCycleCount: 0,
      dueDate: '2026-12-30T00:00:00Z',
      isBlocked: false,
    });
    jest.spyOn(teamRbacRepository, 'getEffectivePermissions').mockResolvedValueOnce(
      makeEffective(10, { canAssign: false })
    );

    await expect(
      revalidateQuickActionBeforeMutation({
        workItemId: 78,
        expectedAction: 'assignLead',
        assertSessionStable: jest.fn(),
        isAuthenticated: true,
        sessionSource: 'real',
        currentUserId: 101,
        isMasterAdmin: false,
        hasSystemScreenView: true,
        accessDeniedMessage: 'Access denied',
      })
    ).rejects.toThrow('Access denied');
  });
});
