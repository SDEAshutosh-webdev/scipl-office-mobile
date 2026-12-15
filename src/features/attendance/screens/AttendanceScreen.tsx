import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { AttendanceRecord } from '@/contracts/models';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { Avatar } from '@/design-system/components/Avatar';
import { ChoiceChips } from '@/design-system/components/ChoiceChips';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { KpiItem, KpiStrip } from '@/design-system/components/KpiStrip';
import { PeriodPreset, PeriodSelector } from '@/design-system/components/PeriodSelector';
import { SearchBar } from '@/design-system/components/SearchBar';
import { Skeleton } from '@/design-system/components/Skeleton';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useSyncStore } from '@/engines/sync/sync.service';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useTranslation } from '@/i18n';
import { useAttendanceSummaryQuery, useInfiniteAttendanceRecordsQuery } from '../hooks/useAttendance';

type FilterableStatus = Exclude<AttendanceRecord['status'], 'Unknown'>;

export interface AttendanceScreenProps {
  initialPeriod?: PeriodPreset;
  initialDivisionId?: string | null;
  initialStatusFilter?: FilterableStatus;
}

const STATUS_META = {
  Present: { labelKey: 'attendance.present', tone: 'success' },
  Late: { labelKey: 'attendance.late', tone: 'warning' },
  Absent: { labelKey: 'attendance.absent', tone: 'danger' },
  Leave: { labelKey: 'attendance.onLeave', tone: 'default' },
  Off: { labelKey: 'attendance.off', tone: 'default' },
  Unknown: { labelKey: 'attendance.unknown', tone: 'default' },
} as const;

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({
  initialPeriod = 'today',
  initialDivisionId = null,
  initialStatusFilter,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, locale } = useTranslation();
  const isOnline = useSyncStore((s) => s.isOnline);
  const accountId = useSessionStore((s) => s.accountId);
  // Without oversight rights the user sees only their own records, never colleagues'.
  const canViewOthers = useSessionStore((s) => s.canSee)('attendance.read_scope');

  const [period, setPeriod] = useState<PeriodPreset>(initialPeriod);
  const [divisionId, setDivisionId] = useState<string | undefined>(initialDivisionId ?? undefined);
  const [status, setStatus] = useState<FilterableStatus | undefined>(initialStatusFilter);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<AttendanceRecord | null>(null);

  useEffect(() => setPeriod(initialPeriod), [initialPeriod]);
  useEffect(() => setDivisionId(initialDivisionId ?? undefined), [initialDivisionId]);
  useEffect(() => setStatus(initialStatusFilter), [initialStatusFilter]);

  const { data: homeData } = useDashboardHomeQuery('today', null, canViewOthers);
  const divisions = homeData?.divisions ?? [];
  const scopedDivisionId = canViewOthers ? divisionId : undefined;

  const { data: summary } = useAttendanceSummaryQuery(
    { period, divisionId: scopedDivisionId },
    canViewOthers
  );
  const records = useInfiniteAttendanceRecordsQuery({
    period,
    status,
    divisionId: scopedDivisionId,
    userId: canViewOthers ? undefined : accountId,
  });

  const rows = useMemo(() => {
    const all = records.data?.pages.flatMap((p) => p.items) ?? [];
    const term = search.trim().toLowerCase();
    return term ? all.filter((r) => r.employeeName.toLowerCase().includes(term)) : all;
  }, [records.data?.pages, search]);

  const kpiItem = (key: FilterableStatus, value?: number): KpiItem => {
    const { labelKey, tone } = STATUS_META[key];
    return {
      key,
      label: t(labelKey),
      value: value ?? '--',
      tone: tone === 'default' ? undefined : tone,
      onPress: () => setStatus(status === key ? undefined : key),
    };
  };

  const formatTime = (value?: string) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
      : null;
  };

  const summaryText = !canViewOthers
    ? t('attendance.ownRecordsOnly')
    : !summary
      ? t('attendance.summaryTitle')
      : summary.unit === 'employees'
        ? `${summary.uniqueEmployeeCount} ${t('attendance.unitEmployees')}`
        : `${summary.totalRecords} ${t('attendance.unitEmployeeDays')}`;

  return (
    <ListLayout
      header={
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <AppText variant="h1" weight="700">{t('attendance.title')}</AppText>
            <AppText testID="attendance-scope" variant="captionMedium" tone="muted">{summaryText}</AppText>
          </View>
          {!isOnline ? (
            <View style={[styles.offlineBanner, { backgroundColor: theme.warningLight, borderRadius: radius.md }]}>
              <AppText variant="captionMedium" color={theme.warning} weight="600">
                {t('attendance.offlineBanner')}
              </AppText>
            </View>
          ) : null}
          <PeriodSelector selected={period} onSelect={setPeriod} />
          {canViewOthers ? (
            <>
              <SearchBar
                value={search}
                onChangeText={setSearch}
                placeholder={t('attendance.searchLoadedPlaceholder')}
              />
              {divisions.length > 1 ? (
                <ChoiceChips
                  options={divisions}
                  selectedId={divisionId}
                  allLabel={t('home.allDivisions')}
                  onSelect={setDivisionId}
                />
              ) : null}
              <KpiStrip
                items={[
                  kpiItem('Present', summary?.present),
                  kpiItem('Late', summary?.late),
                  kpiItem('Absent', summary?.absent),
                  kpiItem('Leave', summary?.leave),
                  kpiItem('Off', summary?.off),
                ]}
              />
            </>
          ) : null}
        </View>
      }
    >
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        initialNumToRender={15}
        windowSize={7}
        renderItem={({ item }) => {
          const meta = STATUS_META[item.status];
          const checkIn = formatTime(item.checkInTime);
          const checkOut = formatTime(item.checkOutTime);
          return (
            <Pressable
              onPress={() => setSelected(item)}
              accessibilityRole="button"
              style={[
                styles.recordCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
            >
              <Avatar name={item.employeeName} size={40} />
              <View style={styles.recordInfo}>
                <View style={styles.nameRow}>
                  <AppText variant="bodyMedium" weight="700">{item.employeeName}</AppText>
                  <Badge label={t(meta.labelKey)} tone={meta.tone} size="sm" />
                </View>
                <AppText variant="caption" tone="muted">
                  {item.businessDate}
                  {checkIn ? ` · ${t('attendance.checkIn')}: ${checkIn}` : ''}
                  {checkOut ? ` · ${t('attendance.checkOut')}: ${checkOut}` : ''}
                </AppText>
              </View>
            </Pressable>
          );
        }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={records.isRefetching}
        onRefresh={records.refetch}
        onEndReached={() => {
          if (records.hasNextPage && !records.isFetchingNextPage) void records.fetchNextPage();
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          records.isLoading ? (
            <View style={styles.skeletons}>
              <Skeleton height={68} />
              <Skeleton height={68} />
            </View>
          ) : records.isError ? (
            <ErrorState
              title={t('attendance.unableToLoad')}
              error={records.error}
              onRetry={records.refetch}
            />
          ) : (
            <EmptyState title={t('attendance.noRecordsTitle')} description={t('attendance.noRecordsDesc')} />
          )
        }
      />

      <BottomSheet
        visible={Boolean(selected)}
        title={selected?.employeeName || t('attendance.detailsTitle')}
        onClose={() => setSelected(null)}
      >
        {selected ? (
          <View style={styles.details}>
            <AppText variant="body" weight="600">
              {t('attendance.statusLabel')}: {t(STATUS_META[selected.status].labelKey)} ({selected.businessDate})
            </AppText>
            <AppText variant="caption" tone="secondary">
              {t('attendance.checkIn')}: {formatTime(selected.checkInTime) ?? t('attendance.notRecorded')} ·{' '}
              {t('attendance.checkOut')}: {formatTime(selected.checkOutTime) ?? t('attendance.notRecorded')}
            </AppText>
          </View>
        ) : null}
      </BottomSheet>
    </ListLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 10, marginBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  listContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  recordCard: { flexDirection: 'row', alignItems: 'center', padding: 12, borderWidth: 1, gap: 12 },
  recordInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  offlineBanner: { paddingHorizontal: 10, paddingVertical: 6 },
  skeletons: { gap: 10, paddingTop: 8 },
  details: { gap: 8, paddingVertical: 8 },
});
