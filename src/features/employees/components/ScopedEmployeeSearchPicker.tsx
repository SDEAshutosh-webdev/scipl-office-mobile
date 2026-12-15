import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { Avatar } from '@/design-system/components/Avatar';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { Skeleton } from '@/design-system/components/Skeleton';
import { useInfiniteEmployeesQuery } from '../hooks/useEmployees';
import { EmployeeItem } from '../types/employee.types';
import { useSyncStore } from '@/engines/sync/sync.service';
import { useTranslation } from '@/i18n';

export interface ScopedEmployeeSearchPickerProps {
  selectedRecipients?: EmployeeItem[];
  onToggleRecipient?: (employee: EmployeeItem) => void;
  onRemoveRecipient?: (employeeId: string) => void;
  onViewEmployeeTasks?: (employee: EmployeeItem) => void;
  onPressEmployee?: (employee: EmployeeItem) => void;
  statusFilter?: string;
  divisionId?: string;
  pageSize?: number;
  debounceMs?: number;
  maxHeight?: number;
  selectionMode?: boolean;
  placeholder?: string;
}

export const ScopedEmployeeSearchPicker: React.FC<ScopedEmployeeSearchPickerProps> = ({
  selectedRecipients = [],
  onToggleRecipient,
  onRemoveRecipient,
  onViewEmployeeTasks,
  onPressEmployee,
  statusFilter,
  divisionId,
  pageSize = 20,
  debounceMs = 250,
  maxHeight,
  selectionMode = false,
  placeholder = 'Search by name, initials, or ID (e.g. SC-101)...',
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const isOnline = useSyncStore((s) => s.isOnline);
  const [rawQuery, setRawQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(rawQuery.trim());
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [rawQuery, debounceMs]);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteEmployeesQuery(
    {
      query: debouncedQuery || undefined,
      status: statusFilter,
      divisionId,
    },
    pageSize
  );

  const employees = useMemo(
    () => data?.pages.flatMap((p) => p.items) ?? [],
    [data]
  );

  const selectedIds = useMemo(
    () => new Set(selectedRecipients.map((r) => r.id)),
    [selectedRecipients]
  );

  const getAttendanceTone = (status: string): 'success' | 'warning' | 'danger' | 'default' => {
    switch (status) {
      case 'Present':
        return 'success';
      case 'Late':
        return 'warning';
      case 'Absent':
        return 'danger';
      default:
        return 'default';
    }
  };

  return (
    <View style={[styles.container, maxHeight ? { maxHeight } : undefined]}>
      {!isOnline ? (
        <View
          style={[
            styles.offlineBanner,
            { backgroundColor: theme.warningLight, borderRadius: radius.sm },
          ]}
        >
          <AppText variant="captionMedium" color={theme.warning} weight="700">
            Offline mode — showing cached employee directory
          </AppText>
        </View>
      ) : null}

      <SearchBar
        value={rawQuery}
        onChangeText={setRawQuery}
        placeholder={placeholder}
      />

      {selectionMode && selectedRecipients.length > 0 ? (
        <View style={styles.selectedChipsWrap}>
          {selectedRecipients.map((emp) => (
            <Pressable
              key={emp.id}
              onPress={() => onRemoveRecipient?.(emp.id)}
              style={[
                styles.selectedChip,
                {
                  backgroundColor: theme.expressiveLavender,
                  borderColor: theme.border,
                  borderRadius: radius.sm,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${emp.name}`}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <AppText variant="captionMedium" color={theme.onExpressiveLavender} weight="500">{emp.name} ({emp.employeeCode})</AppText>
                <AppIcon name="X" size={12} color={theme.onExpressiveLavender} />
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {isLoading && employees.length === 0 ? (
        <View style={styles.skeletonList}>
          <Skeleton height={64} radius="md" />
          <Skeleton height={64} radius="md" />
          <Skeleton height={64} radius="md" />
        </View>
      ) : isError && employees.length === 0 ? (
        <ErrorState
          title={t('org.unableToLoadEmployees')}
          error={error}
          onRetry={refetch}
        />
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => item.id}
          nestedScrollEnabled={Boolean(maxHeight)}
          keyboardShouldPersistTaps="handled"
          onEndReached={() => {
            if (hasNextPage && !isFetchingNextPage) {
              void fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          renderItem={({ item }) => {
            const isSelected = selectedIds.has(item.id);
            return (
              <Pressable
                onPress={() => {
                  if (selectionMode && onToggleRecipient) {
                    onToggleRecipient(item);
                  } else {
                    onPressEmployee?.(item);
                  }
                }}
                style={({ pressed }) => [
                  styles.rowCard,
                  {
                    backgroundColor: isSelected ? theme.accentLight : theme.surface,
                    borderColor: isSelected ? theme.accent : theme.border,
                    borderRadius: radius.md,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={selectionMode ? { selected: isSelected } : undefined}
                accessibilityLabel={`${item.name}, ${item.employeeCode}, ${item.designation}, ${item.openTasksCount} open tasks`}
              >
                <Avatar name={item.name} size={38} />
                <View style={styles.infoCol}>
                  <View style={styles.topRow}>
                    <AppText variant="bodyMedium" weight="700" numberOfLines={1} style={styles.nameText}>
                      {item.name}
                    </AppText>
                    <Badge
                      label={item.todayAttendance ?? 'Unknown'}
                      tone={getAttendanceTone(item.todayAttendance ?? 'Unknown')}
                      size="sm"
                    />
                  </View>
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {item.employeeCode} · {item.designation}
                  </AppText>
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {item.divisionName}
                    {item.teamName ? ` · ${item.teamName}` : ''} · {item.openTasksCount} open /{' '}
                    {item.closedTasksCount} closed
                  </AppText>
                </View>
                <View style={styles.actionsCol}>
                  {onViewEmployeeTasks ? (
                    <Pressable
                      onPress={() => onViewEmployeeTasks(item)}
                      style={[
                        styles.miniAction,
                        { borderColor: theme.border, borderRadius: radius.full },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`View tasks for ${item.name}`}
                    >
                      <AppText variant="captionMedium" color={theme.accent} weight="700">
                        Tasks
                      </AppText>
                    </Pressable>
                  ) : null}
                  {selectionMode ? (
                    <AppIcon name={isSelected ? 'Check' : 'Plus'} size={16} color={isSelected ? theme.primary : theme.textMuted} />
                  ) : null}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState
              title="No matching employees"
              description={
                debouncedQuery
                  ? `No scoped employees match "${debouncedQuery}".`
                  : 'No employees are visible in your current scope.'
              }
            />
          }
          ListFooterComponent={
            isFetchingNextPage ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={theme.accent} />
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  offlineBanner: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  selectedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectedChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  skeletonList: {
    gap: 8,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    marginBottom: 8,
    gap: 10,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  nameText: {
    flex: 1,
  },
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniAction: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  footerLoader: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
