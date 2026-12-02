import React from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useAuditLogsQuery } from '../hooks/useAdmin';
import { AuditLogItem } from '../types/admin.types';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { EmptyState } from '@/design-system/components/EmptyState';

export const AuditLogScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { data: logs, isLoading, refetch } = useAuditLogsQuery();

  const renderLogItem = ({ item }: { item: AuditLogItem }) => (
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
      <View style={styles.headerRow}>
        <AppText variant="bodyMedium" weight="700">
          {item.action}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {item.isDevFixture ? <Badge label="DEV FIXTURE" tone="warning" size="sm" /> : null}
          <Badge label={item.status} tone="success" size="sm" />
        </View>
      </View>

      <AppText variant="body" tone="secondary" style={{ marginTop: 4 }}>
        {item.target}
      </AppText>

      <View style={[styles.footerRow, { borderTopColor: theme.border }]}>
        <AppText variant="caption" tone="muted">
          Actor: {item.actor}
        </AppText>
        <AppText variant="caption" tone="muted">
          IP: {item.ipAddress}
        </AppText>
      </View>
      <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
        {new Date(item.timestampUtc).toLocaleString()}
      </AppText>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : logs && logs.length > 0 ? (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          renderItem={renderLogItem}
          contentContainerStyle={styles.listContent}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      ) : (
        <EmptyState title="No audit records" description="No security actions logged yet" />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 16,
    gap: 10,
  },
  card: {
    padding: 14,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
