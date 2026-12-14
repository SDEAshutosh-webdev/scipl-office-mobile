import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FilterChips, FilterChipOption } from '@/design-system/components/FilterChips';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormTextArea } from '@/design-system/forms/FormTextArea';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useTranslation } from '@/i18n';
import { activeFilterToQueryParam, MasterActiveFilter, zodFormResolver } from '@/contracts/masters';
import { createRoleFormSchema, RoleDto } from '@/contracts/rbac';
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useRolesListQuery,
  useUpdateRoleMutation,
} from '../hooks/useRbac';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface RoleMasterScreenProps {
  onBack: () => void;
  onOpenRolePermissions?: (roleId: number) => void;
}

interface RoleFormValues {
  roleCode: string;
  roleName: string;
  roleTier: string;
  description: string;
  isSystemRole: boolean;
}

const PAGE_SIZE = 20;

export const RoleMasterScreen: React.FC<RoleMasterScreenProps> = ({
  onBack,
  onOpenRolePermissions,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const isSuperAdmin = isAuthorizedSuperAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [systemFilter, setSystemFilter] = useState<'all' | 'system' | 'custom'>('all');
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<RoleDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: RoleDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, systemFilter]);

  const listQuery = useRolesListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    isActive: activeFilterToQueryParam(activeFilter),
    isSystemRole:
      systemFilter === 'system' ? true : systemFilter === 'custom' ? false : undefined,
  });

  const createMutation = useCreateRoleMutation();
  const updateMutation = useUpdateRoleMutation();
  const deleteMutation = useDeleteRoleMutation();

  const schema = useMemo(
    () =>
      createRoleFormSchema({
        codeRequired: t('masters.role.validation.codeRequired'),
        codeMax: t('masters.role.validation.codeMax'),
        nameRequired: t('masters.role.validation.nameRequired'),
        nameMax: t('masters.role.validation.nameMax'),
        descriptionMax: t('masters.role.validation.descriptionMax'),
        tierInvalid: t('masters.role.validation.tierInvalid'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<RoleFormValues>({
    resolver: zodFormResolver(schema) as never,
    defaultValues: {
      roleCode: '',
      roleName: '',
      roleTier: '4',
      description: '',
      isSystemRole: false,
    },
  });

  const openCreate = () => {
    if (!isSuperAdmin) return;
    setEditingItem(null);
    setSubmitError(null);
    reset({
      roleCode: '',
      roleName: '',
      roleTier: '4',
      description: '',
      isSystemRole: false,
    });
    setSheetVisible(true);
  };

  const openEdit = (item: RoleDto) => {
    if (!isSuperAdmin) return;
    setEditingItem(item);
    setSubmitError(null);
    reset({
      roleCode: item.roleCode,
      roleName: item.roleName,
      roleTier: String(item.roleTier),
      description: item.description ?? '',
      isSystemRole: item.isSystemRole,
    });
    setSheetVisible(true);
  };

  const onSubmitForm = handleSubmit(async (values) => {
    if (!isSuperAdmin) return;
    setSubmitError(null);
    const trimmedDesc = values.description.trim();

    try {
      if (editingItem) {
        await updateMutation.mutateAsync({
          id: editingItem.id,
          dto: {
            ...(editingItem.isSystemRole ? {} : { roleCode: values.roleCode.trim().toUpperCase() }),
            roleName: values.roleName.trim(),
            roleTier: Number(values.roleTier),
            description: trimmedDesc.length > 0 ? trimmedDesc : null,
          },
        });
      } else {
        await createMutation.mutateAsync({
          roleCode: values.roleCode.trim().toUpperCase(),
          roleName: values.roleName.trim(),
          roleTier: Number(values.roleTier),
          description: trimmedDesc.length > 0 ? trimmedDesc : null,
          isSystemRole: values.isSystemRole,
        });
      }
      setSheetVisible(false);
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  });

  const handleConfirmLifecycle = async () => {
    if (!lifecycleTarget || !isSuperAdmin) return;
    setLifecycleError(null);
    try {
      if (lifecycleTarget.action === 'delete') {
        await deleteMutation.mutateAsync(lifecycleTarget.item.id);
      } else {
        await updateMutation.mutateAsync({
          id: lifecycleTarget.item.id,
          dto: { isActive: lifecycleTarget.action === 'activate' },
        });
      }
      setLifecycleTarget(null);
    } catch (err) {
      setLifecycleError(getLocalizedErrorMessage(err, language));
    }
  };

  const isMutating = createMutation.isPending || updateMutation.isPending;
  const isLifecyclePending = updateMutation.isPending || deleteMutation.isPending;

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t('masters.role.fields.code'), flex: 1.1 },
    { key: 'name', label: t('masters.role.fields.name'), flex: 1.4 },
    { key: 'tier', label: t('masters.role.fields.tier'), flex: 0.6 },
    { key: 'kind', label: t('masters.role.fields.type'), flex: 0.8 },
    { key: 'status', label: t('masters.common.status'), flex: 0.8 },
    { key: 'actions', label: t('masters.common.actions'), flex: 2.2 },
  ];

  const renderActions = (item: RoleDto) => (
    <View style={styles.actionsRow}>
      {isSuperAdmin && onOpenRolePermissions ? (
        <AppButton
          testID={`role-permissions-${item.id}`}
          label={t('masters.permissions.shortLabel')}
          size="sm"
          variant="primary"
          onPress={() => onOpenRolePermissions(item.id)}
        />
      ) : null}
      {isSuperAdmin ? (
        <>
          <AppButton
            testID={`role-edit-${item.id}`}
            label={t('common.edit')}
            size="sm"
            variant="secondary"
            onPress={() => openEdit(item)}
          />
          <AppButton
            testID={`role-toggle-${item.id}`}
            label={item.isActive ? t('masters.common.deactivate') : t('masters.common.activate')}
            size="sm"
            variant="ghost"
            disabled={item.isSystemRole && item.isActive}
            onPress={() => {
              setLifecycleError(null);
              setLifecycleTarget({
                item,
                action: item.isActive ? 'deactivate' : 'activate',
              });
            }}
          />
          <AppButton
            testID={`role-delete-${item.id}`}
            label={t('common.delete')}
            size="sm"
            variant="danger"
            disabled={item.isSystemRole}
            onPress={() => {
              setLifecycleError(null);
              setLifecycleTarget({ item, action: 'delete' });
            }}
          />
        </>
      ) : null}
    </View>
  );

  const renderMobileItem = (item: RoleDto) => (
    <View
      testID={`role-row-${item.id}`}
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleGroup}>
          <AppText variant="body" weight="700">
            {item.roleName}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {item.roleCode} • {t('masters.role.tierBadge', { tier: item.roleTier })}
          </AppText>
          {item.description ? (
            <AppText variant="caption" tone="muted" numberOfLines={2}>
              {item.description}
            </AppText>
          ) : null}
        </View>
        <View style={styles.badgesCol}>
          <Badge
            label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
            tone={item.isActive ? 'success' : 'default'}
          />
          {item.isSystemRole ? (
            <Badge label={t('masters.role.systemBadge')} tone="info" />
          ) : null}
        </View>
      </View>
      {renderActions(item)}
    </View>
  );

  const renderTableRow = (item: RoleDto) => (
    <View
      testID={`role-row-${item.id}`}
      style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={{ flex: 1.1, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.roleCode}
        </AppText>
      </View>
      <View style={{ flex: 1.4, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.roleName}
        </AppText>
      </View>
      <View style={{ flex: 0.6, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.roleTier}
        </AppText>
      </View>
      <View style={{ flex: 0.8, paddingHorizontal: 8 }}>
        <Badge
          label={item.isSystemRole ? t('masters.role.systemBadge') : t('masters.role.customBadge')}
          tone={item.isSystemRole ? 'info' : 'default'}
        />
      </View>
      <View style={{ flex: 0.8, paddingHorizontal: 8 }}>
        <Badge
          label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
          tone={item.isActive ? 'success' : 'default'}
        />
      </View>
      <View style={{ flex: 2.2, paddingHorizontal: 8 }}>{renderActions(item)}</View>
    </View>
  );

  const systemFilterOptions: FilterChipOption[] = [
    { key: 'all', label: t('masters.filters.all') },
    { key: 'system', label: t('masters.role.systemBadge') },
    { key: 'custom', label: t('masters.role.customBadge') },
  ];

  return (
    <>
      <MasterListShell
        testIDPrefix="role-master"
        title={t('masters.role.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.role.createAction')}
        mutationsDisabled={!isSuperAdmin}
        unavailableBanner={!isSuperAdmin ? t('masters.role.readOnlyAdminNotice') : undefined}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.role.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        extraFilterBar={
          <FilterChips
            options={systemFilterOptions}
            selectedKey={systemFilter}
            onSelect={(k) => setSystemFilter(k as 'all' | 'system' | 'custom')}
          />
        }
        items={listQuery.data?.items ?? []}
        keyExtractor={(item) => String(item.id)}
        renderMobileItem={renderMobileItem}
        renderTableRow={renderTableRow}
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
        emptyTitle={t('masters.role.emptyTitle')}
        emptyDescription={t('masters.role.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={editingItem ? t('masters.role.editTitle') : t('masters.role.createTitle')}
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={isMutating}
        submitError={submitError}
        onSubmit={onSubmitForm}
        onClose={() => setSheetVisible(false)}
      >
        <Controller
          control={control}
          name="roleName"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="role-form-name"
              label={t('masters.role.fields.name')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.role.placeholders.name')}
              required
              error={errors.roleName?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="roleCode"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="role-form-code"
              label={t('masters.role.fields.code')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.role.placeholders.code')}
              autoCapitalize="characters"
              editable={!editingItem?.isSystemRole}
              required
              error={errors.roleCode?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="roleTier"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="role-form-tier"
              label={t('masters.role.fields.tier')}
              value={value}
              onChangeText={onChange}
              keyboardType="numeric"
              required
              error={errors.roleTier?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, value } }) => (
            <FormTextArea
              testID="role-form-description"
              label={t('masters.role.fields.description')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.role.placeholders.description')}
              error={errors.description?.message}
            />
          )}
        />
        {!editingItem ? (
          <Controller
            control={control}
            name="isSystemRole"
            render={({ field: { onChange, value } }) => (
              <FormSwitch
                label={t('masters.role.fields.isSystemRole')}
                description={t('masters.role.fields.isSystemRoleDesc')}
                value={value}
                onValueChange={onChange}
              />
            )}
          />
        ) : null}
      </MasterFormSheet>

      <ConfirmationDialog
        visible={Boolean(lifecycleTarget)}
        title={
          lifecycleTarget?.action === 'delete'
            ? t('masters.role.confirmDeleteTitle')
            : lifecycleTarget?.action === 'deactivate'
              ? t('masters.role.confirmDeactivateTitle')
              : t('masters.role.confirmActivateTitle')
        }
        message={
          lifecycleError
            ? lifecycleError
            : lifecycleTarget?.action === 'delete'
              ? t('masters.role.confirmDeleteMessage', { name: lifecycleTarget.item.roleName })
              : lifecycleTarget?.action === 'deactivate'
                ? t('masters.role.confirmDeactivateMessage', { name: lifecycleTarget.item.roleName })
                : t('masters.role.confirmActivateMessage', {
                    name: lifecycleTarget?.item.roleName ?? '',
                  })
        }
        confirmLabel={
          lifecycleTarget?.action === 'delete'
            ? t('common.delete')
            : lifecycleTarget?.action === 'deactivate'
              ? t('masters.common.deactivate')
              : t('masters.common.activate')
        }
        isDestructive={lifecycleTarget?.action !== 'activate'}
        loading={isLifecyclePending}
        onConfirm={handleConfirmLifecycle}
        onCancel={() => {
          if (!isLifecyclePending) {
            setLifecycleError(null);
            setLifecycleTarget(null);
          }
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  card: { padding: 12, borderWidth: StyleSheet.hairlineWidth, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardTitleGroup: { flex: 1, gap: 2 },
  badgesCol: { alignItems: 'flex-end', gap: 4 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
