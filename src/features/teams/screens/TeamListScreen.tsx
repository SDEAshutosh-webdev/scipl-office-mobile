import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useTeamsQuery } from '../hooks/useTeams';
import { TeamItem } from '../types/team.types';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { EmptyState } from '@/design-system/components/EmptyState';
import { useTranslation } from '@/i18n';

export const TeamListScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');

  const { data: teams, isLoading, refetch } = useTeamsQuery({ query });

  const renderTeamItem = ({ item }: { item: TeamItem }) => (
    <Pressable
      onPress={() => navigation.navigate('TeamDetail', { teamId: item.id })}
      style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
    >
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
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <AppText variant="bodyMedium" weight="700">
              {item.name}
            </AppText>
            <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
              {item.divisionName}
            </AppText>
          </View>
          <Badge label={t('org.membersCount', { count: item.memberCount })} tone="default" size="sm" />
        </View>

        <View style={[styles.cardBody, { borderTopColor: theme.border }]}>
          <View style={styles.leadRow}>
            <AppIcon name="User" size={14} color={theme.textMuted} />
            <AppText variant="caption" tone="secondary" style={{ marginLeft: 6 }}>
              {t('org.leadLabel')}: <AppText variant="caption" weight="700">{item.lead.name}</AppText>
            </AppText>
          </View>

          <View style={styles.taskBadge}>
            <AppText variant="caption" tone="warning" weight="700">
              {t('org.openTasksCount', { count: item.openTasksCount })}
            </AppText>
          </View>
        </View>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.searchSection}>
        <SearchBar
          placeholder={t('org.searchTeamsPlaceholder')}
          value={query}
          onChangeText={setQuery}
          onClear={() => setQuery('')}
        />
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : teams && teams.length > 0 ? (
        <FlatList
          data={teams}
          keyExtractor={(item) => item.id}
          renderItem={renderTeamItem}
          contentContainerStyle={styles.listContent}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      ) : (
        <EmptyState title={t('org.noTeamsTitle')} description={t('org.noTeamsDesc')} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    padding: 16,
    paddingBottom: 8,
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
    gap: 12,
  },
  card: {
    padding: 14,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardBody: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  leadRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
