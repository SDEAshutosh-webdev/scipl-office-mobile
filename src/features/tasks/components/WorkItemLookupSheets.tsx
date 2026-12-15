import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import type { WorkProjectDto } from '@/contracts/projects';
import type { TeamDto } from '@/contracts/teams';
import { useInfiniteProjectsQuery } from '@/features/projects/hooks/useProjects';
import { useInfiniteTeamsQuery } from '@/features/teams/hooks/useTeams';
import { useTranslation } from '@/i18n';

export interface ProjectPickerSheetProps {
  visible: boolean;
  selectedId?: number;
  onSelect: (project: WorkProjectDto) => void;
  onClose: () => void;
}

export const ProjectPickerSheet: React.FC<ProjectPickerSheetProps> = ({
  visible,
  selectedId,
  onSelect,
  onClose,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const query = useInfiniteProjectsQuery({ searchTerm: search.trim() || undefined, pageSize: 20 });
  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data?.pages]
  );

  return (
    <BottomSheet visible={visible} title={t('nav.projects')} onClose={onClose}>
      <View style={styles.container}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={t('common.search')} />
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          style={styles.list}
          renderItem={({ item }) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                testID={`project-picker-item-${item.id}`}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                style={[styles.row, { borderColor: theme.borderSubtle }]}
              >
                <View style={styles.flexOne}>
                  <AppText variant="bodyMedium" weight={selected ? '600' : '400'}>
                    {item.projectKey} · {item.projectName}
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
              <EmptyState title={t('common.noResults')} description={t('tasks.noProjectsFound')} />
            ) : undefined
          }
        />
      </View>
    </BottomSheet>
  );
};

export interface TeamPickerSheetProps {
  visible: boolean;
  selectedId?: number;
  onSelect: (team: TeamDto) => void;
  onClose: () => void;
}

export const TeamPickerSheet: React.FC<TeamPickerSheetProps> = ({
  visible,
  selectedId,
  onSelect,
  onClose,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');

  const query = useInfiniteTeamsQuery({ searchTerm: search.trim() || undefined, pageSize: 20 });
  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data?.pages]
  );

  return (
    <BottomSheet visible={visible} title={t('nav.teams')} onClose={onClose}>
      <View style={styles.container}>
        <SearchBar value={search} onChangeText={setSearch} placeholder={t('common.search')} />
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          style={styles.list}
          renderItem={({ item }) => {
            const selected = item.id === selectedId;
            return (
              <Pressable
                testID={`team-picker-item-${item.id}`}
                onPress={() => {
                  onSelect(item);
                  onClose();
                }}
                style={[styles.row, { borderColor: theme.borderSubtle }]}
              >
                <View style={styles.flexOne}>
                  <AppText variant="bodyMedium" weight={selected ? '600' : '400'}>
                    {item.teamName}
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
              <EmptyState title={t('common.noResults')} description={t('tasks.noTeamsFound')} />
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
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, gap: 8 },
  flexOne: { flex: 1 },
});
