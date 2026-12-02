import React, { useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, Pressable, ScrollView } from 'react-native';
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
import { useSessionStore } from '@/engines/session/session.service';
import {
  useCreateDelegationMutation,
  useGrantableCatalogQuery,
  useRevokeDelegationMutation,
  useRoleDelegationsQuery,
} from '../hooks/useAdmin';

export const DelegationManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const canSee = useSessionStore((s) => s.canSee);
  const canRead =
    canSee('delegations.read') ||
    canSee('delegations.manage') ||
    canSee('admins.manage_delegations');
  const canManage = canSee('delegations.manage') || canSee('admins.manage_delegations');

  const [showCreate, setShowCreate] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [delegatee, setDelegatee] = useState<EmployeeItem | null>(null);
  const [roleTitle, setRoleTitle] = useState('Acting Division Lead');
  const [scopeId, setScopeId] = useState('');
  const [daysValid, setDaysValid] = useState('7');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: divisions = [] } = useDivisionsQuery();
  const { data: catalog } = useGrantableCatalogQuery(canManage);
  const { data: delegations = [], isLoading, isError, refetch } = useRoleDelegationsQuery(canRead);
  const createMutation = useCreateDelegationMutation();
  const revokeMutation = useRevokeDelegationMutation();

  const authorisedDivisions = catalog?.divisions ?? divisions;
  const activeScopeId = scopeId || authorisedDivisions[0]?.id || '';

  if (!canRead) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title="Access Restricted"
          message="Delegation view requires delegations.read or delegations.manage permission."
        />
      </View>
    );
  }

  const handleCreate = async () => {
    if (!delegatee) return;
    setErrorMsg(null);
    const days = Math.max(1, parseInt(daysValid, 10) || 7);
    const startsAtUtc = new Date().toISOString();
    const validUntilUtc = new Date(Date.now() + days * 86400000).toISOString();
    try {
      await createMutation.mutateAsync({
        delegateeId: delegatee.id,
        role: roleTitle.trim(),
        delegatedCapabilities: ['tasks.view', 'tasks.approve'],
        scopeType: 'division',
        scopeId: activeScopeId,
        startsAtUtc,
        validUntilUtc,
      });
      setShowCreate(false);
      setDelegatee(null);
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Unable to create delegation.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          Authority Delegations
        </AppText>
        {canManage ? (
          <AppButton label="+ Delegate" size="sm" onPress={() => setShowCreate(true)} />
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
          title="Unable to load delegations"
          message="Failed to fetch authority delegations."
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={delegations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState title="No delegations" description="No active or historical delegations." />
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
                <AppText variant="bodyMedium" weight="700">
                  {item.role}
                </AppText>
                <Badge
                  label={item.active ? 'Active' : item.revokedAtUtc ? 'Revoked' : 'Expired'}
                  tone={item.active ? 'success' : 'danger'}
                  size="sm"
                />
              </View>
              <AppText variant="caption" tone="secondary" style={{ marginTop: 4 }}>
                {item.delegatorName} → {item.delegateeName}
              </AppText>
              <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                Scope: {item.scope} · Expires: {new Date(item.validUntilUtc).toLocaleDateString()}
              </AppText>
              {canManage && item.active ? (
                <View style={styles.cardActions}>
                  <AppButton
                    label="Revoke"
                    size="sm"
                    variant="secondary"
                    onPress={() => setConfirmRevokeId(item.id)}
                    disabled={revokeMutation.isPending}
                  />
                </View>
              ) : null}
            </View>
          )}
        />
      )}

      <BottomSheet
        visible={showCreate}
        title="Create Authority Delegation"
        onClose={() => setShowCreate(false)}
      >
        <ScrollView style={{ maxHeight: 440 }}>
          <View style={styles.form}>
            <AppText variant="label" weight="700">
              Select Delegatee
            </AppText>
            <ScopedEmployeeSearchPicker
              selectionMode
              selectedRecipients={delegatee ? [delegatee] : []}
              onToggleRecipient={(emp) =>
                setDelegatee((prev) => (prev?.id === emp.id ? null : emp))
              }
              onRemoveRecipient={() => setDelegatee(null)}
              maxHeight={140}
              pageSize={6}
            />
            <FormTextInput
              label="Delegation Title"
              value={roleTitle}
              onChangeText={setRoleTitle}
              placeholder="Acting Division Lead"
            />
            <AppText variant="label" weight="700">
              Division Scope
            </AppText>
            <View style={styles.chipWrap}>
              {authorisedDivisions.map((d) => {
                const active = activeScopeId === d.id;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => setScopeId(d.id)}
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
            <FormTextInput
              label="Duration (days)"
              value={daysValid}
              onChangeText={setDaysValid}
              placeholder="7"
            />
            <AppButton
              label={createMutation.isPending ? 'Delegating...' : 'Grant Delegation'}
              onPress={handleCreate}
              disabled={
                createMutation.isPending || !delegatee || !roleTitle.trim() || !activeScopeId
              }
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmRevokeId)}
        title="Revoke Delegation?"
        message="Revoking this delegation immediately terminates the delegatee's acting authority."
        confirmLabel="Revoke"
        isDestructive
        onCancel={() => setConfirmRevokeId(null)}
        onConfirm={async () => {
          if (!confirmRevokeId) return;
          setErrorMsg(null);
          try {
            await revokeMutation.mutateAsync(confirmRevokeId);
          } catch (err: any) {
            setErrorMsg(err?.detail || err?.message || 'Unable to revoke delegation.');
          } finally {
            setConfirmRevokeId(null);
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
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorBox: { marginHorizontal: 16, padding: 10, borderRadius: 8, marginBottom: 4 },
  form: { gap: 10, paddingBottom: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
});
