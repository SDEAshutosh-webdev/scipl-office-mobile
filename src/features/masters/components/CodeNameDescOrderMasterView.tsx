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
import { createCodeNameDescOrderSchema } from '@/contracts/taskConfig';
import { MasterListShell, MasterTableColumn } from './MasterListShell';
import { MasterFormSheet } from './MasterFormSheet';
import type { BaseQueryParameters, PagedResult } from '@/core/api/backendEnvelope';

export interface CodeNameDescOrderItem {
  id: number;
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
  isActive: boolean;
}

export interface CodeNameDescOrderPayload {
  typeCode: string;
  typeName: string;
  description?: string | null;
  displayOrder: number;
}

type FormValues = {
  typeCode: string;
  typeName: string;
  description: string;
  displayOrder: string;
};

export interface CodeNameDescOrderMasterViewProps {
  onBack: () => void;
  i18nPrefix: 'workItemType' | 'workDependencyType';
  testIdPrefix: string;
  useListQuery: (params: BaseQueryParameters) => {
    data?: PagedResult<CodeNameDescOrderItem>;
    isLoading: boolean;
    isFetching: boolean;
    error: unknown;
    refetch: () => Promise<unknown>;
  };
  useCreateMutation: () => {
    mutateAsync: (dto: CodeNameDescOrderPayload) => Promise<unknown>;
    isPending: boolean;
  };
  useUpdateMutation: () => {
    mutateAsync: (args: { id: number; dto: Partial<CodeNameDescOrderPayload> & { isActive?: boolean } }) => Promise<unknown>;
    isPending: boolean;
  };
  useDeleteMutation: () => {
    mutateAsync: (id: number) => Promise<unknown>;
    isPending: boolean;
  };
}

const PAGE_SIZE = 20;

export const CodeNameDescOrderMasterView: React.FC<CodeNameDescOrderMasterViewProps> = ({
  onBack,
  i18nPrefix,
  testIdPrefix,
  useListQuery,
  useCreateMutation,
  useUpdateMutation,
  useDeleteMutation,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [sortBy, setSortBy] = useState<string>('displayorder');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<CodeNameDescOrderItem | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: CodeNameDescOrderItem;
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

  const listQuery = useListQuery(queryParams);
  const createMutation = useCreateMutation();
  const updateMutation = useUpdateMutation();
  const deleteMutation = useDeleteMutation();

  const formSchema = useMemo(
    () =>
      createCodeNameDescOrderSchema({
        codeRequired: t(`masters.${i18nPrefix}.validation.codeRequired`),
        codeMax: t(`masters.${i18nPrefix}.validation.codeMax`),
        nameRequired: t(`masters.${i18nPrefix}.validation.nameRequired`),
        nameMax: t(`masters.${i18nPrefix}.validation.nameMax`),
        descriptionMax: t('masters.common.validation.descriptionMax'),
        displayOrderInvalid: t('masters.common.validation.displayOrderInvalid'),
      }),
    [t, i18nPrefix]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodFormResolver<FormValues>(formSchema),
    defaultValues: {
      typeCode: '',
      typeName: '',
      description: '',
      displayOrder: '0',
    },
  });

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, sortBy, sortDescending]);

  const openCreateSheet = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      typeCode: '',
      typeName: '',
      description: '',
      displayOrder: '0',
    });
    setSheetVisible(true);
  };

  const openEditSheet = (item: CodeNameDescOrderItem) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      typeCode: item.typeCode,
      typeName: item.typeName,
      description: item.description ?? '',
      displayOrder: String(item.displayOrder),
    });
    setSheetVisible(true);
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    const payload: CodeNameDescOrderPayload = {
      typeCode: values.typeCode.trim().toUpperCase(),
      typeName: values.typeName.trim(),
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

  const sortOptions: FilterChipOption[] = [
    { key: 'displayorder', label: t('masters.common.sortDisplayOrder') },
    { key: 'name', label: t('masters.common.sortName') },
    { key: 'code', label: t('masters.common.sortCode') },
  ];

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t(`masters.${i18nPrefix}.fields.code`), flex: 1 },
    { key: 'name', label: t(`masters.${i18nPrefix}.fields.name`), flex: 1.8 },
    { key: 'order', label: t('masters.common.displayOrder'), flex: 0.7 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: CodeNameDescOrderItem) => (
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

  const renderTableRow = (item: CodeNameDescOrderItem) => (
    <View
      testID={`${testIdPrefix}-row-${item.id}`}
      style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
    >
      <View style={{ flex: 1, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.typeCode}
        </AppText>
      </View>
      <View style={{ flex: 1.8, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.typeName}
        </AppText>
        {item.description ? (
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {item.description}
          </AppText>
        ) : null}
      </View>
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

  return (
    <>
      <MasterListShell<CodeNameDescOrderItem>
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
        items={listQuery.data?.items ?? []}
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
                  {item.typeName}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {item.typeCode} • #{item.displayOrder}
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
        <Controller
          control={control}
          name="typeCode"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t(`masters.${i18nPrefix}.fields.code`)}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="characters"
              error={errors.typeCode?.message}
              testID={`${testIdPrefix}-code-input`}
            />
          )}
        />
        <Controller
          control={control}
          name="typeName"
          render={({ field: { value, onChange, onBlur } }) => (
            <FormTextInput
              label={t(`masters.${i18nPrefix}.fields.name`)}
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.typeName?.message}
              testID={`${testIdPrefix}-name-input`}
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
              testID={`${testIdPrefix}-desc-input`}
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
            ? t('masters.common.deleteConfirmMessage', { name: lifecycleTarget.item.typeName })
            : lifecycleTarget?.action === 'activate'
              ? t('masters.common.activateConfirmMessage', {
                  name: lifecycleTarget?.item.typeName ?? '',
                })
              : t('masters.common.deactivateConfirmMessage', {
                  name: lifecycleTarget?.item.typeName ?? '',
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
