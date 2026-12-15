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
import type { WorkProjectDto } from '@/contracts/projects';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { FilterBottomSheet } from '@/design-system/components/FilterBottomSheet';
import { FilterTriggerBar } from '@/design-system/components/FilterTriggerBar';
import { ListFooterStatus } from '@/design-system/components/ListFooterStatus';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useDockScrollHandler } from '@/navigation/dockVisibility';
import { useLanguageStore, useTranslation } from '@/i18n';
import { ProjectCard } from '../components/ProjectCard';
import { ProjectFormSheet } from '../components/ProjectFormSheet';
import {
  useCreateProjectMutation,
  useInfiniteProjectsQuery,
  useProjectWorkStatusesQuery,
  useUpdateProjectMutation,
} from '../hooks/useProjects';

export const ProjectListScreen: React.FC = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const navigation = useNavigation<any>();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;
  const listRef = useRef<FlatList<WorkProjectDto>>(null);
  const dockScrollProps = useDockScrollHandler();

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const canSee = useSessionStore((s) => s.canSee);

  const isAdmin = isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });
  const canCreateProject = isAdmin || canSee('projects.create') || canSee('projects.manage');

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusIdFilter, setStatusIdFilter] = useState<string>('ALL');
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
  }, [debouncedSearch, statusIdFilter]);

  const statusesQuery = useProjectWorkStatusesQuery();
  const projectsQuery = useInfiniteProjectsQuery({
    pageSize: 20,
    searchTerm: debouncedSearch || undefined,
    statusId: statusIdFilter !== 'ALL' ? Number(statusIdFilter) : undefined,
  });

  const createMutation = useCreateProjectMutation();
  const updateMutation = useUpdateProjectMutation();

  const statusOptions = useMemo(
    () => [
      { key: 'ALL', label: t('workspace.common.allStatuses') },
      ...(statusesQuery.data ?? []).map((s) => ({
        key: String(s.id),
        label: s.statusName,
      })),
    ],
    [statusesQuery.data, t]
  );

  const projects = useMemo(() => {
    const pages = projectsQuery.data?.pages ?? [];
    const seen = new Set<number>();
    const deduped: WorkProjectDto[] = [];
    for (const page of pages) {
      for (const proj of page.items) {
        if (!seen.has(proj.id)) {
          seen.add(proj.id);
          deduped.push(proj);
        }
      }
    }
    return deduped;
  }, [projectsQuery.data?.pages]);

  const activeFilterCount = statusIdFilter !== 'ALL' ? 1 : 0;
  const selectedStatusName = statusOptions.find((o) => o.key === statusIdFilter)?.label;
  const appliedSummary =
    activeFilterCount > 0 && selectedStatusName
      ? `${t('workspace.projects.fields.status')}: ${selectedStatusName}`
      : null;

  const handleEndReached = () => {
    if (
      projectsQuery.hasNextPage &&
      !projectsQuery.isFetchingNextPage &&
      !projectsQuery.isFetchNextPageError
    ) {
      void projectsQuery.fetchNextPage();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.innerFrame, isDesktopWeb && styles.desktopInnerFrame]}>
      <View style={styles.headerBar}>
        <AppText variant="h2" weight="500">
          {t('workspace.projects.title')}
        </AppText>
        {canCreateProject ? (
          <AppButton
            label={t('workspace.projects.createAction')}
            size="sm"
            onPress={() => setFormVisible(true)}
          />
        ) : null}
      </View>

      <View style={styles.controlsSection}>
        <FilterTriggerBar
          searchValue={searchInput}
          onChangeSearch={setSearchInput}
          searchPlaceholder={t('workspace.projects.searchPlaceholder')}
          activeFilterCount={activeFilterCount}
          onPressFilter={() => setFilterSheetVisible(true)}
          appliedSummary={appliedSummary}
          onResetFilters={() => setStatusIdFilter('ALL')}
        />
      </View>

      {projectsQuery.isLoading && projects.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : projectsQuery.isError && projects.length === 0 ? (
        <ErrorState
          message={getLocalizedErrorMessage(projectsQuery.error, language)}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title={t('workspace.projects.emptyTitle')}
          description={t('workspace.projects.emptyDescription')}
        />
      ) : (
        <FlatList
          ref={listRef}
          data={projects}
          {...dockScrollProps}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <ProjectCard
              item={item}
              isDesktopRow={isDesktopWeb}
              onPress={() => navigation.navigate('ProjectDetail', { projectId: String(item.id) })}
            />
          )}
          contentContainerStyle={styles.listContent}
          onRefresh={() => void projectsQuery.refetch()}
          refreshing={projectsQuery.isFetching && !projectsQuery.isFetchingNextPage}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            <ListFooterStatus
              isFetchingNextPage={projectsQuery.isFetchingNextPage}
              hasNextPage={Boolean(projectsQuery.hasNextPage)}
              isFetchNextPageError={projectsQuery.isFetchNextPageError}
              onRetryNextPage={() => void projectsQuery.fetchNextPage()}
              itemCount={projects.length}
            />
          }
        />
      )}

      <FilterBottomSheet
        visible={filterSheetVisible}
        groups={[
          {
            id: 'statusId',
            label: t('workspace.projects.fields.status'),
            options: statusOptions,
          },
        ]}
        appliedValues={{ statusId: statusIdFilter }}
        defaultValues={{ statusId: 'ALL' }}
        onApply={(vals) => setStatusIdFilter(vals.statusId || 'ALL')}
        onClose={() => setFilterSheetVisible(false)}
      />

      <ProjectFormSheet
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
  controlsSection: { paddingHorizontal: 16, paddingBottom: 12 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  columnWrapper: { gap: 12 },
});
