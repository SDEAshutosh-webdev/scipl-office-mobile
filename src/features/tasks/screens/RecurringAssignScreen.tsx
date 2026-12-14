import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { TaskScheduleFields } from '../components/TaskScheduleFields';
import { useEmployeesQuery } from '@/features/employees/hooks/useEmployees';
import { useCreateRecurringTasksMutation } from '../hooks/useTasks';
import {
  TaskPriority,
  RecurrenceSchedule,
  RecurringTaskCreateRequest,
} from '@/contracts/models';
import { TranslationKey, useTranslation } from '@/i18n';

export interface RecurringAssignScreenProps {
  onBack: () => void;
  onSuccess: (scheduleId: string, count: number) => void;
  onSwitchToSingle?: () => void;
}

export const RecurringAssignScreen: React.FC<RecurringAssignScreenProps> = ({
  onBack,
  onSuccess,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { data: employees = [] } = useEmployeesQuery();
  const createRecurringMutation = useCreateRecurringTasksMutation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [schedule, setSchedule] = useState<RecurrenceSchedule>({
    frequency: 'Weekly',
    interval: 1,
    daysOfWeek: [1, 3, 5],
    startTime: '09:00',
  });
  const [showReview, setShowReview] = useState(false);

  const recipients = employees.slice(0, 2).map((emp) => ({
    employeeId: emp.id,
    employeeName: emp.name,
    divisionId: emp.divisionId,
    teamId: emp.teamId,
  }));

  const mutation = {
    isPending: createRecurringMutation.isPending,
    mutate: (req: RecurringTaskCreateRequest) => {
      createRecurringMutation.mutate(req, {
        onSuccess: ({ result: data }) => {
          setShowReview(false);
          onSuccess(data.scheduleId, data.occurrencesGenerated);
        },
      });
    },
  };

  const handleSubmitPress = () => {
    if (!title.trim()) return;
    setShowReview(true);
  };

  const handleConfirmSchedule = () => {
    mutation.mutate({
      title,
      description,
      priority,
      schedule,
      recipients: recipients.map((r) => ({
        employeeId: r.employeeId,
        divisionId: r.divisionId,
        teamId: r.teamId,
      })),
      estimatedDurationMinutes: 60,
    });
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={8}>
            <AppText variant="body" tone="primary" weight="600">
              ← {t('common.back')}
            </AppText>
          </Pressable>
          <AppText variant="h2" weight="700">
            {t('tasks.recurringTitle')}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('tasks.recurringSubtitle')}
          </AppText>
        </View>
      }
      footer={
        <View style={styles.footerRow}>
          <AppButton
            label={t('common.cancel')}
            variant="ghost"
            onPress={onBack}
            style={styles.btn}
          />
          <AppButton
            label={t('tasks.reviewAndSchedule')}
            variant="primary"
            onPress={handleSubmitPress}
            disabled={!title.trim() || mutation.isPending}
            style={styles.btn}
          />
        </View>
      }
    >
      <ScrollView contentContainerStyle={styles.formContent}>
        <FormTextInput
          label={t('tasks.recurringTaskTitle')}
          value={title}
          onChangeText={setTitle}
          placeholder={t('tasks.recurringTitlePlaceholder')}
        />

        <FormTextArea
          label={t('tasks.detailedInstructions')}
          value={description}
          onChangeText={setDescription}
          placeholder={t('tasks.detailedInstructionsPlaceholder')}
        />

        {/* Priority Selector */}
        <View style={styles.section}>
          <AppText variant="captionMedium" tone="muted">
            {t('tasks.priorityLabel')}
          </AppText>
          <View style={styles.priorityRow}>
            {(['Low', 'Normal', 'High', 'Urgent'] as TaskPriority[]).map((p) => {
              const isSelected = priority === p;
              const priorityKey: TranslationKey =
                p === 'Low'
                  ? 'tasks.priorityLow'
                  : p === 'High'
                    ? 'tasks.priorityHigh'
                    : p === 'Urgent'
                      ? 'tasks.priorityUrgent'
                      : 'tasks.priorityNormal';
              return (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
                  style={[
                    styles.priorityChip,
                    {
                      borderRadius: radius.md,
                      borderColor: isSelected ? theme.primary : theme.border,
                      backgroundColor: isSelected ? theme.primaryLight : theme.surface,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight={isSelected ? '600' : '400'}
                    tone={isSelected ? 'primary' : 'default'}
                  >
                    {t(priorityKey)}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Schedule Controls */}
        <View style={styles.section}>
          <TaskScheduleFields schedule={schedule} onChange={setSchedule} />
        </View>

        {/* Target Assignees Summary */}
        <View style={styles.section}>
          <AppText variant="captionMedium" tone="muted">
            {t('tasks.targetAssignees', { count: recipients.length })}
          </AppText>
          <View
            style={[
              styles.recipientsBox,
              { backgroundColor: theme.surface, borderRadius: radius.md },
            ]}
          >
            {recipients.map((r) => (
              <View key={r.employeeId} style={styles.recipientRow}>
                <AppText variant="bodyMedium" weight="600">
                  {r.employeeName}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Explicit Schedule Review Dialog before dispatching */}
      <ConfirmationDialog
        visible={showReview}
        title={t('tasks.confirmRecurringTitle')}
        message={t('tasks.confirmRecurringMsg', {
          title,
          frequency: schedule.frequency,
          count: recipients.length,
          time: schedule.startTime,
        })}
        confirmLabel={mutation.isPending ? t('tasks.scheduling') : t('tasks.confirmAndSchedule')}
        onConfirm={handleConfirmSchedule}
        onCancel={() => setShowReview(false)}
      />
    </FormLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    gap: 4,
    marginBottom: 8,
  },
  formContent: {
    padding: 16,
    gap: 16,
  },
  section: {
    gap: 8,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityChip: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  recipientsBox: {
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8E6DF',
    gap: 8,
  },
  recipientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E8E6DF',
  },
  btn: {
    flex: 1,
  },
});
