import React, { useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { useSessionStore } from '@/engines/session/session.service';
import { useDivisionsQuery } from '@/features/divisions/hooks/useDivisions';
import {
  useAdminEmployeesQuery,
  useOnboardEmployeeMutation,
  useSetEmployeeActivationMutation,
} from '../hooks/useAdmin';
import { AdminEmployeeRecord } from '../types/admin.types';

export const EmployeeManagementScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const canSee = useSessionStore((s) => s.canSee);
  const canManageEmployees = canSee('employees.manage');

  const [showOnboard, setShowOnboard] = useState(false);
  const [employeeCode, setEmployeeCode] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [phone, setPhone] = useState('');
  const [divisionId, setDivisionId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: divisions = [] } = useDivisionsQuery();
  const { data: employees = [], isLoading, isError, refetch } = useAdminEmployeesQuery(canManageEmployees);
  const onboardMutation = useOnboardEmployeeMutation();
  const activationMutation = useSetEmployeeActivationMutation();

  if (!canManageEmployees) {
    return (
      <View style={[styles.container, { backgroundColor: theme.background }]}>
        <ErrorState
          title="Access Restricted"
          message="Employee onboarding and lifecycle management requires employees.manage permission."
        />
      </View>
    );
  }

  const handleOnboard = async () => {
    setErrorMsg(null);
    try {
      await onboardMutation.mutateAsync({
        employeeCode: employeeCode.trim(),
        name: name.trim(),
        designation: designation.trim() || 'Employee',
        phone: phone.trim(),
        divisionId: divisionId.trim() || divisions[0]?.id || '',
        createAccount: true,
      });
      setShowOnboard(false);
      setEmployeeCode('');
      setName('');
      setDesignation('');
      setPhone('');
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Onboarding failed.');
    }
  };

  const handleToggleActive = async (item: AdminEmployeeRecord) => {
    setErrorMsg(null);
    try {
      await activationMutation.mutateAsync({
        employeeId: item.id,
        isActive: !item.isActive,
      });
    } catch (err: any) {
      setErrorMsg(err?.detail || err?.message || 'Unable to update employee status.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h3" weight="700">
          Employee Onboarding & Staff
        </AppText>
        <AppButton label="+ Onboard" size="sm" onPress={() => setShowOnboard(true)} />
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
          title="Failed to load employees"
          message="Unable to load employee administration records."
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState title="No employees" description="Onboard employees to get started." />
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
                  onPress={() => handleToggleActive(item)}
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
          <FormTextInput
            label="Division ID"
            value={divisionId || divisions[0]?.id || ''}
            onChangeText={setDivisionId}
            placeholder="Division ID"
          />
          <AppButton
            label={onboardMutation.isPending ? 'Onboarding...' : 'Create Employee & Account'}
            onPress={handleOnboard}
            disabled={onboardMutation.isPending || !employeeCode.trim() || !name.trim() || !phone.trim()}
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
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  errorBox: { marginHorizontal: 16, padding: 10, borderRadius: 8, marginBottom: 4 },
  form: { gap: 12, paddingBottom: 16 },
});
