import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import type { TeamDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FilterBottomSheet } from '@/design-system/components/FilterBottomSheet';
import { FilterTriggerBar } from '@/design-system/components/FilterTriggerBar';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { SegmentedTabs } from '@/design-system/components/SegmentedTabs';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useDockScrollHandler } from '@/navigation/dockVisibility';
import { useLanguageStore, useTranslation } from '@/i18n';
import { TeamCard } from '../components/TeamCard';
import { TeamFormSheet } from '../components/TeamFormSheet';
import {
  useCreateTeamMutation,
  useInfiniteTeamsQuery,
  useMyTeamsQuery,
  useUpdateTeamMutation,
} from '../hooks/useTeams';

export const TeamListScreen: React.FC = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const listRef = useRef<FlatList<TeamDto>>(null);
  const dockScrollProps = useDockScrollHandler();

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const canSee = useSessionStore((s) => s.canSee);

  const isAdmin = isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });
  const canCreateTeam = isAdmin || canSee('teams.create') || canSee('teams.manage');

  const [activeTab, setActiveTab] = useState<'all' | 'mine'>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [formVisible, setFormVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
  }, [activeTab, debouncedSearch, statusFilter]);

  const allTeamsQuery = useInfiniteTeamsQuery(
    {
      pageSize: 20,
      searchTerm: debouncedSearch || undefined,
      status: statusFilter,
    },
    activeTab === 'all'
  );
  const myTeamsQuery = useMyTeamsQuery(activeTab === 'mine');

  const createMutation = useCreateTeamMutation();
  const updateMutation = useUpdateTeamMutation();

  const allTeams = useMemo(() => {
    const pages = allTeamsQuery.data?.pages ?? [];
    const seen = new Set<number>();
    const deduped: TeamDto[] = [];
    for (const page of pages) {
      for (const team of page.items) {
        if (!seen.has(team.id)) {
          seen.add(team.id);
          deduped.push(team);
        }
      }
    }
    return deduped;
  }, [allTeamsQuery.data?.pages]);

  const filteredMyTeams = useMemo(() => {
    const raw = myTeamsQuery.data ?? [];
    if (!debouncedSearch) return raw;
    const q = debouncedSearch.toLowerCase();
    return raw.filter(
      (team) =>
        team.teamName.toLowerCase().includes(q) ||
        team.teamCode.toLowerCase().includes(q) ||
        team.divisionName.toLowerCase().includes(q)
    );
  }, [myTeamsQuery.data, debouncedSearch]);

  const teams = activeTab === 'all' ? allTeams : filteredMyTeams;
  const activeQuery = activeTab === 'all' ? allTeamsQuery : myTeamsQuery;
  const activeFilterCount = activeTab === 'all' && statusFilter !== 'ALL' ? 1 : 0;
  const totalCount = allTeamsQuery.data?.pages[0]?.totalCount;

  const statusSummary =
    statusFilter === 'ACTIVE'
      ? `${t('workspace.teams.fields.status')}: ${t('workspace.common.active')}`
      : statusFilter === 'ARCHIVED'
        ? `${t('workspace.teams.fields.status')}: ${t('workspace.common.archived')}`
        : null;

  const handleEndReached = () => {
    if (
      activeTab === 'all' &&
      allTeamsQuery.hasNextPage &&
      !allTeamsQuery.isFetchingNextPage &&
      !allTeamsQuery.isFetchNextPageError
    ) {
      void allTeamsQuery.fetchNextPage();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.innerFrame, isDesktopWeb && styles.desktopInnerFrame]}>
      <View style={styles.headerBar}>
        <AppText variant="h2" weight="500">
          {t('workspace.teams.title')}
        </AppText>
        {canCreateTeam ? (
          <AppButton
            label={t('workspace.teams.createAction')}
            size="sm"
            onPress={() => setFormVisible(true)}
          />
        ) : null}
      </View>

      <SegmentedTabs
        tabs={[
          { key: 'all', label: t('workspace.teams.allTeamsTab'), count: totalCount },
          { key: 'mine', label: t('workspace.teams.myTeamsTab'), count: myTeamsQuery.data?.length },
        ]}
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'all' | 'mine')}
      />

      <View style={styles.controlsSection}>
        <FilterTriggerBar
          searchValue={searchInput}
          onChangeSearch={setSearchInput}
          searchPlaceholder={t('workspace.teams.searchPlaceholder')}
          activeFilterCount={activeFilterCount}
          onPressFilter={() => setFilterSheetVisible(true)}
          showFilterButton={activeTab === 'all'}
          appliedSummary={statusSummary}
          onResetFilters={() => setStatusFilter('ALL')}
        />
      </View>

      {activeQuery.isLoading && teams.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : activeQuery.isError && teams.length === 0 ? (
        <ErrorState
          message={getLocalizedErrorMessage(activeQuery.error, language)}
          onRetry={() => void activeQuery.refetch()}
        />
      ) : teams.length === 0 ? (
        <EmptyState
          title={activeTab === 'mine' ? t('workspace.teams.myTeamsEmptyTitle') : t('workspace.teams.emptyTitle')}
          description={
            activeTab === 'mine'
              ? t('workspace.teams.myTeamsEmptyDescription')
              : t('workspace.teams.emptyDescription')
          }
        />
      ) : (
        <FlatList
          ref={listRef}
          data={teams}
          {...dockScrollProps}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <TeamCard
              item={item}
              isDesktopRow={isDesktopWeb}
              onPress={() => navigation.navigate('TeamDetail', { teamId: String(item.id) })}
            />
          )}
          contentContainerStyle={styles.listContent}
          onRefresh={() => void activeQuery.refetch()}
          refreshing={activeQuery.isFetching && !allTeamsQuery.isFetchingNextPage}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            activeTab === 'all' ? (
              <ListFooterStatus
                isFetchingNextPage={allTeamsQuery.isFetchingNextPage}
                hasNextPage={Boolean(allTeamsQuery.hasNextPage)}
                isFetchNextPageError={allTeamsQuery.isFetchNextPageError}
                onRetryNextPage={() => void allTeamsQuery.fetchNextPage()}
                itemCount={teams.length}
              />
            ) : undefined
          }
        />
      )}

      <FilterBottomSheet
        visible={filterSheetVisible}
        groups={[
          {
            id: 'status',
            label: t('workspace.teams.fields.status'),
            options: [
              { key: 'ALL', label: t('workspace.common.all') },
              { key: 'ACTIVE', label: t('workspace.common.active') },
              { key: 'ARCHIVED', label: t('workspace.common.archived') },
            ],
          },
        ]}
        appliedValues={{ status: statusFilter }}
        defaultValues={{ status: 'ALL' }}
        onApply={(vals) => setStatusFilter((vals.status as 'ALL' | 'ACTIVE' | 'ARCHIVED') || 'ALL')}
        onClose={() => setFilterSheetVisible(false)}
      />

      <TeamFormSheet
        visible={formVisible}
        submitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => setFormVisible(false)}
        onSubmitCreate={async (dto) => {
          await createMutation.mutateAsync(dto);
        }}
        onSubmitUpdate={async (id, dto) => {
          await updateMutation.mutateAsync({ id, dto });
        }}
      />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  innerFrame: { flex: 1, width: '100%' },
  desktopInnerFrame: { maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 12 },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  controlsSection: { paddingHorizontal: 16, paddingVertical: 12 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  columnWrapper: { gap: 12 },
});
