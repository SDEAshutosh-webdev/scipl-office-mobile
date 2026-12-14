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
import { FormSelect } from '@/design-system/forms/FormSelect';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import {
  activeFilterToQueryParam,
  MasterActiveFilter,
  zodFormResolver,
} from '@/contracts/masters';
import {
  createWorkStatusFormSchema,
  HEX_COLOR_REGEX,
  type WorkStatusDto,
} from '@/contracts/taskConfig';
import { workStatusHooks } from '../hooks/useTaskConfigMasters';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface WorkStatusMasterScreenProps {
  onBack: () => void;
}

type WorkStatusFormValues = {
  statusCode: string;
  statusName: string;
  scopeType: string;
  category: string;
  colorHex: string;
  displayOrder: string;
  isInitialState: boolean;
  isClosedState: boolean;
  description: string;
};

const PAGE_SIZE = 20;
const SCOPE_VALUES = ['WORK_ITEM', 'PROJECT', 'SUBTASK'] as const;
const CATEGORY_VALUES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE', 'CANCELLED'] as const;

export const WorkStatusMasterScreen: React.FC<WorkStatusMasterScreenProps> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [scopeFilter, setScopeFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<WorkStatusDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: WorkStatusDto;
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
      scopeType: scopeFilter === 'all' ? undefined : scopeFilter,
      category: categoryFilter === 'all' ? undefined : categoryFilter,
    }),
    [pageNumber, debouncedSearch, sortBy, sortDescending, activeFilter, scopeFilter, categoryFilter]
  );

  const listQuery = workStatusHooks.useListQuery(queryParams);
  const createMutation = workStatusHooks.useCreateMutation();
  const updateMutation = workStatusHooks.useUpdateMutation();
  const deleteMutation = workStatusHooks.useDeleteMutation();

  const formSchema = useMemo(
    () =>
      createWorkStatusFormSchema({
        codeRequired: t('masters.workStatus.validation.codeRequired'),
        codeMax: t('masters.workStatus.validation.codeMax'),
        nameRequired: t('masters.workStatus.validation.nameRequired'),
        nameMax: t('masters.workStatus.validation.nameMax'),
        scopeRequired: t('masters.workStatus.validation.scopeRequired'),
        scopeMax: t('masters.workStatus.validation.scopeMax'),
        categoryRequired: t('masters.workStatus.validation.categoryRequired'),
        categoryMax: t('masters.workStatus.validation.categoryMax'),
        colorInvalid: t('masters.common.validation.colorHexInvalid'),
        displayOrderInvalid: t('masters.common.validation.displayOrderInvalid'),
        descriptionMax: t('masters.common.validation.descriptionMax'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<WorkStatusFormValues>({
    resolver: zodFormResolver<WorkStatusFormValues>(formSchema),
    defaultValues: {
      statusCode: '',
      statusName: '',
      scopeType: 'WORK_ITEM',
      category: 'TODO',
      colorHex: '#2563EB',
      displayOrder: '0',
      isInitialState: false,
      isClosedState: false,
      description: '',
    },
  });

  const watchedColor = watch('colorHex');
  const watchedName = watch('statusName');
  const watchedCategory = watch('category');

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, scopeFilter, categoryFilter, sortBy, sortDescending]);

  const openCreateSheet = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      statusCode: '',
      statusName: '',
      scopeType: 'WORK_ITEM',
      category: 'TODO',
      colorHex: '#2563EB',
      displayOrder: '0',
      isInitialState: false,
      isClosedState: false,
      description: '',
    });
    setSheetVisible(true);
  };

  const openEditSheet = (item: WorkStatusDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      statusCode: item.statusCode,
      statusName: item.statusName,
      scopeType: item.scopeType,
      category: item.category,
      colorHex: item.colorHex ?? '',
      displayOrder: String(item.displayOrder),
      isInitialState: item.isInitialState,
      isClosedState: item.isClosedState,
      description: item.description ?? '',
    });
    setSheetVisible(true);
  };

  const onSubmit = async (values: WorkStatusFormValues) => {
    setSubmitError(null);
    const payload = {
      statusCode: values.statusCode.trim().toUpperCase(),
      statusName: values.statusName.trim(),
      scopeType: values.scopeType.trim().toUpperCase(),
      category: values.category.trim().toUpperCase(),
      colorHex: values.colorHex.trim() || null,
      displayOrder: Number(values.displayOrder) || 0,
      isInitialState: values.isInitialState,
      isClosedState: values.isClosedState,
      description: values.description.trim() || null,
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

  const scopeFilterOptions: FilterChipOption[] = [
    { key: 'all', label: t('masters.workStatus.allScopes') },
    ...SCOPE_VALUES.map((s) => ({ key: s, label: s })),
  ];

  const categoryFilterOptions: FilterChipOption[] = [
    { key: 'all', label: t('masters.workStatus.allCategories') },
    ...CATEGORY_VALUES.map((c) => ({ key: c, label: c })),
  ];

  const sortOptions: FilterChipOption[] = [
    { key: 'displayorder', label: t('masters.common.sortDisplayOrder') },
    { key: 'name', label: t('masters.common.sortName') },
    { key: 'code', label: t('masters.common.sortCode') },
  ];

  const renderStatusPreview = (item: WorkStatusDto) => {
    const validColor =
      item.colorHex && HEX_COLOR_REGEX.test(item.colorHex) ? item.colorHex : theme.primary;
    return (
      <View style={styles.previewRow}>
        <View style={[styles.swatch, { backgroundColor: validColor, borderColor: theme.border }]} />
        <AppText variant="caption" tone="secondary">
          {item.scopeType} • {item.category}
        </AppText>
        {item.isInitialState ? (
          <Badge label={t('masters.workStatus.initialBadge')} tone="info" />
        ) : null}
        {item.isClosedState ? (
          <Badge label={t('masters.workStatus.closedBadge')} tone="default" />
        ) : null}
      </View>
    );
  };

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t('masters.workStatus.fields.code'), flex: 1 },
    { key: 'name', label: t('masters.workStatus.fields.name'), flex: 1.4 },
    { key: 'meta', label: t('masters.workStatus.fields.scopeAndCategory'), flex: 1.5 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.6 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: WorkStatusDto) => (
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

  const renderTableRow = (item: WorkStatusDto) => (
    <View
      testID={`work-status-row-${item.id}`}
      style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={{ flex: 1, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.statusCode}
        </AppText>
      </View>
      <View style={{ flex: 1.4, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.statusName}
        </AppText>
      </View>
      <View style={{ flex: 1.5, paddingHorizontal: 8 }}>{renderStatusPreview(item)}</View>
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

  const previewColor =
    watchedColor && HEX_COLOR_REGEX.test(watchedColor.trim()) ? watchedColor.trim() : theme.primary;

  return (
    <>
      <MasterListShell<WorkStatusDto>
        testIDPrefix="work-status"
        title={t('masters.workStatus.title')}
        onBack={onBack}
        onCreate={openCreateSheet}
        createLabel={t('masters.workStatus.createAction')}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.workStatus.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        sortBar={
          <View style={styles.filtersStack}>
            <FilterChips
              options={scopeFilterOptions}
              selectedKey={scopeFilter}
              onSelect={setScopeFilter}
            />
            <FilterChips
              options={categoryFilterOptions}
              selectedKey={categoryFilter}
              onSelect={setCategoryFilter}
            />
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
            testID={`work-status-card-${item.id}`}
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
                  {item.statusName}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {item.statusCode} • #{item.displayOrder}
                </AppText>
              </View>
              <Badge
                label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')}
                tone={item.isActive ? 'success' : 'default'}
              />
            </View>
            {renderStatusPreview(item)}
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
        emptyTitle={t('masters.workStatus.emptyTitle')}
        emptyDescription={t('masters.workStatus.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t('masters.workStatus.editTitle')
            : t('masters.workStatus.createTitle')
        }
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        submitError={submitError}
        onClose={() => setSheetVisible(false)}
        onSubmit={handleSubmit(onSubmit)}
      >
        <View
          style={[
            styles.livePreviewBox,
            { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.sm },
          ]}
        >
          <View style={[styles.swatch, { backgroundColor: previewColor, borderColor: theme.border }]} />
          <AppText variant="body" weight="600">
            {watchedName?.trim() || t('masters.workStatus.previewPlaceholder')}
          </AppText>
          <Badge label={watchedCategory || 'TODO'} tone="info" />
        </View>

        <Controller
          control={control}
          name="statusCode"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.workStatus.fields.code')}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="characters"
              error={errors.statusCode?.message}
              testID="work-status-code-input"
            />
          )}
        />
        <Controller
          control={control}
          name="statusName"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.workStatus.fields.name')}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.statusName?.message}
              testID="work-status-name-input"
            />
          )}
        />
        <Controller
          control={control}
          name="scopeType"
          render={({ field: { value, onChange } }) => (
            <FormSelect
              label={t('masters.workStatus.fields.scopeType')}
              required
              value={value}
              options={SCOPE_VALUES.map((s) => ({ label: s, value: s }))}
              onSelect={onChange}
              error={errors.scopeType?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="category"
          render={({ field: { value, onChange } }) => (
            <FormSelect
              label={t('masters.workStatus.fields.category')}
              required
              value={value}
              options={CATEGORY_VALUES.map((c) => ({ label: c, value: c }))}
              onSelect={onChange}
              error={errors.category?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="colorHex"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t('masters.common.colorHex')}
              placeholder="#2563EB"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.colorHex?.message}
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
        <Controller
          control={control}
          name="isInitialState"
          render={({ field: { value, onChange } }) => (
            <FormSwitch
              label={t('masters.workStatus.fields.isInitialState')}
              value={value}
              onValueChange={onChange}
            />
          )}
        />
        <Controller
          control={control}
          name="isClosedState"
          render={({ field: { value, onChange } }) => (
            <FormSwitch
              label={t('masters.workStatus.fields.isClosedState')}
              value={value}
              onValueChange={onChange}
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
            ? t('masters.common.deleteConfirmMessage', { name: lifecycleTarget.item.statusName })
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activateConfirmMessage', {
                  name: lifecycleTarget?.item.statusName ?? '',
                })
              : t('masters.common.deactivateConfirmMessage', {
                  name: lifecycleTarget?.item.statusName ?? '',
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
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: 1,
  },
  livePreviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    padding: 10,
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
