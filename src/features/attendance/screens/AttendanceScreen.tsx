import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { Badge } from '@/design-system/primitives/Badge';
import { Avatar } from '@/design-system/components/Avatar';
import { ErrorState } from '@/design-system/components/ErrorState';
import {
  useAttendanceSummaryQuery,
  useInfiniteAttendanceRecordsQuery,
} from '../hooks/useAttendance';
import { AttendanceRecord } from '@/contracts/models';

export interface AttendanceScreenProps {
  initialPeriod?: PeriodPreset;
  initialDivisionId?: string | null;
  initialStatusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
}

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  initialPeriod = 'today',
  initialStatusFilter,
}) => {
  const { theme, radius } = useAppTheme();
  const [period, setPeriod] = useState<PeriodPreset>(initialPeriod);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(initialStatusFilter);

  useEffect(() => {
    setPeriod(initialPeriod);
  }, [initialPeriod]);

  useEffect(() => {
    setFilterStatus(initialStatusFilter);
  }, [initialStatusFilter]);

  const { data: summary } = useAttendanceSummaryQuery(period);

  const {
    data: recordsPage,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteAttendanceRecordsQuery(filterStatus);

  const records: AttendanceRecord[] = recordsPage?.pages.flatMap((p) => p.items) ?? [];

  const kpis = summary || {
    present: 0,
    late: 0,
    absent: 0,
    leave: 0,
    off: 0,
    totalRecords: 0,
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
          <View style={styles.titleRow}>
            <AppText variant="h1" weight="700">
              Attendance
            </AppText>
            <AppText variant="captionMedium" tone="muted">
              {period === 'today' ? '1,050 Employees Scheduled' : 'Aggregated Employee-Days'}
            </AppText>
          </View>
          <PeriodSelector selected={period} onSelect={setPeriod} />
          <KpiStrip items={attKpiItems} />
        </View>
      }
    >
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        initialNumToRender={15}
        maxToRenderPerBatch={12}
        windowSize={7}
        removeClippedSubviews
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
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          isError ? (
            <ErrorState
              title="Unable to load attendance"
              message={error instanceof Error ? error.message : 'Backend connection failed.'}
              onRetry={refetch}
            />
          ) : undefined
        }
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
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
