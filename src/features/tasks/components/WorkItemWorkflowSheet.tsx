import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormError } from '@/design-system/forms/FormError';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import type { AssignableUserDto } from '@/contracts/teams';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { AssignableUserPickerSheet } from '@/features/teams/components/AssignableUserPickerSheet';
import { useTranslation } from '@/i18n';
import { useWorkItemWorkflowMutations } from '../hooks/useWorkItems';

export type WorkflowSheetMode =
  | 'sendToLead'
  | 'sendToQa'
  | 'returnForCorrection'
  | 'verify'
  | 'reopen'
  | 'close';

export interface WorkItemWorkflowSheetProps {
  visible: boolean;
  mode: WorkflowSheetMode;
  workItemId: number;
  taskTitle?: string;
  teamId?: number | null;
  hasIncompleteChecklist?: boolean;
  onAssertAction?: () => void | Promise<void>;
  onSuccess?: () => void;
  onClose: () => void;
}

export const WorkItemWorkflowSheet: React.FC<WorkItemWorkflowSheetProps> = ({
  visible,
  mode,
  workItemId,
  taskTitle,
  teamId,
  hasIncompleteChecklist = false,
  onAssertAction,
  onSuccess,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { emit } = useFeedbackStore();
  const mutations = useWorkItemWorkflowMutations(workItemId);
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [selectedTester, setSelectedTester] = useState<AssignableUserDto | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      submittingRef.current = false;
      setReason('');
      setComment('');
      setSelectedTester(null);
      setErrorMsg(null);
    }
  }, [visible]);

  const isPending =
    mutations.submitReview.isPending ||
    mutations.forwardQa.isPending ||
    mutations.rejectReview.isPending ||
    mutations.completeTask.isPending ||
    mutations.reopenTask.isPending ||
    mutations.closeTask.isPending;

  const titleKeyMap = {
    sendToLead: t('tasks.actions.submit'),
    sendToQa: t('tasks.quickActions.sendToQa'),
    returnForCorrection: t('tasks.actions.requestChanges'),
    verify: t('tasks.quickActions.complete'),
    reopen: t('tasks.actions.reopen'),
    close: t('tasks.actions.close'),
  } as const;

  const requiresReason = mode === 'returnForCorrection' || mode === 'reopen';
  const requiresTester = mode === 'sendToQa';

  const handleConfirm = async () => {
    if (submittingRef.current || isPending) return;
    if (mode === 'sendToLead' && hasIncompleteChecklist) {
      setErrorMsg(t('tasks.workflow.checklistIncompleteError'));
      return;
    }
    if (requiresTester && !selectedTester?.userId) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }
    if (requiresReason && !reason.trim()) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }

    submittingRef.current = true;
    setErrorMsg(null);
    try {
      await onAssertAction?.();
      if (mode === 'sendToLead') {
        await mutations.submitReview.mutateAsync({ comment: comment.trim() || null });
        emit('task.assigned', { message: t('tasks.workflow.submittedToLead') });
      } else if (mode === 'sendToQa') {
        await mutations.forwardQa.mutateAsync({
          testerUserId: selectedTester!.userId,
          comment: comment.trim() || null,
        });
        emit('task.assigned', { message: t('tasks.workflow.forwardedToQa') });
      } else if (mode === 'returnForCorrection') {
        await mutations.rejectReview.mutateAsync({ reason: reason.trim() });
        emit('task.reopened', { message: t('tasks.workflow.returnedForCorrection') });
      } else if (mode === 'verify') {
        await mutations.completeTask.mutateAsync({ comment: comment.trim() || null });
        emit('task.closed', { message: t('tasks.workflow.completedSuccess') });
      } else if (mode === 'reopen') {
        await mutations.reopenTask.mutateAsync({
          reopenReason: reason.trim(),
          comment: comment.trim() || null,
        });
        emit('task.reopened', { message: t('tasks.workflow.reopenedSuccess') });
      } else {
        await mutations.closeTask.mutateAsync({ comment: comment.trim() || null });
        emit('task.closed', { message: t('tasks.workflow.closedSuccess') });
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <>
      <BottomSheet visible={visible} title={titleKeyMap[mode]} onClose={onClose}>
        <View style={styles.form}>
          <FormError error={errorMsg} />
          {taskTitle ? (
            <View
              style={[
                styles.contextCard,
                { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.md },
              ]}
            >
              <AppText variant="bodyMedium" weight="600" numberOfLines={2}>{taskTitle}</AppText>
            </View>
          ) : null}

          {requiresTester ? (
            <AppButton
              testID="workitem-workflow-pick-tester"
              label={
                selectedTester
                  ? `${selectedTester.fullName} (${selectedTester.employeeCode})`
                  : t('tasks.workflow.selectTester')
              }
              variant="secondary"
              onPress={() => setPickerOpen(true)}
            />
          ) : null}

          {requiresReason ? (
            <FormTextInput
              testID="workitem-workflow-reason"
              label={t('tasks.workflow.reasonLabel')}
              value={reason}
              onChangeText={setReason}
              placeholder={t('tasks.workflow.reasonPlaceholder')}
            />
          ) : null}

          {mode !== 'returnForCorrection' ? (
            <FormTextInput
              testID="workitem-workflow-comment"
              label={t('tasks.commentLabel')}
              value={comment}
              onChangeText={setComment}
              placeholder={t('tasks.commentPlaceholder')}
            />
          ) : null}

          <View style={styles.footerRow}>
            <View style={styles.footerBtn}>
              <AppButton
                testID="workitem-workflow-cancel"
                label={t('common.cancel')}
                variant="secondary"
                disabled={isPending}
                onPress={onClose}
              />
            </View>
            <View style={styles.footerBtn}>
              <AppButton
                testID="workitem-workflow-confirm"
                label={titleKeyMap[mode]}
                loading={isPending}
                onPress={() => void handleConfirm()}
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      <AssignableUserPickerSheet
        visible={pickerOpen}
        title={t('tasks.workflow.selectTester')}
        teamId={teamId ?? undefined}
        selectedUserId={selectedTester?.userId}
        onSelect={(user) => {
          setSelectedTester(user);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  form: { gap: 12 },
  contextCard: { padding: 10, borderWidth: 1, gap: 4 },
  footerRow: { flexDirection: 'row', gap: 10 },
  footerBtn: { flex: 1 },
});
