import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ScrollView } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { PeriodSelector, PeriodPreset } from '@/design-system/components/PeriodSelector';
import { KpiStrip, KpiItem } from '@/design-system/components/KpiStrip';
import { SearchBar } from '@/design-system/components/SearchBar';
import { Badge } from '@/design-system/primitives/Badge';
import { Avatar } from '@/design-system/components/Avatar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useSyncStore } from '@/engines/sync/sync.service';
import {
  useAttendanceSummaryQuery,
  useInfiniteAttendanceRecordsQuery,
} from '../hooks/useAttendance';
import { AttendanceRecord } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface AttendanceScreenProps {
  initialPeriod?: PeriodPreset;
  initialDivisionId?: string | null;
  initialStatusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' | 'Off';
}

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  initialPeriod = 'today',
  initialDivisionId = null,
  initialStatusFilter,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const isOnline = useSyncStore((s) => s.isOnline);
  const [period, setPeriod] = useState<PeriodPreset>(initialPeriod);
  const [divisionId, setDivisionId] = useState<string | null>(initialDivisionId);
  const [filterStatus, setFilterStatus] = useState<string | undefined>(initialStatusFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecord, setSelectedRecord] = useState<AttendanceRecord | null>(null);

  useEffect(() => {
    setPeriod(initialPeriod);
  }, [initialPeriod]);

  useEffect(() => {
    setDivisionId(initialDivisionId);
  }, [initialDivisionId]);

  useEffect(() => {
    setFilterStatus(initialStatusFilter);
  }, [initialStatusFilter]);

  const { data: homeData } = useDashboardHomeQuery('today', null);
  const authorisedDivisions = homeData?.divisions ?? [];

  const summaryFilters = {
    divisionId: divisionId || undefined,
    status: filterStatus,
    query: searchQuery || undefined,
  };
  const { data: summary, isError: isSummaryError } = useAttendanceSummaryQuery(
    period,
    summaryFilters
  );

  const {
    data: recordsPage,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteAttendanceRecordsQuery({
    period,
    status: filterStatus,
    divisionId: divisionId || undefined,
    query: searchQuery || undefined,
  });

  const records: AttendanceRecord[] = recordsPage?.pages.flatMap((p) => p.items) ?? [];

  const summaryAvailable = Boolean(summary) && !isSummaryError;
  const kpis = summaryAvailable ? summary! : null;

  const attKpiItems: KpiItem[] = [
    {
      key: 'present',
      label: t('attendance.present'),
      value: kpis ? kpis.present : '--',
      tone: 'success',
      onPress: () => setFilterStatus(filterStatus === 'Present' ? undefined : 'Present'),
    },
    {
      key: 'late',
      label: t('attendance.late'),
      value: kpis ? kpis.late : '--',
      tone: 'warning',
      onPress: () => setFilterStatus(filterStatus === 'Late' ? undefined : 'Late'),
    },
    {
      key: 'absent',
      label: t('attendance.absent'),
      value: kpis ? kpis.absent : '--',
      tone: 'danger',
      onPress: () => setFilterStatus(filterStatus === 'Absent' ? undefined : 'Absent'),
    },
    {
      key: 'leave',
      label: t('attendance.onLeave'),
      value: kpis ? kpis.leave : '--',
      tone: 'info',
      onPress: () => setFilterStatus(filterStatus === 'Leave' ? undefined : 'Leave'),
    },
    {
      key: 'off',
      label: t('attendance.off'),
      value: kpis ? kpis.off : '--',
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
              {t('attendance.title')}
            </AppText>
            <AppText variant="captionMedium" tone="muted">
              {summary
                ? `${summary.uniqueEmployeeCount ?? summary.totalRecords ?? 0} ${summary.unit || t('attendance.recordsUnit')}`
                : t('attendance.summaryTitle')}
            </AppText>
          </View>
          {!isOnline ? (
            <View style={[styles.offlineBanner, { backgroundColor: theme.warningLight, borderRadius: radius.md }]}>
              <AppText variant="captionMedium" color={theme.warning} weight="600">
                {t('attendance.offlineBanner')}
              </AppText>
            </View>
          ) : null}
          <PeriodSelector selected={period} onSelect={setPeriod} />
          <SearchBar
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder={t('attendance.searchPlaceholder')}
          />
          {authorisedDivisions.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.divChipsRow}>
              <Pressable
                onPress={() => setDivisionId(null)}
                style={[
                  styles.divChip,
                  {
                    backgroundColor: !divisionId ? theme.primary : theme.surface,
                    borderColor: !divisionId ? theme.primary : theme.border,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <AppText variant="captionMedium" color={!divisionId ? '#FFFFFF' : theme.textMuted} weight={!divisionId ? '700' : '500'}>
                  {t('home.allDivisions')}
                </AppText>
              </Pressable>
              {authorisedDivisions.map((div) => {
                const active = divisionId === div.id;
                return (
                  <Pressable
                    key={div.id}
                    onPress={() => setDivisionId(active ? null : div.id)}
                    style={[
                      styles.divChip,
                      {
                        backgroundColor: active ? theme.primary : theme.surface,
                        borderColor: active ? theme.primary : theme.border,
                        borderRadius: radius.full,
                      },
                    ]}
                  >
                    <AppText variant="captionMedium" color={active ? '#FFFFFF' : theme.textMuted} weight={active ? '700' : '500'}>
                      {div.name}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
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
          <Pressable
            onPress={() => setSelectedRecord(item)}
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
              {(item.checkInTime || item.checkOutTime) && (
                <AppText variant="caption" tone="secondary" style={styles.timeText}>
                  {item.checkInTime ? `In: ${item.checkInTime}` : ''}
                  {item.checkInTime && item.checkOutTime ? ' · ' : ''}
                  {item.checkOutTime ? `Out: ${item.checkOutTime}` : ''}
                </AppText>
              )}
            </View>
          </Pressable>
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
          isLoading ? (
            <View style={{ gap: 10, paddingTop: 8 }}>
              <Skeleton height={68} />
              <Skeleton height={68} />
            </View>
          ) : isError ? (
            <ErrorState
              title={t('attendance.unableToLoad')}
              error={error}
              onRetry={refetch}
            />
          ) : (
            <EmptyState
              title={t('attendance.noRecordsTitle')}
              description={t('attendance.noRecordsDesc')}
            />
          )
        }
      />

      <BottomSheet
        visible={Boolean(selectedRecord)}
        title={selectedRecord?.employeeName || t('attendance.detailsTitle')}
        onClose={() => setSelectedRecord(null)}
      >
        {selectedRecord ? (
          <View style={{ gap: 8, paddingVertical: 8 }}>
            <AppText variant="captionMedium" tone="muted">
              {selectedRecord.employeeCode} · {selectedRecord.divisionName} · {selectedRecord.teamName}
            </AppText>
            <AppText variant="body" weight="600">
              {t('attendance.statusLabel')}: {selectedRecord.status} ({selectedRecord.businessDate})
            </AppText>
            <AppText variant="caption" tone="secondary">
              {t('attendance.checkIn')}: {selectedRecord.checkInTime || t('attendance.notRecorded')} · {t('attendance.checkOut')}:{' '}
              {selectedRecord.checkOutTime || t('attendance.notRecorded')}
            </AppText>
          </View>
        ) : null}
      </BottomSheet>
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
  offlineBanner: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  divChipsRow: {
    gap: 8,
  },
  divChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
});
