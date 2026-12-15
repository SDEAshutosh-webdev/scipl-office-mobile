import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Controller, type FieldValues, useForm } from 'react-hook-form';
import { zodFormResolver } from '@/contracts/masters';
import {
  SUPPORTED_PROJECT_METHODOLOGY,
  type CreateWorkProjectDto,
  type UpdateWorkProjectDto,
  type WorkProjectDto,
} from '@/contracts/projects';
import type { AssignableUserDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import {
  FormError,
  FormFooter,
  FormSelect,
  FormTextArea,
  FormTextInput,
} from '@/design-system/forms';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AssignableUserPickerSheet } from '@/features/teams/components/AssignableUserPickerSheet';
import { OrgLookupFields } from '@/features/teams/components/OrgLookupFields';
import { UserSelectorField } from '@/features/teams/components/UserSelectorField';
import { buildProjectSchema, getProjectFormDefaults } from '@/features/teams/hooks/teamProjectFormSchemas';
import { useLanguageStore, useTranslation } from '@/i18n';
import { useProjectWorkStatusesQuery } from '../hooks/useProjects';

interface ProjectFormValues extends FieldValues {
  projectKey: string;
  projectName: string;
  description?: string;
  divisionId: number;
  municipalCorporationId?: number | null;
  departmentId?: number | null;
  projectManagerUserId?: number | null;
  leadCoordinatorUserId?: number | null;
  methodology: typeof SUPPORTED_PROJECT_METHODOLOGY;
  startDate?: string;
  targetEndDate?: string;
  actualEndDate?: string;
  statusId?: number | null;
}

export interface ProjectFormSheetProps {
  visible: boolean;
  initialProject?: WorkProjectDto | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmitCreate: (dto: CreateWorkProjectDto) => Promise<void>;
  onSubmitUpdate: (id: number, dto: UpdateWorkProjectDto) => Promise<void>;
}

export const ProjectFormSheet: React.FC<ProjectFormSheetProps> = ({
  visible,
  initialProject,
  submitting = false,
  onClose,
  onSubmitCreate,
  onSubmitUpdate,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const isEdit = Boolean(initialProject);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discardVisible, setDiscardVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'manager' | 'coordinator' | null>(null);
  const [managerLabel, setManagerLabel] = useState<string | null>(null);
  const [coordinatorLabel, setCoordinatorLabel] = useState<string | null>(null);

  const schema = useMemo(() => buildProjectSchema(t), [t]);
  const { control, handleSubmit, reset, watch, setValue, formState: { isDirty, errors } } =
    useForm<ProjectFormValues>({
      resolver: zodFormResolver(schema),
      defaultValues: getProjectFormDefaults(),
    });

  const selectedDivisionId = watch('divisionId');
  const selectedManagerId = watch('projectManagerUserId');
  const selectedCoordinatorId = watch('leadCoordinatorUserId');
  const statusesQuery = useProjectWorkStatusesQuery(visible);

  useEffect(() => {
    if (!visible) return;
    setSubmitError(null);
    setDiscardVisible(false);
    setPickerTarget(null);
    reset(getProjectFormDefaults(initialProject));
    setManagerLabel(initialProject?.projectManagerName ?? null);
    setCoordinatorLabel(initialProject?.leadCoordinatorName ?? null);
  }, [visible, initialProject, reset]);

  const statusOptions = useMemo(
    () => [
      { label: t('workspace.common.optional'), value: '' },
      ...(statusesQuery.data ?? []).map((s) => ({ label: s.statusName, value: String(s.id) })),
    ],
    [statusesQuery.data, t]
  );

  const handleRequestClose = () => {
    if (submitting) return;
    if (isDirty) {
      setDiscardVisible(true);
      return;
    }
    onClose();
  };

  const handlePickUser = (user: AssignableUserDto) => {
    if (pickerTarget === 'manager') {
      setValue('projectManagerUserId', user.userId, { shouldDirty: true });
      setManagerLabel(`${user.fullName} (${user.employeeCode})`);
    } else if (pickerTarget === 'coordinator') {
      setValue('leadCoordinatorUserId', user.userId, { shouldDirty: true });
      setCoordinatorLabel(`${user.fullName} (${user.employeeCode})`);
    }
    setPickerTarget(null);
  };

  const onFormSubmit = handleSubmit(async (values) => {
    if (submitting) return;
    setSubmitError(null);
    try {
      const common = {
        projectName: values.projectName.trim(),
        description: values.description?.trim() || null,
        divisionId: values.divisionId,
        municipalCorporationId: values.municipalCorporationId ?? null,
        departmentId: values.departmentId ?? null,
        projectManagerUserId: values.projectManagerUserId ?? null,
        leadCoordinatorUserId: values.leadCoordinatorUserId ?? null,
        methodology: SUPPORTED_PROJECT_METHODOLOGY,
        startDate: values.startDate?.trim() || null,
        targetEndDate: values.targetEndDate?.trim() || null,
        statusId: values.statusId ?? null,
      };
      if (initialProject) {
        await onSubmitUpdate(initialProject.id, { ...common, actualEndDate: values.actualEndDate?.trim() || null });
      } else {
        await onSubmitCreate({ ...common, projectKey: values.projectKey.trim().toUpperCase() });
      }
      onClose();
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  });

  return (
    <BottomSheet
      visible={visible}
      onClose={handleRequestClose}
      title={isEdit ? t('workspace.projects.editTitle') : t('workspace.projects.createTitle')}
    >
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.formBody}>
          <FormError error={submitError} />
          {isEdit && initialProject ? (
            <View style={[styles.readOnlyBanner, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.md }]}>
              <Badge label={initialProject.projectKey} tone="info" size="sm" />
              <AppText variant="caption" tone="muted">{t('workspace.common.readOnlyAfterCreate')}</AppText>
            </View>
          ) : (
            <Controller
              control={control}
              name="projectKey"
              render={({ field: { value, onChange } }) => (
                <FormTextInput label={t('workspace.projects.fields.key')} required value={value} onChangeText={onChange} autoCapitalize="characters" placeholder="THN-CAD" error={errors.projectKey?.message} />
              )}
            />
          )}
          <Controller
            control={control}
            name="projectName"
            render={({ field: { value, onChange } }) => (
              <FormTextInput label={t('workspace.projects.fields.name')} required value={value} onChangeText={onChange} error={errors.projectName?.message} />
            )}
          />
          <OrgLookupFields
            control={control}
            divisionId={selectedDivisionId}
            divisionLabel={t('workspace.projects.fields.division')}
            corpLabel={t('workspace.projects.fields.corporation')}
            departmentLabel={t('workspace.projects.fields.department')}
            divisionError={errors.divisionId?.message}
            initialDivisionLabel={initialProject?.divisionName ?? null}
            initialCorpLabel={initialProject?.municipalCorporationName ?? null}
            initialDepartmentLabel={initialProject?.departmentName ?? null}
          />
          <UserSelectorField label={t('workspace.projects.fields.manager')} valueLabel={managerLabel} hasSelection={Boolean(selectedManagerId)} onPress={() => setPickerTarget('manager')} onClear={() => { setValue('projectManagerUserId', null, { shouldDirty: true }); setManagerLabel(null); }} />
          <UserSelectorField label={t('workspace.projects.fields.coordinator')} valueLabel={coordinatorLabel} hasSelection={Boolean(selectedCoordinatorId)} onPress={() => setPickerTarget('coordinator')} onClear={() => { setValue('leadCoordinatorUserId', null, { shouldDirty: true }); setCoordinatorLabel(null); }} />
          <View style={[styles.methodologyBox, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.md }]}>
            <AppText variant="label" weight="600">{t('workspace.projects.fields.methodology')}: {t('workspace.projects.methodologyTaskMgmt')}</AppText>
            <AppText variant="caption" tone="muted">{t('workspace.projects.methodologyHint')}</AppText>
          </View>
          <Controller control={control} name="statusId" render={({ field: { value, onChange } }) => (
            <FormSelect label={t('workspace.projects.fields.status')} value={value ? String(value) : ''} options={statusOptions} onSelect={(v) => onChange(v ? Number(v) : null)} />
          )} />
          <Controller control={control} name="startDate" render={({ field: { value, onChange } }) => (
            <FormTextInput label={t('workspace.projects.fields.startDate')} value={value ?? ''} onChangeText={onChange} placeholder="2026-12-15" error={errors.startDate?.message} />
          )} />
          <Controller control={control} name="targetEndDate" render={({ field: { value, onChange } }) => (
            <FormTextInput label={t('workspace.projects.fields.targetEndDate')} value={value ?? ''} onChangeText={onChange} placeholder="2027-03-31" error={errors.targetEndDate?.message} />
          )} />
          {isEdit ? (
            <Controller control={control} name="actualEndDate" render={({ field: { value, onChange } }) => (
              <FormTextInput label={t('workspace.projects.fields.actualEndDate')} value={value ?? ''} onChangeText={onChange} placeholder="2027-03-31" error={errors.actualEndDate?.message} />
            )} />
          ) : null}
          <Controller control={control} name="description" render={({ field: { value, onChange } }) => (
            <FormTextArea label={t('workspace.projects.fields.description')} value={value ?? ''} onChangeText={onChange} error={errors.description?.message} />
          )} />
          <FormFooter onCancel={handleRequestClose} onSubmit={onFormSubmit} submitLabel={t('common.save')} cancelLabel={t('common.cancel')} loading={submitting} />
        </View>
      </ScrollView>
      <AssignableUserPickerSheet visible={pickerTarget !== null} title={pickerTarget === 'manager' ? t('workspace.projects.fields.manager') : t('workspace.projects.fields.coordinator')} divisionId={selectedDivisionId > 0 ? selectedDivisionId : undefined} selectedUserId={pickerTarget === 'manager' ? selectedManagerId : selectedCoordinatorId} onSelect={handlePickUser} onClose={() => setPickerTarget(null)} />
      <ConfirmationDialog visible={discardVisible} title={t('workspace.common.discardTitle')} message={t('workspace.common.discardMessage')} confirmLabel={t('workspace.common.discardConfirm')} cancelLabel={t('workspace.common.keepEditing')} isDestructive onConfirm={() => { setDiscardVisible(false); onClose(); }} onCancel={() => setDiscardVisible(false)} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { maxHeight: 540 },
  formBody: { gap: 12, paddingBottom: 16 },
  readOnlyBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderWidth: 1 },
  methodologyBox: { padding: 10, borderWidth: 1, gap: 2 },
});
