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
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import {
  activeFilterToQueryParam,
  createDivisionFormSchema,
  DivisionDto,
  MasterActiveFilter,
  zodFormResolver,
} from '@/contracts/masters';
import {
  useCreateDivisionMutation,
  useDeleteDivisionMutation,
  useDivisionsListQuery,
  useUpdateDivisionMutation,
} from '../hooks/useMasters';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface DivisionMasterScreenProps {
  onBack: () => void;
}

interface DivisionFormValues {
  name: string;
  code: string;
  headquartersCity: string;
  displayOrder: string;
}

const PAGE_SIZE = 20;

export const DivisionMasterScreen: React.FC<DivisionMasterScreenProps> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<DivisionDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: DivisionDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, sortBy, sortDescending]);

  const listQuery = useDivisionsListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    sortBy,
    sortDescending,
    isActive: activeFilterToQueryParam(activeFilter),
  });

  const createMutation = useCreateDivisionMutation();
  const updateMutation = useUpdateDivisionMutation();
  const deleteMutation = useDeleteDivisionMutation();

  const schema = useMemo(
    () =>
      createDivisionFormSchema({
        nameRequired: t('masters.division.validation.nameRequired'),
        nameMax: t('masters.division.validation.nameMax'),
        codeRequired: t('masters.division.validation.codeRequired'),
        codeMax: t('masters.division.validation.codeMax'),
        cityRequired: t('masters.division.validation.cityRequired'),
        cityMax: t('masters.division.validation.cityMax'),
        orderInvalid: t('masters.common.validation.orderInvalid'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<DivisionFormValues>({
    resolver: zodFormResolver(schema) as never,
    defaultValues: {
      name: '',
      code: '',
      headquartersCity: '',
      displayOrder: '0',
    },
  });

  const openCreate = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      name: '',
      code: '',
      headquartersCity: '',
      displayOrder: '0',
    });
    setSheetVisible(true);
  };

  const openEdit = (item: DivisionDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      name: item.name,
      code: item.code,
      headquartersCity: item.headquartersCity || '',
      displayOrder: String(item.displayOrder ?? 0),
    });
    setSheetVisible(true);
  };

  const onSubmitForm = handleSubmit(async (values) => {
    setSubmitError(null);
    const payload = {
      name: values.name.trim(),
      code: values.code.trim().toUpperCase(),
      headquartersCity: values.headquartersCity.trim(),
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
    { key: 'code', label: t('masters.division.fields.code'), flex: 0.8 },
    { key: 'name', label: t('masters.division.fields.name'), flex: 1.8 },
    { key: 'city', label: t('masters.division.fields.headquartersCity'), flex: 1.4 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.7 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: DivisionDto) => (
    <View style={styles.actionsRow}>
      <AppButton
        testID={`division-edit-${item.id}`}
        label={t('common.edit')}
        size="sm"
        variant="secondary"
        onPress={() => openEdit(item)}
      />
      <AppButton
        testID={`division-toggle-${item.id}`}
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
        testID={`division-delete-${item.id}`}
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

  const renderMobileItem = (item: DivisionDto) => (
    <View
      testID={`division-row-${item.id}`}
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
            {item.headquartersCity ? ` • ${item.headquartersCity}` : ''}
            {` • #${item.displayOrder}`}
          </AppText>
        </View>
        <Badge
          label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
          tone={item.isActive ? 'success' : 'default'}
        />
      </View>
      {renderActions(item)}
    </View>
  );

  const renderTableRow = (item: DivisionDto) => (
    <View
      testID={`division-row-${item.id}`}
      style={[
        styles.tableRow,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
      ]}
    >
      <View style={{ flex: 0.8, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.code}
        </AppText>
      </View>
      <View style={{ flex: 1.8, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.name}
        </AppText>
      </View>
      <View style={{ flex: 1.4, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.headquartersCity || '—'}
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
        testIDPrefix="division-master"
        title={t('masters.division.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.division.createAction')}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.division.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        sortBar={
          <View style={styles.sortRow}>
            <FilterChips
              options={[
                { key: 'displayorder', label: t('masters.common.displayOrder') },
                { key: 'name', label: t('masters.division.fields.name') },
                { key: 'code', label: t('masters.division.fields.code') },
                { key: 'headquarterscity', label: t('masters.division.fields.headquartersCity') },
              ] satisfies FilterChipOption[]}
              selectedKey={sortBy}
              onSelect={setSortBy}
            />
            <AppButton
              testID="division-sort-dir"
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
        emptyTitle={t('masters.division.emptyTitle')}
        emptyDescription={t('masters.division.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t('masters.division.editTitle')
            : t('masters.division.createTitle')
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
              testID="division-form-name"
              label={t('masters.division.fields.name')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.division.placeholders.name')}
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
              testID="division-form-code"
              label={t('masters.division.fields.code')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.division.placeholders.code')}
              autoCapitalize="characters"
              required
              error={errors.code?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="headquartersCity"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="division-form-city"
              label={t('masters.division.fields.headquartersCity')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.division.placeholders.headquartersCity')}
              required
              error={errors.headquartersCity?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="displayOrder"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="division-form-order"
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
            ? t('masters.division.confirmDeleteTitle')
            : lifecycleTarget?.action === 'deactivate'
              ? t('masters.division.confirmDeactivateTitle')
              : t('masters.division.confirmActivateTitle')
        }
        message={
          lifecycleError
            ? lifecycleError
            : lifecycleTarget?.action === 'delete'
              ? t('masters.division.confirmDeleteMessage', {
                  name: lifecycleTarget.item.name,
                })
              : lifecycleTarget?.action === 'deactivate'
                ? t('masters.division.confirmDeactivateMessage', {
                    name: lifecycleTarget.item.name,
                  })
                : t('masters.division.confirmActivateMessage', {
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
