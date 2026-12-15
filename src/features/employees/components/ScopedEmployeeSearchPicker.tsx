import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppIcon } from '@/design-system/primitives/AppIcon';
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
  onPressEmployee?: (employee: EmployeeItem) => void;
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
  onPressEmployee,
  divisionId,
  pageSize = 20,
  debounceMs = 250,
  maxHeight,
  selectionMode = false,
  placeholder,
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
            {t('org.offlineDirectory')}
          </AppText>
        </View>
      ) : null}

      <SearchBar
        value={rawQuery}
        onChangeText={setRawQuery}
        placeholder={placeholder ?? t('org.employeeSearchPlaceholder')}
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
                accessibilityLabel={`${item.name}, ${item.employeeCode}, ${item.designation}`}
              >
                <Avatar name={item.name} size={38} />
                <View style={styles.infoCol}>
                  <AppText variant="bodyMedium" weight="700" numberOfLines={1}>
                    {item.name}
                  </AppText>
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {item.employeeCode} · {item.designation}
                  </AppText>
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {item.divisionName}
                  </AppText>
                </View>
                <View style={styles.actionsCol}>
                  {selectionMode ? (
                    <AppIcon name={isSelected ? 'Check' : 'Plus'} size={16} color={isSelected ? theme.primary : theme.textMuted} />
                  ) : null}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EmptyState title={t('org.noEmployeesTitle')} description={t('org.noEmployeesDesc')} />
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
  actionsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerLoader: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
