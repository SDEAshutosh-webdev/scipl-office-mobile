import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormError } from '@/design-system/forms/FormError';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { useTranslation } from '@/i18n';
import { useWorkItemWorkflowMutations } from '../hooks/useWorkItems';

export interface WorkItemProgressSheetProps {
  visible: boolean;
  workItemId: number;
  taskTitle?: string;
  initialActualHours?: number | null;
  initialCompletedQuantity?: number | null;
  estimatedHours?: number | null;
  targetQuantity?: number | null;
  onAssertAction?: () => void | Promise<void>;
  onSuccess?: () => void;
  onClose: () => void;
}

export const WorkItemProgressSheet: React.FC<WorkItemProgressSheetProps> = ({
  visible,
  workItemId,
  taskTitle,
  initialActualHours,
  initialCompletedQuantity,
  estimatedHours,
  targetQuantity,
  onAssertAction,
  onSuccess,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { emit } = useFeedbackStore();
  const { updateProgress } = useWorkItemWorkflowMutations(workItemId);
  const [actualHours, setActualHours] = useState('');
  const [completedQuantity, setCompletedQuantity] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setActualHours(initialActualHours !== null && initialActualHours !== undefined ? String(initialActualHours) : '');
      setCompletedQuantity(
        initialCompletedQuantity !== null && initialCompletedQuantity !== undefined
          ? String(initialCompletedQuantity)
          : ''
      );
      setErrorMsg(null);
    } else {
      submittingRef.current = false;
    }
  }, [initialActualHours, initialCompletedQuantity, visible]);

  const handleConfirm = async () => {
    if (submittingRef.current || updateProgress.isPending) return;
    const hoursTrim = actualHours.trim();
    const qtyTrim = completedQuantity.trim();
    const parsedHours = hoursTrim ? Number(hoursTrim) : null;
    const parsedQty = qtyTrim ? Number(qtyTrim) : null;

    if (
      (parsedHours === null && parsedQty === null) ||
      (parsedHours !== null && (!Number.isFinite(parsedHours) || parsedHours < 0)) ||
      (parsedQty !== null && (!Number.isFinite(parsedQty) || parsedQty < 0))
    ) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }

    submittingRef.current = true;
    setErrorMsg(null);
    try {
      await onAssertAction?.();
      await updateProgress.mutateAsync({
        actualHours: parsedHours,
        completedQuantity: parsedQty,
      });
      emit('task.assigned', { message: t('tasks.workflow.progressUpdated') });
      onSuccess?.();
      onClose();
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <BottomSheet visible={visible} title={t('tasks.actions.progress')} onClose={onClose}>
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
            {estimatedHours !== null && estimatedHours !== undefined ? (
              <AppText variant="caption" tone="secondary">
                {t('tasks.estimatedHours')}: {estimatedHours}
              </AppText>
            ) : null}
            {targetQuantity !== null && targetQuantity !== undefined ? (
              <AppText variant="caption" tone="secondary">
                {t('tasks.workflow.targetQuantity')}: {targetQuantity}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <FormTextInput
          testID="workitem-progress-hours"
          label={t('tasks.workflow.actualHours')}
          value={actualHours}
          onChangeText={setActualHours}
          keyboardType="numeric"
          placeholder="0"
        />
        <FormTextInput
          testID="workitem-progress-quantity"
          label={t('tasks.workflow.completedQuantity')}
          value={completedQuantity}
          onChangeText={setCompletedQuantity}
          keyboardType="numeric"
          placeholder="0"
        />

        <View style={styles.footerRow}>
          <View style={styles.footerBtn}>
            <AppButton
              testID="workitem-progress-cancel"
              label={t('common.cancel')}
              variant="secondary"
              disabled={updateProgress.isPending}
              onPress={onClose}
            />
          </View>
          <View style={styles.footerBtn}>
            <AppButton
              testID="workitem-progress-confirm"
              label={t('common.save')}
              loading={updateProgress.isPending}
              onPress={() => void handleConfirm()}
            />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  form: { gap: 12 },
  contextCard: { padding: 10, borderWidth: 1, gap: 4 },
  footerRow: { flexDirection: 'row', gap: 10 },
  footerBtn: { flex: 1 },
});
