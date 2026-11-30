import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormSearchSelect, SearchSelectOption } from '@/design-system/forms/FormSearchSelect';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormAttachmentPicker } from '@/design-system/forms/FormAttachmentPicker';
import { FormVoiceRecorder } from '@/design-system/forms/FormVoiceRecorder';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { FormError } from '@/design-system/forms/FormError';
import { AttachmentItem } from '@/design-system/components/AttachmentList';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { useEmployeesQuery } from '@/features/employees/hooks/useEmployees';
import { useCreateTaskMutation } from '../hooks/useTasks';
import { TaskPriority } from '@/contracts/models';

export interface AssignTaskScreenProps {
  initialRecipientId?: string;
  onBack: () => void;
  onSuccess: (taskId: string) => void;
  onSwitchToBulk?: () => void;
  onSwitchToRecurring?: () => void;
}

export const AssignTaskScreen: React.FC<AssignTaskScreenProps> = ({
  initialRecipientId,
  onBack,
  onSuccess,
  onSwitchToBulk,
  onSwitchToRecurring,
}) => {
  const { theme } = useAppTheme();
  const { data: employees = [] } = useEmployeesQuery();
  const createTaskMutation = useCreateTaskMutation();

  // Form states
  const [recipientId, setRecipientId] = useState(initialRecipientId || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [duration, setDuration] = useState('60');
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [voiceUri, setVoiceUri] = useState<string | undefined>(undefined);
  const [voiceDuration, setVoiceDuration] = useState<number | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  // Recipient options
  const employeeOptions: SearchSelectOption[] = employees.map((e) => ({
    id: e.id,
    title: e.name,
    subtitle: `${e.designation} · ${e.teamName || e.divisionName}`,
  }));

  const assignMutation = {
    isPending: createTaskMutation.isPending,
    mutate: () => {
      const dueAtUtc = new Date(`${dueDate}T18:00:00Z`).toISOString();
      createTaskMutation.mutate(
        {
          title: title.trim(),
          description: description.trim(),
          priority,
          dueAtUtc,
          estimatedDurationMinutes: parseInt(duration, 10) || 60,
          attachmentIds:
            files.length > 0 ? attachmentService.getSubmittableServerAttachmentIds(files) : [],
          recipient: {
            employeeId: recipientId,
          },
        },
        {
          onSuccess: ({ result: createdTask }) => {
            onSuccess(createdTask.id);
          },
          onError: (err: any) => {
            setError(err.message || 'Failed to assign task');
          },
        }
      );
    },
  };

  const handleSubmit = () => {
    if (!title.trim()) {
      setError('Task title is required');
      return;
    }
    if (!recipientId) {
      setError('Please select an assignee');
      return;
    }
    if (files.length > 0) {
      try {
        attachmentService.getSubmittableServerAttachmentIds(files);
      } catch (err: any) {
        setError(
          err?.message ||
            'Local attachments must be uploaded to the server before submitting.'
        );
        return;
      }
    }
    setError(null);
    assignMutation.mutate();
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable onPress={onBack} hitSlop={10}>
              <AppText variant="label" color={theme.primary} weight="600">
                Cancel
              </AppText>
            </Pressable>
            <AppText variant="h3" weight="700">
              Assign Task
            </AppText>
            <View style={styles.headerActions}>
              {onSwitchToBulk && (
                <Pressable onPress={onSwitchToBulk} hitSlop={8}>
                  <AppText variant="label" color={theme.primary} weight="600">
                    Bulk
                  </AppText>
                </Pressable>
              )}
              {onSwitchToRecurring && (
                <Pressable onPress={onSwitchToRecurring} hitSlop={8}>
                  <AppText variant="label" color={theme.primary} weight="600">
                    Recurring
                  </AppText>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      }
      footer={
        <FormFooter
          submitLabel="Assign Task"
          onSubmit={handleSubmit}
          loading={assignMutation.isPending}
          cancelLabel="Cancel"
          onCancel={onBack}
        />
      }
    >
      <FormError error={error} />

      <FormSearchSelect
        label="Assign To"
        selectedId={recipientId}
        options={employeeOptions}
        onSelect={(opt) => setRecipientId(opt.id)}
        required
      />

      <FormTextInput
        label="Task Title"
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Inspect culvert desilting at Ward 12"
        required
      />

      <FormTextArea
        label="Operational Instructions / Description"
        value={description}
        onChangeText={setDescription}
        placeholder="Provide step-by-step instructions, milestones or requirements..."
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
        label="Deadline Date"
        value={dueDate}
        onChange={setDueDate}
        required
      />

      <FormSelect
        label="Estimated Duration"
        value={duration}
        options={[
          { label: '30 mins', value: '30' },
          { label: '1 hour', value: '60' },
          { label: '2 hours', value: '120' },
          { label: '4 hours', value: '240' },
          { label: '1 day', value: '480' },
        ]}
        onSelect={setDuration}
      />

      <FormVoiceRecorder
        recordedUri={voiceUri}
        recordedDuration={voiceDuration}
        onRecordingComplete={(uri, sec) => {
          setVoiceUri(uri);
          setVoiceDuration(sec);
        }}
        onClear={() => {
          setVoiceUri(undefined);
          setVoiceDuration(undefined);
        }}
      />

      <FormAttachmentPicker
        files={files}
        onAddFile={(newF) => setFiles((prev) => [...prev, newF])}
        onRemoveFile={(id) => {
          setFiles((prev) => prev.filter((f) => f.id !== id));
          void attachmentService.removeAttachment(id).catch(() => undefined);
        }}
        onPickDocument={() => attachmentService.pickDocumentForCurrentSession()}
        onCapturePhoto={() => attachmentService.capturePhotoForCurrentSession()}
      />
    </FormLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
});
