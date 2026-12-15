import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIconButton } from '@/design-system/primitives/AppIconButton';
import { SearchBar } from '@/design-system/components/SearchBar';
import { FilterChips, FilterChipOption } from '@/design-system/components/FilterChips';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormError } from '@/design-system/forms/FormError';
import { FormSearchSelect, SearchSelectOption } from '@/design-system/forms/FormSearchSelect';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useTranslation } from '@/i18n';
import type { TaskSubScreenMasterDto, TeamRolePermissionItemDto } from '@/contracts/teamRbac';
import { useTaskSubScreensQuery, useTeamPermissionMatrixQuery, useUpdateTeamRolePermissionsMutation } from '../hooks/useTeamRbac';
import { buildTeamPermissionDraftMap, computeChangedTeamPermissions, fingerprintTeamMatrix, validateChangedTeamPermissionsAgainstCatalogue } from '../hooks/teamRbacDraft';
import { TeamPermissionFlagKey, TeamRolePermissionRow } from '../components/TeamRolePermissionRow';

export interface TeamRolePermissionsScreenProps {
  onBack: () => void;
  initialRoleId?: number;
}

export const TeamRolePermissionsScreen: React.FC<TeamRolePermissionsScreenProps> = ({ onBack, initialRoleId }) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useContext(NavigationContext);
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const canEditMatrix = isAuthorizedSuperAdmin({ isAuthenticated, sessionSource, roleAssignments });

  const matrixQuery = useTeamPermissionMatrixQuery();
  const subScreensQuery = useTaskSubScreensQuery();
  const saveMutation = useUpdateTeamRolePermissionsMutation();

  const roles = useMemo(() => matrixQuery.data ?? [], [matrixQuery.data]);
  const subScreens = useMemo(() => subScreensQuery.data ?? [], [subScreensQuery.data]);

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(initialRoleId ?? null);
  const [draftRoleId, setDraftRoleId] = useState<number | null>(null);
  const [baselineMap, setBaselineMap] = useState<Record<string, TeamRolePermissionItemDto>>({});
  const [baselineFingerprint, setBaselineFingerprint] = useState('');
  const [draftMap, setDraftMap] = useState<Record<string, TeamRolePermissionItemDto>>({});
  const [serverUpdatedWhileDirty, setServerUpdatedWhileDirty] = useState(false);
  const [roleStatusNotice, setRoleStatusNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [modifiedOnly, setModifiedOnly] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmBackDiscard, setConfirmBackDiscard] = useState(false);
  const [pendingRoleSwitch, setPendingRoleSwitch] = useState<number | null>(null);

  const selectedRoleIdRef = useRef<number | null>(selectedRoleId);
  selectedRoleIdRef.current = selectedRoleId;
  const allowDiscardNavRef = useRef(false);
  const pendingNavActionRef = useRef<Parameters<NonNullable<typeof navigation>['dispatch']>[0] | null>(null);

  useEffect(() => {
    if (roles.length === 0) return;
    if (selectedRoleId == null) { setSelectedRoleId(roles[0].roleId); return; }
    if (!roles.some((r) => r.roleId === selectedRoleId)) {
      setRoleStatusNotice(initialRoleId === selectedRoleId ? t('masters.teamPermissions.inactiveOrMissingRoleNotice') : t('masters.teamPermissions.roleRemovedNotice'));
      setDraftMap({}); setBaselineMap({}); setDraftRoleId(null); setBaselineFingerprint(''); setServerUpdatedWhileDirty(false);
    } else {
      setRoleStatusNotice(null);
    }
  }, [initialRoleId, roles, selectedRoleId, t]);

  const activeRole = useMemo(() => roles.find((r) => r.roleId === selectedRoleId) ?? null, [roles, selectedRoleId]);
  const changedItems = useMemo(() => (activeRole && draftRoleId === activeRole.roleId ? computeChangedTeamPermissions(baselineMap, draftMap) : []), [activeRole, baselineMap, draftMap, draftRoleId]);
  const isDirty = changedItems.length > 0;
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!isDirtyRef.current || allowDiscardNavRef.current) return false;
      pendingNavActionRef.current = null;
      setConfirmBackDiscard(true);
      return true;
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!navigation?.addListener) return;
    return navigation.addListener('beforeRemove', (e) => {
      if (!isDirtyRef.current || allowDiscardNavRef.current) return;
      e.preventDefault();
      pendingNavActionRef.current = e.data.action;
      setConfirmBackDiscard(true);
    });
  }, [navigation]);

  useEffect(() => {
    if (!activeRole || subScreensQuery.isLoading || subScreensQuery.isError) return;
    const nextFingerprint = fingerprintTeamMatrix(activeRole.permissions, subScreens);
    if (draftRoleId !== activeRole.roleId) {
      const nextMap = buildTeamPermissionDraftMap(activeRole.permissions, subScreens);
      setBaselineMap(nextMap); setDraftMap(nextMap); setDraftRoleId(activeRole.roleId); setBaselineFingerprint(nextFingerprint); setServerUpdatedWhileDirty(false); setSaveError(null);
      return;
    }
    const dirtyNow = computeChangedTeamPermissions(baselineMap, draftMap).length > 0;
    if (!dirtyNow) {
      if (nextFingerprint !== baselineFingerprint) {
        const nextMap = buildTeamPermissionDraftMap(activeRole.permissions, subScreens);
        setBaselineMap(nextMap); setDraftMap(nextMap); setBaselineFingerprint(nextFingerprint);
      }
      setServerUpdatedWhileDirty(false);
    } else if (nextFingerprint !== baselineFingerprint) {
      setServerUpdatedWhileDirty(true);
    }
  }, [activeRole, baselineFingerprint, baselineMap, draftMap, draftRoleId, subScreens, subScreensQuery.isError, subScreensQuery.isLoading]);

  const roleOptions: SearchSelectOption[] = useMemo(() => roles.map((r) => ({ id: String(r.roleId), title: r.roleName, subtitle: r.roleCode })), [roles]);
  const subScreenMetaMap = useMemo(() => {
    const m = new Map<string, TaskSubScreenMasterDto>();
    for (const s of subScreens) m.set(s.subScreenCode.toUpperCase(), s);
    return m;
  }, [subScreens]);
  const changedCodeSet = useMemo(() => new Set(changedItems.map((i) => i.subScreenCode)), [changedItems]);
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return Object.values(draftMap).filter((item) => {
      if (modifiedOnly && !changedCodeSet.has(item.subScreenCode)) return false;
      return !q || item.subScreenName.toLowerCase().includes(q) || item.subScreenCode.toLowerCase().includes(q);
    });
  }, [changedCodeSet, draftMap, modifiedOnly, search]);

  const isCatalogueUnavailable = matrixQuery.isLoading || subScreensQuery.isLoading || matrixQuery.isError || subScreensQuery.isError || subScreens.length === 0;
  const canSubmit = Boolean(activeRole) && canEditMatrix && isDirty && !isCatalogueUnavailable && !saveMutation.isPending;

  const handleToggle = (code: string, key: TeamPermissionFlagKey, value: boolean) => {
    if (!canEditMatrix || saveMutation.isPending) return;
    setSaveError(null);
    setDraftMap((prev) => (prev[code] ? { ...prev, [code]: { ...prev[code], [key]: value } } : prev));
  };

  const handleSave = async () => {
    if (!canSubmit || !activeRole) return;
    const validation = validateChangedTeamPermissionsAgainstCatalogue(changedItems, baselineMap, subScreenMetaMap);
    if (!validation.valid) {
      setSaveError(t('masters.teamPermissions.unsupportedGrantBlocked', { screens: validation.invalidSubScreens.join(', ') }));
      return;
    }
    const savingRoleId = activeRole.roleId;
    setSaveError(null);
    try {
      const updated = await saveMutation.mutateAsync({ roleId: savingRoleId, dto: { roleId: savingRoleId, permissions: changedItems } });
      if (selectedRoleIdRef.current !== savingRoleId) return;
      const nextMap = buildTeamPermissionDraftMap(updated.permissions, subScreens);
      setBaselineMap(nextMap); setDraftMap(nextMap); setBaselineFingerprint(fingerprintTeamMatrix(updated.permissions, subScreens)); setServerUpdatedWhileDirty(false);
    } catch (err) {
      if (selectedRoleIdRef.current === savingRoleId) setSaveError(getLocalizedErrorMessage(err));
    }
  };

  const reloadLatestFromServer = () => {
    if (!activeRole) return;
    const nextMap = buildTeamPermissionDraftMap(activeRole.permissions, subScreens);
    setBaselineMap(nextMap); setDraftMap(nextMap); setBaselineFingerprint(fingerprintTeamMatrix(activeRole.permissions, subScreens)); setServerUpdatedWhileDirty(false); setSaveError(null);
  };

  const handleSelectRole = (opt: SearchSelectOption) => {
    if (saveMutation.isPending) return;
    const nextId = Number(opt.id);
    if (nextId === selectedRoleId) return;
    if (isDirty) { setPendingRoleSwitch(nextId); return; }
    setSelectedRoleId(nextId);
  };

  const filterOptions: FilterChipOption[] = [
    { key: 'all', label: t('common.all') },
    { key: 'modified', label: `${t('masters.permissions.unsavedBadge')} (${changedItems.length})` },
  ];
  const hasDraft = draftRoleId !== null && Object.keys(draftMap).length > 0;
  const activeError = matrixQuery.isError ? matrixQuery.error : subScreensQuery.isError ? subScreensQuery.error : null;

  return (
    <ScreenLayout>
      <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
        <AppIconButton testID="team-perm-back" icon="ArrowLeft" accessibilityLabel={t('common.back')} onPress={() => (isDirty ? setConfirmBackDiscard(true) : onBack())} />
        <View style={styles.headerText}>
          <AppText variant="h3" weight="700">{t('masters.teamPermissions.title')}</AppText>
          <AppText variant="caption" tone="muted">{t('masters.teamPermissions.subtitle')}</AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!canEditMatrix ? <View style={[styles.banner, { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md }]}><AppText variant="caption" tone="secondary">{t('masters.teamPermissions.readOnlyNotice')}</AppText></View> : null}
        {(matrixQuery.isLoading || subScreensQuery.isLoading) && !hasDraft ? (
          <Skeleton height={160} />
        ) : activeError && !hasDraft ? (
          <ErrorState title={subScreensQuery.isError ? t('masters.teamPermissions.subScreensErrorTitle') : t('masters.teamPermissions.title')} message={getLocalizedErrorMessage(activeError)} onRetry={() => { if (matrixQuery.isError) void matrixQuery.refetch(); if (subScreensQuery.isError) void subScreensQuery.refetch(); }} />
        ) : roles.length === 0 ? (
          <EmptyState title={t('masters.teamPermissions.emptyTitle')} description={t('masters.teamPermissions.emptyDesc')} />
        ) : (
          <>
            <FormSearchSelect label={t('masters.teamPermissions.selectRole')} selectedId={activeRole ? String(activeRole.roleId) : undefined} options={roleOptions} onSelect={handleSelectRole} placeholder={t('masters.teamPermissions.selectRole')} />
            {activeError && hasDraft ? (
              <View style={[styles.bannerRow, { backgroundColor: theme.surface, borderColor: theme.danger, borderRadius: radius.md }]}>
                <AppText variant="caption" tone="secondary" style={{ flex: 1 }}>{getLocalizedErrorMessage(activeError)}</AppText>
                <AppButton size="sm" variant="secondary" label={t('common.retry')} onPress={() => { if (matrixQuery.isError) void matrixQuery.refetch(); if (subScreensQuery.isError) void subScreensQuery.refetch(); }} />
              </View>
            ) : null}
            {roleStatusNotice ? <View style={[styles.banner, { backgroundColor: theme.surface, borderColor: theme.warning, borderRadius: radius.md }]}><AppText variant="caption" tone="secondary">{roleStatusNotice}</AppText></View> : null}
            {serverUpdatedWhileDirty ? (
              <View style={[styles.bannerRow, { backgroundColor: theme.surface, borderColor: theme.warning, borderRadius: radius.md }]}>
                <AppText variant="caption" tone="secondary" style={{ flex: 1 }}>{t('masters.permissions.serverConflictNotice')}</AppText>
                <AppButton size="sm" variant="secondary" label={t('masters.permissions.reloadLatest')} onPress={reloadLatestFromServer} />
              </View>
            ) : null}
            {activeRole ? (
              <>
                <SearchBar value={search} onChangeText={setSearch} placeholder={t('masters.teamPermissions.searchPlaceholder')} />
                <FilterChips options={filterOptions} selectedKey={modifiedOnly ? 'modified' : 'all'} onSelect={(k) => setModifiedOnly(k === 'modified')} />
                {saveError ? <FormError error={saveError} /> : null}
                {visibleRows.length === 0 ? (
                  <EmptyState title={t('masters.teamPermissions.emptyScreensTitle')} description={t('masters.teamPermissions.emptyScreensDesc')} />
                ) : (
                  visibleRows.map((row) => (
                    <TeamRolePermissionRow key={row.subScreenCode} subScreenCode={row.subScreenCode} subScreenName={row.subScreenName} subScreenMeta={subScreenMetaMap.get(row.subScreenCode)} draft={row} isDirty={changedCodeSet.has(row.subScreenCode)} readOnly={!canEditMatrix || saveMutation.isPending} onToggle={handleToggle} />
                  ))
                )}
              </>
            ) : null}
          </>
        )}
      </ScrollView>

      {canEditMatrix && isDirty ? (
        <View style={[styles.footer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <AppButton testID="team-perm-save" variant="primary" label={t('masters.teamPermissions.saveAction', { count: changedItems.length })} onPress={() => void handleSave()} loading={saveMutation.isPending} disabled={!canSubmit} />
        </View>
      ) : null}

      <ConfirmationDialog
        visible={confirmBackDiscard || pendingRoleSwitch !== null}
        title={t('masters.common.discardChangesTitle')}
        message={t('masters.common.discardChangesMessage')}
        confirmLabel={t('masters.common.discard')}
        isDestructive
        onCancel={() => {
          pendingNavActionRef.current = null;
          allowDiscardNavRef.current = false;
          setConfirmBackDiscard(false);
          setPendingRoleSwitch(null);
        }}
        onConfirm={() => {
          if (pendingRoleSwitch !== null) {
            const nextId = pendingRoleSwitch;
            setPendingRoleSwitch(null);
            setSelectedRoleId(nextId);
            return;
          }
          setConfirmBackDiscard(false);
          allowDiscardNavRef.current = true;
          const pendingAction = pendingNavActionRef.current;
          pendingNavActionRef.current = null;
          if (pendingAction && navigation) {
            navigation.dispatch(pendingAction);
          } else {
            onBack();
          }
        }}
      />
    </ScreenLayout>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  headerText: { flex: 1, gap: 2 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  banner: { borderWidth: 1, padding: 10 },
  bannerRow: { borderWidth: 1, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1 },
});
