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
  MasterActiveFilter,
  zodFormResolver,
} from '@/contracts/masters';
import {
  createWorkHistoryChangeTypeFormSchema,
  type WorkHistoryChangeTypeDto,
} from '@/contracts/taskConfig';
import { workHistoryChangeTypeHooks } from '../hooks/useTaskConfigMasters';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface WorkHistoryChangeTypeMasterScreenProps {
  onBack: () => void;
}

type FormValues = {
  changeTypeCode: string;
  changeTypeName: string;
  category: string;
  description: string;
  displayOrder: string;
};

const PAGE_SIZE = 20;

export const WorkHistoryChangeTypeMasterScreen: React.FC<
  WorkHistoryChangeTypeMasterScreenProps
> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkHistoryChangeTypeDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: WorkHistoryChangeTypeDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);

  const queryParams = useMemo(
    () => ({
      pageNumber,
      pageSize: PAGE_SIZE,
      searchTerm: debouncedSearch.trim() || undefined,
      sortBy,
      sortDescending,
      isActive: activeFilterToQueryParam(activeFilter),
      category: categoryFilter === 'all' ? undefined : categoryFilter,
    }),
    [pageNumber, debouncedSearch, sortBy, sortDescending, activeFilter, categoryFilter]
  );

  const listQuery = workHistoryChangeTypeHooks.useListQuery(queryParams);
  const createMutation = workHistoryChangeTypeHooks.useCreateMutation();
  const updateMutation = workHistoryChangeTypeHooks.useUpdateMutation();
  const deleteMutation = workHistoryChangeTypeHooks.useDeleteMutation();

  const formSchema = useMemo(
    () =>
      createWorkHistoryChangeTypeFormSchema({
        codeRequired: t('masters.workHistoryChangeType.validation.codeRequired'),
        codeMax: t('masters.workHistoryChangeType.validation.codeMax'),
        nameRequired: t('masters.workHistoryChangeType.validation.nameRequired'),
        nameMax: t('masters.workHistoryChangeType.validation.nameMax'),
        categoryMax: t('masters.workHistoryChangeType.validation.categoryMax'),
        descriptionMax: t('masters.common.validation.descriptionMax'),
        displayOrderInvalid: t('masters.common.validation.displayOrderInvalid'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodFormResolver<FormValues>(formSchema),
    defaultValues: {
      changeTypeCode: '',
      changeTypeName: '',
      category: '',
      description: '',
      displayOrder: '0',
    },
  });

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, categoryFilter, sortBy, sortDescending]);

  const categoryFilterOptions: FilterChipOption[] = useMemo(() => {
    const cats = new Set<string>();
    for (const item of listQuery.data?.items ?? []) {
      if (item.category) cats.add(item.category);
    }
    if (categoryFilter !== 'all') {
      cats.add(categoryFilter);
    }
    return [
      { key: 'all', label: t('masters.workHistoryChangeType.allCategories') },
      ...Array.from(cats)
        .sort()
        .map((c) => ({ key: c, label: c })),
    ];
  }, [listQuery.data, categoryFilter, t]);

  const sortOptions: FilterChipOption[] = [
    { key: 'displayorder', label: t('masters.common.sortDisplayOrder') },
    { key: 'name', label: t('masters.common.sortName') },
    { key: 'code', label: t('masters.common.sortCode') },
  ];

  const openCreateSheet = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      changeTypeCode: '',
      changeTypeName: '',
      category: '',
      description: '',
      displayOrder: '0',
    });
    setSheetVisible(true);
  };

  const openEditSheet = (item: WorkHistoryChangeTypeDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      changeTypeCode: item.changeTypeCode,
      changeTypeName: item.changeTypeName,
      category: item.category ?? '',
      description: item.description ?? '',
      displayOrder: String(item.displayOrder),
    });
    setSheetVisible(true);
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    const payload = {
      changeTypeCode: values.changeTypeCode.trim().toUpperCase(),
      changeTypeName: values.changeTypeName.trim(),
      category: values.category.trim() || null,
      description: values.description.trim() || null,
      displayOrder: Number(values.displayOrder) || 0,
    };
    try {
      if (editingItem) {
        await updateMutation.mutateAsync({ id: editingItem.id, dto: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      setSheetVisible(false);
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  };

  const handleConfirmLifecycle = async () => {
    if (!lifecycleTarget) return;
    const { item, action } = lifecycleTarget;
    try {
      if (action === 'delete') {
        await deleteMutation.mutateAsync(item.id);
      } else {
        await updateMutation.mutateAsync({
          id: item.id,
          dto: { isActive: action === 'activate' },
        });
      }
      setLifecycleTarget(null);
    } catch (err) {
      setLifecycleTarget(null);
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  };

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t('masters.workHistoryChangeType.fields.code'), flex: 1 },
    { key: 'name', label: t('masters.workHistoryChangeType.fields.name'), flex: 1.5 },
    { key: 'category', label: t('masters.workHistoryChangeType.fields.category'), flex: 1 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.6 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: WorkHistoryChangeTypeDto) => (
    <View style={styles.rowActions}>
      <AppButton
        label={t('masters.common.edit')}
        size="sm"
        variant="secondary"
        onPress={() => openEditSheet(item)}
      />
      <AppButton
        label={item.isActive ? t('masters.common.deactivate') : t('masters.common.activate')}
        size="sm"
        variant="ghost"
        onPress={() =>
          setLifecycleTarget({
            item,
            action: item.isActive ? 'deactivate' : 'activate',
          })
        }
      />
      <AppButton
        label={t('masters.common.delete')}
        size="sm"
        variant="ghost"
        onPress={() => setLifecycleTarget({ item, action: 'delete' })}
      />
    </View>
  );

  const renderTableRow = (item: WorkHistoryChangeTypeDto) => (
    <View
      testID={`work-history-change-type-row-${item.id}`}
      style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={{ flex: 1, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.changeTypeCode}
        </AppText>
      </View>
      <View style={{ flex: 1.5, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.changeTypeName}
        </AppText>
        {item.description ? (
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {item.description}
          </AppText>
        ) : null}
      </View>
      <View style={{ flex: 1, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.category || '—'}
        </AppText>
      </View>
      <View style={{ flex: 0.6, paddingHorizontal: 8 }}>
        <AppText variant="body">{item.displayOrder}</AppText>
      </View>
      <View style={{ flex: 0.9, paddingHorizontal: 8 }}>
        <Badge
          label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')}
          tone={item.isActive ? 'success' : 'default'}
        />
      </View>
      <View style={{ flex: 1.8, paddingHorizontal: 8 }}>{renderActions(item)}</View>
    </View>
  );

  return (
    <>
      <MasterListShell<WorkHistoryChangeTypeDto>
        testIDPrefix="work-history-change-type"
        title={t('masters.workHistoryChangeType.title')}
        onBack={onBack}
        onCreate={openCreateSheet}
        createLabel={t('masters.workHistoryChangeType.createAction')}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.workHistoryChangeType.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        sortBar={
          <View style={styles.filtersStack}>
            {categoryFilterOptions.length > 1 ? (
              <FilterChips
                options={categoryFilterOptions}
                selectedKey={categoryFilter}
                onSelect={setCategoryFilter}
              />
            ) : null}
            <FilterChips
              options={sortOptions}
              selectedKey={sortBy}
              onSelect={(k) => {
                if (k === sortBy) {
                  setSortDescending((prev) => !prev);
                } else {
                  setSortBy(k);
                  setSortDescending(false);
                }
              }}
            />
          </View>
        }
        items={listQuery.data?.items ?? []}
        keyExtractor={(item) => String(item.id)}
        renderMobileItem={(item) => (
          <View
            testID={`work-history-change-type-card-${item.id}`}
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
              <View style={styles.cardTitleBlock}>
                <AppText variant="body" weight="700">
                  {item.changeTypeName}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {item.changeTypeCode}
                  {item.category ? ` • ${item.category}` : ''} • #{item.displayOrder}
                </AppText>
              </View>
              <Badge
                label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')}
                tone={item.isActive ? 'success' : 'default'}
              />
            </View>
            {item.description ? (
              <AppText variant="caption" tone="secondary">
                {item.description}
              </AppText>
            ) : null}
            {renderActions(item)}
          </View>
        )}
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
        emptyTitle={t('masters.workHistoryChangeType.emptyTitle')}
        emptyDescription={t('masters.workHistoryChangeType.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t('masters.workHistoryChangeType.editTitle')
            : t('masters.workHistoryChangeType.createTitle')
        }
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        submitError={submitError}
        onClose={() => setSheetVisible(false)}
        onSubmit={handleSubmit(onSubmit)}
      >
        <Controller
          control={control}
          name="changeTypeCode"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.workHistoryChangeType.fields.code')}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="characters"
              error={errors.changeTypeCode?.message}
              testID="work-history-change-type-code-input"
            />
          )}
        />
        <Controller
          control={control}
          name="changeTypeName"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.workHistoryChangeType.fields.name')}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.changeTypeName?.message}
              testID="work-history-change-type-name-input"
            />
          )}
        />
        <Controller
          control={control}
          name="category"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.workHistoryChangeType.fields.category')}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.category?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="description"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextArea
              label={t('masters.common.description')}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.description?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="displayOrder"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.common.displayOrder')}
              keyboardType="numeric"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.displayOrder?.message}
            />
          )}
        />
      </MasterFormSheet>

      <ConfirmationDialog
        visible={Boolean(lifecycleTarget)}
        title={
          lifecycleTarget?.action === 'delete'
            ? t('masters.common.deleteConfirmTitle')
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activateConfirmTitle')
              : t('masters.common.deactivateConfirmTitle')
        }
        message={
          lifecycleTarget?.action === 'delete'
            ? t('masters.common.deleteConfirmMessage', {
                name: lifecycleTarget.item.changeTypeName,
              })
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activateConfirmMessage', {
                  name: lifecycleTarget?.item.changeTypeName ?? '',
                })
              : t('masters.common.deactivateConfirmMessage', {
                  name: lifecycleTarget?.item.changeTypeName ?? '',
                })
        }
        confirmLabel={
          lifecycleTarget?.action === 'delete'
            ? t('masters.common.delete')
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activate')
              : t('masters.common.deactivate')
        }
        isDestructive={lifecycleTarget?.action === 'delete'}
        loading={deleteMutation.isPending || updateMutation.isPending}
        onConfirm={() => void handleConfirmLifecycle()}
        onCancel={() => setLifecycleTarget(null)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  filtersStack: {
    gap: 6,
    marginTop: 4,
  },
  card: {
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitleBlock: {
    flex: 1,
    gap: 2,
  },
  rowActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
});
