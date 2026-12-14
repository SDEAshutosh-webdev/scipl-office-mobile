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
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import {
  activeFilterToQueryParam,
  createDepartmentFormSchema,
  DepartmentDto,
  MasterActiveFilter,
  zodFormResolver,
} from '@/contracts/masters';
import {
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentsListQuery,
  useUpdateDepartmentMutation,
} from '../hooks/useMasters';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface DepartmentMasterScreenProps {
  onBack: () => void;
}

interface DepartmentFormValues {
  code: string;
  name: string;
  description: string;
  standardStaffRatio: string;
  displayOrder: string;
}

const PAGE_SIZE = 20;

export const DepartmentMasterScreen: React.FC<DepartmentMasterScreenProps> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<DepartmentDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: DepartmentDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, sortBy, sortDescending]);

  const listQuery = useDepartmentsListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    sortBy,
    sortDescending,
    isActive: activeFilterToQueryParam(activeFilter),
  });

  const createMutation = useCreateDepartmentMutation();
  const updateMutation = useUpdateDepartmentMutation();
  const deleteMutation = useDeleteDepartmentMutation();

  const schema = useMemo(
    () =>
      createDepartmentFormSchema({
        codeRequired: t('masters.department.validation.codeRequired'),
        codeMax: t('masters.department.validation.codeMax'),
        nameRequired: t('masters.department.validation.nameRequired'),
        nameMax: t('masters.department.validation.nameMax'),
        descriptionMax: t('masters.department.validation.descriptionMax'),
        ratioInvalid: t('masters.department.validation.ratioInvalid'),
        orderInvalid: t('masters.common.validation.orderInvalid'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<DepartmentFormValues>({
    resolver: zodFormResolver(schema) as never,
    defaultValues: {
      code: '',
      name: '',
      description: '',
      standardStaffRatio: '0.20',
      displayOrder: '0',
    },
  });

  const openCreate = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      code: '',
      name: '',
      description: '',
      standardStaffRatio: '0.20',
      displayOrder: '0',
    });
    setSheetVisible(true);
  };

  const openEdit = (item: DepartmentDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      code: item.code,
      name: item.name,
      description: item.description ?? '',
      standardStaffRatio: String(item.standardStaffRatio ?? 0.2),
      displayOrder: String(item.displayOrder ?? 0),
    });
    setSheetVisible(true);
  };

  const onSubmitForm = handleSubmit(async (values) => {
    setSubmitError(null);
    const trimmedDescription = values.description.trim();
    const payload = {
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      description: trimmedDescription.length > 0 ? trimmedDescription : null,
      standardStaffRatio: Number(values.standardStaffRatio),
      displayOrder: Number(values.displayOrder) || 0,
    };

    try {
      if (editingItem) {
        await updateMutation.mutateAsync({
          id: editingItem.id,
          dto: payload,
        });
      } else {
        await createMutation.mutateAsync(payload);
      }
      setSheetVisible(false);
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  });

  const handleConfirmLifecycle = async () => {
    if (!lifecycleTarget) return;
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
    { key: 'code', label: t('masters.department.fields.code'), flex: 0.9 },
    { key: 'name', label: t('masters.department.fields.name'), flex: 1.5 },
    { key: 'ratio', label: t('masters.department.fields.staffRatio'), flex: 0.9 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.7 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: DepartmentDto) => (
    <View style={styles.actionsRow}>
      <AppButton
        testID={`department-edit-${item.id}`}
        label={t('common.edit')}
        size="sm"
        variant="secondary"
        onPress={() => openEdit(item)}
      />
      <AppButton
        testID={`department-toggle-${item.id}`}
        label={item.isActive ? t('masters.common.deactivate') : t('masters.common.activate')}
        size="sm"
        variant="ghost"
        onPress={() => {
          setLifecycleError(null);
          setLifecycleTarget({
            item,
            action: item.isActive ? 'deactivate' : 'activate',
          });
        }}
      />
      <AppButton
        testID={`department-delete-${item.id}`}
        label={t('common.delete')}
        size="sm"
        variant="danger"
        onPress={() => {
          setLifecycleError(null);
          setLifecycleTarget({ item, action: 'delete' });
        }}
      />
    </View>
  );

  const renderMobileItem = (item: DepartmentDto) => (
    <View
      testID={`department-row-${item.id}`}
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleGroup}>
          <AppText variant="body" weight="700">
            {item.name}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {item.code}
            {` • ${t('masters.department.fields.staffRatioShort')}: ${item.standardStaffRatio}`}
            {` • #${item.displayOrder}`}
          </AppText>
          {item.description ? (
            <AppText variant="caption" tone="muted" numberOfLines={2}>
              {item.description}
            </AppText>
          ) : null}
        </View>
        <Badge
          label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
          tone={item.isActive ? 'success' : 'default'}
        />
      </View>
      {renderActions(item)}
    </View>
  );

  const renderTableRow = (item: DepartmentDto) => (
    <View
      testID={`department-row-${item.id}`}
      style={[
        styles.tableRow,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={{ flex: 0.9, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.code}
        </AppText>
      </View>
      <View style={{ flex: 1.5, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.name}
        </AppText>
        {item.description ? (
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {item.description}
          </AppText>
        ) : null}
      </View>
      <View style={{ flex: 0.9, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.standardStaffRatio}
        </AppText>
      </View>
      <View style={{ flex: 0.7, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.displayOrder}
        </AppText>
      </View>
      <View style={{ flex: 0.9, paddingHorizontal: 8 }}>
        <Badge
          label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
          tone={item.isActive ? 'success' : 'default'}
        />
      </View>
      <View style={{ flex: 1.8, paddingHorizontal: 8 }}>{renderActions(item)}</View>
    </View>
  );

  return (
    <>
      <MasterListShell
        testIDPrefix="department-master"
        title={t('masters.department.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.department.createAction')}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.department.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        sortBar={
          <View style={styles.sortRow}>
            <FilterChips
              options={[
                { key: 'displayorder', label: t('masters.common.displayOrder') },
                { key: 'name', label: t('masters.department.fields.name') },
                { key: 'code', label: t('masters.department.fields.code') },
                { key: 'standardstaffratio', label: t('masters.department.fields.staffRatioShort') },
              ] satisfies FilterChipOption[]}
              selectedKey={sortBy}
              onSelect={setSortBy}
            />
            <AppButton
              testID="department-sort-dir"
              label={sortDescending ? t('masters.common.sortDesc') : t('masters.common.sortAsc')}
              size="sm"
              variant="ghost"
              onPress={() => setSortDescending((prev) => !prev)}
            />
          </View>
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
        emptyTitle={t('masters.department.emptyTitle')}
        emptyDescription={t('masters.department.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t('masters.department.editTitle')
            : t('masters.department.createTitle')
        }
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={isMutating}
        submitError={submitError}
        onSubmit={onSubmitForm}
        onClose={() => setSheetVisible(false)}
      >
        <Controller
          control={control}
          name="name"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="department-form-name"
              label={t('masters.department.fields.name')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.department.placeholders.name')}
              required
              error={errors.name?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="code"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="department-form-code"
              label={t('masters.department.fields.code')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.department.placeholders.code')}
              autoCapitalize="characters"
              required
              error={errors.code?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, value } }) => (
            <FormTextArea
              testID="department-form-description"
              label={t('masters.department.fields.description')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.department.placeholders.description')}
              error={errors.description?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="standardStaffRatio"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="department-form-ratio"
              label={t('masters.department.fields.staffRatio')}
              value={value}
              onChangeText={onChange}
              keyboardType="decimal-pad"
              error={errors.standardStaffRatio?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="displayOrder"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="department-form-order"
              label={t('masters.common.displayOrder')}
              value={value}
              onChangeText={onChange}
              keyboardType="numeric"
              error={errors.displayOrder?.message}
            />
          )}
        />
      </MasterFormSheet>

      <ConfirmationDialog
        visible={Boolean(lifecycleTarget)}
        title={
          lifecycleTarget?.action === 'delete'
            ? t('masters.department.confirmDeleteTitle')
            : lifecycleTarget?.action === 'deactivate'
              ? t('masters.department.confirmDeactivateTitle')
              : t('masters.department.confirmActivateTitle')
        }
        message={
          lifecycleError
            ? lifecycleError
            : lifecycleTarget?.action === 'delete'
              ? t('masters.department.confirmDeleteMessage', {
                  name: lifecycleTarget.item.name,
                })
              : lifecycleTarget?.action === 'deactivate'
                ? t('masters.department.confirmDeactivateMessage', {
                    name: lifecycleTarget.item.name,
                  })
                : t('masters.department.confirmActivateMessage', {
                    name: lifecycleTarget?.item.name ?? '',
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
  card: {
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleGroup: {
    flex: 1,
    gap: 2,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
