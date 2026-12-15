import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormError } from '@/design-system/forms/FormError';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import type { WorkItemCatalogsDto, WorkItemDetailDto } from '@/contracts/workItems';
import { useTranslation } from '@/i18n';
import { useUpdateWorkItemMutation } from '../hooks/useWorkItems';

export interface WorkItemEditSheetProps {
  visible: boolean;
  workItem: WorkItemDetailDto;
  catalogs?: WorkItemCatalogsDto;
  onAssertEdit?: () => void;
  onClose: () => void;
}

function mergeDatePreservingTime(dateStr: string, originalIso?: string | null): string | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  if (originalIso && originalIso.includes('T') && trimmed === originalIso.split('T')[0]) {
    return originalIso;
  }
  const timePart = originalIso && originalIso.includes('T') ? originalIso.split('T')[1] : '00:00:00.000Z';
  const candidate = new Date(`${trimmed}T${timePart}`);
  return Number.isNaN(candidate.getTime()) ? null : candidate.toISOString();
}

export const WorkItemEditSheet: React.FC<WorkItemEditSheetProps> = ({
  visible,
  workItem,
  catalogs,
  onAssertEdit,
  onClose,
}) => {
  const { t, language } = useTranslation();
  const updateMutation = useUpdateWorkItemMutation(workItem.id);
  const [title, setTitle] = useState(workItem.title || '');
  const [description, setDescription] = useState(workItem.description || '');
  const [acceptanceCriteria, setAcceptanceCriteria] = useState(workItem.acceptanceCriteria || '');
  const [priorityId, setPriorityId] = useState(String(workItem.priorityId));
  const [severityId, setSeverityId] = useState(workItem.severityId ? String(workItem.severityId) : '');
  const [estimatedHours, setEstimatedHours] = useState(
    workItem.estimatedHours != null ? String(workItem.estimatedHours) : ''
  );
  const [dueDate, setDueDate] = useState(workItem.dueDate ? workItem.dueDate.split('T')[0] : '');
  const [tags, setTags] = useState(workItem.tags || '');
  const [isDirty, setIsDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setIsDirty(false);
      return;
    }
    if (isDirty) return;
    setTitle(workItem.title || '');
    setDescription(workItem.description || '');
    setAcceptanceCriteria(workItem.acceptanceCriteria || '');
    setPriorityId(String(workItem.priorityId));
    setSeverityId(workItem.severityId ? String(workItem.severityId) : '');
    setEstimatedHours(workItem.estimatedHours != null ? String(workItem.estimatedHours) : '');
    setDueDate(workItem.dueDate ? workItem.dueDate.split('T')[0] : '');
    setTags(workItem.tags || '');
    setErrorMsg(null);
  }, [isDirty, visible, workItem]);

  const handleSave = async () => {
    if (!title.trim() || updateMutation.isPending) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }
    const parsedHours = estimatedHours.trim() ? Number(estimatedHours.trim()) : null;
    if (parsedHours !== null && (!Number.isFinite(parsedHours) || parsedHours < 0)) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }
    const resolvedDueDate = dueDate.trim()
      ? mergeDatePreservingTime(dueDate, workItem.dueDate)
      : null;
    if (dueDate.trim() && !resolvedDueDate) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }

    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await updateMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        acceptanceCriteria: acceptanceCriteria.trim() || null,
        priorityId: Number(priorityId) || workItem.priorityId,
        severityId: severityId ? Number(severityId) : null,
        estimatedHours: parsedHours,
        dueDate: resolvedDueDate,
        tags: tags.trim() || null,
      });
      setIsDirty(false);
      onClose();
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <BottomSheet visible={visible} title={t('common.edit')} onClose={onClose}>
      <View style={styles.form}>
        <FormError error={errorMsg} />
        <FormTextInput
          testID="workitem-edit-title"
          label={t('tasks.titleLabel')}
          required
          value={title}
          onChangeText={(v) => { setIsDirty(true); setTitle(v); }}
        />
        <FormSelect
          label={t('tasks.priorityLabel')}
          value={priorityId}
          onSelect={(v) => { setIsDirty(true); setPriorityId(v); }}
          options={(catalogs?.priorities ?? [])
            .filter((p) => p.isActive)
            .map((p) => ({ value: String(p.id), label: p.priorityName || p.priorityCode || String(p.id) }))}
        />
        {(catalogs?.severities ?? []).length > 0 ? (
          <FormSelect
            label={t('masters.workSeverity.title')}
            value={severityId}
            onSelect={(v) => { setIsDirty(true); setSeverityId(v); }}
            options={(catalogs?.severities ?? [])
              .filter((s) => s.isActive)
              .map((s) => ({ value: String(s.id), label: s.severityName || s.severityCode || String(s.id) }))}
          />
        ) : null}
        <FormDatePicker
          label={t('tasks.dueDateLabel')}
          value={dueDate}
          onChange={(v) => { setIsDirty(true); setDueDate(v); }}
        />
        <FormTextInput
          label={t('tasks.estimatedHours')}
          value={estimatedHours}
          onChangeText={(v) => { setIsDirty(true); setEstimatedHours(v); }}
          keyboardType="numeric"
        />
        <FormTextArea
          label={t('tasks.descriptionLabel')}
          value={description}
          onChangeText={(v) => { setIsDirty(true); setDescription(v); }}
        />
        <FormTextArea
          label={t('tasks.acceptanceCriteria')}
          value={acceptanceCriteria}
          onChangeText={(v) => { setIsDirty(true); setAcceptanceCriteria(v); }}
        />
        <FormTextInput
          label={t('tasks.tags')}
          value={tags}
          onChangeText={(v) => { setIsDirty(true); setTags(v); }}
        />
        <AppButton
          testID="workitem-edit-save"
          label={t('common.save')}
          loading={updateMutation.isPending}
          onPress={() => void handleSave()}
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  form: { gap: 10 },
});
