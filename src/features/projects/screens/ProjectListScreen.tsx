import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useProjectsQuery } from '../hooks/useProjects';
import { ProjectItem } from '../types/project.types';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { EmptyState } from '@/design-system/components/EmptyState';
import { useTranslation } from '@/i18n';

export const ProjectListScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t, plural } = useTranslation();
  const navigation = useNavigation<any>();
  const [query, setQuery] = useState('');

  const { data: projects, isLoading, refetch } = useProjectsQuery({ query });

  const renderProjectItem = ({ item }: { item: ProjectItem }) => (
    <Pressable
      onPress={() => navigation.navigate('ProjectDetail', { projectId: item.id })}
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
          <Badge
            label={t('org.donePctBadge', { pct: item.completionPercentage })}
            tone={item.completionPercentage >= 75 ? 'success' : 'info'}
            size="sm"
          />
        </View>

        <View style={[styles.cardBody, { borderTopColor: theme.border }]}>
          <View style={styles.managerRow}>
            <AppIcon name="User" size={14} color={theme.textMuted} />
            <AppText variant="caption" tone="secondary" style={{ marginLeft: 6 }}>
              {t('org.managerLabel')}: <AppText variant="caption" weight="700">{item.manager.name}</AppText>
            </AppText>
          </View>

          <View style={styles.memberRow}>
            <AppIcon name="Users" size={14} color={theme.textMuted} />
            <AppText variant="caption" tone="muted" style={{ marginLeft: 4 }}>
              {plural('org.staffCount', item.memberCount)}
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
          placeholder={t('org.searchProjectsPlaceholder')}
          value={query}
          onChangeText={setQuery}
          onClear={() => setQuery('')}
        />
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : projects && projects.length > 0 ? (
        <FlatList
          data={projects}
          keyExtractor={(item) => item.id}
          renderItem={renderProjectItem}
          contentContainerStyle={styles.listContent}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      ) : (
        <EmptyState title={t('org.noProjectsTitle')} description={t('org.noProjectsDesc')} />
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
  managerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
