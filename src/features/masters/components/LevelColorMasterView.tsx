import { useEffect, useMemo, useState } from 'react';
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
  MasterActiveFilter,
  zodFormResolver,
} from '@/contracts/masters';
import { createLevelCatalogFormSchema, HEX_COLOR_REGEX } from '@/contracts/taskConfig';
import { MasterListShell, MasterTableColumn } from './MasterListShell';
import { MasterFormSheet } from './MasterFormSheet';
import type { BaseQueryParameters, PagedResult } from '@/core/api/backendEnvelope';

export interface LevelColorItem {
  id: number;
  code: string;
  name: string;
  level: number;
  colorHex?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface LevelColorPayload {
  code: string;
  name: string;
  level: number;
  colorHex?: string | null;
  displayOrder: number;
}

type FormValues = {
  code: string;
  name: string;
  level: string;
  colorHex: string;
  displayOrder: string;
};

export interface LevelColorMasterViewProps<TDto> {
  onBack: () => void;
  i18nPrefix: 'workPriority' | 'workSeverity';
  testIdPrefix: string;
  mapDtoToItem: (dto: TDto) => LevelColorItem;
  mapPayloadToCreate: (payload: LevelColorPayload) => unknown;
  mapPayloadToUpdate: (payload: Partial<LevelColorPayload> & { isActive?: boolean }) => unknown;
  useListQuery: (params: BaseQueryParameters) => {
    data?: PagedResult<TDto>;
    isLoading: boolean;
    isFetching: boolean;
    error: unknown;
    refetch: () => Promise<unknown>;
  };
  useCreateMutation: () => {
    mutateAsync: (dto: never) => Promise<unknown>;
    isPending: boolean;
  };
  useUpdateMutation: () => {
    mutateAsync: (args: { id: number; dto: never }) => Promise<unknown>;
    isPending: boolean;
  };
  useDeleteMutation: () => {
    mutateAsync: (id: number) => Promise<unknown>;
    isPending: boolean;
  };
}

const PAGE_SIZE = 20;

export function LevelColorMasterView<TDto>({
  onBack,
  i18nPrefix,
  testIdPrefix,
  mapDtoToItem,
  mapPayloadToCreate,
  mapPayloadToUpdate,
  useListQuery,
  useCreateMutation,
  useUpdateMutation,
  useDeleteMutation,
}: LevelColorMasterViewProps<TDto>) {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<LevelColorItem | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: LevelColorItem;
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
    }),
    [pageNumber, debouncedSearch, sortBy, sortDescending, activeFilter]
  );

  const rawListQuery = useListQuery(queryParams);
  const mappedData = useMemo<PagedResult<LevelColorItem> | undefined>(() => {
    if (!rawListQuery.data) return undefined;
    return {
      ...rawListQuery.data,
      items: rawListQuery.data.items.map(mapDtoToItem),
    };
  }, [rawListQuery.data, mapDtoToItem]);

  const createMutation = useCreateMutation();
  const updateMutation = useUpdateMutation();
  const deleteMutation = useDeleteMutation();

  const formSchema = useMemo(
    () =>
      createLevelCatalogFormSchema({
        codeRequired: t(`masters.${i18nPrefix}.validation.codeRequired`),
        codeMax: t(`masters.${i18nPrefix}.validation.codeMax`),
        nameRequired: t(`masters.${i18nPrefix}.validation.nameRequired`),
        nameMax: t(`masters.${i18nPrefix}.validation.nameMax`),
        levelInvalid: t(`masters.${i18nPrefix}.validation.levelInvalid`),
        colorInvalid: t('masters.common.validation.colorHexInvalid'),
        displayOrderInvalid: t('masters.common.validation.displayOrderInvalid'),
      }),
    [t, i18nPrefix]
  );

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodFormResolver<FormValues>(formSchema),
    defaultValues: {
      code: '',
      name: '',
      level: '1',
      colorHex: '#2563EB',
      displayOrder: '0',
    },
  });

  const watchedColor = watch('colorHex');
  const watchedName = watch('name');
  const watchedLevel = watch('level');

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, sortBy, sortDescending]);

  const openCreateSheet = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      code: '',
      name: '',
      level: '1',
      colorHex: '#2563EB',
      displayOrder: '0',
    });
    setSheetVisible(true);
  };

  const openEditSheet = (item: LevelColorItem) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      code: item.code,
      name: item.name,
      level: String(item.level),
      colorHex: item.colorHex ?? '',
      displayOrder: String(item.displayOrder),
    });
    setSheetVisible(true);
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    const payload: LevelColorPayload = {
      code: values.code.trim().toUpperCase(),
      name: values.name.trim(),
      level: Number(values.level) || 0,
      colorHex: values.colorHex.trim() || null,
      displayOrder: Number(values.displayOrder) || 0,
    };
    try {
      if (editingItem) {
        await updateMutation.mutateAsync({
          id: editingItem.id,
          dto: mapPayloadToUpdate(payload) as never,
        });
      } else {
        await createMutation.mutateAsync(mapPayloadToCreate(payload) as never);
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
          dto: mapPayloadToUpdate({ isActive: action === 'activate' }) as never,
        });
      }
      setLifecycleTarget(null);
    } catch (err) {
      setLifecycleTarget(null);
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  };

  const sortOptions: FilterChipOption[] = [
    { key: 'displayorder', label: t('masters.common.sortDisplayOrder') },
    { key: 'level', label: t(`masters.${i18nPrefix}.sortLevel`) },
    { key: 'name', label: t('masters.common.sortName') },
  ];

  const renderColorBadge = (item: LevelColorItem) => {
    const validColor = item.colorHex && HEX_COLOR_REGEX.test(item.colorHex) ? item.colorHex : theme.primary;
    return (
      <View style={styles.previewRow}>
        <View style={[styles.swatch, { backgroundColor: validColor, borderColor: theme.border }]} />
        <AppText variant="caption" tone="secondary">
          {t(`masters.${i18nPrefix}.levelLabel`, { level: item.level })}
        </AppText>
      </View>
    );
  };

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t(`masters.${i18nPrefix}.fields.code`), flex: 1 },
    { key: 'name', label: t(`masters.${i18nPrefix}.fields.name`), flex: 1.5 },
    { key: 'level', label: t(`masters.${i18nPrefix}.fields.level`), flex: 1 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.7 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: LevelColorItem) => (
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

  const renderTableRow = (item: LevelColorItem) => (
    <View
      testID={`${testIdPrefix}-row-${item.id}`}
      style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={{ flex: 1, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.code}
        </AppText>
      </View>
      <View style={{ flex: 1.5, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.name}
        </AppText>
      </View>
      <View style={{ flex: 1, paddingHorizontal: 8 }}>{renderColorBadge(item)}</View>
      <View style={{ flex: 0.7, paddingHorizontal: 8 }}>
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
      <MasterListShell<LevelColorItem>
        testIDPrefix={testIdPrefix}
        title={t(`masters.${i18nPrefix}.title`)}
        onBack={onBack}
        onCreate={openCreateSheet}
        createLabel={t(`masters.${i18nPrefix}.createAction`)}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t(`masters.${i18nPrefix}.searchPlaceholder`)}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        sortBar={
          <View style={styles.sortRow}>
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
        items={mappedData?.items ?? []}
        keyExtractor={(item) => String(item.id)}
        renderMobileItem={(item) => (
          <View
            testID={`${testIdPrefix}-card-${item.id}`}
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
                  {item.name}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {item.code} • #{item.displayOrder}
                </AppText>
              </View>
              <Badge
                label={item.isActive ? t('masters.common.active') : t('masters.common.inactive')}
                tone={item.isActive ? 'success' : 'default'}
              />
            </View>
            {renderColorBadge(item)}
            {renderActions(item)}
          </View>
        )}
        renderTableRow={renderTableRow}
        tableColumns={tableColumns}
        totalCount={mappedData?.totalCount}
        pageNumber={mappedData?.pageNumber ?? pageNumber}
        totalPages={mappedData?.totalPages ?? 1}
        hasPreviousPage={mappedData?.hasPreviousPage ?? false}
        hasNextPage={mappedData?.hasNextPage ?? false}
        onPageChange={setPageNumber}
        isLoading={rawListQuery.isLoading}
        isRefreshing={rawListQuery.isFetching && !rawListQuery.isLoading}
        onRefresh={() => void rawListQuery.refetch()}
        error={rawListQuery.error}
        emptyTitle={t(`masters.${i18nPrefix}.emptyTitle`)}
        emptyDescription={t(`masters.${i18nPrefix}.emptyDescription`)}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t(`masters.${i18nPrefix}.editTitle`)
            : t(`masters.${i18nPrefix}.createTitle`)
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
            {watchedName?.trim() || t(`masters.${i18nPrefix}.previewPlaceholder`)}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {t(`masters.${i18nPrefix}.levelLabel`, { level: Number(watchedLevel) || 0 })}
          </AppText>
        </View>

        <Controller
          control={control}
          name="code"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t(`masters.${i18nPrefix}.fields.code`)}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="characters"
              error={errors.code?.message}
              testID={`${testIdPrefix}-code-input`}
            />
          )}
        />
        <Controller
          control={control}
          name="name"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t(`masters.${i18nPrefix}.fields.name`)}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.name?.message}
              testID={`${testIdPrefix}-name-input`}
            />
          )}
        />
        <Controller
          control={control}
          name="level"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t(`masters.${i18nPrefix}.fields.level`)}
              required
              keyboardType="numeric"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.level?.message}
              testID={`${testIdPrefix}-level-input`}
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
              testID={`${testIdPrefix}-color-input`}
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
              testID={`${testIdPrefix}-order-input`}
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
            ? t('masters.common.deleteConfirmMessage', { name: lifecycleTarget.item.name })
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activateConfirmMessage', {
                  name: lifecycleTarget?.item.name ?? '',
                })
              : t('masters.common.deactivateConfirmMessage', {
                  name: lifecycleTarget?.item.name ?? '',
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
}

const styles = StyleSheet.create({
  sortRow: {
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
    gap: 8,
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
