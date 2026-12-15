import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { FormError } from '@/design-system/forms/FormError';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { useEmployeesQuery } from '@/features/employees/hooks/useEmployees';
import { useBulkCreateTasksMutation } from '../hooks/useTasks';
import { TaskPriority } from '@/contracts/models';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';

export interface BulkAssignScreenProps {
  onBack: () => void;
  onSuccess: (count: number) => void;
  onSwitchToSingle?: () => void;
}

export const BulkAssignScreen: React.FC<BulkAssignScreenProps> = ({
  onBack,
  onSuccess,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { data: employees = [] } = useEmployeesQuery();
  const bulkCreateMutation = useBulkCreateTasksMutation();

  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [errorState, setErrorState] = useState<
    | { kind: 'titleRequired' }
    | { kind: 'recipientRequired' }
    | { kind: 'api'; err: unknown }
    | null
  >(null);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const error =
    errorState === null
      ? null
      : errorState.kind === 'titleRequired'
        ? t('tasks.titleRequired')
        : errorState.kind === 'recipientRequired'
          ? t('tasks.recipientRequired')
          : getLocalizedErrorMessage(errorState.err, language);

  const bulkMutation = {
    isPending: bulkCreateMutation.isPending,
    mutate: () => {
      const dueAtUtc = new Date(`${dueDate}T18:00:00Z`).toISOString();
      bulkCreateMutation.mutate(
        {
          title: title.trim(),
          description: description.trim(),
          priority,
          dueAtUtc,
          recipients: selectedEmployees.map((id) => ({ employeeId: id })),
        },
        {
          onSuccess: ({ result: createdTasks }) => {
            setShowReviewModal(false);
            onSuccess(createdTasks.length);
          },
          onError: (err: unknown) => {
            setShowReviewModal(false);
            setErrorState({ kind: 'api', err });
          },
        }
      );
    },
  };

  const toggleEmployee = (id: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleReview = () => {
    if (!title.trim()) {
      setErrorState({ kind: 'titleRequired' });
      return;
    }
    if (selectedEmployees.length === 0) {
      setErrorState({ kind: 'recipientRequired' });
      return;
    }
    setErrorState(null);
    setShowReviewModal(true);
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10}>
            <AppText variant="label" color={theme.primary} weight="600">
              {t('common.cancel')}
            </AppText>
          </Pressable>
          <AppText variant="h3" weight="700">
            {t('tasks.bulkTitle')}
          </AppText>
        </View>
      }
      footer={
        <FormFooter
          submitLabel={t('tasks.reviewAssignment', { count: selectedEmployees.length })}
          onSubmit={handleReview}
          disabled={selectedEmployees.length === 0}
          cancelLabel={t('common.cancel')}
          onCancel={onBack}
        />
      }
    >
      <FormError error={error} />

      <View style={styles.recipientsBox}>
        <AppText variant="label" weight="600" style={styles.sectionLabel}>
          {t('tasks.selectRecipients', { count: selectedEmployees.length })}
        </AppText>
        {employees.map((emp) => {
          const isSelected = selectedEmployees.includes(emp.id);
          return (
            <Pressable
              key={emp.id}
              style={[
                styles.recipientRow,
                {
                  backgroundColor: isSelected ? theme.primaryLight : theme.surface,
                  borderColor: isSelected ? theme.primary : theme.border,
                  borderRadius: radius.sm,
                },
              ]}
              onPress={() => toggleEmployee(emp.id)}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppIcon
                  name={isSelected ? 'CheckSquare' : 'Square'}
                  size={16}
                  color={isSelected ? theme.primary : theme.textMuted}
                />
                <AppText variant="bodyMedium" weight={isSelected ? '600' : '500'}>
                  {emp.name}
                </AppText>
              </View>
              <AppText variant="caption" tone="muted">
                {emp.designation} · {emp.teamName}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <FormTextInput
        label={t('tasks.batchTaskTitle')}
        value={title}
        onChangeText={setTitle}
        placeholder={t('tasks.batchTitlePlaceholder')}
        required
      />

      <FormTextArea
        label={t('tasks.sharedInstructions')}
        value={description}
        onChangeText={setDescription}
        placeholder={t('tasks.sharedInstructionsPlaceholder')}
        rows={3}
      />

      <FormSelect
        label={t('tasks.priorityLabel')}
        value={priority}
        options={[
          { label: t('tasks.priorityLow'), value: 'Low' },
          { label: t('tasks.priorityNormal'), value: 'Normal' },
          { label: t('tasks.priorityHigh'), value: 'High' },
          { label: t('tasks.priorityUrgent'), value: 'Urgent' },
        ]}
        onSelect={(val) => setPriority(val as TaskPriority)}
        required
      />

      <FormDatePicker
        label={t('tasks.deadlineLabel')}
        value={dueDate}
        onChange={setDueDate}
        required
      />

      <ConfirmationDialog
        visible={showReviewModal}
        title={t('tasks.confirmBulkTitle')}
        message={t('tasks.confirmBulkMsg', { count: selectedEmployees.length })}
        confirmLabel={t('tasks.createTasksCount', { count: selectedEmployees.length })}
        onConfirm={() => bulkMutation.mutate()}
        onCancel={() => setShowReviewModal(false)}
        loading={bulkMutation.isPending}
      />
    </FormLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  recipientsBox: {
    marginBottom: 16,
    gap: 6,
  },
  sectionLabel: {
    marginBottom: 4,
  },
  recipientRow: {
    padding: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
