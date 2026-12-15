import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import type { WorkItemListDto } from '@/contracts/workItems';
import { useTranslation } from '@/i18n';
import { useInfiniteWorkItemsQuery } from '../hooks/useWorkItems';

export interface WorkItemDependencyPickerSheetProps {
  visible: boolean;
  excludeWorkItemId: number;
  selectedId?: number;
  onSelect: (item: WorkItemListDto) => void;
  onClose: () => void;
}

export const WorkItemDependencyPickerSheet: React.FC<WorkItemDependencyPickerSheetProps> = ({
  visible,
  excludeWorkItemId,
  selectedId,
  onSelect,
  onClose,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const query = useInfiniteWorkItemsQuery({ searchTerm: search.trim() || undefined });
  const items = useMemo(
    () =>
      (query.data?.pages.flatMap((p) => p) ?? []).filter(
        (item) => item.id !== excludeWorkItemId
      ),
    [excludeWorkItemId, query.data?.pages]
  );

  return (
    <BottomSheet visible={visible} title={t('tasks.selectTargetTask')} onClose={onClose}>
      <View style={styles.container}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={t('tasks.searchPlaceholder')} />
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          style={styles.list}
          renderItem={({ item }) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                testID={`dependency-picker-item-${item.id}`}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                style={[styles.row, { borderColor: theme.borderSubtle }]}
              >
                <View style={styles.flexOne}>
                  <AppText variant="captionMedium" weight="600">
                    {item.itemKey || `#${item.id}`} · {item.statusName || item.statusCode || '—'}
                  </AppText>
                  <AppText variant="body" numberOfLines={1}>
                    {item.title || '—'}
                  </AppText>
                </View>
                {selected ? <AppIcon name="Check" size={16} color={theme.primary} /> : null}
              </Pressable>
            );
          }}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) {
              void query.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            <ListFooterStatus
              isFetchingNextPage={query.isFetchingNextPage}
              hasNextPage={Boolean(query.hasNextPage)}
              isFetchNextPageError={query.isFetchNextPageError}
              onRetryNextPage={() => void query.fetchNextPage()}
              itemCount={items.length}
            />
          }
          ListEmptyComponent={
            !query.isLoading ? (
              <EmptyState title={t('tasks.noTasksTitle')} description={t('tasks.noTasksDesc')} />
            ) : undefined
          }
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: { gap: 10 },
  list: { maxHeight: 320 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  flexOne: { flex: 1, gap: 2 },
});
