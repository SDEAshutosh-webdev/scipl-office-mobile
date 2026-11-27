import React, { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { Badge } from '@/design-system/primitives/Badge';
import { Avatar } from '@/design-system/components/Avatar';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/core/api/client';
import { queryKeys } from '@/core/query/keys';
import { useSessionStore } from '@/engines/session/session.service';
import { AttendanceRecord, AttendanceKpis } from '@/contracts/models';

export const AttendanceScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { activeWorkspaceId } = useSessionStore();
  const [period, setPeriod] = useState<PeriodPreset>('today');
  const [filterStatus, setFilterStatus] = useState<string | undefined>(undefined);

  const { data: summary } = useQuery<AttendanceKpis>({
    queryKey: queryKeys.attendanceSummary(activeWorkspaceId, period),
    queryFn: () => apiClient.get<AttendanceKpis>('/attendance/summary'),
  });

  const { data: records = [], isLoading, refetch } = useQuery<AttendanceRecord[]>({
    queryKey: queryKeys.attendanceRecords(activeWorkspaceId, { filterStatus }),
    queryFn: () => apiClient.get<AttendanceRecord[]>('/attendance/records'),
  });

  const kpis = summary || {
    present: 822,
    late: 137,
    absent: 46,
    leave: 45,
    off: 0,
    totalRecords: 1050,
  };

  const attKpiItems: KpiItem[] = [
    {
      key: 'present',
      label: 'Present',
      value: kpis.present,
      tone: 'success',
      onPress: () => setFilterStatus(filterStatus === 'Present' ? undefined : 'Present'),
    },
    {
      key: 'late',
      label: 'Late',
      value: kpis.late,
      tone: 'warning',
      onPress: () => setFilterStatus(filterStatus === 'Late' ? undefined : 'Late'),
    },
    {
      key: 'absent',
      label: 'Absent',
      value: kpis.absent,
      tone: 'danger',
      onPress: () => setFilterStatus(filterStatus === 'Absent' ? undefined : 'Absent'),
    },
    {
      key: 'leave',
      label: 'Leave',
      value: kpis.leave,
      tone: 'info',
      onPress: () => setFilterStatus(filterStatus === 'Leave' ? undefined : 'Leave'),
    },
    {
      key: 'off',
      label: 'Off',
      value: kpis.off,
      onPress: () => setFilterStatus(filterStatus === 'Off' ? undefined : 'Off'),
    },
  ];

  const filtered = filterStatus
    ? records.filter((r) => r.status === filterStatus)
    : records;

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <AppText variant="h1" weight="700">
            Attendance
          </AppText>
          <PeriodSelector selected={period} onSelect={setPeriod} />
          <KpiStrip items={attKpiItems} />
        </View>
      }
    >
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={[
              styles.recordCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <Avatar name={item.employeeName} size={40} />
            <View style={styles.recordInfo}>
              <View style={styles.nameRow}>
                <AppText variant="bodyMedium" weight="700">
                  {item.employeeName}
                </AppText>
                <Badge
                  label={item.status}
                  tone={
                    item.status === 'Present'
                      ? 'success'
                      : item.status === 'Late'
                      ? 'warning'
                      : 'danger'
                  }
                  size="sm"
                />
              </View>
              <AppText variant="caption" tone="muted">
                {item.employeeCode} · {item.teamName}
              </AppText>
              {item.checkInTime && (
                <AppText variant="caption" tone="secondary" style={styles.timeText}>
                  Check-in: {item.checkInTime}
                </AppText>
              )}
            </View>
          </View>
        )}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={isLoading}
        onRefresh={refetch}
      />
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 10,
    marginBottom: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 8,
  },
  recordCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  recordInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  timeText: {
    marginTop: 2,
  },
});
