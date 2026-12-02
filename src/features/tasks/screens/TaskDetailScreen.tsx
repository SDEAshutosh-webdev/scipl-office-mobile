import React, { useState } from 'react';
import { View, StyleSheet, Pressable, TextInput, ScrollView } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DetailLayout } from '@/design-system/layouts/DetailLayout';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { AttachmentList, AttachmentItem } from '@/design-system/components/AttachmentList';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { AppButton } from '@/design-system/primitives/AppButton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { TaskSummaryCard } from '../components/TaskSummaryCard';
import { WorkflowSummaryPanel } from '../components/WorkflowSummaryPanel';
import { resolveTaskWorkflowSnapshot } from '../workflow';
import { TaskActionBar } from '../components/TaskActionBar';
import { TaskTimeline } from '../components/TaskTimeline';
import { TaskComments } from '../components/TaskComments';
import { ErrorState } from '@/design-system/components/ErrorState';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { IAttachmentUploadProvider } from '@/engines/attachments/attachment.types';
import { useEmployeesQuery } from '@/features/employees/hooks/useEmployees';
import { taskRepository } from '../repositories/task.repository';
import {
  useAddTaskCommentMutation,
  useInfiniteTaskCommentsQuery,
  useInfiniteTaskTimelineQuery,
  useTaskActionMutation,
  useTaskDetailQuery,
} from '../hooks/useTasks';
import { TaskActionCode, TaskActionRequest, TaskComment, TimelineEvent } from '@/contracts/models';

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

export const REASON_ACTION_CODES: ReadonlySet<TaskActionCode> = new Set<TaskActionCode>([
  'reject',
  'rejectReview',
  'failQA',
  'requestChanges',
  'hold',
  'requestHold',
  'block',
  'cancel',
  'reopen',
  'remind',
]);

export const REQUEST_DECISION_CODES: ReadonlySet<TaskActionCode> = new Set<TaskActionCode>([
  'approveHold',
  'denyHold',
  'approveExtension',
  'denyExtension',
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
  const [reasonSheetAction, setReasonSheetAction] = useState<TaskActionCode | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [extensionSheetAction, setExtensionSheetAction] = useState<'requestExtension' | 'extend' | null>(null);
  const [extensionDateInput, setExtensionDateInput] = useState('');
  const [extensionReasonInput, setExtensionReasonInput] = useState('');
  const [showReassignSheet, setShowReassignSheet] = useState(false);
  const [showAttachSheet, setShowAttachSheet] = useState(false);
  const [attachBusy, setAttachBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Queries
  const { data: task, isError, error, refetch: refetchTask } = useTaskDetailQuery(taskId);
  const { data: employees = [] } = useEmployeesQuery(undefined);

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

  const executeActionPayload = (req: TaskActionRequest) => {
    if (!task) return;
    setActionError(null);
    actionMutation.mutate(
      { req, rowVersion: task.rowVersion },
      {
        onSuccess: () => {
          setPendingConfirmAction(null);
          setShowProgressSheet(false);
          setReasonSheetAction(null);
          setReasonInput('');
          setExtensionSheetAction(null);
          setExtensionReasonInput('');
          setShowReassignSheet(false);
          setShowAttachSheet(false);
          if (onActionComplete) {
            onActionComplete(req.code);
          }
        },
        onError: (err: any) => {
          setPendingConfirmAction(null);
          setShowProgressSheet(false);
          setActionError(err?.message || `Action '${req.code}' failed.`);
        },
      }
    );
  };

  const executeConfirmedAction = (actionCode: TaskActionCode, progress?: number) => {
    executeActionPayload({
      code: actionCode,
      ...(progress !== undefined ? { progress } : {}),
    });
  };

  const handleAction = (actionCode: TaskActionCode) => {
    if (!task) return;
    if (actionCode === 'progress') {
      setShowProgressSheet(true);
      return;
    }
    if (REASON_ACTION_CODES.has(actionCode)) {
      setReasonInput('');
      setReasonSheetAction(actionCode);
      return;
    }
    if (actionCode === 'requestExtension' || actionCode === 'extend') {
      const baseMs = Date.parse(task.dueAtUtc) || Date.now();
      const suggested = new Date(baseMs + 3 * 24 * 3600 * 1000).toISOString().split('T')[0];
      setExtensionDateInput(suggested);
      setExtensionReasonInput('');
      setExtensionSheetAction(actionCode);
      return;
    }
    if (actionCode === 'reassign') {
      setShowReassignSheet(true);
      return;
    }
    if (actionCode === 'attach') {
      setShowAttachSheet(true);
      return;
    }
    if (REQUEST_DECISION_CODES.has(actionCode) || CONSEQUENTIAl_ACTIONS.has(actionCode)) {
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

  const taskAttachments: AttachmentItem[] = (task.attachments ?? []).map((att) => ({
    id: att.id,
    name: att.name,
    sizeBytes: att.sizeBytes,
    mimeType: att.mimeType,
    scanStatus: att.scanStatus,
  }));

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
              { key: 'timeline', label: 'Timeline', count: timeline.length },
              { key: 'comments', label: 'Comments', count: task.commentsCount },
              { key: 'files', label: 'Files', count: task.attachmentsCount },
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
              if (
                task.allowedActions.includes('check') ||
                task.workflowSnapshot?.allowedActions?.includes('check')
              ) {
                executeActionPayload({ code: 'check', checklistItemId, completed });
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

          <View style={[styles.filesSection, { borderColor: theme.border, backgroundColor: theme.surface }]}>
            <AppText variant="h3" weight="700" style={styles.sectionTitle}>
              Attachments ({taskAttachments.length})
            </AppText>
            {taskAttachments.length > 0 ? (
              <AttachmentList attachments={taskAttachments} onDownload={() => undefined} />
            ) : (
              <AppText variant="caption" tone="muted">
                No attachments uploaded yet.
              </AppText>
            )}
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
            Attached Files & Documents ({taskAttachments.length})
          </AppText>
          {taskAttachments.length > 0 ? (
            <AttachmentList attachments={taskAttachments} onDownload={() => undefined} />
          ) : (
            <EmptyState
              title="No files attached"
              description="Use 'Add evidence' from the action bar when permitted to attach files."
            />
          )}
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(pendingConfirmAction)}
        title={`Confirm "${pendingConfirmAction || ''}"`}
        message={
          pendingConfirmAction === 'approveHold' || pendingConfirmAction === 'denyHold'
            ? `Resolve pending hold request (${task.workflowSnapshot?.pendingRequests.holdRequest?.reason || 'No reason provided'})?`
            : pendingConfirmAction === 'approveExtension' || pendingConfirmAction === 'denyExtension'
              ? `Resolve extension to ${task.workflowSnapshot?.pendingRequests.extensionRequest?.requestedDueAtUtc?.split('T')[0] || ''} (${task.workflowSnapshot?.pendingRequests.extensionRequest?.reason || 'No reason'})?`
              : `Are you sure you want to execute "${pendingConfirmAction || ''}" on task #${task.id}?`
        }
        confirmLabel="Confirm"
        isDestructive={
          pendingConfirmAction === 'block' ||
          pendingConfirmAction === 'rejectReview' ||
          pendingConfirmAction === 'failQA' ||
          pendingConfirmAction === 'denyHold' ||
          pendingConfirmAction === 'denyExtension'
        }
        onConfirm={() => {
          if (!pendingConfirmAction) return;
          if (pendingConfirmAction === 'approveHold' || pendingConfirmAction === 'denyHold') {
            const requestId = task.workflowSnapshot?.pendingRequests.holdRequest?.requestId;
            executeActionPayload({ code: pendingConfirmAction, requestId });
          } else if (
            pendingConfirmAction === 'approveExtension' ||
            pendingConfirmAction === 'denyExtension'
          ) {
            const requestId = task.workflowSnapshot?.pendingRequests.extensionRequest?.requestId;
            executeActionPayload({ code: pendingConfirmAction, requestId });
          } else {
            executeConfirmedAction(pendingConfirmAction);
          }
        }}
        onCancel={() => setPendingConfirmAction(null)}
      />

      <BottomSheet
        visible={Boolean(reasonSheetAction)}
        title={reasonSheetAction === 'remind' ? 'Send Task Reminder' : `Reason for "${reasonSheetAction || ''}"`}
        onClose={() => setReasonSheetAction(null)}
      >
        <View style={styles.sheetForm}>
          <TextInput
            value={reasonInput}
            onChangeText={setReasonInput}
            placeholder={
              reasonSheetAction === 'remind'
                ? 'Optional reminder message...'
                : 'Enter reason (required)...'
            }
            placeholderTextColor={theme.textMuted}
            multiline
            style={[
              styles.textInput,
              { borderColor: theme.border, color: theme.text, backgroundColor: theme.surfaceSubtle },
            ]}
          />
          <AppButton
            label="Submit"
            variant="primary"
            disabled={
              actionMutation.isPending ||
              (reasonSheetAction !== 'remind' && !reasonInput.trim())
            }
            onPress={() => {
              if (!reasonSheetAction) return;
              executeActionPayload({
                code: reasonSheetAction,
                reason: reasonInput.trim() || undefined,
              });
            }}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(extensionSheetAction)}
        title={extensionSheetAction === 'extend' ? 'Extend Due Date' : 'Request Deadline Extension'}
        onClose={() => setExtensionSheetAction(null)}
      >
        <View style={styles.sheetForm}>
          <AppText variant="captionMedium" weight="600">
            New Due Date (YYYY-MM-DD)
          </AppText>
          <TextInput
            value={extensionDateInput}
            onChangeText={setExtensionDateInput}
            placeholder="2026-12-10"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.textInput,
              { borderColor: theme.border, color: theme.text, backgroundColor: theme.surfaceSubtle },
            ]}
          />
          <AppText variant="captionMedium" weight="600">
            Reason
          </AppText>
          <TextInput
            value={extensionReasonInput}
            onChangeText={setExtensionReasonInput}
            placeholder="Reason for extension..."
            placeholderTextColor={theme.textMuted}
            multiline
            style={[
              styles.textInput,
              { borderColor: theme.border, color: theme.text, backgroundColor: theme.surfaceSubtle },
            ]}
          />
          <AppButton
            label="Submit Extension"
            variant="primary"
            disabled={
              actionMutation.isPending ||
              !extensionDateInput.trim() ||
              !extensionReasonInput.trim()
            }
            onPress={() => {
              if (!extensionSheetAction) return;
              const iso = extensionDateInput.includes('T')
                ? extensionDateInput.trim()
                : `${extensionDateInput.trim()}T18:00:00Z`;
              executeActionPayload({
                code: extensionSheetAction,
                requestedDueAtUtc: iso,
                reason: extensionReasonInput.trim(),
              });
            }}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={showReassignSheet}
        title="Reassign Task"
        onClose={() => setShowReassignSheet(false)}
      >
        <ScrollView style={styles.reassignList}>
          {employees.slice(0, 20).map((emp) => (
            <Pressable
              key={emp.id}
              onPress={() =>
                executeActionPayload({
                  code: 'reassign',
                  recipient: {
                    employeeId: emp.id,
                    divisionId: emp.divisionId,
                    teamId: emp.teamId,
                  },
                })
              }
              style={[styles.reassignRow, { borderColor: theme.border }]}
            >
              <AppText variant="body" weight="600">
                {emp.name}
              </AppText>
              <AppText variant="caption" tone="muted">
                {emp.designation} · {emp.divisionName}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </BottomSheet>

      <BottomSheet
        visible={showAttachSheet}
        title="Add Evidence Attachment"
        onClose={() => {
          if (!attachBusy) setShowAttachSheet(false);
        }}
      >
        <View style={styles.sheetForm}>
          <AppText variant="caption" tone="secondary">
            Select a document or capture a photo via the native attachment engine. Upload must verify before linking.
          </AppText>
          <AppButton
            label={attachBusy ? 'Uploading...' : 'Pick Document'}
            variant="primary"
            disabled={attachBusy || actionMutation.isPending}
            onPress={async () => {
              setActionError(null);
              setAttachBusy(true);
              try {
                const picked = await attachmentService.pickDocumentForCurrentSession();
                if (!picked) return;
                const session = attachmentService.createUploadSession({
                  id: picked.id,
                  name: picked.name,
                  sizeBytes: picked.sizeBytes,
                  mimeType: picked.mimeType,
                  localUri: picked.localUri,
                  sha256: picked.sha256,
                });
                const uploadProvider: IAttachmentUploadProvider = {
                  uploadAttachment: async (s, onProgress) => {
                    onProgress?.(40);
                    const uploaded = await taskRepository.uploadAttachment({
                      name: s.file.name,
                      sizeBytes: s.file.sizeBytes,
                      mimeType: s.file.mimeType,
                    });
                    onProgress?.(100);
                    return {
                      serverAttachmentId: uploaded.id,
                      scanStatus: uploaded.scanStatus,
                      uploadedAtUtc: uploaded.uploadedAtUtc,
                    };
                  },
                };
                const completed = await attachmentService.executeUploadWithProvider(
                  session.sessionId,
                  uploadProvider
                );
                executeActionPayload({
                  code: 'attach',
                  attachmentId: completed.file.serverAttachmentId,
                });
              } catch (err: any) {
                setActionError(err?.message || 'Document upload failed.');
              } finally {
                setAttachBusy(false);
              }
            }}
          />
          <AppButton
            label={attachBusy ? 'Uploading...' : 'Capture Photo'}
            variant="secondary"
            disabled={attachBusy || actionMutation.isPending}
            onPress={async () => {
              setActionError(null);
              setAttachBusy(true);
              try {
                const captured = await attachmentService.capturePhotoForCurrentSession();
                if (!captured) return;
                const session = attachmentService.createUploadSession({
                  id: captured.id,
                  name: captured.name,
                  sizeBytes: captured.sizeBytes,
                  mimeType: captured.mimeType,
                  localUri: captured.localUri,
                  sha256: captured.sha256,
                });
                const uploadProvider: IAttachmentUploadProvider = {
                  uploadAttachment: async (s, onProgress) => {
                    onProgress?.(40);
                    const uploaded = await taskRepository.uploadAttachment({
                      name: s.file.name,
                      sizeBytes: s.file.sizeBytes,
                      mimeType: s.file.mimeType,
                    });
                    onProgress?.(100);
                    return {
                      serverAttachmentId: uploaded.id,
                      scanStatus: uploaded.scanStatus,
                      uploadedAtUtc: uploaded.uploadedAtUtc,
                    };
                  },
                };
                const completed = await attachmentService.executeUploadWithProvider(
                  session.sessionId,
                  uploadProvider
                );
                executeActionPayload({
                  code: 'attach',
                  attachmentId: completed.file.serverAttachmentId,
                });
              } catch (err: any) {
                setActionError(err?.message || 'Camera capture upload failed.');
              } finally {
                setAttachBusy(false);
              }
            }}
          />
        </View>
      </BottomSheet>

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
  sheetForm: {
    gap: 10,
    paddingVertical: 8,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  reassignList: {
    maxHeight: 280,
  },
  reassignRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
});
