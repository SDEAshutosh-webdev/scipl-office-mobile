import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { AttachmentList, AttachmentItem } from '@/design-system/components/AttachmentList';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { AppButton } from '@/design-system/primitives/AppButton';
import { TaskSummaryCard } from '../components/TaskSummaryCard';
import { WorkflowSummaryPanel } from '../components/WorkflowSummaryPanel';
import { resolveTaskWorkflowSnapshot } from '../workflow';
import { TaskActionBar } from '../components/TaskActionBar';
import { TaskTimeline } from '../components/TaskTimeline';
import { TaskComments } from '../components/TaskComments';
import { ErrorState } from '@/design-system/components/ErrorState';
import {
  useAddTaskCommentMutation,
  useInfiniteTaskCommentsQuery,
  useInfiniteTaskTimelineQuery,
  useTaskActionMutation,
  useTaskDetailQuery,
} from '../hooks/useTasks';
import { TaskActionCode, TaskComment, TimelineEvent } from '@/contracts/models';

export interface TaskDetailScreenProps {
  taskId: string;
  onBack: () => void;
  onActionComplete?: (action: string) => void;
}

export const CONSEQUENTIAl_ACTIONS: ReadonlySet<TaskActionCode> = new Set<TaskActionCode>([
  'block',
  'rejectReview',
  'failQA',
  'requestChanges',
  'close',
  'reopen',
]);

export const TaskDetailScreen: React.FC<TaskDetailScreenProps> = ({
  taskId,
  onBack,
  onActionComplete,
}) => {
  const { theme, radius } = useAppTheme();
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'comments' | 'files'>('overview');
  const [pendingConfirmAction, setPendingConfirmAction] = useState<TaskActionCode | null>(null);
  const [showProgressSheet, setShowProgressSheet] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries
  const { data: task, isError, error, refetch: refetchTask } = useTaskDetailQuery(taskId);

  const { data: timelinePages } = useInfiniteTaskTimelineQuery(
    taskId,
    activeTab === 'timeline'
  );
  const timeline: TimelineEvent[] = timelinePages?.pages.flatMap((p) => p.items) ?? [];

  const { data: commentPages } = useInfiniteTaskCommentsQuery(
    taskId,
    activeTab === 'comments'
  );
  const comments: TaskComment[] = commentPages?.pages.flatMap((p) => p.items) ?? [];

  // Action mutation
  const actionMutation = useTaskActionMutation(taskId);
  const addCommentMutation = useAddTaskCommentMutation(taskId);

  const executeConfirmedAction = (actionCode: TaskActionCode, progress?: number) => {
    if (!task) return;
    setActionError(null);
    actionMutation.mutate(
      { req: { code: actionCode, ...(progress !== undefined ? { progress } : {}) }, rowVersion: task.rowVersion },
      {
        onSuccess: () => {
          setPendingConfirmAction(null);
          setShowProgressSheet(false);
          if (onActionComplete) {
            onActionComplete(actionCode);
          }
        },
        onError: (err: any) => {
          setPendingConfirmAction(null);
          setShowProgressSheet(false);
          setActionError(err?.message || `Action '${actionCode}' failed.`);
        },
      }
    );
  };

  const handleAction = (actionCode: TaskActionCode) => {
    if (!task) return;
    if (actionCode === 'progress') {
      setShowProgressSheet(true);
      return;
    }
    if (CONSEQUENTIAl_ACTIONS.has(actionCode)) {
      setPendingConfirmAction(actionCode);
      return;
    }
    executeConfirmedAction(actionCode);
  };

  const handleAddComment = async (content: string) => {
    await addCommentMutation.mutateAsync(content);
  };

  if (isError && !task) {
    return (
      <DetailLayout
        header={
          <View style={styles.header}>
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <AppText variant="label" color={theme.primary} weight="600">
                ← Back
              </AppText>
            </Pressable>
            <AppText variant="h3" weight="700">
              Task Details
            </AppText>
          </View>
        }
      >
        <ErrorState
          title="Unable to load task"
          message={error instanceof Error ? error.message : 'Backend connection failed.'}
          onRetry={refetchTask}
        />
      </DetailLayout>
    );
  }

  if (!task) return null;

  const mockFiles: AttachmentItem[] = [
    {
      id: 'f_1',
      name: 'site_photo_culvert_clearance.jpg',
      sizeBytes: 1024 * 780,
      mimeType: 'image/jpeg',
      scanStatus: 'Ready',
    },
    {
      id: 'f_2',
      name: 'pre_monsoon_audit_checklist.pdf',
      sizeBytes: 1024 * 340,
      mimeType: 'application/pdf',
      scanStatus: 'Ready',
    },
  ];

  return (
    <DetailLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
            <AppText variant="label" color={theme.primary} weight="600">
              ← Back
            </AppText>
          </Pressable>
          <AppText variant="h3" weight="700">
            Task Details
          </AppText>
        </View>
      }
      tabs={
        <View style={styles.tabsWrapper}>
          <SegmentedTabs
            tabs={[
              { key: 'overview', label: 'Overview' },
              { key: 'timeline', label: 'Timeline', count: timeline.length || 3 },
              { key: 'comments', label: 'Comments', count: task.commentsCount },
              { key: 'files', label: 'Files', count: task.attachmentsCount || 2 },
            ]}
            activeKey={activeTab}
            onChange={(k) => setActiveTab(k as any)}
          />
        </View>
      }
      footer={
        <TaskActionBar
          allowedActions={task.allowedActions}
          onExecuteAction={handleAction}
          loading={actionMutation.isPending}
        />
      }
    >
      {activeTab === 'overview' && (
        <View style={styles.overviewContainer}>
          <TaskSummaryCard task={task} />
          <WorkflowSummaryPanel
            snapshot={resolveTaskWorkflowSnapshot(task)}
            onToggleChecklistItem={(checklistItemId, completed) => {
              if (task.workflowSnapshot?.allowedActions?.includes('check')) {
                actionMutation.mutate({
                  req: { code: 'check', checklistItemId, completed },
                  rowVersion: task.rowVersion,
                });
              }
            }}
          />

          {actionError ? (
            <View style={[styles.errorBanner, { backgroundColor: theme.dangerLight, borderRadius: radius.md }]}>
              <AppText variant="captionMedium" color={theme.danger} weight="600">
                {actionError}
              </AppText>
            </View>
          ) : null}

          <View style={[styles.descSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="h3" weight="700" style={styles.sectionTitle}>
              Operational Description
            </AppText>
            <AppText variant="body" tone="secondary" style={styles.descText}>
              {task.description}
            </AppText>
          </View>

          <View style={[styles.descSection, { borderColor: theme.border, backgroundColor: theme.surfaceSubtle }]}>
            <AppText variant="captionMedium" weight="700" style={styles.sectionTitle}>
              Extended Actions (Backend Contract Pending)
            </AppText>
            <AppText variant="caption" tone="muted">
              Send reminder, extend deadline, and stop recurrence require backend contract approval and are disabled in this build.
            </AppText>
          </View>

          <View style={[styles.filesSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="h3" weight="700" style={styles.sectionTitle}>
              Attachments ({mockFiles.length})
            </AppText>
            <AttachmentList
              attachments={mockFiles}
              onDownload={() => undefined}
            />
          </View>
        </View>
      )}

      {activeTab === 'timeline' && <TaskTimeline events={timeline} />}

      {activeTab === 'comments' && (
        <TaskComments comments={comments} onAddComment={handleAddComment} />
      )}

      {activeTab === 'files' && (
        <View style={[styles.filesSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          <AppText variant="h3" weight="700" style={styles.sectionTitle}>
            Attached Files & Documents
          </AppText>
          <AttachmentList
            attachments={mockFiles}
            onDownload={() => undefined}
          />
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(pendingConfirmAction)}
        title={`Confirm "${pendingConfirmAction || ''}"`}
        message={`Are you sure you want to execute "${pendingConfirmAction || ''}" on task #${task.id}?`}
        confirmLabel="Confirm"
        isDestructive={
          pendingConfirmAction === 'block' ||
          pendingConfirmAction === 'rejectReview' ||
          pendingConfirmAction === 'failQA'
        }
        onConfirm={() => {
          if (pendingConfirmAction) {
            executeConfirmedAction(pendingConfirmAction);
          }
        }}
        onCancel={() => setPendingConfirmAction(null)}
      />

      <BottomSheet
        visible={showProgressSheet}
        title="Update Task Progress"
        onClose={() => setShowProgressSheet(false)}
      >
        <View style={styles.progressSheetGrid}>
          {[25, 50, 75, 100].map((pct) => (
            <AppButton
              key={pct}
              label={`${pct}%`}
              variant={task.progressPercentage === pct ? 'primary' : 'secondary'}
              size="md"
              onPress={() => executeConfirmedAction('progress', pct)}
              disabled={actionMutation.isPending}
            />
          ))}
        </View>
      </BottomSheet>
    </DetailLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
  backBtn: {
    paddingVertical: 6,
    paddingRight: 6,
  },
  tabsWrapper: {
    paddingHorizontal: 16,
  },
  overviewContainer: {
    gap: 12,
  },
  descSection: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  filesSection: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  descText: {
    lineHeight: 22,
  },
  errorBanner: {
    padding: 10,
  },
  progressSheetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 8,
  },
});
