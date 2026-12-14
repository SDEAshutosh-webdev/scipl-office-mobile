import React, { useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator, ScrollView } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { ScopedEmployeeSearchPicker } from '@/features/employees/components/ScopedEmployeeSearchPicker';
import { EmployeeItem } from '@/features/employees/types/employee.types';
import { useDivisionsQuery } from '@/features/divisions/hooks/useDivisions';
import { useTeamsQuery } from '@/features/teams/hooks/useTeams';
import { useProjectsQuery } from '@/features/projects/hooks/useProjects';
import { useSessionStore } from '@/engines/session/session.service';
import { ALL_SYSTEM_CAPABILITIES } from '../repositories/admin.repository';
import {
  useAssignScopedRoleMutation,
  useCreateCustomRoleMutation,
  useCustomRolesQuery,
  useGrantableCatalogQuery,
  useToggleCustomRoleStatusMutation,
} from '../hooks/useAdmin';
import { AdminScopeType, CustomRoleDefinition } from '../types/admin.types';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';

export const RoleManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const canSee = useSessionStore((s) => s.canSee);
  const organisationId = useSessionStore((s) => s.organisationId) || 'org-scipl';
  const canReadRoles = canSee('roles.read') || canSee('roles.manage');
  const canManageRoles = canSee('roles.manage');

  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState<CustomRoleDefinition | null>(null);
  const [confirmToggleRole, setConfirmToggleRole] = useState<CustomRoleDefinition | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [selectedCaps, setSelectedCaps] = useState<string[]>(['tasks.view']);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeItem | null>(null);
  const [scopeType, setScopeType] = useState<AdminScopeType>('division');
  const [scopeId, setScopeId] = useState('');
  const [errorValue, setErrorValue] = useState<unknown>(null);
  const errorMsg = errorValue ? getLocalizedErrorMessage(errorValue, language) : null;

  const { data: roles = [], isLoading, isError, error, refetch } = useCustomRolesQuery(canReadRoles);
  const { data: catalog } = useGrantableCatalogQuery(canManageRoles);
  const { data: divisions = [] } = useDivisionsQuery();
  const { data: teams = [] } = useTeamsQuery();
  const { data: projects = [] } = useProjectsQuery();

  const createRoleMutation = useCreateCustomRoleMutation();
  const toggleStatusMutation = useToggleCustomRoleStatusMutation();
  const assignRoleMutation = useAssignScopedRoleMutation();

  const grantableCapItems = useMemo(() => {
    const allowedSet = new Set(catalog?.grantableCapabilities ?? []);
    if (allowedSet.size === 0) return ALL_SYSTEM_CAPABILITIES;
    return ALL_SYSTEM_CAPABILITIES.filter((c) => allowedSet.has(c.key));
  }, [catalog]);

  const scopeOptions = useMemo(() => {
    if (scopeType === 'organisation') {
      return [{ id: organisationId, label: `Organisation (${organisationId})` }];
    }
    if (scopeType === 'division') {
      return (catalog?.divisions ?? divisions).map((d) => ({ id: d.id, label: d.name }));
    }
    if (scopeType === 'team') {
      return teams.map((t) => ({ id: t.id, label: `${t.name} (${t.divisionName})` }));
    }
    if (scopeType === 'project') {
      return projects.map((p) => ({ id: p.id, label: `${p.name} (${p.divisionName})` }));
    }
    if (scopeType === 'self' && selectedEmployee) {
      return [{ id: selectedEmployee.id, label: `Self (${selectedEmployee.name})` }];
    }
    return [];
  }, [scopeType, organisationId, catalog, divisions, teams, projects, selectedEmployee]);

  if (!canReadRoles) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title={t('admin.accessRestricted')}
          message={t('errors.accessDenied')}
        />
      </View>
    );
  }

  const toggleCap = (cap: string) => {
    setSelectedCaps((prev) =>
      prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]
    );
  };

  const handleCreateRole = async () => {
    setErrorValue(null);
    try {
      await createRoleMutation.mutateAsync({
        code: code.trim(),
        name: name.trim(),
        capabilities: selectedCaps,
      });
      setShowCreate(false);
      setCode('');
      setName('');
    } catch (err: unknown) {
      setErrorValue(err);
    }
  };

  const handleAssignRole = async () => {
    if (!showAssign || !selectedEmployee) return;
    setErrorValue(null);
    const resolvedScopeId = scopeId || scopeOptions[0]?.id || '';
    try {
      await assignRoleMutation.mutateAsync({
        employeeId: selectedEmployee.id,
        roleId: showAssign.id,
        scopeType,
        scopeId: resolvedScopeId,
      });
      setShowAssign(null);
      setSelectedEmployee(null);
      setScopeId('');
    } catch (err: unknown) {
      setErrorValue(err);
    }
  };

  const allowedScopeTypes: AdminScopeType[] = catalog?.hasOrganisationScope
    ? ['organisation', 'division', 'team', 'project', 'self']
    : ['division', 'team', 'project', 'self'];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          {t('admin.roleManagement')}
        </AppText>
        {canManageRoles ? (
          <AppButton label={`+ ${t('admin.createRoleBtn')}`} size="sm" onPress={() => setShowCreate(true)} />
        ) : null}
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
          title={t('admin.unableToLoadRoles')}
          error={error}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={roles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState title={t('admin.noRoles')} description={t('admin.noRolesDesc')} />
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
                    {item.name} ({item.code})
                  </AppText>
                  <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                    {item.capabilities.length} capabilities · {item.isSystemRole ? 'System' : 'Custom'}
                  </AppText>
                </View>
                <Badge
                  label={item.isActive ? 'Active' : 'Inactive'}
                  tone={item.isActive ? 'success' : 'danger'}
                  size="sm"
                />
              </View>
              <AppText variant="caption" tone="secondary" style={{ marginTop: 6 }}>
                {item.capabilities.join(', ')}
              </AppText>
              {canManageRoles ? (
                <View style={styles.cardActions}>
                  <AppButton
                    label="Assign Scope"
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      setScopeType('division');
                      setScopeId('');
                      setSelectedEmployee(null);
                      setShowAssign(item);
                    }}
                  />
                  <AppButton
                    label={item.isActive ? 'Deactivate' : 'Activate'}
                    size="sm"
                    variant="secondary"
                    onPress={() => setConfirmToggleRole(item)}
                  />
                </View>
              ) : null}
            </View>
          )}
        />
      )}

      <BottomSheet
        visible={showCreate}
        title="Create Custom Role"
        onClose={() => setShowCreate(false)}
      >
        <ScrollView style={{ maxHeight: 420 }}>
          <View style={styles.form}>
            <FormTextInput
              label="Role Code"
              value={code}
              onChangeText={setCode}
              placeholder="e.g. FIELD_AUDITOR"
            />
            <FormTextInput
              label="Role Name"
              value={name}
              onChangeText={setName}
              placeholder="Field Quality Auditor"
            />
            <AppText variant="label" weight="700">
              Grantable Capabilities ({selectedCaps.length} selected)
            </AppText>
            <View style={styles.chipWrap}>
              {grantableCapItems.map((cap) => {
                const active = selectedCaps.includes(cap.key);
                return (
                  <Pressable
                    key={cap.key}
                    onPress={() => toggleCap(cap.key)}
                    style={[
                      styles.capChip,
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
                      {cap.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppButton
              label={createRoleMutation.isPending ? 'Creating...' : 'Create Role'}
              onPress={handleCreateRole}
              disabled={
                createRoleMutation.isPending ||
                !code.trim() ||
                !name.trim() ||
                selectedCaps.length === 0
              }
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(showAssign)}
        title={`Assign ${showAssign?.name ?? 'Role'}`}
        onClose={() => setShowAssign(null)}
      >
        <ScrollView style={{ maxHeight: 440 }}>
          <View style={styles.form}>
            <AppText variant="label" weight="700">
              Select Employee
            </AppText>
            <ScopedEmployeeSearchPicker
              selectionMode
              selectedRecipients={selectedEmployee ? [selectedEmployee] : []}
              onToggleRecipient={(emp) => {
                setSelectedEmployee((prev) => (prev?.id === emp.id ? null : emp));
                if (scopeType === 'self') setScopeId(emp.id);
              }}
              onRemoveRecipient={() => setSelectedEmployee(null)}
              maxHeight={140}
              pageSize={6}
            />
            <AppText variant="label" weight="700">
              Authorised Scope Type
            </AppText>
            <View style={styles.chipWrap}>
              {allowedScopeTypes.map((st) => (
                <Pressable
                  key={st}
                  onPress={() => {
                    setScopeType(st);
                    setScopeId('');
                  }}
                  style={[
                    styles.capChip,
                    {
                      backgroundColor: scopeType === st ? theme.primaryLight : theme.background,
                      borderColor: scopeType === st ? theme.primary : theme.border,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    color={scopeType === st ? theme.primary : theme.textSecondary}
                    weight="600"
                  >
                    {st}
                  </AppText>
                </Pressable>
              ))}
            </View>
            <AppText variant="label" weight="700">
              Target Scope
            </AppText>
            <View style={styles.chipWrap}>
              {scopeOptions.map((opt) => {
                const active = (scopeId || scopeOptions[0]?.id) === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setScopeId(opt.id)}
                    style={[
                      styles.capChip,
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
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            <AppButton
              label={assignRoleMutation.isPending ? 'Assigning...' : 'Assign Scoped Role'}
              onPress={handleAssignRole}
              disabled={
                assignRoleMutation.isPending ||
                !selectedEmployee ||
                !(scopeId || scopeOptions[0]?.id)
              }
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmToggleRole)}
        title={confirmToggleRole?.isActive ? t('admin.deactivateRoleTitle') : t('admin.reactivateRoleTitle')}
        message={
          confirmToggleRole?.isActive
            ? t('admin.deactivateRoleMsg', { name: confirmToggleRole.name })
            : t('admin.reactivateRoleMsg', { name: confirmToggleRole?.name ?? '' })
        }
        confirmLabel={confirmToggleRole?.isActive ? t('admin.deactivate') : t('admin.reactivate')}
        isDestructive={Boolean(confirmToggleRole?.isActive)}
        onCancel={() => setConfirmToggleRole(null)}
        onConfirm={async () => {
          if (!confirmToggleRole) return;
          setErrorValue(null);
          try {
            await toggleStatusMutation.mutateAsync({
              roleId: confirmToggleRole.id,
              isActive: !confirmToggleRole.isActive,
            });
          } catch (err: unknown) {
            setErrorValue(err);
          } finally {
            setConfirmToggleRole(null);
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
  listContent: { padding: 16, gap: 10 },
  card: { padding: 14, borderWidth: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorBox: { marginHorizontal: 16, padding: 10, borderRadius: 8, marginBottom: 4 },
  form: { gap: 10, paddingBottom: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  capChip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
});
