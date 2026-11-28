import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { AttachmentList, AttachmentItem } from '@/design-system/components/AttachmentList';
import { TaskSummaryCard } from '../components/TaskSummaryCard';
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

export const TaskDetailScreen: React.FC<TaskDetailScreenProps> = ({
  taskId,
  onBack,
  onActionComplete,
}) => {
  const { theme } = useAppTheme();
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'comments' | 'files'>('overview');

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

  const handleAction = (actionCode: TaskActionCode) => {
    actionMutation.mutate(
      { code: actionCode },
      {
        onSuccess: () => {
          if (onActionComplete) {
            onActionComplete(actionCode);
          }
        },
      }
    );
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

          <View style={[styles.descSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="h3" weight="700" style={styles.sectionTitle}>
              Operational Description
            </AppText>
            <AppText variant="body" tone="secondary" style={styles.descText}>
              {task.description}
            </AppText>
          </View>

          <View style={[styles.filesSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="h3" weight="700" style={styles.sectionTitle}>
              Attachments ({mockFiles.length})
            </AppText>
            <AttachmentList
              attachments={mockFiles}
              onDownload={(f) => console.log('Downloading file:', f.name)}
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
            onDownload={(f) => console.log('Downloading file:', f.name)}
          />
        </View>
      )}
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
});
