import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormAttachmentPicker } from '@/design-system/forms/FormAttachmentPicker';
import { FormVoiceRecorder } from '@/design-system/forms/FormVoiceRecorder';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { FormError } from '@/design-system/forms/FormError';
import { AttachmentItem } from '@/design-system/components/AttachmentList';
import { attachmentService } from '@/engines/attachments/attachment.service';
import { ScopedEmployeeSearchPicker } from '@/features/employees/components/ScopedEmployeeSearchPicker';
import { useEmployeeDetailQuery } from '@/features/employees/hooks/useEmployees';
import { EmployeeItem } from '@/features/employees/types/employee.types';
import {
  useBulkCreateTasksMutation,
  useCreateRecurringTasksMutation,
  useCreateTaskMutation,
  useEligibleReviewersQuery,
} from '../hooks/useTasks';
import { RecurrenceFrequency, TaskPriority } from '@/contracts/models';
import {
  getLatestWorkflowTemplate,
  WORKFLOW_TEMPLATE_REGISTRY,
  WorkflowStageCode,
  WorkflowTemplateCode,
} from '../workflow';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';

export interface AssignTaskScreenProps {
  initialRecipientId?: string;
  initialDivisionId?: string;
  initialTeamId?: string;
  initialProjectId?: string;
  onBack: () => void;
  onSuccess: (taskId: string) => void;
  onSwitchToBulk?: () => void;
  onSwitchToRecurring?: () => void;
}

const DAYS_PRESETS = [1, 2, 3, 4, 7] as const;

function addDaysToIsoDate(days: number): string {
  const safeDays = Number.isFinite(days) && days > 0 ? Math.min(days, 365) : 1;
  const target = new Date(Date.now() + safeDays * 24 * 3600 * 1000);
  return target.toISOString().split('T')[0];
}

function isValidHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  return /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value.trim());
}

export const AssignTaskScreen: React.FC<AssignTaskScreenProps> = ({
  initialRecipientId,
  initialDivisionId,
  initialTeamId,
  initialProjectId,
  onBack,
  onSuccess,
  onSwitchToBulk,
  onSwitchToRecurring,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { data: initialEmployee } = useEmployeeDetailQuery(initialRecipientId || '');
  const createTaskMutation = useCreateTaskMutation();
  const bulkCreateMutation = useBulkCreateTasksMutation();
  const recurringCreateMutation = useCreateRecurringTasksMutation();
  const submittingRef = useRef(false);

  const [selectedRecipients, setSelectedRecipients] = useState<EmployeeItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Normal');
  const [workflowTemplateCode, setWorkflowTemplateCode] = useState<WorkflowTemplateCode>('general');
  const [stageReviewers, setStageReviewers] = useState<Partial<Record<WorkflowStageCode, EmployeeItem>>>({});
  const [checklistItems, setChecklistItems] = useState<string[]>([]);
  const [checklistDraft, setChecklistDraft] = useState('');
  const [daysRequired, setDaysRequired] = useState('2');
  const [dueDate, setDueDate] = useState(() => addDaysToIsoDate(2));
  const [duration, setDuration] = useState('60');
  const [recurrenceFreq, setRecurrenceFreq] = useState<'Once' | 'Daily' | 'Weekly' | 'Monthly'>('Once');
  const [recurrenceEndDate, setRecurrenceEndDate] = useState('');
  const [referenceLink, setReferenceLink] = useState('');
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [voiceUri, setVoiceUri] = useState<string | undefined>(undefined);
  const [voiceDuration, setVoiceDuration] = useState<number | undefined>(undefined);
  const [errorState, setErrorState] = useState<
    | { kind: 'titleRequired' }
    | { kind: 'recipientRequired' }
    | { kind: 'invalidDeadline' }
    | { kind: 'invalidReferenceUrl' }
    | { kind: 'attachmentsUploadRequired' }
    | { kind: 'api'; err: unknown }
    | null
  >(null);

  const error =
    errorState === null
      ? null
      : errorState.kind === 'api'
        ? getLocalizedErrorMessage(errorState.err, language)
        : t(`tasks.${errorState.kind}`);

  useEffect(() => {
    if (initialEmployee) {
      setSelectedRecipients((prev) =>
        prev.some((e) => e.id === initialEmployee.id) ? prev : [initialEmployee, ...prev]
      );
    }
  }, [initialEmployee]);

  const handleToggleRecipient = (employee: EmployeeItem) => {
    setSelectedRecipients((prev) => {
      if (prev.some((e) => e.id === employee.id)) {
        return prev.filter((e) => e.id !== employee.id);
      }
      return [...prev, employee];
    });
  };

  const handleRemoveRecipient = (employeeId: string) => {
    setSelectedRecipients((prev) => prev.filter((e) => e.id !== employeeId));
  };

  const handleDaysChange = (raw: string) => {
    setDaysRequired(raw);
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setDueDate(addDaysToIsoDate(parsed));
    }
  };

  const nextOccurrencePreview = useMemo(() => {
    if (recurrenceFreq === 'Once') return null;
    const base = new Date(`${dueDate}T09:00:00Z`);
    if (Number.isNaN(base.getTime())) return null;
    if (recurrenceFreq === 'Daily') {
      base.setUTCDate(base.getUTCDate() + 1);
    } else if (recurrenceFreq === 'Weekly') {
      base.setUTCDate(base.getUTCDate() + 7);
    } else if (recurrenceFreq === 'Monthly') {
      base.setUTCMonth(base.getUTCMonth() + 1);
    }
    return base.toISOString().split('T')[0];
  }, [dueDate, recurrenceFreq]);

  const isPending =
    createTaskMutation.isPending ||
    bulkCreateMutation.isPending ||
    recurringCreateMutation.isPending;

  const handleSubmit = () => {
    if (submittingRef.current || isPending) {
      return;
    }
    if (!title.trim()) {
      setErrorState({ kind: 'titleRequired' });
      return;
    }
    if (selectedRecipients.length === 0) {
      setErrorState({ kind: 'recipientRequired' });
      return;
    }
    const parsedDue = new Date(`${dueDate}T18:00:00Z`);
    if (Number.isNaN(parsedDue.getTime())) {
      setErrorState({ kind: 'invalidDeadline' });
      return;
    }
    if (!isValidHttpUrl(referenceLink)) {
      setErrorState({ kind: 'invalidReferenceUrl' });
      return;
    }

    let attachmentIds: string[] = [];
    if (files.length > 0) {
      try {
        attachmentIds = attachmentService.getSubmittableServerAttachmentIds(files);
      } catch {
        setErrorState({ kind: 'attachmentsUploadRequired' });
        return;
      }
    }

    setErrorState(null);
    submittingRef.current = true;
    const dueAtUtc = parsedDue.toISOString();
    const combinedDescription = referenceLink.trim()
      ? `${description.trim()}\nReference: ${referenceLink.trim()}`.trim()
      : description.trim();
    const estimatedDurationMinutes = parseInt(duration, 10) || 60;

    const releaseGuard = () => {
      submittingRef.current = false;
    };

    const activeTemplate = getLatestWorkflowTemplate(workflowTemplateCode);
    const gateStages = activeTemplate.stages.filter((s) =>
      ['review', 'qa', 'qc', 'approval', 'verification'].includes(s)
    );
    const designatedReviewers: Partial<Record<WorkflowStageCode, string>> | undefined =
      gateStages.length > 0
        ? gateStages.reduce<Partial<Record<WorkflowStageCode, string>>>((acc, s) => {
            const emp = stageReviewers[s];
            if (emp) acc[s] = emp.id;
            return acc;
          }, {})
        : undefined;
    const hasDesignatedReviewers =
      designatedReviewers && Object.keys(designatedReviewers).length > 0;

    if (recurrenceFreq !== 'Once') {
      recurringCreateMutation.mutate(
        {
          title: title.trim(),
          description: combinedDescription,
          priority,
          workflowTemplateCode,
          designatedReviewers: hasDesignatedReviewers ? designatedReviewers : undefined,
          checklistItems: checklistItems.length > 0 ? checklistItems : undefined,
          attachmentIds,
          recipients: selectedRecipients.map((r) => ({
            employeeId: r.id,
            divisionId: initialDivisionId || r.divisionId,
            teamId: initialTeamId || r.teamId,
            projectId: initialProjectId,
          })),
          schedule: {
            frequency: recurrenceFreq as RecurrenceFrequency,
            interval: 1,
            startTime: '09:00',
            ...(recurrenceEndDate.trim() ? { endDateUtc: `${recurrenceEndDate.trim()}T18:00:00Z` } : {}),
          },
          estimatedDurationMinutes,
        },
        {
          onSuccess: (data) => {
            releaseGuard();
            onSuccess(data.result.scheduleId || 'recurring');
          },
          onError: (err: unknown) => {
            releaseGuard();
            setErrorState({ kind: 'api', err });
          },
        }
      );
      return;
    }

    if (selectedRecipients.length > 1) {
      bulkCreateMutation.mutate(
        {
          title: title.trim(),
          description: combinedDescription,
          priority,
          dueAtUtc,
          estimatedDurationMinutes,
          attachmentIds,
          workflowTemplateCode,
          designatedReviewers: hasDesignatedReviewers ? designatedReviewers : undefined,
          checklistItems: checklistItems.length > 0 ? checklistItems : undefined,
          recipients: selectedRecipients.map((r) => ({
            employeeId: r.id,
            divisionId: initialDivisionId || r.divisionId,
            teamId: initialTeamId || r.teamId,
            projectId: initialProjectId,
          })),
        },
        {
          onSuccess: ({ result: createdTasks }) => {
            releaseGuard();
            onSuccess(createdTasks[0]?.id || 'bulk');
          },
          onError: (err: unknown) => {
            releaseGuard();
            setErrorState({ kind: 'api', err });
          },
        }
      );
      return;
    }

    const single = selectedRecipients[0];
    createTaskMutation.mutate(
      {
        title: title.trim(),
        description: combinedDescription,
        priority,
        dueAtUtc,
        estimatedDurationMinutes,
        attachmentIds,
        workflowTemplateCode,
        designatedReviewers: hasDesignatedReviewers ? designatedReviewers : undefined,
        checklistItems: checklistItems.length > 0 ? checklistItems : undefined,
        recipient: {
          employeeId: single.id,
          divisionId: initialDivisionId || single.divisionId,
          teamId: initialTeamId || single.teamId,
          projectId: initialProjectId,
        },
      },
      {
        onSuccess: ({ result: createdTask }) => {
          releaseGuard();
          onSuccess(createdTask.id);
        },
        onError: (err: unknown) => {
          releaseGuard();
          setErrorState({ kind: 'api', err });
        },
      }
    );
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable onPress={onBack} hitSlop={10}>
              <AppText variant="label" color={theme.primary} weight="600">
                {t('common.cancel')}
              </AppText>
            </Pressable>
            <AppText variant="h3" weight="700">
              {t('tasks.assignTask')}
            </AppText>
            <View style={styles.headerActions}>
              {onSwitchToBulk && (
                <Pressable onPress={onSwitchToBulk} hitSlop={8}>
                  <AppText variant="label" color={theme.primary} weight="600">
                    {t('tasks.bulkShort')}
                  </AppText>
                </Pressable>
              )}
              {onSwitchToRecurring && (
                <Pressable onPress={onSwitchToRecurring} hitSlop={8}>
                  <AppText variant="label" color={theme.primary} weight="600">
                    {t('tasks.recurringShort')}
                  </AppText>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      }
      footer={
        <FormFooter
          submitLabel={
            selectedRecipients.length > 1
              ? `Assign to ${selectedRecipients.length} Recipients`
              : 'Assign Task'
          }
          onSubmit={handleSubmit}
          loading={isPending}
          cancelLabel="Cancel"
          onCancel={onBack}
        />
      }
    >
      <FormError error={error} />

      {/* 1. Scoped Multi-Recipient Selection */}
      <View style={styles.sectionBlock}>
        <AppText variant="label" weight="700">
          1. Recipients ({selectedRecipients.length} selected) *
        </AppText>
        <ScopedEmployeeSearchPicker
          selectionMode
          selectedRecipients={selectedRecipients}
          onToggleRecipient={handleToggleRecipient}
          onRemoveRecipient={handleRemoveRecipient}
          maxHeight={260}
          pageSize={15}
        />
      </View>

      {/* 2. Task Details & Native Voice */}
      <FormTextInput
        label="2. Task Title"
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
      {voiceUri ? (
        <AppText variant="caption" tone="muted" style={styles.helperNote}>
          Audio recorded. Speech-to-text transcription is unavailable; enter or edit task title/description manually.
        </AppText>
      ) : null}

      {/* 2B. Workflow Template (Provisional PDR-02 Manual Default) */}
      <View style={styles.sectionBlock}>
        <AppText variant="label" weight="700">
          Workflow Template
        </AppText>
        <View style={styles.daysPresetRow}>
          {(Object.values(WORKFLOW_TEMPLATE_REGISTRY) as Array<{ code: WorkflowTemplateCode; label: string }>).map(
            (tpl) => {
              const active = workflowTemplateCode === tpl.code;
              return (
                <Pressable
                  key={tpl.code}
                  onPress={() => setWorkflowTemplateCode(tpl.code)}
                  style={[
                    styles.daysChip,
                    {
                      backgroundColor: active ? theme.accent : theme.surface,
                      borderColor: active ? theme.accent : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <AppText
                    variant="captionMedium"
                    weight={active ? '700' : '500'}
                    style={{ color: active ? '#FFFFFF' : theme.text }}
                  >
                    {tpl.label}
                  </AppText>
                </Pressable>
              );
            }
          )}
        </View>
        <AppText variant="caption" tone="muted">
          Stages: {getLatestWorkflowTemplate(workflowTemplateCode).stages.join(' → ')} (PDR-02 provisional)
        </AppText>
      </View>

      {/* 2C. Per-Stage Designated Reviewers / Verifiers & Checklist Items */}
      {(() => {
        const template = getLatestWorkflowTemplate(workflowTemplateCode);
        const verificationStages = template.stages.filter((s) =>
          ['review', 'qa', 'qc', 'approval', 'verification'].includes(s)
        );
        if (verificationStages.length === 0) return null;
        return <StageReviewerSection
          workflowTemplateCode={workflowTemplateCode}
          verificationStages={verificationStages}
          divisionId={initialDivisionId ?? selectedRecipients[0]?.divisionId}
          teamId={initialTeamId ?? selectedRecipients[0]?.teamId}
          projectId={initialProjectId}
          excludeEmployeeId={selectedRecipients.length === 1 ? selectedRecipients[0].id : undefined}
          stageReviewers={stageReviewers}
          setStageReviewers={setStageReviewers}
        />;
      })()}

      <View style={styles.sectionBlock}>
        <AppText variant="label" weight="700">
          Checklist Items (Optional)
        </AppText>
        <View style={styles.checklistInputRow}>
          <View style={styles.checklistInputFlex}>
            <FormTextInput
              label=""
              value={checklistDraft}
              onChangeText={setChecklistDraft}
              placeholder="Add verification step..."
            />
          </View>
          <Pressable
            onPress={() => {
              const trimmed = checklistDraft.trim();
              if (!trimmed) return;
              setChecklistItems((prev) => [...prev, trimmed]);
              setChecklistDraft('');
            }}
            style={[
              styles.daysChip,
              { backgroundColor: theme.primary, borderColor: theme.primary, borderRadius: radius.md },
            ]}
          >
            <AppText variant="captionMedium" weight="700" style={{ color: '#FFFFFF' }}>
              + Add
            </AppText>
          </Pressable>
        </View>
        {checklistItems.map((item, idx) => (
          <View
            key={`${item}_${idx}`}
            style={[styles.checklistRow, { borderColor: theme.border, backgroundColor: theme.surfaceSubtle }]}
          >
            <AppText variant="captionMedium" style={styles.checklistRowText}>
              {idx + 1}. {item}
            </AppText>
            <Pressable
              onPress={() =>
                setChecklistItems((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
              }
            >
              <AppText variant="captionMedium" color={theme.danger} weight="700">
                Remove
              </AppText>
            </Pressable>
          </View>
        ))}
      </View>

      {/* 3. Days Required, Calculated Due Date & Manual Priority */}
      <View style={styles.sectionBlock}>
        <AppText variant="label" weight="700">
          3. Days Required & Calculated Deadline
        </AppText>
        <View style={styles.daysPresetRow}>
          {DAYS_PRESETS.map((d) => {
            const active = daysRequired === String(d);
            return (
              <Pressable
                key={d}
                onPress={() => handleDaysChange(String(d))}
                style={[
                  styles.daysChip,
                  {
                    backgroundColor: active ? theme.accent : theme.surface,
                    borderColor: active ? theme.accent : theme.border,
                    borderRadius: radius.full,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <AppText
                  variant="captionMedium"
                  color={active ? '#FFFFFF' : theme.text}
                  weight="700"
                >
                  {d}d
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <FormTextInput
          label="Custom Days Required"
          value={daysRequired}
          onChangeText={handleDaysChange}
          keyboardType="numeric"
          placeholder="e.g. 2"
        />
      </View>

      <FormDatePicker
        label="Calculated Deadline Date"
        value={dueDate}
        onChange={setDueDate}
        required
      />

      <FormSelect
        label="Priority (Manual)"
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
      <AppText variant="caption" tone="muted" style={styles.helperNote}>
        Manual priority active. Proposed auto-rule (1d Urgent, 2–3d High, 4+d Normal) is pending backend approval.
      </AppText>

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

      {/* 4. Recurrence */}
      <FormSelect
        label="4. Recurrence Schedule"
        value={recurrenceFreq}
        options={[
          { label: 'Once (One-time task)', value: 'Once' },
          { label: 'Daily', value: 'Daily' },
          { label: 'Weekly', value: 'Weekly' },
          { label: 'Monthly', value: 'Monthly' },
        ]}
        onSelect={(val) => setRecurrenceFreq(val as 'Once' | 'Daily' | 'Weekly' | 'Monthly')}
      />
      {recurrenceFreq !== 'Once' ? (
        <View style={styles.sectionBlock}>
          <FormDatePicker
            label="Recurrence End Date (Optional)"
            value={recurrenceEndDate}
            onChange={setRecurrenceEndDate}
          />
          {nextOccurrencePreview ? (
            <AppText variant="caption" color={theme.accent} weight="600">
              Next occurrence preview: {nextOccurrencePreview} ({recurrenceFreq})
            </AppText>
          ) : null}
        </View>
      ) : null}

      {/* 5. Attachments & Validated Link */}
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

      <FormTextInput
        label="Reference Link (Optional)"
        value={referenceLink}
        onChangeText={setReferenceLink}
        placeholder="https://..."
        autoCapitalize="none"
      />

      {/* 6. Review Summary */}
      <View
        style={[
          styles.reviewCard,
          {
            backgroundColor: theme.surfaceSubtle,
            borderColor: theme.border,
            borderRadius: radius.card,
          },
        ]}
      >
        <AppText variant="label" weight="700">
          Review Summary
        </AppText>
        <AppText variant="caption" tone="muted">
          Recipients: {selectedRecipients.length > 0 ? selectedRecipients.map((r) => r.name).join(', ') : 'None'}
        </AppText>
        <AppText variant="caption" tone="muted">
          Task: {title.trim() || 'Untitled'} · Priority: {priority}
        </AppText>
        <AppText variant="caption" tone="muted">
          Due: {dueDate} ({daysRequired || '—'}d) · Schedule: {recurrenceFreq}
        </AppText>
        <AppText variant="caption" tone="muted">
          Attachments: {files.length} file(s){referenceLink.trim() ? ' · 1 link' : ''}
        </AppText>
      </View>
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
  sectionBlock: {
    gap: 8,
    marginBottom: 8,
  },
  daysPresetRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  daysChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  helperNote: {
    marginTop: -6,
    marginBottom: 10,
  },
  reviewCard: {
    borderWidth: 1,
    padding: 12,
    gap: 4,
    marginTop: 8,
  },
  checklistInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checklistInputFlex: {
    flex: 1,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  checklistRowText: {
    flex: 1,
  },
});

const StageReviewerSection: React.FC<{
  workflowTemplateCode: WorkflowTemplateCode;
  verificationStages: WorkflowStageCode[];
  divisionId?: string;
  teamId?: string;
  projectId?: string;
  excludeEmployeeId?: string;
  stageReviewers: Partial<Record<WorkflowStageCode, EmployeeItem>>;
  setStageReviewers: React.Dispatch<
    React.SetStateAction<Partial<Record<WorkflowStageCode, EmployeeItem>>>
  >;
}> = ({
  workflowTemplateCode,
  verificationStages,
  divisionId,
  teamId,
  projectId,
  excludeEmployeeId,
  stageReviewers,
  setStageReviewers,
}) => {
  const { data: eligibleReviewers = [], isLoading } = useEligibleReviewersQuery({
    workflowTemplateCode,
    divisionId,
    teamId,
    projectId,
    excludeEmployeeId,
  });

  return (
    <>
      {verificationStages.map((stage) => {
        const selectedForStage = stageReviewers[stage];
        const stageEligible = eligibleReviewers.filter((r) => r.eligibleStages.includes(stage));
        return (
          <View key={stage} style={styles.sectionBlock}>
            <AppText variant="label" weight="700">
              Designated {stage.toUpperCase()} Reviewer (Optional · {stageEligible.length} eligible)
            </AppText>
            {!isLoading && stageEligible.length === 0 ? (
              <AppText variant="caption" tone="danger">
                No eligible verifier found for {stage} in this scope.
              </AppText>
            ) : null}
            <ScopedEmployeeSearchPicker
              selectionMode
              selectedRecipients={selectedForStage ? [selectedForStage] : []}
              onToggleRecipient={(emp) =>
                setStageReviewers((prev) => ({
                  ...prev,
                  [stage]: prev[stage]?.id === emp.id ? undefined : emp,
                }))
              }
              onRemoveRecipient={() =>
                setStageReviewers((prev) => ({ ...prev, [stage]: undefined }))
              }
              maxHeight={150}
              pageSize={8}
            />
          </View>
        );
      })}
    </>
  );
};
