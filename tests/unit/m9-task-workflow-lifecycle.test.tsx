import { apiClient } from '@/core/api/client';
import type { EffectiveTaskPermissionsDto } from '@/contracts/teamRbac';
import { workItemsRepository } from '@/features/tasks/repositories/workItems.repository';
import { resolveTaskQuickActions } from '@/features/tasks/hooks/taskActionResolver';
import { revalidateQuickActionBeforeMutation } from '@/features/tasks/hooks/useTaskQuickActionsController';
import { AssignableUserPickerSheet } from '@/features/teams/components/AssignableUserPickerSheet';
import * as teamMemberHooks from '@/features/teams/hooks/useTeamMembers';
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

function makeEffective(
  teamId: number,
  overrides?: {
    board?: Partial<EffectiveTaskPermissionsDto['subScreens']['BOARD']>;
    qa?: Partial<EffectiveTaskPermissionsDto['subScreens']['QA_GATE']>;
    projects?: Partial<EffectiveTaskPermissionsDto['subScreens']['PROJECTS']>;
  }
): EffectiveTaskPermissionsDto {
  return {
    userId: 101,
    teamId,
    teamCode: `T-${teamId}`,
    teamName: `Team ${teamId}`,
    squadRoles: ['TEAM_MEMBER'],
    isGlobalAdminOrManager: false,
    subScreens: {
      BACKLOG: {
        subScreenCode: 'BACKLOG',
        subScreenName: 'Backlog',
        canView: true,
        canCreate: false,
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
        canAssign: false,
        canVerify: false,
        canClose: false,
        ...overrides?.board,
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
        ...overrides?.qa,
      },
      PROJECTS: {
        subScreenCode: 'PROJECTS',
        subScreenName: 'Projects',
        canView: true,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canAssign: false,
        canVerify: false,
        canClose: false,
        ...overrides?.projects,
      },
    },
  };
}

describe('M9 Task Execution & Workflow Lifecycle', () => {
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

  it('1. Calls all M9 lifecycle endpoints with exact Swagger DTOs', async () => {
    const ok = { success: true, statusCode: 200, data: { id: 12 } };
    jest.spyOn(apiClient, 'put').mockResolvedValue(ok);
    jest.spyOn(apiClient, 'post').mockResolvedValue(ok);

    await workItemsRepository.updateProgress(12, { actualHours: 3.5, completedQuantity: 10 });
    expect(apiClient.put).toHaveBeenCalledWith('/api/WorkItems/12/progress', {
      actualHours: 3.5,
      completedQuantity: 10,
    });

    await workItemsRepository.submitReview(12, { comment: 'Ready for lead' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/submit-review', { comment: 'Ready for lead' });

    await workItemsRepository.rejectReview(12, { reason: 'Missing photos' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/reject-review', { reason: 'Missing photos' });

    await workItemsRepository.forwardQa(12, { testerUserId: 55, comment: 'Check valve' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/forward-qa', {
      testerUserId: 55,
      comment: 'Check valve',
    });

    await workItemsRepository.completeTask(12, { comment: 'Verified OK' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/complete', { comment: 'Verified OK' });

    await workItemsRepository.reopenTask(12, { reopenReason: 'Leak found', comment: 'Fix seal' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/reopen', {
      reopenReason: 'Leak found',
      comment: 'Fix seal',
    });

    await workItemsRepository.closeTask(12, { comment: 'Done' });
    expect(apiClient.post).toHaveBeenCalledWith('/api/WorkItems/12/close', { comment: 'Done' });
  });

  it('2. Resolves employee execution, lead review, QA verification, completion, and closure transitions', () => {
    const devEff = makeEffective(10, { board: { canEdit: true, canAssign: false } });
    const inProgress = resolveTaskQuickActions({
      task: { id: 1, statusCode: 'IN_PROGRESS', teamId: 10, assignedToId: 101 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: devEff,
    });
    expect(inProgress.primaryAction?.id).toBe('sendToLead');
    expect(inProgress.overflowActions.map((a) => a.id)).toEqual(['updateProgress']);

    const leadEff = makeEffective(10, { board: { canAssign: true }, qa: { canVerify: true } });
    const inReview = resolveTaskQuickActions({
      task: { id: 2, statusCode: 'IN_REVIEW', teamId: 10, leadUserId: 101 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: leadEff,
    });
    expect(inReview.primaryAction?.id).toBe('sendToQa');
    expect(inReview.overflowActions.map((a) => a.id)).toEqual(['returnForCorrection', 'verify']);

    const qaEff = makeEffective(10, { qa: { canVerify: true } });
    const inQa = resolveTaskQuickActions({
      task: { id: 3, statusCode: 'QA', teamId: 10, testerUserId: 101 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: qaEff,
    });
    expect(inQa.primaryAction?.id).toBe('verify');
    expect(inQa.overflowActions.map((a) => a.id)).toEqual(['reopen']);

    const closeEff = makeEffective(10, { projects: { canClose: true }, qa: { canVerify: true } });
    const completed = resolveTaskQuickActions({
      task: { id: 4, statusCode: 'COMPLETED', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: closeEff,
    });
    expect(completed.primaryAction?.id).toBe('close');
    expect(completed.overflowActions.map((a) => a.id)).toEqual(['reopen']);

    const closed = resolveTaskQuickActions({
      task: { id: 5, statusCode: 'CLOSED', teamId: 10 },
      isAuthenticated: true,
      sessionSource: 'real',
      currentUserId: 101,
      isMasterAdmin: false,
      hasSystemScreenView: true,
      effective: closeEff,
    });
    expect(closed.primaryAction?.id).toBe('reopen');
    expect(closed.overflowActions).toHaveLength(0);
  });

  it('3. Blocks Send to Lead when checklist items are incomplete and fails closed on account switch', async () => {
    jest.spyOn(workItemsRepository, 'getWorkItemById').mockResolvedValueOnce({
      id: 44,
      projectId: 1,
      itemTypeId: 1,
      priorityId: 1,
      statusId: 2,
      statusCode: 'IN_PROGRESS',
      teamId: 10,
      assigneeUserId: 101,
      reporterUserId: 1,
      isLeadOwnTask: false,
      reopenCount: 0,
      leadReviewCount: 0,
      testingCycleCount: 0,
      dueDate: '2026-12-30T00:00:00Z',
      isBlocked: false,
      checklists: [{ id: 1, workItemId: 44, title: 'Step 1', isCompleted: false, displayOrder: 1 }],
    });

    await expect(
      revalidateQuickActionBeforeMutation({
        workItemId: 44,
        expectedAction: 'sendToLead',
        assertSessionStable: jest.fn(),
        isAuthenticated: true,
        sessionSource: 'real',
        currentUserId: 101,
        isMasterAdmin: false,
        hasSystemScreenView: true,
        accessDeniedMessage: 'Denied',
        checklistIncompleteMessage: 'Checklist incomplete',
      })
    ).rejects.toThrow('Checklist incomplete');

    // Account switch during revalidation
    await expect(
      revalidateQuickActionBeforeMutation({
        workItemId: 44,
        expectedAction: 'sendToLead',
        assertSessionStable: () => {
          throw new Error('Session changed');
        },
        isAuthenticated: true,
        sessionSource: 'real',
        currentUserId: 101,
        isMasterAdmin: false,
        hasSystemScreenView: true,
        accessDeniedMessage: 'Denied',
      })
    ).rejects.toThrow('Session changed');
  });

  it('4. Employee picker fails closed when team-members query errors', () => {
    jest.spyOn(teamMemberHooks, 'useTeamMembersQuery').mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new Error('Team fetch failed'),
      refetch: jest.fn(),
    } as any);
    jest.spyOn(teamMemberHooks, 'useInfiniteAssignableUsersQuery').mockReturnValue({
      data: { pages: [{ items: [{ userId: 99, fullName: 'Unrelated User', employeeCode: 'E99' }] }] },
      isLoading: false,
      isError: false,
      isFetchingNextPage: false,
      isFetchNextPageError: false,
      hasNextPage: false,
      fetchNextPage: jest.fn(),
    } as any);

    const tree = (AssignableUserPickerSheet as any)({
      visible: true,
      teamId: 10,
      onSelect: jest.fn(),
      onClose: jest.fn(),
    });
    const json = JSON.stringify(tree);
    expect(json).not.toContain('Unrelated User');
  });

  it('5. EN/MR parity for tasks.workflow', () => {
    const enKeys = Object.keys((enJson as any).tasks.workflow).sort();
    const mrKeys = Object.keys((mrJson as any).tasks.workflow).sort();
    expect(enKeys).toEqual(mrKeys);
    expect(enKeys.length).toBeGreaterThanOrEqual(14);
  });
});
