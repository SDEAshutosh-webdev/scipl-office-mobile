import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useCapabilityMatrixQuery, useRoleDelegationsQuery } from '../hooks/useAdmin';
import { useSessionStore } from '@/engines/session/session.service';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { CapabilityMatrixItem } from '../types/admin.types';
import { useTranslation } from '@/i18n';

export const AdminMatrixScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const profile = useSessionStore((s) => s.profile);
  const canSee = useSessionStore((s) => s.canSee);
  const primaryRole = profile?.roleAssignments[0];

  const canManageOrg =
    canSee('org.units.manage') ||
    canSee('divisions.manage') ||
    canSee('teams.manage') ||
    canSee('projects.manage');
  const canManageEmployees = canSee('employees.manage');
  const canManageRoles = canSee('roles.read') || canSee('roles.manage');
  const canManageDelegations =
    canSee('delegations.read') ||
    canSee('delegations.manage') ||
    canSee('admins.manage_delegations');
  const canViewAudit = canSee('audit.view') || canSee('admin.audit.view');

  const { data: matrix, isLoading: isMatrixLoading } = useCapabilityMatrixQuery();
  const { data: delegations } = useRoleDelegationsQuery(canManageDelegations);

  if (isMatrixLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  const groupedMatrix = (matrix || []).reduce((acc, item) => {
    acc[item.category] = acc[item.category] || [];
    acc[item.category].push(item);
    return acc;
  }, {} as Record<string, CapabilityMatrixItem[]>);

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      {/* Current Workspace & Role Card */}
      <View
        style={[
          styles.workspaceCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" tone="muted">Active Organisation</AppText>
            <AppText variant="h3" weight="700">
              {primaryRole?.roleName || primaryRole?.roleCode || 'Standard Access'}
            </AppText>
          </View>
          <Badge
            label={primaryRole?.scopeType || 'organisation'}
            tone="info"
            size="sm"
          />
        </View>

        <View style={[styles.workspaceFooter, { borderTopColor: theme.border }]}>
          <AppText variant="caption" tone="secondary">
            Role Code: <AppText variant="caption" weight="700">{primaryRole?.roleCode || 'NONE'}</AppText> • Version: {profile?.permissionVersion || 'v1'}
          </AppText>
          {canViewAudit ? (
            <Pressable
              style={[styles.auditBtn, { backgroundColor: theme.primary + '15' }]}
              onPress={() => navigation.navigate('AuditLog')}
            >
              <AppIcon name="Shield" size={14} color={theme.primary} />
              <AppText variant="caption" tone="primary" weight="700" style={{ marginLeft: 4 }}>
                {t('admin.auditLogs')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Capability-Gated Administration Modules */}
      <View style={styles.section}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          {t('admin.modulesTitle')}
        </AppText>
        <View style={{ gap: 8 }}>
          {canManageOrg ? (
            <Pressable
              style={[
                styles.delegationCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
              onPress={() => navigation.navigate('OrgManagement')}
            >
              <AppText variant="label" weight="700">{t('admin.orgManagement')}</AppText>
              <AppText variant="caption" tone="muted">
                {t('admin.orgManagementDesc')}
              </AppText>
            </Pressable>
          ) : null}
          {canManageEmployees ? (
            <Pressable
              style={[
                styles.delegationCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
              onPress={() => navigation.navigate('EmployeeManagement')}
            >
              <AppText variant="label" weight="700">{t('admin.employeeManagement')}</AppText>
              <AppText variant="caption" tone="muted">
                {t('admin.employeeManagementDesc')}
              </AppText>
            </Pressable>
          ) : null}
          {canManageRoles ? (
            <Pressable
              style={[
                styles.delegationCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
              onPress={() => navigation.navigate('RoleManagement')}
            >
              <AppText variant="label" weight="700">{t('admin.roleManagement')}</AppText>
              <AppText variant="caption" tone="muted">
                {t('admin.roleManagementDesc')}
              </AppText>
            </Pressable>
          ) : null}
          {canManageDelegations ? (
            <Pressable
              style={[
                styles.delegationCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
              onPress={() => navigation.navigate('DelegationManagement')}
            >
              <AppText variant="label" weight="700">Authority Delegations</AppText>
              <AppText variant="caption" tone="muted">
                Time-bounded capability delegation & revocation
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Role Delegations */}
      {delegations && delegations.length > 0 && (
        <View style={styles.section}>
          <AppText variant="label" weight="700" style={styles.sectionTitle}>
            Active Delegations ({delegations.length})
          </AppText>
          {delegations.map((del) => (
            <View
              key={del.id}
              style={[
                styles.delegationCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={styles.delegationHeader}>
                <View style={{ flex: 1 }}>
                  <AppText variant="label" weight="700">
                    {del.role}
                  </AppText>
                  <AppText variant="caption" tone="muted">
                    {del.delegateeName} (Delegated by {del.delegatorName})
                  </AppText>
                </View>
                <Badge label="Active" tone="success" size="sm" />
              </View>
              <View style={[styles.delegationFooter, { borderTopColor: theme.border }]}>
                <AppText variant="caption" tone="secondary">
                  Scope: {del.scope}
                </AppText>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Capability Matrix Grouped by Category */}
      <View style={styles.section}>
        <AppText variant="label" weight="700" style={styles.sectionTitle}>
          Capability Matrix
        </AppText>
        {Object.entries(groupedMatrix).map(([category, items]) => (
          <View key={category} style={styles.categoryBlock}>
            <AppText variant="caption" tone="primary" weight="700" style={styles.categoryHeader}>
              {category.toUpperCase()}
            </AppText>
            {items?.map((cap) => (
              <View
                key={cap.key}
                style={[
                  styles.capCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={styles.capRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <AppText variant="bodyMedium" weight="600">
                      {cap.label}
                    </AppText>
                    <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                      {cap.description}
                    </AppText>
                  </View>
                  <Badge
                    label={cap.granted ? 'Granted' : 'Restricted'}
                    tone={cap.granted ? 'success' : 'default'}
                    size="sm"
                  />
                </View>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  workspaceCard: {
    margin: 16,
    padding: 16,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  workspaceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  auditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  delegationCard: {
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  delegationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  delegationFooter: {
    borderTopWidth: 1,
    marginTop: 8,
    paddingTop: 6,
  },
  categoryBlock: {
    marginBottom: 16,
  },
  categoryHeader: {
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  capCard: {
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
  },
  capRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
