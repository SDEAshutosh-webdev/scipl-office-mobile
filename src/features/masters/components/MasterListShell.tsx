import React from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { ListLayout } from '@/design-system/layouts/ListLayout';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIconButton } from '@/design-system/primitives/AppIconButton';
import { SearchBar } from '@/design-system/components/SearchBar';
import { FilterChips, FilterChipOption } from '@/design-system/components/FilterChips';
import { Skeleton } from '@/design-system/components/Skeleton';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import type { MasterActiveFilter } from '@/contracts/masters';

export interface MasterTableColumn {
  key: string;
  label: string;
  flex?: number;
}

export interface MasterListShellProps<T> {
  testIDPrefix: string;
  title: string;
  onBack: () => void;
  onCreate: () => void;
  createLabel: string;
  mutationsDisabled?: boolean;
  unavailableBanner?: string;
  searchQuery: string;
  onSearchChange: (text: string) => void;
  searchPlaceholder: string;
  activeFilter: MasterActiveFilter;
  onActiveFilterChange: (filter: MasterActiveFilter) => void;
  extraFilterBar?: React.ReactNode;
  sortBar?: React.ReactNode;
  items: T[];
  keyExtractor: (item: T) => string;
  renderMobileItem: (item: T) => React.ReactNode;
  renderTableRow?: (item: T) => React.ReactNode;
  tableColumns?: MasterTableColumn[];
  totalCount?: number;
  pageNumber: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPageChange: (nextPage: number) => void;
  isLoading: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  error: unknown;
  emptyTitle: string;
  emptyDescription: string;
}

export function MasterListShell<T>({
  testIDPrefix,
  title,
  onBack,
  onCreate,
  createLabel,
  mutationsDisabled = false,
  unavailableBanner,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  activeFilter,
  onActiveFilterChange,
  extraFilterBar,
  sortBar,
  items,
  keyExtractor,
  renderMobileItem,
  renderTableRow,
  tableColumns,
  totalCount,
  pageNumber,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPageChange,
  isLoading,
  isRefreshing,
  onRefresh,
  error,
  emptyTitle,
  emptyDescription,
}: MasterListShellProps<T>) {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 900 && Boolean(renderTableRow && tableColumns);

  const statusChips: FilterChipOption[] = [
    { key: 'active', label: t('masters.filters.active') },
    { key: 'inactive', label: t('masters.filters.inactive') },
    { key: 'all', label: t('masters.filters.all') },
  ];

  const header = (
    <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
      <View style={styles.headerLeft}>
        <AppIconButton
          icon="ArrowLeft"
          size={20}
          onPress={onBack}
          accessibilityLabel={t('common.back')}
          testID={`${testIDPrefix}-back`}
        />
        <View style={styles.titleBlock}>
          <AppText variant="h3" weight="700" numberOfLines={1}>
            {title}
          </AppText>
          {typeof totalCount === 'number' && !error ? (
            <AppText variant="caption" tone="secondary" testID={`${testIDPrefix}-count`}>
              {t('masters.common.recordCount', { count: totalCount })}
            </AppText>
          ) : null}
        </View>
      </View>
      <AppButton
        testID={`${testIDPrefix}-create`}
        label={createLabel}
        size="sm"
        disabled={mutationsDisabled}
        onPress={onCreate}
      />
    </View>
  );

  const filterBar = (
    <View style={styles.filterSection}>
      {unavailableBanner ? (
        <View
          testID={`${testIDPrefix}-authz-banner`}
          style={[
            styles.banner,
            {
              backgroundColor: theme.warningLight,
              borderColor: theme.warning,
              borderRadius: radius.sm,
            },
          ]}
        >
          <AppText variant="caption" color={theme.warning} weight="600">
            {unavailableBanner}
          </AppText>
        </View>
      ) : null}
      <View testID={`${testIDPrefix}-search`}>
        <SearchBar
          value={searchQuery}
          onChangeText={onSearchChange}
          placeholder={searchPlaceholder}
        />
      </View>
      <FilterChips
        options={statusChips}
        selectedKey={activeFilter}
        onSelect={(key) => onActiveFilterChange(key as MasterActiveFilter)}
      />
      {extraFilterBar}
      {sortBar}
    </View>
  );

  const renderContent = () => {
    if (isLoading && items.length === 0) {
      return (
        <View style={styles.skeletonList} testID={`${testIDPrefix}-loading`}>
          <Skeleton height={68} radius="md" />
          <Skeleton height={68} radius="md" />
          <Skeleton height={68} radius="md" />
          <Skeleton height={68} radius="md" />
        </View>
      );
    }

    if (error && items.length === 0) {
      return (
        <View style={styles.centeredState} testID={`${testIDPrefix}-error`}>
          <ErrorState
            message={getLocalizedErrorMessage(error, language)}
            onRetry={onRefresh}
          />
        </View>
      );
    }

    if (!isLoading && items.length === 0) {
      return (
        <View style={styles.centeredState} testID={`${testIDPrefix}-empty`}>
          <EmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={mutationsDisabled ? undefined : createLabel}
            onAction={mutationsDisabled ? undefined : onCreate}
          />
        </View>
      );
    }

    return (
      <View style={styles.listWrapper}>
        {isWideWeb && tableColumns ? (
          <View
            style={[
              styles.tableHeader,
              {
                backgroundColor: theme.surfaceSubtle,
                borderColor: theme.border,
                borderTopLeftRadius: radius.md,
                borderTopRightRadius: radius.md,
              },
            ]}
          >
            {tableColumns.map((col) => (
              <View key={col.key} style={{ flex: col.flex ?? 1, paddingHorizontal: 8 }}>
                <AppText variant="caption" weight="700" tone="secondary">
                  {col.label}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        <FlatList
          data={items}
          keyExtractor={keyExtractor}
          renderItem={({ item }) => (
            <View style={styles.itemContainer}>
              {isWideWeb && renderTableRow ? renderTableRow(item) : renderMobileItem(item)}
            </View>
          )}
          contentContainerStyle={styles.listContent}
          refreshControl={
            Platform.OS !== 'web' ? (
              <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
            ) : undefined
          }
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
        />

        {totalPages > 1 ? (
          <View style={[styles.paginationBar, { borderTopColor: theme.border, backgroundColor: theme.surface }]}>
            <AppButton
              testID={`${testIDPrefix}-prev-page`}
              label={t('masters.common.previous')}
              variant="secondary"
              size="sm"
              disabled={!hasPreviousPage}
              onPress={() => onPageChange(Math.max(1, pageNumber - 1))}
            />
            <AppText variant="caption" tone="secondary" testID={`${testIDPrefix}-page-info`}>
              {t('masters.common.pageOf', { page: pageNumber, total: totalPages })}
            </AppText>
            <AppButton
              testID={`${testIDPrefix}-next-page`}
              label={t('masters.common.next')}
              variant="secondary"
              size="sm"
              disabled={!hasNextPage}
              onPress={() => onPageChange(pageNumber + 1)}
            />
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <ListLayout header={header} filterBar={filterBar}>
      {renderContent()}
    </ListLayout>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  titleBlock: {
    flex: 1,
  },
  filterSection: {
    paddingHorizontal: 14,
    gap: 8,
  },
  banner: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  skeletonList: {
    padding: 14,
    gap: 10,
  },
  centeredState: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  listWrapper: {
    flex: 1,
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 14,
    marginTop: 4,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listContent: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 8,
  },
  itemContainer: {
    width: '100%',
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
