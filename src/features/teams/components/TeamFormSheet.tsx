import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Controller, type FieldValues, useForm } from 'react-hook-form';
import { zodFormResolver } from '@/contracts/masters';
import type {
  AssignableUserDto,
  CreateTeamDto,
  TeamDto,
  UpdateTeamDto,
} from '@/contracts/teams';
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
import { useLanguageStore, useTranslation } from '@/i18n';
import { buildTeamSchema, getTeamFormDefaults } from '../hooks/teamProjectFormSchemas';
import { AssignableUserPickerSheet } from './AssignableUserPickerSheet';
import { OrgLookupFields } from './OrgLookupFields';
import { UserSelectorField } from './UserSelectorField';

interface TeamFormValues extends FieldValues {
  teamCode: string;
  teamName: string;
  divisionId: number;
  municipalCorporationId?: number | null;
  departmentId?: number | null;
  managerUserId?: number | null;
  leadUserId: number;
  description?: string;
  status?: 'ACTIVE' | 'ARCHIVED';
}

export interface TeamFormSheetProps {
  visible: boolean;
  initialTeam?: TeamDto | null;
  submitting?: boolean;
  onClose: () => void;
  onSubmitCreate: (dto: CreateTeamDto) => Promise<void>;
  onSubmitUpdate: (id: number, dto: UpdateTeamDto) => Promise<void>;
}

export const TeamFormSheet: React.FC<TeamFormSheetProps> = ({
  visible,
  initialTeam,
  submitting = false,
  onClose,
  onSubmitCreate,
  onSubmitUpdate,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const isEdit = Boolean(initialTeam);

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [discardVisible, setDiscardVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'manager' | 'lead' | null>(null);
  const [managerLabel, setManagerLabel] = useState<string | null>(null);
  const [leadLabel, setLeadLabel] = useState<string | null>(null);

  const schema = useMemo(() => buildTeamSchema(t), [t]);
  const { control, handleSubmit, reset, watch, setValue, formState: { isDirty, errors } } =
    useForm<TeamFormValues>({
      resolver: zodFormResolver(schema),
      defaultValues: getTeamFormDefaults(),
    });

  const selectedDivisionId = watch('divisionId');
  const selectedManagerId = watch('managerUserId');
  const selectedLeadId = watch('leadUserId');

  useEffect(() => {
    if (!visible) return;
    setSubmitError(null);
    setDiscardVisible(false);
    setPickerTarget(null);
    reset(getTeamFormDefaults(initialTeam));
    setManagerLabel(initialTeam?.managerName ?? null);
    setLeadLabel(initialTeam?.leadName || null);
  }, [visible, initialTeam, reset]);

  const statusOptions = useMemo(
    () => [
      { label: t('workspace.common.active'), value: 'ACTIVE' },
      { label: t('workspace.common.archived'), value: 'ARCHIVED' },
    ],
    [t]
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
      setValue('managerUserId', user.userId, { shouldDirty: true, shouldValidate: true });
      setManagerLabel(`${user.fullName} (${user.employeeCode})`);
    } else if (pickerTarget === 'lead') {
      setValue('leadUserId', user.userId, { shouldDirty: true, shouldValidate: true });
      setLeadLabel(`${user.fullName} (${user.employeeCode})`);
    }
    setPickerTarget(null);
  };

  const onFormSubmit = handleSubmit(async (values) => {
    if (submitting) return;
    setSubmitError(null);
    try {
      if (initialTeam) {
        await onSubmitUpdate(initialTeam.id, {
          teamName: values.teamName.trim(),
          managerUserId: values.managerUserId ?? null,
          leadUserId: values.leadUserId,
          description: values.description?.trim() || null,
          status: values.status ?? 'ACTIVE',
        });
      } else {
        await onSubmitCreate({
          teamCode: values.teamCode.trim().toUpperCase(),
          teamName: values.teamName.trim(),
          divisionId: values.divisionId,
          municipalCorporationId: values.municipalCorporationId ?? null,
          departmentId: values.departmentId ?? null,
          managerUserId: values.managerUserId ?? null,
          leadUserId: values.leadUserId,
          description: values.description?.trim() || null,
        });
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
      title={isEdit ? t('workspace.teams.editTitle') : t('workspace.teams.createTitle')}
    >
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.formBody}>
          <FormError error={submitError} />
          {isEdit && initialTeam ? (
            <View
              style={[
                styles.readOnlyBanner,
                { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.md },
              ]}
            >
              <View style={styles.readOnlyRow}>
                <Badge label={initialTeam.teamCode} tone="info" size="sm" />
                <AppText variant="caption" tone="muted">
                  {t('workspace.common.readOnlyAfterCreate')}
                </AppText>
              </View>
              <AppText variant="caption" tone="secondary">
                {t('workspace.teams.fields.division')}: {initialTeam.divisionName}
              </AppText>
            </View>
          ) : (
            <>
              <Controller
                control={control}
                name="teamCode"
                render={({ field: { value, onChange } }) => (
                  <FormTextInput
                    label={t('workspace.teams.fields.code')}
                    required
                    value={value}
                    onChangeText={onChange}
                    autoCapitalize="characters"
                    placeholder="THN_SQUAD_01"
                    error={errors.teamCode?.message}
                  />
                )}
              />
              <OrgLookupFields
                control={control}
                divisionId={selectedDivisionId}
                divisionLabel={t('workspace.teams.fields.division')}
                corpLabel={t('workspace.teams.fields.corporation')}
                departmentLabel={t('workspace.teams.fields.department')}
                divisionError={errors.divisionId?.message}
              />
            </>
          )}
          <Controller
            control={control}
            name="teamName"
            render={({ field: { value, onChange } }) => (
              <FormTextInput
                label={t('workspace.teams.fields.name')}
                required
                value={value}
                onChangeText={onChange}
                error={errors.teamName?.message}
              />
            )}
          />
          <UserSelectorField
            label={t('workspace.teams.fields.lead')}
            valueLabel={leadLabel}
            required
            hasSelection={selectedLeadId > 0}
            errorMessage={errors.leadUserId?.message}
            onPress={() => setPickerTarget('lead')}
          />
          <UserSelectorField
            label={t('workspace.teams.fields.manager')}
            valueLabel={managerLabel}
            hasSelection={Boolean(selectedManagerId)}
            onPress={() => setPickerTarget('manager')}
            onClear={() => {
              setValue('managerUserId', null, { shouldDirty: true });
              setManagerLabel(null);
            }}
          />
          {isEdit ? (
            <Controller
              control={control}
              name="status"
              render={({ field: { value, onChange } }) => (
                <FormSelect
                  label={t('workspace.teams.fields.status')}
                  value={value ?? 'ACTIVE'}
                  options={statusOptions}
                  onSelect={(v) => onChange(v as 'ACTIVE' | 'ARCHIVED')}
                />
              )}
            />
          ) : null}
          <Controller
            control={control}
            name="description"
            render={({ field: { value, onChange } }) => (
              <FormTextArea
                label={t('workspace.teams.fields.description')}
                value={value ?? ''}
                onChangeText={onChange}
                error={errors.description?.message}
              />
            )}
          />
          <FormFooter
            onCancel={handleRequestClose}
            onSubmit={onFormSubmit}
            submitLabel={t('common.save')}
            cancelLabel={t('common.cancel')}
            loading={submitting}
          />
        </View>
      </ScrollView>
      <AssignableUserPickerSheet
        visible={pickerTarget !== null}
        title={pickerTarget === 'lead' ? t('workspace.teams.fields.lead') : t('workspace.teams.fields.manager')}
        divisionId={selectedDivisionId > 0 ? selectedDivisionId : undefined}
        selectedUserId={pickerTarget === 'lead' ? selectedLeadId : selectedManagerId}
        onSelect={handlePickUser}
        onClose={() => setPickerTarget(null)}
      />
      <ConfirmationDialog
        visible={discardVisible}
        title={t('workspace.common.discardTitle')}
        message={t('workspace.common.discardMessage')}
        confirmLabel={t('workspace.common.discardConfirm')}
        cancelLabel={t('workspace.common.keepEditing')}
        isDestructive
        onConfirm={() => {
          setDiscardVisible(false);
          onClose();
        }}
        onCancel={() => setDiscardVisible(false)}
      />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { maxHeight: 540 },
  formBody: { gap: 12, paddingBottom: 16 },
  readOnlyBanner: { padding: 10, borderWidth: 1, gap: 4 },
  readOnlyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
