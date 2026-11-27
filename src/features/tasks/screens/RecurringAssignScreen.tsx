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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import {
  TaskPriority,
  RecurrenceSchedule,
  RecurringTaskCreateRequest,
} from '@/contracts/models';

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
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useSessionStore();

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

  // Default target assignees for recurring tasks
  const recipients = [
    {
      employeeId: 'emp_101',
      employeeName: 'Mahesh Gaikwad',
      divisionId: 'div_1',
      teamId: 'team_1',
    },
    {
      employeeId: 'emp_102',
      employeeName: 'Sunita Patil',
      divisionId: 'div_2',
      teamId: 'team_2',
    },
  ];

  const mutation = useMutation({
    mutationFn: (req: RecurringTaskCreateRequest) =>
      apiClient.post<{ scheduleId: string; occurrencesGenerated: number }>(
        '/tasks/recurring',
        req
      ),
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.tasks(activeWorkspaceId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.home(activeWorkspaceId),
      });
      setShowReview(false);
      onSuccess(data.scheduleId, data.occurrencesGenerated);
    },
  });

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
              ← Back
            </AppText>
          </Pressable>
          <AppText variant="h2" weight="700">
            Set Recurring Schedule
          </AppText>
          <AppText variant="caption" tone="muted">
            Automate recurring task generation for field teams
          </AppText>
        </View>
      }
      footer={
        <View style={styles.footerRow}>
          <AppButton
            label="Cancel"
            variant="ghost"
            onPress={onBack}
            style={styles.btn}
          />
          <AppButton
            label="Review & Schedule"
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
          label="Recurring Task Title"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Weekly Water Reservoir Chlorination Check"
        />

        <FormTextArea
          label="Detailed Instructions"
          value={description}
          onChangeText={setDescription}
          placeholder="Specify SOP checklist, inspection points, and required attachments..."
        />

        {/* Priority Selector */}
        <View style={styles.section}>
          <AppText variant="captionMedium" tone="muted">
            PRIORITY LEVEL
          </AppText>
          <View style={styles.priorityRow}>
            {(['Low', 'Normal', 'High', 'Urgent'] as TaskPriority[]).map((p) => {
              const isSelected = priority === p;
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
                    {p}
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
            TARGET ASSIGNEES ({recipients.length})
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
                <AppText variant="caption" tone="muted">
                  Ward Operations
                </AppText>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Explicit Schedule Review Dialog before dispatching */}
      <ConfirmationDialog
        visible={showReview}
        title="Confirm Recurring Schedule"
        message={`Are you sure you want to schedule '${title}' with a ${schedule.frequency} cadence for ${recipients.length} assignees? The server worker will automatically dispatch occurrences at ${schedule.startTime} IST.`}
        confirmLabel={mutation.isPending ? 'Scheduling...' : 'Confirm & Schedule'}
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
