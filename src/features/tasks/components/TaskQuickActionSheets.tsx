import React from 'react';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { useTranslation } from '@/i18n';
import { TaskQuickActionMenu } from '../components/TaskQuickActionMenu';
import { WorkItemAssignSheet } from '../components/WorkItemAssignSheet';
import { WorkItemProgressSheet } from '../components/WorkItemProgressSheet';
import { WorkItemWorkflowSheet } from '../components/WorkItemWorkflowSheet';
import type { useTaskQuickActionsController } from '../hooks/useTaskQuickActionsController';

export interface TaskQuickActionSheetsProps {
  controller: ReturnType<typeof useTaskQuickActionsController>;
}

export const TaskQuickActionSheets: React.FC<TaskQuickActionSheetsProps> = ({ controller }) => {
  const { t } = useTranslation();

  return (
    <>
      {controller.assignState ? (
        <WorkItemAssignSheet
          visible={Boolean(controller.assignState)}
          mode={controller.assignState.mode}
          workItemId={Number(controller.assignState.task.id)}
          taskTitle={controller.assignState.task.title}
          currentAssigneeName={
            controller.assignState.task.assignedTo?.name !== '—'
              ? controller.assignState.task.assignedTo?.name
              : null
          }
          currentLeadName={controller.assignState.task.leadName}
          teamName={controller.assignState.task.teamName}
          teamId={
            controller.assignState.task.teamId
              ? Number(controller.assignState.task.teamId)
              : undefined
          }
          selectedUserId={
            controller.assignState.mode === 'developer' && controller.assignState.task.assignedTo?.id
              ? Number(controller.assignState.task.assignedTo.id)
              : controller.assignState.mode === 'lead'
                ? controller.assignState.task.leadUserId
                : undefined
          }
          onAssertAssign={controller.assertAssignAllowed}
          onClose={controller.closeAssign}
        />
      ) : null}

      {controller.overflowState ? (
        <TaskQuickActionMenu
          visible={Boolean(controller.overflowState)}
          taskTitle={controller.overflowState.task.title}
          actions={controller.overflowState.actions}
          disabled={controller.isActionPending}
          onSelect={(action) => {
            const target = controller.overflowState?.task;
            if (target) controller.handleQuickAction(target, action);
          }}
          onClose={controller.closeOverflow}
        />
      ) : null}

      <ConfirmationDialog
        visible={Boolean(controller.confirmStartTask)}
        title={t('tasks.actions.start')}
        message={
          controller.confirmStartTask
            ? `${controller.confirmStartTask.title}\n\n${t('tasks.startTransitionHint')}`
            : ''
        }
        confirmLabel={t('tasks.actions.start')}
        cancelLabel={t('common.cancel')}
        loading={controller.isActionPending}
        onConfirm={controller.confirmStartWork}
        onCancel={controller.closeConfirmStart}
      />

      {controller.progressTask ? (
        <WorkItemProgressSheet
          visible={Boolean(controller.progressTask)}
          workItemId={Number(controller.progressTask.id)}
          taskTitle={controller.progressTask.title}
          onAssertAction={controller.assertProgressAllowed}
          onClose={controller.closeProgress}
        />
      ) : null}

      {controller.workflowState ? (
        <WorkItemWorkflowSheet
          visible={Boolean(controller.workflowState)}
          mode={controller.workflowState.mode}
          workItemId={Number(controller.workflowState.task.id)}
          taskTitle={controller.workflowState.task.title}
          teamId={
            controller.workflowState.task.teamId
              ? Number(controller.workflowState.task.teamId)
              : undefined
          }
          onAssertAction={controller.assertWorkflowAllowed}
          onClose={controller.closeWorkflow}
        />
      ) : null}
    </>
  );
};
