import React, { useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, Pressable, ScrollView } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { ScopedEmployeeSearchPicker } from '@/features/employees/components/ScopedEmployeeSearchPicker';
import { EmployeeItem } from '@/features/employees/types/employee.types';
import { useSessionStore } from '@/engines/session/session.service';
import { useDivisionsQuery } from '@/features/divisions/hooks/useDivisions';
import { useTeamsQuery } from '@/features/teams/hooks/useTeams';
import {
  useAdminEmployeesQuery,
  useOnboardEmployeeMutation,
  useSetEmployeeActivationMutation,
} from '../hooks/useAdmin';
import { AdminEmployeeRecord } from '../types/admin.types';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';

export const EmployeeManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const canSee = useSessionStore((s) => s.canSee);
  const canManageEmployees = canSee('employees.manage');

  const [search, setSearch] = useState('');
  const [showOnboard, setShowOnboard] = useState(false);
  const [confirmActivationTarget, setConfirmActivationTarget] =
    useState<AdminEmployeeRecord | null>(null);
  const [employeeCode, setEmployeeCode] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [reportingManager, setReportingManager] = useState<EmployeeItem | null>(null);
  const [errorValue, setErrorValue] = useState<unknown>(null);
  const errorMsg = errorValue ? getLocalizedErrorMessage(errorValue, language) : null;

  const { data: divisions = [] } = useDivisionsQuery();
  const activeDivId = divisionId || divisions[0]?.id || '';
  const { data: teams = [] } = useTeamsQuery(activeDivId ? { divisionId: activeDivId } : undefined);
  const { data: employees = [], isLoading, isError, error, refetch } = useAdminEmployeesQuery(canManageEmployees);
  const onboardMutation = useOnboardEmployeeMutation();
  const activationMutation = useSetEmployeeActivationMutation();

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q) ||
        e.divisionName.toLowerCase().includes(q)
    );
  }, [employees, search]);

  if (!canManageEmployees) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title={t('admin.accessRestricted')}
          message={t('errors.accessDenied')}
        />
      </View>
    );
  }

  const handleOnboard = async () => {
    setErrorValue(null);
    try {
      await onboardMutation.mutateAsync({
        employeeCode: employeeCode.trim(),
        name: name.trim(),
        designation: designation.trim() || 'Employee',
        phone: phone.trim(),
        divisionId: activeDivId,
        teamId: teamId || undefined,
        reportingManagerId: reportingManager?.id,
        createAccount: true,
      });
      setShowOnboard(false);
      setEmployeeCode('');
      setName('');
      setDesignation('');
      setPhone('');
      setTeamId('');
      setReportingManager(null);
    } catch (err: unknown) {
      setErrorValue(err);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          {t('admin.employeeManagement')}
        </AppText>
        <AppButton label={`+ ${t('admin.onboardBtn')}`} size="sm" onPress={() => setShowOnboard(true)} />
      </View>

      <View style={styles.searchWrap}>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder={t('admin.searchEmployeesPlaceholder')}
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
          title={t('admin.unableToLoadEmployees')}
          error={error}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={filteredEmployees}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          initialNumToRender={15}
          ListEmptyComponent={
            <EmptyState title={t('admin.noEmployees')} description={t('admin.noEmployeesDesc')} />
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
                    {item.name} ({item.employeeCode})
                  </AppText>
                  <AppText variant="caption" tone="secondary">
                    {item.designation} · {item.divisionName}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    Account: {item.accountId ?? 'None'} · {item.verificationStatus}
                  </AppText>
                </View>
                <Badge
                  label={item.isActive ? 'Active' : 'Deactivated'}
                  tone={item.isActive ? 'success' : 'danger'}
                  size="sm"
                />
              </View>
              <View style={styles.cardActions}>
                <AppButton
                  label={item.isActive ? 'Deactivate' : 'Activate'}
                  size="sm"
                  variant={item.isActive ? 'secondary' : 'primary'}
                  onPress={() => setConfirmActivationTarget(item)}
                  disabled={activationMutation.isPending}
                />
              </View>
            </View>
          )}
        />
      )}

      <BottomSheet
        visible={showOnboard}
        title="Onboard Employee"
        onClose={() => setShowOnboard(false)}
      >
        <ScrollView style={{ maxHeight: 450 }}>
          <View style={styles.form}>
            <FormTextInput
              label="Employee Code"
              value={employeeCode}
              onChangeText={setEmployeeCode}
              placeholder="e.g. SC-301"
            />
            <FormTextInput
              label="Full Name"
              value={name}
              onChangeText={setName}
              placeholder="Employee full name"
            />
            <FormTextInput
              label="Designation"
              value={designation}
              onChangeText={setDesignation}
              placeholder="e.g. Site Engineer"
            />
            <FormTextInput
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 98000 00000"
            />
            <AppText variant="label" weight="700">
              Division
            </AppText>
            <View style={styles.chipWrap}>
              {divisions.map((d) => {
                const active = activeDivId === d.id;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => {
                      setDivisionId(d.id);
                      setTeamId('');
                    }}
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
            {teams.length > 0 ? (
              <>
                <AppText variant="label" weight="700">
                  Team (Optional)
                </AppText>
                <View style={styles.chipWrap}>
                  {teams.map((t) => {
                    const active = teamId === t.id;
                    return (
                      <Pressable
                        key={t.id}
                        onPress={() => setTeamId(active ? '' : t.id)}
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
                          {t.name}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
            <AppText variant="label" weight="700">
              Reporting Manager (Optional)
            </AppText>
            <ScopedEmployeeSearchPicker
              selectionMode
              selectedRecipients={reportingManager ? [reportingManager] : []}
              onToggleRecipient={(emp) =>
                setReportingManager((prev) => (prev?.id === emp.id ? null : emp))
              }
              onRemoveRecipient={() => setReportingManager(null)}
              maxHeight={130}
              pageSize={6}
            />
            <AppButton
              label={onboardMutation.isPending ? 'Onboarding...' : 'Create Employee & Account'}
              onPress={handleOnboard}
              disabled={
                onboardMutation.isPending ||
                !employeeCode.trim() ||
                !name.trim() ||
                !phone.trim() ||
                !activeDivId
              }
            />
          </View>
        </ScrollView>
      </BottomSheet>

      <ConfirmationDialog
        visible={Boolean(confirmActivationTarget)}
        title={
          confirmActivationTarget?.isActive ? 'Deactivate Employee?' : 'Activate Employee?'
        }
        message={
          confirmActivationTarget?.isActive
            ? t('admin.deactivateEmployeeMsg', { name: confirmActivationTarget.name })
            : t('admin.activateEmployeeMsg', { name: confirmActivationTarget?.name ?? '' })
        }
        confirmLabel={confirmActivationTarget?.isActive ? t('admin.deactivate') : t('admin.activate')}
        isDestructive={Boolean(confirmActivationTarget?.isActive)}
        onCancel={() => setConfirmActivationTarget(null)}
        onConfirm={async () => {
          if (!confirmActivationTarget) return;
          setErrorValue(null);
          try {
            await activationMutation.mutateAsync({
              employeeId: confirmActivationTarget.id,
              isActive: !confirmActivationTarget.isActive,
            });
          } catch (err: unknown) {
            setErrorValue(err);
          } finally {
            setConfirmActivationTarget(null);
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
  searchWrap: { paddingHorizontal: 16, paddingBottom: 8 },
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
