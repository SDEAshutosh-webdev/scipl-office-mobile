import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormError } from '@/design-system/forms/FormError';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import type { AssignableUserDto } from '@/contracts/teams';
import { AssignableUserPickerSheet } from '@/features/teams/components/AssignableUserPickerSheet';
import { useTranslation } from '@/i18n';
import { useAssignWorkItemMutations } from '../hooks/useWorkItems';

export interface WorkItemAssignSheetProps {
  visible: boolean;
  mode: 'lead' | 'developer';
  workItemId: number;
  taskTitle?: string;
  currentAssigneeName?: string | null;
  currentLeadName?: string | null;
  teamName?: string | null;
  teamId?: number | null;
  divisionId?: number;
  selectedUserId?: number | null;
  onAssertAssign?: () => void | Promise<void>;
  onSuccess?: () => void;
  onClose: () => void;
}

export const WorkItemAssignSheet: React.FC<WorkItemAssignSheetProps> = ({
  visible,
  mode,
  workItemId,
  taskTitle,
  currentAssigneeName,
  currentLeadName,
  teamName,
  teamId,
  divisionId,
  selectedUserId,
  onAssertAssign,
  onSuccess,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { emit } = useFeedbackStore();
  const { assignLead, assignDeveloper } = useAssignWorkItemMutations(workItemId);
  const [selectedUser, setSelectedUser] = useState<AssignableUserDto | null>(null);
  const [isLeadOwnTask, setIsLeadOwnTask] = useState(false);
  const [comment, setComment] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      submittingRef.current = false;
      setErrorMsg(null);
      setComment('');
      setSelectedUser(null);
      setIsLeadOwnTask(false);
    }
  }, [visible]);

  const isPending = assignLead.isPending || assignDeveloper.isPending;
  const currentActorName = mode === 'lead' ? currentLeadName : currentAssigneeName;
  const currentActorLabel = mode === 'lead' ? t('tasks.lead') : t('tasks.assignee');

  const handleConfirm = async () => {
    const targetId = selectedUser?.userId ?? selectedUserId ?? 0;
    if (submittingRef.current || isPending) {
      return;
    }
    if (!targetId) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }
    submittingRef.current = true;
    setErrorMsg(null);
    try {
      await onAssertAssign?.();
      if (mode === 'lead') {
        await assignLead.mutateAsync({
          leadUserId: targetId,
          comment: comment.trim() || null,
        });
      } else {
        await assignDeveloper.mutateAsync({
          assigneeUserId: targetId,
          isLeadOwnTask,
          comment: comment.trim() || null,
        });
      }
      emit('task.assigned', {
        message: mode === 'lead' ? t('tasks.quickActions.leadAssigned') : t('tasks.quickActions.workStarted'),
      });
      setComment('');
      setSelectedUser(null);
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
      <BottomSheet
        visible={visible}
        title={mode === 'lead' ? t('tasks.assignLead') : t('tasks.startAndAssign')}
        onClose={onClose}
      >
        <View style={styles.form}>
          <FormError error={errorMsg} />

          {taskTitle || currentActorName || teamName ? (
            <View
              style={[
                styles.contextCard,
                {
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              {taskTitle ? (
                <AppText variant="bodyMedium" weight="600" numberOfLines={2}>
                  {taskTitle}
                </AppText>
              ) : null}
              {currentActorName ? (
                <AppText variant="caption" tone="secondary">
                  {currentActorLabel}: {currentActorName}
                </AppText>
              ) : null}
              {teamName ? (
                <AppText variant="caption" tone="muted">
                  {t('nav.teams')}: {teamName}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {mode === 'developer' ? (
            <AppText variant="caption" tone="secondary">
              {t('tasks.startTransitionHint')}
            </AppText>
          ) : null}

          <AppButton
            testID="workitem-assign-pick-user"
            label={
              selectedUser
                ? `${selectedUser.fullName} (${selectedUser.employeeCode})`
                : t('common.select')
            }
            variant="secondary"
            onPress={() => setPickerOpen(true)}
          />

          {mode === 'developer' ? (
            <FormSwitch
              label={t('tasks.leadOwnTask')}
              value={isLeadOwnTask}
              onValueChange={setIsLeadOwnTask}
            />
          ) : null}

          <FormTextInput
            label={t('tasks.commentLabel')}
            value={comment}
            onChangeText={setComment}
            placeholder={t('tasks.commentPlaceholder')}
          />

          <View style={styles.footerRow}>
            <View style={styles.footerBtn}>
              <AppButton
                testID="workitem-assign-cancel"
                label={t('common.cancel')}
                variant="secondary"
                disabled={isPending}
                onPress={onClose}
              />
            </View>
            <View style={styles.footerBtn}>
              <AppButton
                testID="workitem-assign-confirm"
                label={mode === 'lead' ? t('tasks.assignLead') : t('tasks.startAndAssign')}
                loading={isPending}
                onPress={() => void handleConfirm()}
              />
            </View>
          </View>
        </View>
      </BottomSheet>

      <AssignableUserPickerSheet
        visible={pickerOpen}
        title={mode === 'lead' ? t('tasks.assignLead') : t('tasks.assignee')}
        divisionId={divisionId}
        teamId={teamId ?? undefined}
        selectedUserId={selectedUser?.userId ?? selectedUserId ?? undefined}
        onSelect={(user) => {
          setSelectedUser(user);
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
