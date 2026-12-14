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
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { ROUTE_CAPABILITY_MATRIX } from '@/navigation/navigationRegistry';
import { useTranslation } from '@/i18n';
import { activeFilterToQueryParam, MasterActiveFilter, zodFormResolver } from '@/contracts/masters';
import { createScreenFormSchema, RESERVED_SCREEN_CODES, ScreenDto } from '@/contracts/rbac';
import {
  useCreateScreenMutation,
  useDeleteScreenMutation,
  useScreensListQuery,
  useUpdateScreenMutation,
} from '../hooks/useRbac';
import { MasterListShell, MasterTableColumn } from '../components/MasterListShell';
import { MasterFormSheet } from '../components/MasterFormSheet';

export interface ScreenMasterScreenProps {
  onBack: () => void;
}

interface ScreenFormValues {
  screenCode: string;
  screenName: string;
  module: string;
  routePath: string;
  displayOrder: string;
}

const PAGE_SIZE = 25;

export const ScreenMasterScreen: React.FC<ScreenMasterScreenProps> = ({ onBack }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const isSuperAdmin = isAuthorizedSuperAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [activeFilter, setActiveFilter] = useState<MasterActiveFilter>('active');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [pageNumber, setPageNumber] = useState(1);

  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ScreenDto | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [deactivateTarget, setDeactivateTarget] = useState<ScreenDto | null>(null);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  useEffect(() => {
    setPageNumber(1);
  }, [debouncedSearch, activeFilter, selectedModule]);

  const listQuery = useScreensListQuery({
    pageNumber,
    pageSize: PAGE_SIZE,
    searchTerm: debouncedSearch || undefined,
    isActive: activeFilterToQueryParam(activeFilter),
    module: selectedModule !== 'all' ? selectedModule : undefined,
  });

  const createMutation = useCreateScreenMutation();
  const updateMutation = useUpdateScreenMutation();
  const deleteMutation = useDeleteScreenMutation();

  const moduleOptions: FilterChipOption[] = useMemo(() => {
    const mods = new Set<string>();
    for (const item of listQuery.data?.items ?? []) {
      if (item.module) mods.add(item.module);
    }
    return [
      { key: 'all', label: t('masters.screen.allModules') },
      ...Array.from(mods)
        .sort()
        .map((m) => ({ key: m, label: m })),
    ];
  }, [listQuery.data?.items, t]);

  const schema = useMemo(
    () =>
      createScreenFormSchema({
        codeRequired: t('masters.screen.validation.codeRequired'),
        codeMax: t('masters.screen.validation.codeMax'),
        nameRequired: t('masters.screen.validation.nameRequired'),
        nameMax: t('masters.screen.validation.nameMax'),
        moduleRequired: t('masters.screen.validation.moduleRequired'),
        moduleMax: t('masters.screen.validation.moduleMax'),
        routeRequired: t('masters.screen.validation.routeRequired'),
        routeMax: t('masters.screen.validation.routeMax'),
        orderInvalid: t('masters.common.validation.orderInvalid'),
      }),
    [t]
  );

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ScreenFormValues>({
    resolver: zodFormResolver(schema) as never,
    defaultValues: {
      screenCode: '',
      screenName: '',
      module: '',
      routePath: '',
      displayOrder: '1',
    },
  });

  const openCreate = () => {
    if (!isSuperAdmin) return;
    setEditingItem(null);
    setSubmitError(null);
    reset({
      screenCode: '',
      screenName: '',
      module: selectedModule !== 'all' ? selectedModule : '',
      routePath: '',
      displayOrder: '1',
    });
    setSheetVisible(true);
  };

  const openEdit = (item: ScreenDto) => {
    if (!isSuperAdmin) return;
    setEditingItem(item);
    setSubmitError(null);
    reset({
      screenCode: item.screenCode,
      screenName: item.screenName,
      module: item.module,
      routePath: item.routePath,
      displayOrder: String(item.displayOrder),
    });
    setSheetVisible(true);
  };

  const onSubmitForm = handleSubmit(async (values) => {
    if (!isSuperAdmin) return;
    setSubmitError(null);
    const payload = {
      screenCode: values.screenCode.trim().toUpperCase(),
      screenName: values.screenName.trim(),
      module: values.module.trim().toUpperCase(),
      routePath: values.routePath.trim(),
      displayOrder: Number(values.displayOrder) || 1,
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
  });

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget || !isSuperAdmin) return;
    setDeactivateError(null);
    try {
      if (deactivateTarget.isActive) {
        await deleteMutation.mutateAsync(deactivateTarget.id);
      } else {
        await updateMutation.mutateAsync({
          id: deactivateTarget.id,
          dto: { isActive: true },
        });
      }
      setDeactivateTarget(null);
    } catch (err) {
      setDeactivateError(getLocalizedErrorMessage(err, language));
    }
  };

  const isMutating = createMutation.isPending || updateMutation.isPending;
  const isLifecyclePending = updateMutation.isPending || deleteMutation.isPending;

  const isImplementedRoute = (routePath: string) =>
    Object.keys(ROUTE_CAPABILITY_MATRIX).some(
      (k) => routePath.toLowerCase().includes(k.toLowerCase())
    );

  const tableColumns: MasterTableColumn[] = [
    { key: 'code', label: t('masters.screen.fields.code'), flex: 1.1 },
    { key: 'name', label: t('masters.screen.fields.name'), flex: 1.4 },
    { key: 'module', label: t('masters.screen.fields.module'), flex: 0.9 },
    { key: 'route', label: t('masters.screen.fields.routePath'), flex: 1.3 },
    { key: 'status', label: t('masters.common.status'), flex: 0.8 },
    { key: 'actions', label: t('masters.common.actions'), flex: 1.6 },
  ];

  const renderActions = (item: ScreenDto) => {
    if (!isSuperAdmin) return null;
    const isReserved = RESERVED_SCREEN_CODES.has(item.screenCode.toUpperCase());
    return (
      <View style={styles.actionsRow}>
        <AppButton
          testID={`screen-edit-${item.id}`}
          label={t('common.edit')}
          size="sm"
          variant="secondary"
          onPress={() => openEdit(item)}
        />
        <AppButton
          testID={`screen-toggle-${item.id}`}
          label={item.isActive ? t('masters.common.deactivate') : t('masters.common.activate')}
          size="sm"
          variant="ghost"
          disabled={isReserved && item.isActive}
          onPress={() => {
            setDeactivateError(null);
            setDeactivateTarget(item);
          }}
        />
      </View>
    );
  };

  const renderMobileItem = (item: ScreenDto) => {
    const isReserved = RESERVED_SCREEN_CODES.has(item.screenCode.toUpperCase());
    return (
      <View
        testID={`screen-row-${item.id}`}
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleGroup}>
            <AppText variant="body" weight="700">
              {item.screenName}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {item.screenCode} • {item.module} • {item.routePath}
            </AppText>
            <AppText variant="caption" tone="muted">
              {isImplementedRoute(item.routePath)
                ? t('masters.screen.implementedInApp')
                : t('masters.screen.catalogOnly')}
            </AppText>
          </View>
          <View style={styles.badgesCol}>
            <Badge
              label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
              tone={item.isActive ? 'success' : 'default'}
            />
            {isReserved ? <Badge label={t('masters.screen.reservedBadge')} tone="warning" /> : null}
          </View>
        </View>
        {renderActions(item)}
      </View>
    );
  };

  const renderTableRow = (item: ScreenDto) => {
    const isReserved = RESERVED_SCREEN_CODES.has(item.screenCode.toUpperCase());
    return (
      <View
        testID={`screen-row-${item.id}`}
        style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={{ flex: 1.1, paddingHorizontal: 8 }}>
          <AppText variant="body" weight="600">
            {item.screenCode}
          </AppText>
        </View>
        <View style={{ flex: 1.4, paddingHorizontal: 8 }}>
          <AppText variant="body" weight="600">
            {item.screenName}
          </AppText>
          {isReserved ? <Badge label={t('masters.screen.reservedBadge')} tone="warning" /> : null}
        </View>
        <View style={{ flex: 0.9, paddingHorizontal: 8 }}>
          <AppText variant="body" tone="secondary">
            {item.module}
          </AppText>
        </View>
        <View style={{ flex: 1.3, paddingHorizontal: 8 }}>
          <AppText variant="caption" tone="secondary">
            {item.routePath}
          </AppText>
        </View>
        <View style={{ flex: 0.8, paddingHorizontal: 8 }}>
          <Badge
            label={item.isActive ? t('masters.status.active') : t('masters.status.inactive')}
            tone={item.isActive ? 'success' : 'default'}
          />
        </View>
        <View style={{ flex: 1.6, paddingHorizontal: 8 }}>{renderActions(item)}</View>
      </View>
    );
  };

  return (
    <>
      <MasterListShell
        testIDPrefix="screen-master"
        title={t('masters.screen.title')}
        onBack={onBack}
        onCreate={openCreate}
        createLabel={t('masters.screen.createAction')}
        mutationsDisabled={!isSuperAdmin}
        unavailableBanner={!isSuperAdmin ? t('masters.role.readOnlyAdminNotice') : undefined}
        searchQuery={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={t('masters.screen.searchPlaceholder')}
        activeFilter={activeFilter}
        onActiveFilterChange={setActiveFilter}
        extraFilterBar={
          moduleOptions.length > 1 ? (
            <FilterChips
              options={moduleOptions}
              selectedKey={selectedModule}
              onSelect={setSelectedModule}
            />
          ) : undefined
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
        emptyTitle={t('masters.screen.emptyTitle')}
        emptyDescription={t('masters.screen.emptyDescription')}
      />

      <MasterFormSheet
        visible={sheetVisible}
        title={editingItem ? t('masters.screen.editTitle') : t('masters.screen.createTitle')}
        submitLabel={editingItem ? t('common.save') : t('masters.common.create')}
        isDirty={isDirty}
        isSubmitting={isMutating}
        submitError={submitError}
        onSubmit={onSubmitForm}
        onClose={() => setSheetVisible(false)}
      >
        <Controller
          control={control}
          name="screenName"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="screen-form-name"
              label={t('masters.screen.fields.name')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.screen.placeholders.name')}
              required
              error={errors.screenName?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="screenCode"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="screen-form-code"
              label={t('masters.screen.fields.code')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.screen.placeholders.code')}
              autoCapitalize="characters"
              required
              error={errors.screenCode?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="module"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="screen-form-module"
              label={t('masters.screen.fields.module')}
              value={value}
              onChangeText={(text) => onChange(text.toUpperCase())}
              placeholder={t('masters.screen.placeholders.module')}
              autoCapitalize="characters"
              required
              error={errors.module?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="routePath"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="screen-form-route"
              label={t('masters.screen.fields.routePath')}
              value={value}
              onChangeText={onChange}
              placeholder={t('masters.screen.placeholders.routePath')}
              required
              error={errors.routePath?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="displayOrder"
          render={({ field: { onChange, value } }) => (
            <FormTextInput
              testID="screen-form-order"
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
        visible={Boolean(deactivateTarget)}
        title={
          deactivateTarget?.isActive
            ? t('masters.screen.confirmDeactivateTitle')
            : t('masters.screen.confirmActivateTitle')
        }
        message={
          deactivateError
            ? deactivateError
            : deactivateTarget?.isActive
              ? t('masters.screen.confirmDeactivateMessage', { name: deactivateTarget.screenName })
              : t('masters.screen.confirmActivateMessage', {
                  name: deactivateTarget?.screenName ?? '',
                })
        }
        confirmLabel={
          deactivateTarget?.isActive ? t('masters.common.deactivate') : t('masters.common.activate')
        }
        isDestructive={Boolean(deactivateTarget?.isActive)}
        loading={isLifecyclePending}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => {
          if (!isLifecyclePending) {
            setDeactivateError(null);
            setDeactivateTarget(null);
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
