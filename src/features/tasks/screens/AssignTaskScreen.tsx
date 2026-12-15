import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { FormDatePicker } from '@/design-system/forms/FormDatePicker';
import { FormError } from '@/design-system/forms/FormError';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormLayout } from '@/design-system/layouts/FormLayout';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import type { WorkProjectDto } from '@/contracts/projects';
import type { AssignableUserDto, TeamDto } from '@/contracts/teams';
import { createWorkItemSchema } from '@/contracts/workItems';
import { AssignableUserPickerSheet } from '@/features/teams/components/AssignableUserPickerSheet';
import { useTranslation } from '@/i18n';
import { ProjectPickerSheet, TeamPickerSheet } from '../components/WorkItemLookupSheets';
import { useTaskRbacGuard } from '../hooks/useTaskRbacGuard';
import { useCreateWorkItemMutation, useWorkItemCatalogsQuery } from '../hooks/useWorkItems';
import { workItemsRepository } from '../repositories/workItems.repository';

export interface AssignTaskScreenProps {
  initialRecipientId?: string;
  initialDivisionId?: string;
  initialTeamId?: string;
  initialProjectId?: string;
  initialParentWorkItemId?: number;
  onBack: () => void;
  onSuccess: (taskId: string) => void;
  onSwitchToBulk?: () => void;
  onSwitchToRecurring?: () => void;
}

export const AssignTaskScreen: React.FC<AssignTaskScreenProps> = ({
  initialRecipientId,
  initialTeamId,
  initialProjectId,
  initialParentWorkItemId,
  onBack,
  onSuccess,
}) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();
  const qc = useQueryClient();
  const organisationId = useSessionStore((s) => s.organisationId);
  const createMutation = useCreateWorkItemMutation();
  const submittingRef = useRef(false);

  const { data: catalogs } = useWorkItemCatalogsQuery();
  const activeItemTypes = useMemo(() => (catalogs?.itemTypes ?? []).filter((x) => x.isActive), [catalogs?.itemTypes]);
  const activePriorities = useMemo(() => (catalogs?.priorities ?? []).filter((x) => x.isActive), [catalogs?.priorities]);
  const activeSeverities = useMemo(() => (catalogs?.severities ?? []).filter((x) => x.isActive), [catalogs?.severities]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [acceptanceCriteria, setAcceptanceCriteria] = useState('');
  const [selectedProject, setSelectedProject] = useState<WorkProjectDto | null>(
    initialProjectId && Number(initialProjectId) > 0
      ? ({ id: Number(initialProjectId), projectKey: `#${initialProjectId}`, projectName: '' } as WorkProjectDto)
      : null
  );
  const [selectedTeam, setSelectedTeam] = useState<TeamDto | null>(
    initialTeamId && Number(initialTeamId) > 0
      ? ({ id: Number(initialTeamId), teamName: `#${initialTeamId}` } as TeamDto)
      : null
  );
  const { assertActionAllowed } = useTaskRbacGuard('BACKLOG', selectedTeam?.id);

  const [itemTypeId, setItemTypeId] = useState<string>('');
  const [priorityId, setPriorityId] = useState<string>('');
  const [severityId, setSeverityId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [tags, setTags] = useState('');
  const [leadUser, setLeadUser] = useState<AssignableUserDto | null>(null);
  const [assigneeUser, setAssigneeUser] = useState<AssignableUserDto | null>(
    initialRecipientId && Number(initialRecipientId) > 0
      ? ({ userId: Number(initialRecipientId), employeeCode: '', fullName: `#${initialRecipientId}` } as AssignableUserDto)
      : null
  );
  const [pickerTarget, setPickerTarget] = useState<'lead' | 'assignee' | 'project' | 'team' | null>(null);
  const [checklistDraft, setChecklistDraft] = useState('');
  const [checklists, setChecklists] = useState<Array<{ title: string; displayOrder: number }>>([]);
  const [nextOrder, setNextOrder] = useState(1);
  const [createdWorkItemId, setCreatedWorkItemId] = useState<number | null>(null);
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTaskLocked = createdWorkItemId !== null;

  const saveRemainingChecklists = async (
    targetId: number,
    items: Array<{ title: string; displayOrder: number }>
  ) => {
    setChecklistBusy(true);
    let remaining = [...items];
    try {
      for (const item of items) {
        assertActionAllowed('canCreate');
        await workItemsRepository.createChecklist(targetId, {
          title: item.title,
          displayOrder: item.displayOrder,
        });
        remaining = remaining.slice(1);
        setChecklists(remaining);
      }
      qc.invalidateQueries({ queryKey: [...queryKeys.tasks(organisationId), 'workitem', targetId] });
      qc.invalidateQueries({ queryKey: queryKeys.tasks(organisationId) });
      onSuccess(String(targetId));
    } catch (err) {
      qc.invalidateQueries({ queryKey: [...queryKeys.tasks(organisationId), 'workitem', targetId] });
      setErrorMsg(`${t('tasks.partialCreateChecklistFailed')} (${getLocalizedErrorMessage(err, language)})`);
    } finally {
      setChecklistBusy(false);
    }
  };

  const handleSubmit = async () => {
    if (submittingRef.current || createMutation.isPending || checklistBusy) return;
    setErrorMsg(null);
    try {
      assertActionAllowed('canCreate');
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
      return;
    }

    if (createdWorkItemId !== null) {
      submittingRef.current = true;
      try {
        await saveRemainingChecklists(createdWorkItemId, checklists);
      } finally {
        submittingRef.current = false;
      }
      return;
    }

    const parsedHours = estimatedHours.trim() ? Number(estimatedHours.trim()) : null;
    if (parsedHours !== null && (!Number.isFinite(parsedHours) || parsedHours < 0)) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }

    let parsedDueDate: string | null = null;
    if (dueDate.trim()) {
      const d = new Date(dueDate.trim());
      if (Number.isNaN(d.getTime())) {
        setErrorMsg(t('errors.validationFailed'));
        return;
      }
      parsedDueDate = d.toISOString();
    }

    const parsed = createWorkItemSchema.safeParse({
      projectId: selectedProject?.id ?? 0,
      parentWorkItemId: initialParentWorkItemId ?? null,
      itemTypeId: Number(itemTypeId),
      title,
      description: description.trim() || null,
      acceptanceCriteria: acceptanceCriteria.trim() || null,
      priorityId: Number(priorityId),
      severityId: severityId ? Number(severityId) : null,
      estimatedHours: parsedHours,
      teamId: selectedTeam?.id ?? null,
      leadUserId: leadUser?.userId ?? null,
      assigneeUserId: assigneeUser?.userId ?? null,
      dueDate: parsedDueDate,
      tags: tags.trim() || null,
    });

    if (!parsed.success) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }

    submittingRef.current = true;
    try {
      const created = await createMutation.mutateAsync({ dto: parsed.data });
      setCreatedWorkItemId(created.id);
      if (checklists.length > 0) {
        await saveRemainingChecklists(created.id, checklists);
      } else {
        onSuccess(String(created.id));
      }
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <FormLayout
      header={
        <View style={styles.header}>
          <Pressable onPress={onBack} style={styles.backBtn} hitSlop={8}>
            <AppIcon name="ArrowLeft" size={20} color={theme.text} />
          </Pressable>
          <AppText variant="h2" weight="600">
            {initialParentWorkItemId ? t('tasks.addSubtask') : t('tasks.assignTask')}
          </AppText>
        </View>
      }
      footer={
        <FormFooter
          submitLabel={createdWorkItemId ? t('tasks.retryChecklist') : t('common.submit')}
          onSubmit={() => void handleSubmit()}
          loading={createMutation.isPending || checklistBusy}
          cancelLabel={createdWorkItemId ? t('tasks.openCreatedTask') : t('common.cancel')}
          onCancel={createdWorkItemId ? () => onSuccess(String(createdWorkItemId)) : onBack}
        />
      }
    >
      <FormError error={errorMsg} />

      <FormTextInput
        label={t('tasks.titleLabel')}
        required
        editable={!isTaskLocked}
        value={title}
        onChangeText={setTitle}
        placeholder={t('tasks.titlePlaceholder')}
      />

      <AppButton
        testID="assign-pick-project-btn"
        disabled={isTaskLocked}
        label={`${t('nav.projects')} *: ${
          selectedProject
            ? `${selectedProject.projectKey}${selectedProject.projectName ? ` · ${selectedProject.projectName}` : ''}`
            : t('common.select')
        }`}
        variant="secondary"
        onPress={() => setPickerTarget('project')}
      />

      <FormSelect
        label={t('masters.workItemType.title')}
        required
        value={itemTypeId}
        onSelect={setItemTypeId}
        options={activeItemTypes.map((it) => ({ value: String(it.id), label: it.typeName || it.typeCode || String(it.id) }))}
      />

      <FormSelect
        label={t('tasks.priorityLabel')}
        required
        value={priorityId}
        onSelect={setPriorityId}
        options={activePriorities.map((p) => ({ value: String(p.id), label: p.priorityName || p.priorityCode || String(p.id) }))}
      />

      {activeSeverities.length > 0 ? (
        <FormSelect
          label={t('masters.workSeverity.title')}
          value={severityId}
          onSelect={setSeverityId}
          options={activeSeverities.map((s) => ({ value: String(s.id), label: s.severityName || s.severityCode || String(s.id) }))}
        />
      ) : null}

      <AppButton
        testID="assign-pick-team-btn"
        label={`${t('nav.teams')}: ${selectedTeam ? selectedTeam.teamName : t('common.select')}`}
        variant="secondary"
        onPress={() => setPickerTarget('team')}
      />

      <View style={styles.pickerRow}>
        <AppButton
          label={`${t('tasks.assignee')}: ${assigneeUser?.fullName || t('common.select')}`}
          variant="secondary"
          size="sm"
          onPress={() => setPickerTarget('assignee')}
          style={styles.flexOne}
        />
        <AppButton
          label={`${t('tasks.lead')}: ${leadUser?.fullName || t('common.select')}`}
          variant="secondary"
          size="sm"
          onPress={() => setPickerTarget('lead')}
          style={styles.flexOne}
        />
      </View>

      <FormDatePicker label={t('tasks.dueDateLabel')} value={dueDate} onChange={setDueDate} />

      <FormTextInput
        label={t('tasks.estimatedHours')}
        value={estimatedHours}
        onChangeText={setEstimatedHours}
        keyboardType="numeric"
        placeholder="0"
      />

      <FormTextArea label={t('tasks.descriptionLabel')} value={description} onChangeText={setDescription} />
      <FormTextArea label={t('tasks.acceptanceCriteria')} value={acceptanceCriteria} onChangeText={setAcceptanceCriteria} />
      <FormTextInput label={t('tasks.tags')} value={tags} onChangeText={setTags} />

      <View style={styles.checklistBox}>
        <AppText variant="captionMedium" weight="500">{t('tasks.checklist')}</AppText>
        <View style={styles.pickerRow}>
          <View style={styles.flexOne}>
            <FormTextInput label="" value={checklistDraft} onChangeText={setChecklistDraft} placeholder={t('tasks.checklistPlaceholder')} />
          </View>
          <AppButton
            label={t('common.add')}
            size="sm"
            variant="secondary"
            onPress={() => {
              const trimmed = checklistDraft.trim();
              if (!trimmed) return;
              setChecklists((prev) => [...prev, { title: trimmed, displayOrder: nextOrder }]);
              setNextOrder((n) => n + 1);
              setChecklistDraft('');
            }}
          />
        </View>
        {checklists.map((item, idx) => (
          <View key={`${item.displayOrder}-${item.title}`} style={[styles.checkRow, { borderColor: theme.border }]}>
            <AppText variant="body" style={styles.flexOne}>{item.displayOrder}. {item.title}</AppText>
            <Pressable onPress={() => setChecklists((prev) => prev.filter((_, i) => i !== idx))}>
              <AppIcon name="X" size={16} color={theme.textMuted} />
            </Pressable>
          </View>
        ))}
      </View>

      <ProjectPickerSheet
        visible={pickerTarget === 'project'}
        selectedId={selectedProject?.id}
        onSelect={(p) => setSelectedProject(p)}
        onClose={() => setPickerTarget(null)}
      />

      <TeamPickerSheet
        visible={pickerTarget === 'team'}
        selectedId={selectedTeam?.id}
        onSelect={(tm) => setSelectedTeam(tm)}
        onClose={() => setPickerTarget(null)}
      />

      <AssignableUserPickerSheet
        visible={pickerTarget === 'lead' || pickerTarget === 'assignee'}
        title={pickerTarget === 'lead' ? t('tasks.lead') : t('tasks.assignee')}
        selectedUserId={pickerTarget === 'lead' ? leadUser?.userId : assigneeUser?.userId}
        onSelect={(user) => {
          if (pickerTarget === 'lead') setLeadUser(user);
          else if (pickerTarget === 'assignee') setAssigneeUser(user);
          setPickerTarget(null);
        }}
        onClose={() => setPickerTarget(null)}
      />
    </FormLayout>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  backBtn: { padding: 6 },
  pickerRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  flexOne: { flex: 1 },
  checklistBox: { gap: 8, marginTop: 4 },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 8,
  },
});
