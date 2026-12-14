import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  useWindowDimensions,
  View,
} from 'react-native';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppIconButton } from '@/design-system/primitives/AppIconButton';
import { AppPressable } from '@/design-system/primitives/AppPressable';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { FilterChips, FilterChipOption } from '@/design-system/components/FilterChips';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormError } from '@/design-system/forms/FormError';
import { FormSearchSelect, SearchSelectOption } from '@/design-system/forms/FormSearchSelect';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import type { RoleScreenPermissionDto, ScreenPermissionItemDto } from '@/contracts/rbac';
import { usePermissionMatrixQuery, useUpdateRolePermissionsMutation } from '../hooks/useRbac';

export interface RoleScreenPermissionsScreenProps {
  onBack: () => void;
  initialRoleId?: number;
}

type PermissionFlagKey = 'canView' | 'canCreate' | 'canEdit' | 'canDelete' | 'canExport';

export function buildPermissionDraftMap(
  permissions: readonly RoleScreenPermissionDto[]
): Record<number, ScreenPermissionItemDto> {
  const initial: Record<number, ScreenPermissionItemDto> = {};
  for (const p of permissions) {
    initial[p.screenId] = {
      screenId: p.screenId,
      canView: p.canView,
      canCreate: p.canCreate,
      canEdit: p.canEdit,
      canDelete: p.canDelete,
      canExport: p.canExport,
    };
  }
  return initial;
}

export function computeChangedPermissions(
  serverPermissions: readonly RoleScreenPermissionDto[],
  draftMap: Record<number, ScreenPermissionItemDto>
): ScreenPermissionItemDto[] {
  const changed: ScreenPermissionItemDto[] = [];
  for (const orig of serverPermissions) {
    const draft = draftMap[orig.screenId];
    if (!draft) continue;
    if (
      draft.canView !== orig.canView ||
      draft.canCreate !== orig.canCreate ||
      draft.canEdit !== orig.canEdit ||
      draft.canDelete !== orig.canDelete ||
      draft.canExport !== orig.canExport
    ) {
      changed.push(draft);
    }
  }
  return changed;
}

export function isSuperAdminViewLocked(
  roleCode: string | undefined | null,
  serverCanView: boolean
): boolean {
  return roleCode?.trim().toUpperCase() === 'SUPER_ADMIN' && serverCanView === true;
}

function fingerprintPermissions(permissions: readonly RoleScreenPermissionDto[]): string {
  return permissions
    .map(
      (p) =>
        `${p.screenId}:${p.canView ? 1 : 0}${p.canCreate ? 1 : 0}${p.canEdit ? 1 : 0}${p.canDelete ? 1 : 0}${p.canExport ? 1 : 0}`
    )
    .join('|');
}

export const RoleScreenPermissionsScreen: React.FC<RoleScreenPermissionsScreenProps> = ({
  onBack,
  initialRoleId,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 900;

  const matrixQuery = usePermissionMatrixQuery();
  const updateMutation = useUpdateRolePermissionsMutation();

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(initialRoleId ?? null);
  const [pendingRoleSwitch, setPendingRoleSwitch] = useState<number | null>(null);
  const [confirmBackDiscard, setConfirmBackDiscard] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [expandedScreenIds, setExpandedScreenIds] = useState<Record<number, boolean>>({});
  const [draftMap, setDraftMap] = useState<Record<number, ScreenPermissionItemDto>>({});
  const [draftRoleId, setDraftRoleId] = useState<number | null>(null);
  const [baselineFingerprint, setBaselineFingerprint] = useState<string>('');
  const [serverUpdatedWhileDirty, setServerUpdatedWhileDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const roles = useMemo(() => matrixQuery.data ?? [], [matrixQuery.data]);

  // Select first role or initialRoleId once matrix loads
  useEffect(() => {
    if (roles.length === 0) return;
    if (selectedRoleId && roles.some((r) => r.roleId === selectedRoleId)) {
      return;
    }
    const target =
      (initialRoleId ? roles.find((r) => r.roleId === initialRoleId) : undefined) ?? roles[0];
    if (target) {
      setSelectedRoleId(target.roleId);
    }
  }, [roles, selectedRoleId, initialRoleId]);

  const activeRole = useMemo(
    () => roles.find((r) => r.roleId === selectedRoleId) ?? null,
    [roles, selectedRoleId]
  );

  const isDirty = useMemo(() => {
    if (!activeRole || draftRoleId !== activeRole.roleId) return false;
    return computeChangedPermissions(activeRole.permissions, draftMap).length > 0;
  }, [activeRole, draftMap, draftRoleId]);

  // Initialize draft on role change; preserve dirty edits across background refreshes (A1)
  useEffect(() => {
    if (!activeRole) {
      if (draftRoleId !== null) {
        setDraftMap({});
        setDraftRoleId(null);
        setBaselineFingerprint('');
        setServerUpdatedWhileDirty(false);
      }
      return;
    }

    const nextFingerprint = fingerprintPermissions(activeRole.permissions);
    if (draftRoleId !== activeRole.roleId) {
      setDraftMap(buildPermissionDraftMap(activeRole.permissions));
      setDraftRoleId(activeRole.roleId);
      setBaselineFingerprint(nextFingerprint);
      setServerUpdatedWhileDirty(false);
      setSaveError(null);
      return;
    }

    const dirtyNow = computeChangedPermissions(activeRole.permissions, draftMap).length > 0;
    if (!dirtyNow) {
      if (nextFingerprint !== baselineFingerprint) {
        setDraftMap(buildPermissionDraftMap(activeRole.permissions));
        setBaselineFingerprint(nextFingerprint);
      }
      setServerUpdatedWhileDirty(false);
      return;
    }

    if (nextFingerprint !== baselineFingerprint) {
      setServerUpdatedWhileDirty(true);
    }
  }, [activeRole, draftRoleId, baselineFingerprint, draftMap]);

  const roleSelectOptions: SearchSelectOption[] = useMemo(
    () =>
      roles.map((r) => ({
        id: String(r.roleId),
        title: r.roleName,
        subtitle: `${r.roleCode} • ${t('masters.role.tierBadge', { tier: r.roleTier })}`,
        badge: r.roleCode,
      })),
    [roles, t]
  );

  const moduleOptions: FilterChipOption[] = useMemo(() => {
    const mods = new Set<string>();
    for (const p of activeRole?.permissions ?? []) {
      if (p.module) mods.add(p.module);
    }
    return [
      { key: 'all', label: t('masters.screen.allModules') },
      ...Array.from(mods)
        .sort()
        .map((m) => ({ key: m, label: m })),
    ];
  }, [activeRole, t]);

  const groupedPermissions = useMemo(() => {
    const perms = activeRole?.permissions ?? [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = perms.filter((p) => {
      if (selectedModule !== 'all' && p.module !== selectedModule) return false;
      if (!q) return true;
      return (
        p.screenName.toLowerCase().includes(q) ||
        p.screenCode.toLowerCase().includes(q) ||
        p.module.toLowerCase().includes(q)
      );
    });

    const groups = new Map<string, RoleScreenPermissionDto[]>();
    for (const p of filtered) {
      const mod = p.module || 'OTHER';
      const arr = groups.get(mod) ?? [];
      arr.push(p);
      groups.set(mod, arr);
    }
    return Array.from(groups.entries()).map(([moduleName, items]) => ({
      moduleName,
      items: [...items].sort((a, b) => a.displayOrder - b.displayOrder),
    }));
  }, [activeRole, searchQuery, selectedModule]);

  const summaryCounts = useMemo(() => {
    const vals = Object.values(draftMap);
    return {
      total: vals.length,
      view: vals.filter((v) => v.canView).length,
      create: vals.filter((v) => v.canCreate).length,
      edit: vals.filter((v) => v.canEdit).length,
      del: vals.filter((v) => v.canDelete).length,
      exp: vals.filter((v) => v.canExport).length,
    };
  }, [draftMap]);

  const handleToggleFlag = (screenId: number, flag: PermissionFlagKey, value: boolean) => {
    setSaveError(null);
    setDraftMap((prev) => {
      const current = prev[screenId] ?? {
        screenId,
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canExport: false,
      };
      return {
        ...prev,
        [screenId]: {
          ...current,
          [flag]: value,
        },
      };
    });
  };

  const handleDiscard = () => {
    if (!activeRole) return;
    setDraftMap(buildPermissionDraftMap(activeRole.permissions));
    setBaselineFingerprint(fingerprintPermissions(activeRole.permissions));
    setServerUpdatedWhileDirty(false);
    setSaveError(null);
  };

  const handleSave = async () => {
    if (!activeRole || updateMutation.isPending) return;
    const changedPermissions = computeChangedPermissions(activeRole.permissions, draftMap);
    if (changedPermissions.length === 0) return;
    setSaveError(null);
    try {
      const updated = await updateMutation.mutateAsync({
        roleId: activeRole.roleId,
        roleCode: activeRole.roleCode,
        dto: { permissions: changedPermissions },
      });
      setDraftMap(buildPermissionDraftMap(updated.permissions));
      setBaselineFingerprint(fingerprintPermissions(updated.permissions));
      setServerUpdatedWhileDirty(false);
    } catch (err) {
      setSaveError(getLocalizedErrorMessage(err, language));
    }
  };

  const handleRequestBack = () => {
    if (isDirty) {
      setConfirmBackDiscard(true);
      return;
    }
    onBack();
  };

  const handleSelectRole = (opt: SearchSelectOption) => {
    const nextId = Number(opt.id);
    if (nextId === selectedRoleId) return;
    if (isDirty) {
      setPendingRoleSwitch(nextId);
      return;
    }
    setSelectedRoleId(nextId);
  };

  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
      <AppIconButton
        icon="ArrowLeft"
        size={20}
        onPress={handleRequestBack}
        accessibilityLabel={t('common.back')}
        testID="permissions-back"
      />
      <View style={styles.headerText}>
        <AppText variant="h3" weight="700">
          {t('masters.permissions.title')}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {t('masters.permissions.subtitle')}
        </AppText>
      </View>
      {isDirty ? (
        <Badge label={t('masters.permissions.unsavedBadge')} tone="warning" />
      ) : null}
    </View>
  );

  const renderFlagSwitch = (
    screenId: number,
    flag: PermissionFlagKey,
    label: string,
    checked: boolean,
    disabled: boolean = false
  ) => (
    <Switch
      testID={`perm-${screenId}-${flag}`}
      value={checked}
      disabled={disabled || updateMutation.isPending}
      onValueChange={(val) => handleToggleFlag(screenId, flag, val)}
      accessibilityLabel={label}
    />
  );

  const renderMobileScreenRow = (perm: RoleScreenPermissionDto) => {
    const draft = draftMap[perm.screenId] ?? perm;
    const isExpanded = Boolean(expandedScreenIds[perm.screenId]);
    const enabledCount = [
      draft.canView,
      draft.canCreate,
      draft.canEdit,
      draft.canDelete,
      draft.canExport,
    ].filter(Boolean).length;

    const flags: Array<{ key: PermissionFlagKey; label: string; value: boolean; locked?: boolean }> = [
      {
        key: 'canView',
        label: t('masters.permissions.flags.view'),
        value: draft.canView,
        locked: isSuperAdminViewLocked(activeRole?.roleCode, perm.canView),
      },
      { key: 'canCreate', label: t('masters.permissions.flags.create'), value: draft.canCreate },
      { key: 'canEdit', label: t('masters.permissions.flags.edit'), value: draft.canEdit },
      { key: 'canDelete', label: t('masters.permissions.flags.delete'), value: draft.canDelete },
      { key: 'canExport', label: t('masters.permissions.flags.export'), value: draft.canExport },
    ];

    return (
      <View
        key={perm.screenId}
        testID={`perm-screen-row-${perm.screenId}`}
        style={[
          styles.screenCard,
          { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
        ]}
      >
        <AppPressable
          testID={`perm-expand-${perm.screenId}`}
          onPress={() =>
            setExpandedScreenIds((prev) => ({
              ...prev,
              [perm.screenId]: !prev[perm.screenId],
            }))
          }
          style={styles.screenHeader}
          accessibilityLabel={perm.screenName}
        >
          <View style={styles.screenTitleBlock}>
            <AppText variant="body" weight="600">
              {perm.screenName}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {perm.screenCode}
            </AppText>
          </View>
          <Badge
            label={t('masters.permissions.enabledCount', { count: enabledCount })}
            tone={enabledCount > 0 ? 'info' : 'default'}
          />
          <AppIcon
            name={isExpanded ? 'ChevronUp' : 'ChevronDown'}
            size={18}
            color={theme.textMuted}
          />
        </AppPressable>

        {isExpanded ? (
          <View style={[styles.togglesList, { borderTopColor: theme.border }]}>
            {flags.map((f) => (
              <View key={f.key} style={styles.toggleRow}>
                <AppText variant="body" tone={f.locked ? 'muted' : 'primary'}>
                  {f.label}
                </AppText>
                {renderFlagSwitch(
                  perm.screenId,
                  f.key,
                  `${perm.screenName} - ${f.label}`,
                  f.value,
                  f.locked
                )}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  const renderWebTableRow = (perm: RoleScreenPermissionDto) => {
    const draft = draftMap[perm.screenId] ?? perm;
    return (
      <View
        key={perm.screenId}
        testID={`perm-screen-row-${perm.screenId}`}
        style={[styles.tableRow, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={{ flex: 2.2, paddingHorizontal: 8 }}>
          <AppText variant="body" weight="600">
            {perm.screenName}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {perm.screenCode}
          </AppText>
        </View>
        <View style={styles.tableCell}>
          {renderFlagSwitch(
            perm.screenId,
            'canView',
            `${perm.screenName} - ${t('masters.permissions.flags.view')}`,
            draft.canView,
            isSuperAdminViewLocked(activeRole?.roleCode, perm.canView)
          )}
        </View>
        <View style={styles.tableCell}>
          {renderFlagSwitch(
            perm.screenId,
            'canCreate',
            `${perm.screenName} - ${t('masters.permissions.flags.create')}`,
            draft.canCreate
          )}
        </View>
        <View style={styles.tableCell}>
          {renderFlagSwitch(
            perm.screenId,
            'canEdit',
            `${perm.screenName} - ${t('masters.permissions.flags.edit')}`,
            draft.canEdit
          )}
        </View>
        <View style={styles.tableCell}>
          {renderFlagSwitch(
            perm.screenId,
            'canDelete',
            `${perm.screenName} - ${t('masters.permissions.flags.delete')}`,
            draft.canDelete
          )}
        </View>
        <View style={styles.tableCell}>
          {renderFlagSwitch(
            perm.screenId,
            'canExport',
            `${perm.screenName} - ${t('masters.permissions.flags.export')}`,
            draft.canExport
          )}
        </View>
      </View>
    );
  };

  return (
    <ScreenLayout header={header} scrollable={false}>
      {matrixQuery.isLoading ? (
        <View style={styles.skeletonBox} testID="permissions-loading">
          <Skeleton height={54} radius="md" />
          <Skeleton height={80} radius="md" />
          <Skeleton height={80} radius="md" />
        </View>
      ) : matrixQuery.error ? (
        <View style={styles.centered} testID="permissions-error">
          <ErrorState
            message={getLocalizedErrorMessage(matrixQuery.error, language)}
            onRetry={() => void matrixQuery.refetch()}
          />
        </View>
      ) : roles.length === 0 ? (
        <View style={styles.centered} testID="permissions-empty">
          <EmptyState
            title={t('masters.permissions.emptyRolesTitle')}
            description={t('masters.permissions.emptyRolesDesc')}
          />
        </View>
      ) : (
        <View style={styles.body}>
          <View style={styles.controlsBox}>
            <FormSearchSelect
              label={t('masters.permissions.selectRole')}
              selectedId={selectedRoleId ? String(selectedRoleId) : undefined}
              options={roleSelectOptions}
              onSelect={handleSelectRole}
              placeholder={t('masters.permissions.selectRolePlaceholder')}
            />

            {serverUpdatedWhileDirty ? (
              <View
                testID="permissions-server-conflict"
                style={[
                  styles.summaryStrip,
                  {
                    backgroundColor: theme.surfaceSubtle,
                    borderColor: theme.warning,
                    borderRadius: radius.sm,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  },
                ]}
              >
                <AppText variant="caption" style={{ flex: 1 }}>
                  {t('masters.permissions.serverConflictNotice')}
                </AppText>
                <AppButton
                  testID="permissions-reload-latest"
                  label={t('masters.permissions.reloadLatest')}
                  size="sm"
                  variant="secondary"
                  onPress={handleDiscard}
                />
              </View>
            ) : null}

            {activeRole ? (
              <View
                style={[
                  styles.summaryStrip,
                  { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderRadius: radius.sm },
                ]}
              >
                <AppText variant="caption" tone="secondary" testID="permissions-summary">
                  {t('masters.permissions.summaryLine', {
                    view: summaryCounts.view,
                    create: summaryCounts.create,
                    edit: summaryCounts.edit,
                    delete: summaryCounts.del,
                    export: summaryCounts.exp,
                    total: summaryCounts.total,
                  })}
                </AppText>
              </View>
            ) : null}

            <View testID="permissions-search">
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={t('masters.permissions.searchScreensPlaceholder')}
              />
            </View>

            {moduleOptions.length > 1 ? (
              <FilterChips
                options={moduleOptions}
                selectedKey={selectedModule}
                onSelect={setSelectedModule}
              />
            ) : null}

            {saveError ? <FormError error={saveError} /> : null}
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {groupedPermissions.length === 0 ? (
              <EmptyState
                title={t('masters.screen.emptyTitle')}
                description={t('masters.screen.emptyDescription')}
              />
            ) : (
              groupedPermissions.map((group) => (
                <View key={group.moduleName} style={styles.moduleGroup}>
                  <AppText variant="label" weight="700" tone="secondary" style={styles.moduleHeading}>
                    {group.moduleName} ({group.items.length})
                  </AppText>

                  {isWideWeb ? (
                    <View style={[styles.tableHeader, { backgroundColor: theme.surfaceSubtle, borderColor: theme.border }]}>
                      <View style={{ flex: 2.2, paddingHorizontal: 8 }}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.screen.fields.name')}
                        </AppText>
                      </View>
                      <View style={styles.tableCell}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.permissions.flags.view')}
                        </AppText>
                      </View>
                      <View style={styles.tableCell}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.permissions.flags.create')}
                        </AppText>
                      </View>
                      <View style={styles.tableCell}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.permissions.flags.edit')}
                        </AppText>
                      </View>
                      <View style={styles.tableCell}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.permissions.flags.delete')}
                        </AppText>
                      </View>
                      <View style={styles.tableCell}>
                        <AppText variant="caption" weight="700" tone="secondary">
                          {t('masters.permissions.flags.export')}
                        </AppText>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.groupList}>
                    {group.items.map((perm) =>
                      isWideWeb ? renderWebTableRow(perm) : renderMobileScreenRow(perm)
                    )}
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {isDirty ? (
            <View
              testID="permissions-save-bar"
              style={[styles.saveBar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}
            >
              <AppButton
                testID="permissions-discard-btn"
                label={t('masters.common.discard')}
                variant="secondary"
                size="sm"
                disabled={updateMutation.isPending}
                onPress={handleDiscard}
                style={{ flex: 1 }}
              />
              <AppButton
                testID="permissions-save-btn"
                label={t('masters.permissions.saveChanges')}
                variant="primary"
                size="sm"
                loading={updateMutation.isPending}
                disabled={updateMutation.isPending}
                onPress={() => void handleSave()}
                style={{ flex: 2 }}
              />
            </View>
          ) : null}
        </View>
      )}

      <ConfirmationDialog
        visible={Boolean(pendingRoleSwitch)}
        title={t('masters.common.discardChangesTitle')}
        message={t('masters.common.discardChangesMessage')}
        confirmLabel={t('masters.common.discard')}
        cancelLabel={t('common.cancel')}
        isDestructive
        onConfirm={() => {
          const next = pendingRoleSwitch;
          setPendingRoleSwitch(null);
          if (next) setSelectedRoleId(next);
        }}
        onCancel={() => setPendingRoleSwitch(null)}
      />

      <ConfirmationDialog
        visible={confirmBackDiscard}
        title={t('masters.common.discardChangesTitle')}
        message={t('masters.common.discardChangesMessage')}
        confirmLabel={t('masters.common.discard')}
        cancelLabel={t('common.cancel')}
        isDestructive
        onConfirm={() => {
          setConfirmBackDiscard(false);
          onBack();
        }}
        onCancel={() => setConfirmBackDiscard(false)}
      />
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  headerText: { flex: 1 },
  skeletonBox: { padding: 14, gap: 12 },
  centered: { flex: 1, justifyContent: 'center', padding: 20 },
  body: { flex: 1 },
  controlsBox: { paddingHorizontal: 14, paddingTop: 10, gap: 8 },
  summaryStrip: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
  scrollContent: { padding: 14, gap: 16, paddingBottom: 32 },
  moduleGroup: { gap: 8 },
  moduleHeading: { textTransform: 'uppercase', letterSpacing: 0.4 },
  groupList: { gap: 8 },
  screenCard: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  screenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
    minHeight: 52,
  },
  screenTitleBlock: { flex: 1, gap: 2 },
  togglesList: { paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableCell: { flex: 0.8, alignItems: 'center', justifyContent: 'center' },
  saveBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
