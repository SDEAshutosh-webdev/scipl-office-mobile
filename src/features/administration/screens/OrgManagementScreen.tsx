import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { useSessionStore } from '@/engines/session/session.service';
import { useDivisionsQuery } from '@/features/divisions/hooks/useDivisions';
import { useTeamsQuery } from '@/features/teams/hooks/useTeams';
import { useProjectsQuery } from '@/features/projects/hooks/useProjects';
import {
  useAdminDepartmentsQuery,
  useDeleteOrgUnitMutation,
  useUpsertOrgUnitMutation,
} from '../hooks/useAdmin';
import { AdminOrgUnitUpsertRequest } from '../types/admin.types';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';

type UnitTab = AdminOrgUnitUpsertRequest['unitType'];

export const OrgManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const canSee = useSessionStore((s) => s.canSee);
  const canManageOrg =
    canSee('org.units.manage') ||
    canSee('divisions.manage') ||
    canSee('teams.manage') ||
    canSee('projects.manage');

  const [activeTab, setActiveTab] = useState<UnitTab>('division');
  const [showCreate, setShowCreate] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [errorValue, setErrorValue] = useState<unknown>(null);
  const errorMsg = errorValue ? getLocalizedErrorMessage(errorValue, language) : null;

  const divisionsQuery = useDivisionsQuery();
  const departmentsQuery = useAdminDepartmentsQuery(canManageOrg || canSee('divisions.view'));
  const teamsQuery = useTeamsQuery();
  const projectsQuery = useProjectsQuery();
  const upsertMutation = useUpsertOrgUnitMutation();
  const deleteMutation = useDeleteOrgUnitMutation();

  if (!canManageOrg) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title={t('admin.accessRestricted')}
          message={t('errors.accessDenied')}
        />
      </View>
    );
  }

  const divisions = divisionsQuery.data ?? [];
  const departments = departmentsQuery.data ?? [];
  const teams = teamsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const activeDivId = divisionId || divisions[0]?.id || '';

  const isLoading =
    activeTab === 'division'
      ? divisionsQuery.isLoading
      : activeTab === 'department'
        ? departmentsQuery.isLoading
        : activeTab === 'team'
          ? teamsQuery.isLoading
          : projectsQuery.isLoading;

  const isError =
    activeTab === 'division'
      ? divisionsQuery.isError
      : activeTab === 'department'
        ? departmentsQuery.isError
        : activeTab === 'team'
          ? teamsQuery.isError
          : projectsQuery.isError;

  const listData: Array<{ id: string; title: string; subtitle: string; badge: string }> =
    activeTab === 'division'
      ? divisions.map((d) => ({
          id: d.id,
          title: d.name,
          subtitle: `Code: ${d.code} · Lead: ${d.leader.name}`,
          badge: `${d.peopleCount} staff`,
        }))
      : activeTab === 'department'
        ? departments.map((d) => ({
            id: d.id,
            title: d.name,
            subtitle: `${d.code} · ${d.divisionName}`,
            badge: d.isActive ? 'Active' : 'Inactive',
          }))
        : activeTab === 'team'
          ? teams.map((t) => ({
              id: t.id,
              title: t.name,
              subtitle: `${t.divisionName} · Lead: ${t.lead.name}`,
              badge: `${t.memberCount} members`,
            }))
          : projects.map((p) => ({
              id: p.id,
              title: p.name,
              subtitle: `${p.divisionName} · Manager: ${p.manager.name}`,
              badge: `${p.completionPercentage}%`,
            }));

  const handleSave = async () => {
    setErrorValue(null);
    try {
      await upsertMutation.mutateAsync({
        unitType: activeTab,
        name: name.trim(),
        code: code.trim() || undefined,
        divisionId: activeTab === 'division' ? undefined : activeDivId,
      });
      setShowCreate(false);
      setName('');
      setCode('');
    } catch (err: unknown) {
      setErrorValue(err);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          {t('admin.orgManagement')}
        </AppText>
        <AppButton label={`+ ${t('admin.addUnitBtn')}`} size="sm" onPress={() => setShowCreate(true)} />
      </View>

      <View style={styles.tabs}>
        <SegmentedTabs
          tabs={[
            { key: 'division', label: t('home.divisions'), count: divisions.length },
            { key: 'department', label: t('admin.deptsTab'), count: departments.length },
            { key: 'team', label: t('org.teamsTitle'), count: teams.length },
            { key: 'project', label: t('org.projectsTitle'), count: projects.length },
          ]}
          activeKey={activeTab}
          onChange={(k) => {
            setErrorValue(null);
            setActiveTab(k as UnitTab);
          }}
        />
      </View>

      {errorMsg ? (
        <View style={[styles.errorBox, { backgroundColor: theme.dangerLight }]}>
          <AppText variant="captionMedium" color={theme.danger}>
            {errorMsg}
          </AppText>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : isError ? (
        <ErrorState
          title={t('admin.unableToLoadUnits')}
          error={
            activeTab === 'division'
              ? divisionsQuery.error
              : activeTab === 'department'
                ? departmentsQuery.error
                : activeTab === 'team'
                  ? teamsQuery.error
                  : projectsQuery.error
          }
          onRetry={() => divisionsQuery.refetch()}
        />
      ) : (
        <FlatList
          data={listData}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState title={t('admin.noUnits')} description={t('common.noData')} />
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyMedium" weight="700">
                    {item.title}
                  </AppText>
                  <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                    {item.subtitle}
                  </AppText>
                </View>
                <Badge label={item.badge} tone="info" size="sm" />
              </View>
              <View style={styles.cardActions}>
                <Pressable onPress={() => setConfirmDeleteId(item.id)} hitSlop={8}>
                  <AppText variant="captionMedium" color={theme.danger} weight="600">
                    Delete
                  </AppText>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <BottomSheet
        visible={showCreate}
        title={`Create ${activeTab}`}
        onClose={() => setShowCreate(false)}
      >
        <ScrollView style={{ maxHeight: 400 }}>
          <View style={styles.form}>
            <FormTextInput
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder={`Enter ${activeTab} name`}
            />
            {(activeTab === 'division' || activeTab === 'department') && (
              <FormTextInput
                label="Code"
                value={code}
                onChangeText={setCode}
                placeholder="e.g. CIV-01"
              />
            )}
            {activeTab !== 'division' && (
              <>
                <AppText variant="label" weight="700">
                  Parent Division
                </AppText>
                <View style={styles.chipWrap}>
                  {divisions.map((d) => {
                    const active = activeDivId === d.id;
                    return (
                      <Pressable
                        key={d.id}
                        onPress={() => setDivisionId(d.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? theme.primaryLight : theme.background,
                            borderColor: active ? theme.primary : theme.border,
                          },
                        ]}
                      >
                        <AppText
                          variant="caption"
                          color={active ? theme.primary : theme.textSecondary}
                          weight="600"
                        >
                          {d.name}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
            <AppButton
              label={upsertMutation.isPending ? 'Saving...' : 'Save Unit'}
              onPress={handleSave}
              disabled={upsertMutation.isPending || !name.trim()}
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmDeleteId)}
        title={t('admin.deleteUnitTitle')}
        message={t('admin.deleteUnitMsg')}
        confirmLabel={t('common.delete')}
        isDestructive
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={async () => {
          if (!confirmDeleteId) return;
          setErrorValue(null);
          try {
            await deleteMutation.mutateAsync({ unitType: activeTab, id: confirmDeleteId });
          } catch (err: unknown) {
            setErrorValue(err);
          } finally {
            setConfirmDeleteId(null);
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  tabs: { paddingHorizontal: 16, paddingBottom: 8 },
  listContent: { padding: 16, gap: 10 },
  card: { padding: 14, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 8 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorBox: { marginHorizontal: 16, padding: 10, borderRadius: 8, marginBottom: 4 },
  form: { gap: 12, paddingBottom: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
});
