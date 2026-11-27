import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { FormError } from '@/design-system/forms/FormError';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { mockEmployees } from '@/core/api/mockFixtures';
import { TaskItem, TaskPriority } from '@/contracts/models';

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
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useSessionStore();

  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([
    'emp_101',
    'emp_102',
  ]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [error, setError] = useState<string | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);

  const bulkMutation = useMutation({
    mutationFn: () => {
      const dueAtUtc = new Date(`${dueDate}T18:00:00Z`).toISOString();
      return apiClient.post<TaskItem[]>('/tasks/bulk', {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueAtUtc,
        recipients: selectedEmployees.map((id) => ({ employeeId: id })),
      });
    },
    onSuccess: (createdTasks) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks(activeWorkspaceId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard(activeWorkspaceId) });
      setShowReviewModal(false);
      onSuccess(createdTasks.length);
    },
    onError: (err: any) => {
      setShowReviewModal(false);
      setError(err.message || 'Bulk assignment failed');
    },
  });

  const toggleEmployee = (id: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleReview = () => {
    if (!title.trim()) {
      setError('Task title is required');
      return;
    }
    if (selectedEmployees.length === 0) {
      setError('Please select at least one recipient');
      return;
    }
    setError(null);
    setShowReviewModal(true);
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} hitSlop={10}>
            <AppText variant="label" color={theme.primary} weight="600">
              Cancel
            </AppText>
          </Pressable>
          <AppText variant="h3" weight="700">
            Bulk Task Assignment
          </AppText>
        </View>
      }
      footer={
        <FormFooter
          submitLabel={`Review Assignment (${selectedEmployees.length})`}
          onSubmit={handleReview}
          disabled={selectedEmployees.length === 0}
          cancelLabel="Cancel"
          onCancel={onBack}
        />
      }
    >
      <FormError error={error} />

      <View style={styles.recipientsBox}>
        <AppText variant="label" weight="600" style={styles.sectionLabel}>
          Select Recipients ({selectedEmployees.length} selected)
        </AppText>
        {mockEmployees.map((emp) => {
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
              <AppText variant="bodyMedium" weight={isSelected ? '700' : '500'}>
                {isSelected ? '☑' : '☐'} {emp.name}
              </AppText>
              <AppText variant="caption" tone="muted">
                {emp.designation} · {emp.teamName}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <FormTextInput
        label="Batch Task Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Mandatory Ward Sanitation Audit"
        required
      />

      <FormTextArea
        label="Shared Instructions"
        value={description}
        onChangeText={setDescription}
        placeholder="Shared operational task instructions for all recipients..."
        rows={3}
      />

      <FormSelect
        label="Priority"
        value={priority}
        options={[
          { label: 'Low', value: 'Low' },
          { label: 'Normal', value: 'Normal' },
          { label: 'High', value: 'High' },
          { label: 'Urgent', value: 'Urgent' },
        ]}
        onSelect={(val) => setPriority(val as TaskPriority)}
        required
      />

      <FormDatePicker
        label="Deadline"
        value={dueDate}
        onChange={setDueDate}
        required
      />

      <ConfirmationDialog
        visible={showReviewModal}
        title="Confirm Bulk Assignment"
        message={`This will atomically generate ${selectedEmployees.length} individual tasks for the selected staff members. Each person will receive their own independent workflow.`}
        confirmLabel={`Create ${selectedEmployees.length} Tasks`}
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
