import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import type { AssignableUserDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { Avatar } from '@/design-system/components/Avatar';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useLanguageStore, useTranslation } from '@/i18n';
import { useInfiniteAssignableUsersQuery, useTeamMembersQuery } from '../hooks/useTeamMembers';

export interface AssignableUserPickerSheetProps {
  visible: boolean;
  title?: string;
  divisionId?: number;
  teamId?: number;
  selectedUserId?: number | null;
  existingMemberUserIds?: number[];
  onSelect: (user: AssignableUserDto) => void;
  onClose: () => void;
}

export const AssignableUserPickerSheet: React.FC<AssignableUserPickerSheetProps> = ({
  visible,
  title,
  divisionId,
  teamId,
  selectedUserId,
  existingMemberUserIds = [],
  onSelect,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!visible) {
      setSearchInput('');
      setDebouncedSearch('');
    }
  }, [visible]);

  const hasTeamScope = typeof teamId === 'number' && teamId > 0;
  const teamMembersQuery = useTeamMembersQuery(teamId, visible && hasTeamScope);

  const usersQuery = useInfiniteAssignableUsersQuery(
    {
      search: debouncedSearch || undefined,
      divisionId,
      pageSize: 20,
    },
    visible
  );

  const activeTeamUserIds = useMemo(() => {
    if (!hasTeamScope || !teamMembersQuery.data) return null;
    return new Set(teamMembersQuery.data.filter((m) => m.isActive).map((m) => m.userId));
  }, [hasTeamScope, teamMembersQuery.data]);

  const items = useMemo(() => {
    if (hasTeamScope && (teamMembersQuery.isLoading || teamMembersQuery.isError)) return [];
    const pages = usersQuery.data?.pages ?? [];
    const seen = new Set<number>();
    const deduped: AssignableUserDto[] = [];
    for (const page of pages) {
      for (const user of page.items) {
        if (activeTeamUserIds && !activeTeamUserIds.has(user.userId)) continue;
        if (!seen.has(user.userId)) {
          seen.add(user.userId);
          deduped.push(user);
        }
      }
    }
    return deduped;
  }, [activeTeamUserIds, hasTeamScope, teamMembersQuery.isError, teamMembersQuery.isLoading, usersQuery.data?.pages]);

  const handleEndReached = () => {
    if (
      usersQuery.hasNextPage &&
      !usersQuery.isFetchingNextPage &&
      !usersQuery.isFetchNextPageError
    ) {
      void usersQuery.fetchNextPage();
    }
  };

  const renderUser = ({ item }: { item: AssignableUserDto }) => {
    const isSelected = selectedUserId === item.userId;
    const isExistingMember = existingMemberUserIds.includes(item.userId);
    return (
      <Pressable
        onPress={() => onSelect(item)}
        accessibilityRole="button"
        accessibilityLabel={`${item.fullName} ${item.employeeCode}`}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: isSelected ? theme.surfaceSubtle : theme.surface,
            borderColor: isSelected ? theme.primary : theme.border,
            borderRadius: radius.md,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Avatar name={item.fullName} size={36} />
        <View style={styles.rowInfo}>
          <View style={styles.rowHeader}>
            <AppText variant="bodyMedium" weight="600" numberOfLines={1} style={styles.flexOne}>
              {item.fullName}
            </AppText>
            <Badge label={item.employeeCode} tone="default" size="sm" />
          </View>
          <AppText variant="caption" tone="secondary" numberOfLines={1}>
            {item.divisionName} · {t('workspace.users.systemRole', { role: item.primaryRole })}
          </AppText>
          {isExistingMember ? (
            <View style={styles.metaRow}>
              <Badge label={t('workspace.users.alreadyMember')} tone="info" size="sm" />
            </View>
          ) : null}
        </View>
        {isSelected ? <AppIcon name="Check" size={16} color={theme.primary} /> : null}
      </Pressable>
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title ?? t('workspace.users.pickerTitle')}
    >
      <View style={styles.container}>
        <SearchBar
          placeholder={t('workspace.users.searchPlaceholder')}
          value={searchInput}
          onChangeText={setSearchInput}
          onClear={() => setSearchInput('')}
        />

        {usersQuery.isLoading || (hasTeamScope && teamMembersQuery.isLoading) ? (
          <View style={styles.centered}>
            <ActivityIndicator color={theme.primary} size="large" />
          </View>
        ) : hasTeamScope && teamMembersQuery.isError ? (
          <ErrorState
            message={getLocalizedErrorMessage(teamMembersQuery.error, language)}
            onRetry={() => void teamMembersQuery.refetch()}
          />
        ) : usersQuery.isError ? (
          <ErrorState
            message={getLocalizedErrorMessage(usersQuery.error, language)}
            onRetry={() => void usersQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={t('workspace.users.emptyTitle')}
            description={t('workspace.users.emptyDescription')}
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.userId)}
            renderItem={renderUser}
            contentContainerStyle={styles.listContent}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            onEndReached={handleEndReached}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              <ListFooterStatus
                isFetchingNextPage={usersQuery.isFetchingNextPage}
                hasNextPage={Boolean(usersQuery.hasNextPage)}
                isFetchNextPageError={usersQuery.isFetchNextPageError}
                onRetryNextPage={() => void usersQuery.fetchNextPage()}
                itemCount={items.length}
              />
            }
          />
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  container: {
    maxHeight: 480,
    gap: 10,
  },
  centered: {
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    maxHeight: 380,
  },
  listContent: {
    gap: 8,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    gap: 10,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  flexOne: {
    flex: 1,
  },
});
