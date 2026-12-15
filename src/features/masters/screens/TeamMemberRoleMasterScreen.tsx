import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, FieldValues, useForm } from 'react-hook-form';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import { activeFilterToQueryParam, MasterActiveFilter, zodFormResolver } from '@/contracts/masters';
import { createTeamMemberRoleFormSchema, TeamMemberRoleDto } from '@/contracts/teamRbac';
import {
  useCreateTeamMemberRoleMutation,
  useDeleteTeamMemberRoleMutation,
  useTeamMemberRolesListQuery,
  useUpdateTeamMemberRoleMutation,
} from '../hooks/useTeamRbac';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface TeamMemberRoleMasterScreenProps {
  onBack: () => void;
  onOpenRolePermissions?: (roleId: number) => void;
}

interface TeamRoleFormValues extends FieldValues {
  roleCode: string;
  roleName: string;
  description: string;
  colorHex: string;
  displayOrder: string;
}

const PAGE_SIZE = 20;

export const TeamMemberRoleMasterScreen: React.FC<TeamMemberRoleMasterScreenProps> = ({
  onBack,
  onOpenRolePermissions,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<TeamMemberRoleDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: TeamMemberRoleDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter]);

  const listQuery = useTeamMemberRolesListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    isActive: activeFilterToQueryParam(activeFilter),
  });

  const createMutation = useCreateTeamMemberRoleMutation();
  const updateMutation = useUpdateTeamMemberRoleMutation();
  const deleteMutation = useDeleteTeamMemberRoleMutation();

  const schema = useMemo(
    () =>
      createTeamMemberRoleFormSchema({
        codeRequired: t('masters.teamRole.validation.codeRequired'),
        codeMax: t('masters.teamRole.validation.codeMax'),
        nameRequired: t('masters.teamRole.validation.nameRequired'),
        nameMax: t('masters.teamRole.validation.nameMax'),
        descriptionMax: t('masters.teamRole.validation.descriptionMax'),
        colorInvalid: t('masters.teamRole.validation.colorInvalid'),
        displayOrderInvalid: t('masters.teamRole.validation.displayOrderInvalid'),
      }),
    [t]
  );

  const { control, handleSubmit, reset, formState: { errors, isDirty } } = useForm<TeamRoleFormValues>({
    resolver: zodFormResolver(schema),
    defaultValues: { roleCode: '', roleName: '', description: '', colorHex: '#3B82F6', displayOrder: '1' },
  });

  const openCreate = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({ roleCode: '', roleName: '', description: '', colorHex: '#3B82F6', displayOrder: '1' });
    setSheetVisible(true);
  };

  const openEdit = (item: TeamMemberRoleDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      roleCode: item.roleCode,
      roleName: item.roleName,
      description: item.description ?? '',
      colorHex: item.colorHex || '#3B82F6',
      displayOrder: String(item.displayOrder ?? 1),
    });
    setSheetVisible(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      const payload = {
        roleCode: values.roleCode.trim().toUpperCase(),
        roleName: values.roleName.trim(),
        description: values.description.trim() || undefined,
        colorHex: values.colorHex.trim() || '#3B82F6',
        displayOrder: Number(values.displayOrder.trim()),
      };
      if (editingItem) {
        await updateMutation.mutateAsync({ id: editingItem.id, dto: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      setSheetVisible(false);
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err));
    }
  });

  const isLifecyclePending =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  const handleLifecycleConfirm = async () => {
    if (!lifecycleTarget || isLifecyclePending) return;
    try {
      const { item, action } = lifecycleTarget;
      if (action === 'delete') {
        await deleteMutation.mutateAsync(item.id);
      } else {
        await updateMutation.mutateAsync({ id: item.id, dto: { isActive: action === 'activate' } });
      }
      setLifecycleTarget(null);
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err));
      setLifecycleTarget(null);
    }
  };

  const renderActions = (item: TeamMemberRoleDto) => (
    <View style={styles.actionsRow}>
      {onOpenRolePermissions && item.isActive ? (
        <AppButton testID={`team-role-perm-${item.id}`} size="sm" variant="primary" label={t('masters.teamRole.permissionsAction')} onPress={() => onOpenRolePermissions(item.id)} />
      ) : null}
      <AppButton size="sm" variant="secondary" label={t('masters.common.edit')} onPress={() => openEdit(item)} />
      <AppButton
        size="sm"
        variant="ghost"
        label={item.isActive ? t('masters.common.deactivate') : t('masters.common.activate')}
        onPress={() => setLifecycleTarget({ item, action: item.isActive ? 'deactivate' : 'activate' })}
      />
      <AppButton size="sm" variant="ghost" label={t('masters.common.delete')} onPress={() => setLifecycleTarget({ item, action: 'delete' })} />
    </View>
  );

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t('masters.teamRole.fields.code'), flex: 1 },
    { key: 'name', label: t('masters.teamRole.fields.name'), flex: 1.3 },
    { key: 'order', label: t('masters.teamRole.fields.displayOrder'), flex: 0.6 },
    { key: 'status', label: t('masters.common.status'), flex: 0.7 },
    { key: 'actions', label: t('masters.common.actions'), flex: 2.2 },
  ];

  return (
    <>
      <MasterListShell
        testIDPrefix="team-role-master"
        title={t('masters.teamRole.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.teamRole.createAction')}
        unavailableBanner={submitError ?? undefined}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.teamRole.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        items={listQuery.data?.items ?? []}
        keyExtractor={(item) => String(item.id)}
        tableColumns={tableColumns}
        totalCount={listQuery.data?.totalCount}
        pageNumber={listQuery.data?.pageNumber ?? pageNumber}
        totalPages={listQuery.data?.totalPages ?? 1}
        hasPreviousPage={listQuery.data?.hasPreviousPage ?? false}
        hasNextPage={listQuery.data?.hasNextPage ?? false}
        onPageChange={setPageNumber}
        isLoading={listQuery.isLoading}
        isRefreshing={listQuery.isFetching && !listQuery.isLoading}
        onRefresh={() => void listQuery.refetch()}
        error={listQuery.error}
        emptyTitle={t('masters.teamRole.emptyTitle')}
        emptyDescription={t('masters.teamRole.emptyDesc')}
        renderMobileItem={(item) => (
          <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleWrap}>
                <View style={styles.codeCell}>
                  <View style={[styles.swatch, { backgroundColor: item.colorHex || theme.accent }]} />
                  <AppText variant="body" weight="700">{item.roleName}</AppText>
                </View>
                <AppText variant="caption" tone="muted">{item.roleCode} · #{item.displayOrder}</AppText>
              </View>
              <Badge label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')} tone={item.isActive ? 'success' : 'default'} />
            </View>
            {item.description ? <AppText variant="caption" tone="secondary">{item.description}</AppText> : null}
            {renderActions(item)}
          </View>
        )}
        renderTableRow={(item) => (
          <View style={[styles.tableRow, { borderBottomColor: theme.border }]}>
            <View style={[styles.codeCell, { flex: 1, paddingHorizontal: 8 }]}>
              <View style={[styles.swatch, { backgroundColor: item.colorHex || theme.accent }]} />
              <AppText variant="caption" weight="700">{item.roleCode}</AppText>
            </View>
            <View style={{ flex: 1.3, paddingHorizontal: 8 }}>
              <AppText variant="body" weight="600">{item.roleName}</AppText>
            </View>
            <View style={{ flex: 0.6, paddingHorizontal: 8 }}>
              <AppText variant="caption" tone="muted">{item.displayOrder}</AppText>
            </View>
            <View style={{ flex: 0.7, paddingHorizontal: 8 }}>
              <Badge label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')} tone={item.isActive ? 'success' : 'default'} />
            </View>
            <View style={{ flex: 2.2, paddingHorizontal: 8 }}>{renderActions(item)}</View>
          </View>
        )}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={editingItem ? t('masters.teamRole.editTitle') : t('masters.teamRole.createTitle')}
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        submitError={submitError}
        onClose={() => setSheetVisible(false)}
        onSubmit={onSubmit}
      >
        <Controller control={control} name="roleCode" render={({ field: { onChange, value } }) => (
          <FormTextInput label={t('masters.teamRole.fields.code')} value={value} onChangeText={(v) => onChange(v.toUpperCase())} error={errors.roleCode?.message} required autoCapitalize="characters" />
        )} />
        <Controller control={control} name="roleName" render={({ field: { onChange, value } }) => (
          <FormTextInput label={t('masters.teamRole.fields.name')} value={value} onChangeText={onChange} error={errors.roleName?.message} required />
        )} />
        <Controller control={control} name="colorHex" render={({ field: { onChange, value } }) => (
          <FormTextInput label={t('masters.teamRole.fields.colorHex')} value={value} onChangeText={onChange} error={errors.colorHex?.message} placeholder="#3B82F6" autoCapitalize="characters" required />
        )} />
        <Controller control={control} name="displayOrder" render={({ field: { onChange, value } }) => (
          <FormTextInput label={t('masters.teamRole.fields.displayOrder')} value={value} onChangeText={onChange} error={errors.displayOrder?.message} keyboardType="number-pad" required />
        )} />
        <Controller control={control} name="description" render={({ field: { onChange, value } }) => (
          <FormTextArea label={t('masters.teamRole.fields.description')} value={value} onChangeText={onChange} error={errors.description?.message} maxLength={300} />
        )} />
      </MasterFormSheet>

      <ConfirmationDialog
        visible={Boolean(lifecycleTarget)}
        title={lifecycleTarget?.action === 'delete' ? t('masters.common.deleteConfirmTitle') : lifecycleTarget?.action === 'activate' ? t('masters.common.activateConfirmTitle') : t('masters.common.deactivateConfirmTitle')}
        message={lifecycleTarget ? t(lifecycleTarget.action === 'delete' ? 'masters.common.deleteConfirmMessage' : lifecycleTarget.action === 'activate' ? 'masters.common.activateConfirmMessage' : 'masters.common.deactivateConfirmMessage', { name: lifecycleTarget.item.roleName }) : ''}
        confirmLabel={t('common.confirm')}
        isDestructive={lifecycleTarget?.action !== 'activate'}
        onCancel={() => setLifecycleTarget(null)}
        onConfirm={() => void handleLifecycleConfirm()}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 12, gap: 8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitleWrap: { flex: 1, gap: 2 },
  codeCell: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
});
