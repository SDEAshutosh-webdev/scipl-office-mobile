import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { FormError } from '@/design-system/forms/FormError';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { tabularNums } from '@/design-system/tokens/typography';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import { WorkItemAssignSheet } from '../components/WorkItemAssignSheet';
import { WorkItemChecklistSection } from '../components/WorkItemChecklistSection';
import { WorkItemDependenciesSection } from '../components/WorkItemDependenciesSection';
import { WorkItemEditSheet } from '../components/WorkItemEditSheet';
import { WorkItemProgressSheet } from '../components/WorkItemProgressSheet';
import { WorkItemSubtasksSection } from '../components/WorkItemSubtasksSection';
import { WorkItemWorkflowSheet, type WorkflowSheetMode } from '../components/WorkItemWorkflowSheet';
import { useTaskRbacGuard, useTaskPermissionContext } from '../hooks/useTaskRbacGuard';
import { resolveTaskQuickActions, type QuickTaskActionId } from '../hooks/taskActionResolver';
import { revalidateQuickActionBeforeMutation } from '../hooks/useTaskQuickActionsController';
import {
  useAddWorkItemCommentMutation,
  useWorkItemCatalogsQuery,
  useWorkItemCommentsQuery,
  useWorkItemDetailQuery,
} from '../hooks/useWorkItems';

export interface TaskDetailScreenProps {
  taskId: string;
  onBack: () => void;
  onActionComplete?: (action: string) => void;
}

function formatMetric(value?: number | null): string {
  if (value === null || value === undefined) return '—';
  return String(value);
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export const TaskDetailScreen: React.FC<TaskDetailScreenProps> = ({ taskId, onBack }) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();
  const navigation = useNavigation<any>();
  const numericId = Number(taskId);

  const [activeTab, setActiveTab] = useState<'overview' | 'comments' | 'history'>('overview');
  const [editVisible, setEditVisible] = useState(false);
  const [assignMode, setAssignMode] = useState<'lead' | 'developer' | null>(null);
  const [progressVisible, setProgressVisible] = useState(false);
  const [workflowMode, setWorkflowMode] = useState<WorkflowSheetMode | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  const { data: workItem, isLoading, isError, error, refetch } = useWorkItemDetailQuery(numericId);
  const permCtx = useTaskPermissionContext();
  const { capabilities: backlogCaps, effective: backlogEffective, assertActionAllowed: assertBacklogAllowed } = useTaskRbacGuard(
    'BACKLOG',
    workItem?.teamId ?? undefined
  );
  const { data: catalogs } = useWorkItemCatalogsQuery();
  const { data: comments = [] } = useWorkItemCommentsQuery(numericId, activeTab === 'comments');
  const addComment = useAddWorkItemCommentMutation(numericId);

  if (isError && !workItem) {
    return (
      <DetailLayout
        header={
          <View style={styles.header}>
            <Pressable onPress={onBack} hitSlop={8}><AppIcon name="ArrowLeft" size={20} color={theme.text} /></Pressable>
            <AppText variant="h2" weight="600">{t('tasks.detailTitle')}</AppText>
          </View>
        }
      >
        <ErrorState title={t('tasks.unableToLoad')} error={error} onRetry={refetch} />
      </DetailLayout>
    );
  }

  if (isLoading || !workItem) {
    return (
      <DetailLayout
        header={
          <View style={styles.header}>
            <Pressable onPress={onBack} hitSlop={8}><AppIcon name="ArrowLeft" size={20} color={theme.text} /></Pressable>
            <AppText variant="h2" weight="600">{t('tasks.detailTitle')}</AppText>
          </View>
        }
      >
        <EmptyState title={t('common.loading')} description={t('tasks.loadingDetail')} />
      </DetailLayout>
    );
  }

  const statusUpper = (workItem.statusCode || workItem.statusName || '').toUpperCase();
  const isTerminal = statusUpper.includes('CLOSED') || statusUpper.includes('CANCEL') || statusUpper.includes('COMPLETE');
  const isOverdue = !isTerminal && Boolean(workItem.dueDate) && new Date(workItem.dueDate).getTime() < Date.now();
  const quickActions = resolveTaskQuickActions({
    task: {
      id: workItem.id,
      statusCode: workItem.statusCode,
      statusName: workItem.statusName,
      teamId: workItem.teamId,
      projectId: workItem.projectId,
      assigneeUserId: workItem.assigneeUserId,
      leadUserId: workItem.leadUserId,
      testerUserId: workItem.testerUserId,
      reporterUserId: workItem.reporterUserId,
      isLeadOwnTask: workItem.isLeadOwnTask,
      isBlocked: workItem.isBlocked,
      hasIncompleteChecklist: (workItem.checklists ?? []).some((c) => !c.isCompleted),
    },
    isAuthenticated: permCtx.isAuthenticated,
    sessionSource: permCtx.sessionSource,
    currentUserId: permCtx.accountId,
    isMasterAdmin: permCtx.isMasterAdmin,
    hasSystemScreenView: permCtx.hasSystemScreenView,
    effective: backlogEffective,
  });
  const workflowActions = [
    ...(quickActions.primaryAction ? [quickActions.primaryAction] : []),
    ...quickActions.overflowActions,
  ];
  const hasIncompleteChecklist = (workItem.checklists ?? []).some((c) => !c.isCompleted);

  const revalidateDetailAction = (expectedAction: QuickTaskActionId) =>
    revalidateQuickActionBeforeMutation({
      workItemId: workItem.id,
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

  return (
    <DetailLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={8}><AppIcon name="ArrowLeft" size={20} color={theme.text} /></Pressable>
          <View style={styles.flexOne}>
            <AppText variant="caption" tone="muted">
              {workItem.itemKey || `#${workItem.id}`} · {workItem.projectKey || workItem.projectName || '—'}
            </AppText>
            <AppText variant="h2" weight="600" numberOfLines={2}>
              {workItem.title || '—'}
            </AppText>
          </View>
          {backlogCaps.canEdit ? (
            <AppButton testID="workitem-edit-btn" label={t('common.edit')} size="sm" variant="secondary" onPress={() => setEditVisible(true)} />
          ) : null}
        </View>
      }
      tabs={
        <SegmentedTabs
          tabs={[
            { key: 'overview', label: t('tasks.overview') },
            { key: 'comments', label: t('tasks.comments'), count: comments.length },
            { key: 'history', label: t('tasks.timeline'), count: workItem.histories?.length ?? 0 },
          ]}
          activeKey={activeTab}
          onChange={(k) => setActiveTab(k as 'overview' | 'comments' | 'history')}
        />
      }
    >
      {activeTab === 'overview' ? (
        <View style={styles.stack}>
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.badgeRow}>
              <Badge label={workItem.statusName || workItem.statusCode || '—'} tone="blue" size="sm" />
              <Badge label={workItem.priorityName || workItem.priorityCode || '—'} tone="yellow" size="sm" />
              {workItem.severityName ? <Badge label={workItem.severityName} tone="coral" size="sm" /> : null}
              {isOverdue ? <Badge label={t('tasks.overdue')} tone="coral" size="sm" /> : null}
            </View>

            <AppText variant="body" tone={workItem.description ? 'primary' : 'muted'}>
              {workItem.description || t('tasks.noDescription')}
            </AppText>

            <View style={styles.metaGrid}>
              <AppText variant="caption" tone="secondary">{t('tasks.assignee')}: {workItem.assigneeName || '—'}</AppText>
              <AppText variant="caption" tone="secondary">{t('tasks.lead')}: {workItem.leadName || '—'}</AppText>
              <AppText variant="caption" tone="secondary">{t('tasks.reporter')}: {workItem.reporterName || '—'}</AppText>
              <AppText variant="caption" tone="secondary">{t('nav.teams')}: {workItem.teamName || '—'}</AppText>
              <AppText variant="caption" tone="secondary" style={tabularNums}>{t('tasks.dueDateLabel')}: {formatDate(workItem.dueDate)}</AppText>
              <AppText variant="caption" tone="secondary" style={tabularNums}>
                {t('tasks.estimatedHours')}: {formatMetric(workItem.estimatedHours)} / {formatMetric(workItem.actualHours)}
              </AppText>
              {workItem.reopenReason ? (
                <AppText variant="caption" color={theme.warning}>
                  {t('tasks.workflow.reasonLabel')}: {workItem.reopenReason}
                </AppText>
              ) : null}
              {workItem.parentItemKey ? (
                <AppText variant="caption" tone="secondary">{t('tasks.parentTask')}: {workItem.parentItemKey}</AppText>
              ) : null}
            </View>

            {workflowActions.length > 0 ? (
              <View style={styles.actionRow}>
                {workflowActions.map((action) => (
                  <AppButton
                    key={action.id}
                    testID={`workitem-action-${action.id}-btn`}
                    label={t(action.labelKey)}
                    size="sm"
                    variant={action.variant === 'primary' ? 'primary' : 'secondary'}
                    onPress={() => {
                      if (action.id === 'assignLead') setAssignMode('lead');
                      else if (action.id === 'assignAndStart' || action.id === 'startWork') setAssignMode('developer');
                      else if (action.id === 'updateProgress') setProgressVisible(true);
                      else if (
                        action.id === 'sendToLead' ||
                        action.id === 'sendToQa' ||
                        action.id === 'returnForCorrection' ||
                        action.id === 'verify' ||
                        action.id === 'reopen' ||
                        action.id === 'close'
                      ) {
                        setWorkflowMode(action.id);
                      }
                    }}
                  />
                ))}
              </View>
            ) : null}
          </View>

          <WorkItemSubtasksSection
            subTasks={workItem.subTasks ?? []}
            canCreate={backlogCaps.canCreate}
            onSelectSubtask={(id) => navigation.push('TaskDetail', { taskId: id })}
            onAddSubtask={() =>
              navigation.navigate('AssignTask', {
                projectId: String(workItem.projectId),
                teamId: workItem.teamId ? String(workItem.teamId) : undefined,
                parentWorkItemId: workItem.id,
              })
            }
          />

          <WorkItemChecklistSection
            workItemId={workItem.id}
            items={workItem.checklists ?? []}
            canEdit={backlogCaps.canEdit}
            onAssertEdit={() => assertBacklogAllowed('canEdit')}
          />

          <WorkItemDependenciesSection
            workItemId={workItem.id}
            predecessors={workItem.predecessors ?? []}
            successors={workItem.successors ?? []}
            dependencyTypes={catalogs?.dependencyTypes ?? []}
            canEdit={backlogCaps.canEdit}
            onAssertEdit={() => assertBacklogAllowed('canEdit')}
          />
        </View>
      ) : null}

      {activeTab === 'comments' ? (
        <View style={styles.stack}>
          <FormError error={commentError} />
          <View style={styles.commentAddRow}>
            <View style={styles.flexOne}>
              <FormTextInput label="" value={commentDraft} onChangeText={setCommentDraft} placeholder={t('tasks.commentPlaceholder')} />
            </View>
            <AppButton
              label={t('common.send')}
              size="sm"
              loading={addComment.isPending}
              onPress={async () => {
                const body = commentDraft.trim();
                if (!body) return;
                setCommentError(null);
                try {
                  assertBacklogAllowed('canView');
                  await addComment.mutateAsync({ body });
                  setCommentDraft('');
                } catch (err) {
                  setCommentError(getLocalizedErrorMessage(err, language));
                }
              }}
            />
          </View>
          {comments.length === 0 ? (
            <EmptyState title={t('tasks.noComments')} description={t('tasks.noCommentsDesc')} />
          ) : (
            comments.map((c) => (
              <View key={c.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <AppText variant="captionMedium" weight="600">{c.authorName || '—'} · {formatDate(c.createdDate)}</AppText>
                <AppText variant="body">{c.body || '—'}</AppText>
              </View>
            ))
          )}
        </View>
      ) : null}

      {activeTab === 'history' ? (
        <View style={styles.stack}>
          {(workItem.histories ?? []).length === 0 ? (
            <EmptyState title={t('tasks.noTimeline')} description={t('tasks.noTimelineDesc')} />
          ) : (
            (workItem.histories ?? []).map((h) => (
              <View key={h.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <AppText variant="captionMedium" weight="600">
                  {h.changeTypeName || h.changeTypeCode || '—'} · {h.changedByName || '—'}
                </AppText>
                <AppText variant="caption" tone="secondary">{formatDate(h.changedDate)}</AppText>
                {h.changeNote ? <AppText variant="body">{h.changeNote}</AppText> : null}
              </View>
            ))
          )}
        </View>
      ) : null}

      <WorkItemEditSheet
        visible={editVisible}
        workItem={workItem}
        catalogs={catalogs}
        onAssertEdit={() => assertBacklogAllowed('canEdit')}
        onClose={() => setEditVisible(false)}
      />
      <WorkItemAssignSheet
        visible={assignMode !== null}
        mode={assignMode ?? 'developer'}
        workItemId={workItem.id}
        taskTitle={workItem.title || undefined}
        currentAssigneeName={workItem.assigneeName}
        currentLeadName={workItem.leadName}
        teamName={workItem.teamName}
        teamId={workItem.teamId}
        selectedUserId={assignMode === 'lead' ? workItem.leadUserId : workItem.assigneeUserId}
        onAssertAssign={() =>
          revalidateDetailAction(assignMode === 'lead' ? 'assignLead' : 'assignAndStart')
        }
        onClose={() => setAssignMode(null)}
      />
      <WorkItemProgressSheet
        visible={progressVisible}
        workItemId={workItem.id}
        taskTitle={workItem.title || undefined}
        initialActualHours={workItem.actualHours}
        initialCompletedQuantity={workItem.completedQuantity}
        estimatedHours={workItem.estimatedHours}
        targetQuantity={workItem.targetQuantity}
        onAssertAction={() => revalidateDetailAction('updateProgress')}
        onClose={() => setProgressVisible(false)}
      />
      {workflowMode ? (
        <WorkItemWorkflowSheet
          visible={Boolean(workflowMode)}
          mode={workflowMode}
          workItemId={workItem.id}
          taskTitle={workItem.title || undefined}
          teamId={workItem.teamId}
          hasIncompleteChecklist={hasIncompleteChecklist}
          onAssertAction={() => revalidateDetailAction(workflowMode)}
          onClose={() => setWorkflowMode(null)}
        />
      ) : null}
    </DetailLayout>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  flexOne: { flex: 1 },
  stack: { gap: 12 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaGrid: { gap: 4 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  commentAddRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
