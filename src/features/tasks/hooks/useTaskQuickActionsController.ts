import { useCallback, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { TaskItem } from '@/contracts/models';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { queryKeys } from '@/core/query/keys';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useSessionStore } from '@/engines/session/session.service';
import { teamRbacRepository } from '@/features/masters/repositories/teamRbac.repository';
import { useTranslation } from '@/i18n';
import type { WorkflowSheetMode } from '../components/WorkItemWorkflowSheet';
import { workItemsRepository } from '../repositories/workItems.repository';
import {
  resolveTaskQuickActions,
  type QuickTaskActionId,
  type ResolvedTaskAction,
  type ResolvedTaskActions,
} from './taskActionResolver';
import {
  useEffectiveTaskPermissionsMap,
  useTaskPermissionContext,
} from './useTaskRbacGuard';

export async function revalidateQuickActionBeforeMutation(params: {
  workItemId: number;
  expectedAction: QuickTaskActionId;
  assertSessionStable: () => void;
  isAuthenticated: boolean;
  sessionSource: 'real' | null;
  currentUserId?: string | number | null;
  isMasterAdmin: boolean;
  hasSystemScreenView: boolean;
  accessDeniedMessage: string;
  checklistIncompleteMessage?: string;
}): Promise<void> {
  params.assertSessionStable();
  const latest = await workItemsRepository.getWorkItemById(params.workItemId);
  params.assertSessionStable();

  if (
    params.expectedAction === 'sendToLead' &&
    params.checklistIncompleteMessage &&
    (latest.checklists ?? []).some((c) => !c.isCompleted)
  ) {
    throw new Error(params.checklistIncompleteMessage);
  }

  const latestTeamId =
    typeof latest.teamId === 'number' && latest.teamId > 0 ? latest.teamId : undefined;
  const latestEffective = latestTeamId
    ? await teamRbacRepository.getEffectivePermissions({ teamId: latestTeamId })
    : null;
  params.assertSessionStable();

  const revalidated = resolveTaskQuickActions({
    task: {
      id: latest.id,
      statusCode: latest.statusCode,
      statusName: latest.statusName,
      teamId: latest.teamId,
      projectId: latest.projectId,
      assigneeUserId: latest.assigneeUserId,
      leadUserId: latest.leadUserId,
      testerUserId: latest.testerUserId,
      reporterUserId: latest.reporterUserId,
      isLeadOwnTask: latest.isLeadOwnTask,
      isBlocked: latest.isBlocked,
      hasIncompleteChecklist: (latest.checklists ?? []).some((c) => !c.isCompleted),
    },
    isAuthenticated: params.isAuthenticated,
    sessionSource: params.sessionSource,
    currentUserId: params.currentUserId,
    isMasterAdmin: params.isMasterAdmin,
    hasSystemScreenView: params.hasSystemScreenView,
    effective: latestEffective,
  });

  const allowedWorkflow = [
    ...(revalidated.primaryAction ? [revalidated.primaryAction.id] : []),
    ...revalidated.overflowActions.map((a) => a.id),
  ];
  if (!allowedWorkflow.includes(params.expectedAction)) {
    throw new Error(params.accessDeniedMessage);
  }
}

export function useTaskQuickActionsController(
  tasks: readonly TaskItem[],
  onSelectTask: (taskId: string) => void
) {
  const qc = useQueryClient();
  const { t, language } = useTranslation();
  const { emit } = useFeedbackStore();
  const organisationId = useSessionStore((s) => s.organisationId);
  const permCtx = useTaskPermissionContext();

  const teamIds = useMemo(
    () => tasks.map((item) => item.teamId).filter(Boolean),
    [tasks]
  );
  const effectiveMap = useEffectiveTaskPermissionsMap(teamIds, permCtx.isAuthenticated);

  const [assignState, setAssignState] = useState<{
    task: TaskItem;
    mode: 'lead' | 'developer';
  } | null>(null);
  const [overflowState, setOverflowState] = useState<{
    task: TaskItem;
    actions: ResolvedTaskAction[];
  } | null>(null);
  const [confirmStartTask, setConfirmStartTask] = useState<TaskItem | null>(null);
  const [progressTask, setProgressTask] = useState<TaskItem | null>(null);
  const [workflowState, setWorkflowState] = useState<{
    task: TaskItem;
    mode: WorkflowSheetMode;
  } | null>(null);
  const startInFlightRef = useRef(false);

  const startSelfMutation = useMutation({
    mutationFn: async (task: TaskItem) => {
      const userId = Number(permCtx.accountId);
      if (!Number.isInteger(userId) || userId <= 0) {
        throw new Error(t('errors.accessDenied'));
      }
      await revalidateQuickActionBeforeMutation({
        workItemId: Number(task.id),
        expectedAction: 'startWork',
        assertSessionStable: permCtx.assertSessionStable,
        isAuthenticated: permCtx.isAuthenticated,
        sessionSource: permCtx.sessionSource,
        currentUserId: permCtx.accountId,
        isMasterAdmin: permCtx.isMasterAdmin,
        hasSystemScreenView: permCtx.hasSystemScreenView,
        accessDeniedMessage: t('errors.accessDenied'),
      });
      return workItemsRepository.assignDeveloper(Number(task.id), {
        assigneeUserId: userId,
        isLeadOwnTask: false,
        comment: null,
      });
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: queryKeys.tasks(organisationId) });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard(organisationId) });
      qc.invalidateQueries({ queryKey: queryKeys.teams(organisationId) });
      qc.invalidateQueries({ queryKey: queryKeys.projects(organisationId) });
      qc.invalidateQueries({ queryKey: [...queryKeys.tasks(organisationId), 'workitem', updated.id] });
      emit('task.assigned', { message: t('tasks.quickActions.workStarted') });
      setConfirmStartTask(null);
    },
    onError: (err) => {
      emit('error', { message: getLocalizedErrorMessage(err, language) });
      setConfirmStartTask(null);
    },
  });

  const getQuickActions = useCallback(
    (task: TaskItem): ResolvedTaskActions => {
      const teamNum = task.teamId ? Number(task.teamId) : undefined;
      const effective =
        teamNum && Number.isInteger(teamNum) && teamNum > 0 ? effectiveMap[teamNum] : null;
      return resolveTaskQuickActions({
        task: {
          id: task.id,
          status: task.status,
          statusCode: task.statusCode,
          statusName: task.statusLabel,
          teamId: task.teamId,
          projectId: task.projectId,
          assignedToId: task.assignedTo?.id,
          leadUserId: task.leadUserId,
          testerUserId: task.testerUserId,
          reporterUserId: task.reporterUserId ?? task.assignedBy?.id,
          isLeadOwnTask: task.isLeadOwnTask,
          isBlocked: task.isBlocked,
        },
        isAuthenticated: permCtx.isAuthenticated,
        sessionSource: permCtx.sessionSource,
        currentUserId: permCtx.accountId,
        isMasterAdmin: permCtx.isMasterAdmin,
        hasSystemScreenView: permCtx.hasSystemScreenView,
        effective,
      });
    },
    [effectiveMap, permCtx]
  );

  const handleQuickAction = useCallback(
    (task: TaskItem, action: ResolvedTaskAction) => {
      if (action.id === 'open') {
        if (getQuickActions(task).canOpen) {
          onSelectTask(task.id);
        }
        return;
      }
      if (action.id === 'assignLead') {
        setAssignState({ task, mode: 'lead' });
        return;
      }
      if (action.id === 'assignAndStart') {
        setAssignState({ task, mode: 'developer' });
        return;
      }
      if (action.id === 'startWork') {
        setConfirmStartTask(task);
        return;
      }
      if (action.id === 'updateProgress') {
        setProgressTask(task);
        return;
      }
      if (
        action.id === 'sendToLead' ||
        action.id === 'sendToQa' ||
        action.id === 'returnForCorrection' ||
        action.id === 'verify' ||
        action.id === 'reopen' ||
        action.id === 'close'
      ) {
        setWorkflowState({ task, mode: action.id });
      }
    },
    [getQuickActions, onSelectTask]
  );

  const assertForTask = useCallback(
    async (taskId: number, expectedAction: QuickTaskActionId) => {
      await revalidateQuickActionBeforeMutation({
        workItemId: taskId,
        expectedAction,
        assertSessionStable: permCtx.assertSessionStable,
        isAuthenticated: permCtx.isAuthenticated,
        sessionSource: permCtx.sessionSource,
        currentUserId: permCtx.accountId,
        isMasterAdmin: permCtx.isMasterAdmin,
        hasSystemScreenView: permCtx.hasSystemScreenView,
        accessDeniedMessage: t('errors.accessDenied'),
        checklistIncompleteMessage: t('tasks.workflow.checklistIncompleteError'),
      });
    },
    [permCtx, t]
  );

  const assertAssignAllowed = useCallback(async () => {
    if (!assignState) return;
    const expectedAction: QuickTaskActionId =
      assignState.mode === 'lead' ? 'assignLead' : 'assignAndStart';
    await assertForTask(Number(assignState.task.id), expectedAction);
  }, [assertForTask, assignState]);

  const assertProgressAllowed = useCallback(async () => {
    if (!progressTask) return;
    await assertForTask(Number(progressTask.id), 'updateProgress');
  }, [assertForTask, progressTask]);

  const assertWorkflowAllowed = useCallback(async () => {
    if (!workflowState) return;
    await assertForTask(Number(workflowState.task.id), workflowState.mode);
  }, [assertForTask, workflowState]);

  const openOverflow = useCallback(
    (task: TaskItem) => {
      const resolved = getQuickActions(task);
      if (resolved.overflowActions.length > 0) {
        setOverflowState({ task, actions: resolved.overflowActions });
      }
    },
    [getQuickActions]
  );

  return {
    getQuickActions,
    handleQuickAction,
    openOverflow,
    assignState,
    closeAssign: () => setAssignState(null),
    assertAssignAllowed,
    overflowState,
    closeOverflow: () => setOverflowState(null),
    confirmStartTask,
    closeConfirmStart: () => setConfirmStartTask(null),
    confirmStartWork: () => {
      if (confirmStartTask && !startInFlightRef.current && !startSelfMutation.isPending) {
        startInFlightRef.current = true;
        void startSelfMutation
          .mutateAsync(confirmStartTask)
          .catch(() => {})
          .finally(() => {
            startInFlightRef.current = false;
          });
      }
    },
    progressTask,
    closeProgress: () => setProgressTask(null),
    assertProgressAllowed,
    workflowState,
    closeWorkflow: () => setWorkflowState(null),
    assertWorkflowAllowed,
    isActionPending: startSelfMutation.isPending,
  };
}
