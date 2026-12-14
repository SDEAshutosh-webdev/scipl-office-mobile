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
import { FormSearchSelect, SearchSelectOption } from '@/design-system/forms/FormSearchSelect';
import { useDebounce } from '@/shared/hooks/useDebounce';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import {
  activeFilterToQueryParam,
  createMunicipalCorporationFormSchema,
  MasterActiveFilter,
  MunicipalCorporationDto,
  zodFormResolver,
} from '@/contracts/masters';
import {
  useCreateMunicipalCorporationMutation,
  useDeleteMunicipalCorporationMutation,
  useDivisionLookupQuery,
  useMunicipalCorporationsListQuery,
  useUpdateMunicipalCorporationMutation,
} from '../hooks/useMasters';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface MunicipalCorporationMasterScreenProps {
  onBack: () => void;
}

interface MunicipalCorporationFormValues {
  divisionId: string;
  corporationName: string;
  shortCode: string;
  district: string;
  headOfficeAddress: string;
  gstNumber: string;
  panNumber: string;
}

const PAGE_SIZE = 20;

export const MunicipalCorporationMasterScreen: React.FC<
  MunicipalCorporationMasterScreenProps
> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [selectedDivisionFilter, setSelectedDivisionFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('corporationname');
  const [sortDescending, setSortDescending] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<MunicipalCorporationDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    item: MunicipalCorporationDto;
    action: 'deactivate' | 'activate' | 'delete';
  } | null>(null);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, selectedDivisionFilter, sortBy, sortDescending]);

  const divisionIdNum =
    selectedDivisionFilter !== 'all' ? Number(selectedDivisionFilter) : undefined;

  const listQuery = useMunicipalCorporationsListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    sortBy,
    sortDescending,
    isActive: activeFilterToQueryParam(activeFilter),
    divisionId: divisionIdNum,
  });

  const divisionsLookup = useDivisionLookupQuery('', true);
  const createMutation = useCreateMunicipalCorporationMutation();
  const updateMutation = useUpdateMunicipalCorporationMutation();
  const deleteMutation = useDeleteMunicipalCorporationMutation();

  const schema = useMemo(
    () =>
      createMunicipalCorporationFormSchema({
        divisionRequired: t('masters.municipalCorporation.validation.divisionRequired'),
        nameRequired: t('masters.municipalCorporation.validation.nameRequired'),
        nameMax: t('masters.municipalCorporation.validation.nameMax'),
        shortCodeRequired: t('masters.municipalCorporation.validation.shortCodeRequired'),
        shortCodeMax: t('masters.municipalCorporation.validation.shortCodeMax'),
        districtRequired: t('masters.municipalCorporation.validation.districtRequired'),
        districtMax: t('masters.municipalCorporation.validation.districtMax'),
        addressMax: t('masters.municipalCorporation.validation.addressMax'),
        gstMax: t('masters.municipalCorporation.validation.gstMax'),
        panMax: t('masters.municipalCorporation.validation.panMax'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<MunicipalCorporationFormValues>({
    resolver: zodFormResolver(schema) as never,
    defaultValues: {
      divisionId: '',
      corporationName: '',
      shortCode: '',
      district: '',
      headOfficeAddress: '',
      gstNumber: '',
      panNumber: '',
    },
  });

  const divisionFilterChips: FilterChipOption[] = useMemo(() => {
    const base: FilterChipOption[] = [
      { key: 'all', label: t('masters.municipalCorporation.allDivisions') },
    ];
    for (const div of divisionsLookup.data?.items ?? []) {
      base.push({ key: String(div.id), label: div.name });
    }
    return base;
  }, [divisionsLookup.data?.items, t]);

  const divisionFormOptions: SearchSelectOption[] = useMemo(() => {
    const options: SearchSelectOption[] = (divisionsLookup.data?.items ?? []).map((div) => ({
      id: String(div.id),
      title: div.name,
      subtitle: div.headquartersCity ? `${div.code} • ${div.headquartersCity}` : div.code,
      badge: div.code,
    }));

    // Preserve historical parent Division when editing a record whose parent is inactive
    if (
      editingItem &&
      editingItem.divisionId > 0 &&
      !options.some((opt) => opt.id === String(editingItem.divisionId))
    ) {
      options.unshift({
        id: String(editingItem.divisionId),
        title: editingItem.divisionName || `#${editingItem.divisionId}`,
        subtitle: t('masters.municipalCorporation.inactiveParentDivision'),
      });
    }

    return options;
  }, [divisionsLookup.data?.items, editingItem, t]);

  const openCreate = () => {
    setEditingItem(null);
    setSubmitError(null);
    reset({
      divisionId: selectedDivisionFilter !== 'all' ? selectedDivisionFilter : '',
      corporationName: '',
      shortCode: '',
      district: '',
      headOfficeAddress: '',
      gstNumber: '',
      panNumber: '',
    });
    setSheetVisible(true);
  };

  const openEdit = (item: MunicipalCorporationDto) => {
    setEditingItem(item);
    setSubmitError(null);
    reset({
      divisionId: String(item.divisionId),
      corporationName: item.corporationName,
      shortCode: item.shortCode,
      district: item.district || '',
      headOfficeAddress: item.headOfficeAddress ?? '',
      gstNumber: item.gstNumber ?? '',
      panNumber: item.panNumber ?? '',
    });
    setSheetVisible(true);
  };

  const onSubmitForm = handleSubmit(async (values) => {
    setSubmitError(null);
    const payload = {
      divisionId: Number(values.divisionId),
      corporationName: values.corporationName.trim(),
      shortCode: values.shortCode.trim().toUpperCase(),
      district: values.district.trim(),
      headOfficeAddress: values.headOfficeAddress.trim() || null,
      gstNumber: values.gstNumber.trim().toUpperCase() || null,
      panNumber: values.panNumber.trim().toUpperCase() || null,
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
    { key: 'code', label: t('masters.municipalCorporation.fields.shortCode'), flex: 0.8 },
    { key: 'name', label: t('masters.municipalCorporation.fields.name'), flex: 1.8 },
    { key: 'division', label: t('masters.municipalCorporation.fields.division'), flex: 1.2 },
    { key: 'district', label: t('masters.municipalCorporation.fields.district'), flex: 1.1 },
    { key: 'status', label: t('masters.common.status'), flex: 0.9 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.8 },
  ];

  const renderActions = (item: MunicipalCorporationDto) => (
    <View style={styles.actionsRow}>
      <AppButton
        testID={`mc-edit-${item.id}`}
        label={t('common.edit')}
        size="sm"
        variant="secondary"
        onPress={() => openEdit(item)}
      />
      <AppButton
        testID={`mc-toggle-${item.id}`}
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
        testID={`mc-delete-${item.id}`}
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

  const renderMobileItem = (item: MunicipalCorporationDto) => (
    <View
      testID={`mc-row-${item.id}`}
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
            {item.corporationName}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {item.shortCode}
            {item.divisionName ? ` • ${item.divisionName}` : ''}
            {item.district ? ` • ${item.district}` : ''}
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

  const renderTableRow = (item: MunicipalCorporationDto) => (
    <View
      testID={`mc-row-${item.id}`}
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
          {item.shortCode}
        </AppText>
      </View>
      <View style={{ flex: 1.8, paddingHorizontal: 8 }}>
        <AppText variant="body" weight="600">
          {item.corporationName}
        </AppText>
      </View>
      <View style={{ flex: 1.2, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.divisionName || `#${item.divisionId}`}
        </AppText>
      </View>
      <View style={{ flex: 1.1, paddingHorizontal: 8 }}>
        <AppText variant="body" tone="secondary">
          {item.district || '—'}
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
        testIDPrefix="mc-master"
        title={t('masters.municipalCorporation.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.municipalCorporation.createAction')}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.municipalCorporation.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        extraFilterBar={
          divisionFilterChips.length > 1 ? (
            <FilterChips
              options={divisionFilterChips}
              selectedKey={selectedDivisionFilter}
              onSelect={setSelectedDivisionFilter}
            />
          ) : undefined
        }
        sortBar={
          <View style={styles.sortRow}>
            <FilterChips
              options={[
                { key: 'corporationname', label: t('masters.municipalCorporation.fields.name') },
                { key: 'shortcode', label: t('masters.municipalCorporation.fields.shortCode') },
                { key: 'district', label: t('masters.municipalCorporation.fields.district') },
              ]}
              selectedKey={sortBy}
              onSelect={setSortBy}
            />
            <AppButton
              testID="mc-sort-dir"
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
        emptyTitle={t('masters.municipalCorporation.emptyTitle')}
        emptyDescription={t('masters.municipalCorporation.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={
          editingItem
            ? t('masters.municipalCorporation.editTitle')
            : t('masters.municipalCorporation.createTitle')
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
          name="divisionId"
          render={({ field: { onChange, value } }) => (
            <FormSearchSelect
              label={t('masters.municipalCorporation.fields.division')}
              selectedId={value}
              options={divisionFormOptions}
              onSelect={(option) => onChange(option.id)}
              placeholder={t('masters.municipalCorporation.placeholders.division')}
              required
              error={errors.divisionId?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="corporationName"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-name"
              label={t('masters.municipalCorporation.fields.name')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.municipalCorporation.placeholders.name')}
              required
              error={errors.corporationName?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="shortCode"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-code"
              label={t('masters.municipalCorporation.fields.shortCode')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.municipalCorporation.placeholders.shortCode')}
              autoCapitalize="characters"
              required
              error={errors.shortCode?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="district"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-district"
              label={t('masters.municipalCorporation.fields.district')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.municipalCorporation.placeholders.district')}
              required
              error={errors.district?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="headOfficeAddress"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-address"
              label={t('masters.municipalCorporation.fields.headOfficeAddress')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.municipalCorporation.placeholders.headOfficeAddress')}
              error={errors.headOfficeAddress?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="gstNumber"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-gst"
              label={t('masters.municipalCorporation.fields.gstNumber')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.municipalCorporation.placeholders.gstNumber')}
              autoCapitalize="characters"
              error={errors.gstNumber?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="panNumber"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="mc-form-pan"
              label={t('masters.municipalCorporation.fields.panNumber')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.municipalCorporation.placeholders.panNumber')}
              autoCapitalize="characters"
              error={errors.panNumber?.message}
            />
          )}
        />
      </MasterFormSheet>

      <ConfirmationDialog
        visible={Boolean(lifecycleTarget)}
        title={
          lifecycleTarget?.action === 'delete'
            ? t('masters.municipalCorporation.confirmDeleteTitle')
            : lifecycleTarget?.action === 'deactivate'
              ? t('masters.municipalCorporation.confirmDeactivateTitle')
              : t('masters.municipalCorporation.confirmActivateTitle')
        }
        message={
          lifecycleError
            ? lifecycleError
            : lifecycleTarget?.action === 'delete'
              ? t('masters.municipalCorporation.confirmDeleteMessage', {
                  name: lifecycleTarget.item.corporationName,
                })
              : lifecycleTarget?.action === 'deactivate'
                ? t('masters.municipalCorporation.confirmDeactivateMessage', {
                    name: lifecycleTarget.item.corporationName,
                  })
                : t('masters.municipalCorporation.confirmActivateMessage', {
                    name: lifecycleTarget?.item.corporationName ?? '',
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
