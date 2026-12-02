import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { useSessionStore } from '@/engines/session/session.service';
import { AdminScopeType } from '../types/admin.types';
import {
  useAssignScopedRoleMutation,
  useCreateCustomRoleMutation,
  useCustomRolesQuery,
  useToggleCustomRoleStatusMutation,
} from '../hooks/useAdmin';
import { CustomRoleDefinition } from '../types/admin.types';

const AVAILABLE_CAPS = [
  'dashboard.view',
  'tasks.view',
  'tasks.assign',
  'tasks.review',
  'tasks.approve',
  'divisions.view',
  'employees.view',
  'attendance.view',
  'analytics.compare',
  'analytics.trends',
  'roles.read',
] as const;

export const RoleManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const canSee = useSessionStore((s) => s.canSee);
  const canReadRoles = canSee('roles.read') || canSee('roles.manage');
  const canManageRoles = canSee('roles.manage');

  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState<CustomRoleDefinition | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [selectedCaps, setSelectedCaps] = useState<string[]>(['tasks.view', 'divisions.view']);
  const [employeeId, setEmployeeId] = useState('');
  const [scopeType, setScopeType] = useState<AdminScopeType>('division');
  const [scopeId, setScopeId] = useState('1');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: roles = [], isLoading, isError, refetch } = useCustomRolesQuery(canReadRoles);
  const createRoleMutation = useCreateCustomRoleMutation();
  const toggleStatusMutation = useToggleCustomRoleStatusMutation();
  const assignRoleMutation = useAssignScopedRoleMutation();

  if (!canReadRoles) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title="Access Restricted"
          message="Role management requires roles.read or roles.manage permission."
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
    setErrorMsg(null);
    try {
      await createRoleMutation.mutateAsync({
        code: code.trim(),
        name: name.trim(),
        capabilities: selectedCaps,
      });
      setShowCreate(false);
      setCode('');
      setName('');
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Unable to create custom role.');
    }
  };

  const handleAssignRole = async () => {
    if (!showAssign) return;
    setErrorMsg(null);
    try {
      await assignRoleMutation.mutateAsync({
        employeeId: employeeId.trim(),
        roleId: showAssign.id,
        scopeType,
        scopeId: scopeId.trim(),
      });
      setShowAssign(null);
      setEmployeeId('');
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Unable to assign scoped role.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          Custom Roles & Scoped RBAC
        </AppText>
        {canManageRoles ? (
          <AppButton label="+ Create Role" size="sm" onPress={() => setShowCreate(true)} />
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
          title="Unable to load roles"
          message="Failed to fetch role definitions."
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={roles}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState title="No roles" description="Create a custom role to begin." />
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
                    onPress={() => setShowAssign(item)}
                  />
                  <AppButton
                    label={item.isActive ? 'Deactivate' : 'Activate'}
                    size="sm"
                    variant="secondary"
                    onPress={() =>
                      toggleStatusMutation.mutate({ roleId: item.id, isActive: !item.isActive })
                    }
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
            Capabilities (Preview: {selectedCaps.length} selected)
          </AppText>
          <View style={styles.chipWrap}>
            {AVAILABLE_CAPS.map((cap) => {
              const active = selectedCaps.includes(cap);
              return (
                <Pressable
                  key={cap}
                  onPress={() => toggleCap(cap)}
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
                    {cap}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
          <AppButton
            label={createRoleMutation.isPending ? 'Creating...' : 'Create Role'}
            onPress={handleCreateRole}
            disabled={createRoleMutation.isPending || !code.trim() || !name.trim() || selectedCaps.length === 0}
          />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(showAssign)}
        title={`Assign ${showAssign?.name ?? 'Role'}`}
        onClose={() => setShowAssign(null)}
      >
        <View style={styles.form}>
          <FormTextInput
            label="Target Employee ID"
            value={employeeId}
            onChangeText={setEmployeeId}
            placeholder="Employee ID"
          />
          <AppText variant="label" weight="700">
            Scope Type
          </AppText>
          <View style={styles.chipWrap}>
            {(['organisation', 'division', 'team', 'project', 'self'] as const).map((st) => (
              <Pressable
                key={st}
                onPress={() => setScopeType(st)}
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
          <FormTextInput
            label="Scope ID"
            value={scopeId}
            onChangeText={setScopeId}
            placeholder="e.g. 1 or org-scipl"
          />
          <AppButton
            label={assignRoleMutation.isPending ? 'Assigning...' : 'Assign Scoped Role'}
            onPress={handleAssignRole}
            disabled={assignRoleMutation.isPending || !employeeId.trim() || !scopeId.trim()}
          />
        </View>
      </BottomSheet>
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
