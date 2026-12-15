import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppIcon } from '../primitives/AppIcon';
import { AppText } from '../primitives/AppText';
import { SearchBar } from './SearchBar';
import { useTranslation } from '@/i18n';

export interface FilterTriggerBarProps {
  searchValue: string;
  onChangeSearch: (text: string) => void;
  onClearSearch?: () => void;
  searchPlaceholder?: string;
  activeFilterCount: number;
  onPressFilter: () => void;
  showFilterButton?: boolean;
  appliedSummary?: string | null;
  onResetFilters?: () => void;
  sortLabel?: string;
  onPressSort?: () => void;
}

export const FilterTriggerBar: React.FC<FilterTriggerBarProps> = ({
  searchValue,
  onChangeSearch,
  onClearSearch,
  searchPlaceholder,
  activeFilterCount,
  onPressFilter,
  showFilterButton = true,
  appliedSummary,
  onResetFilters,
  sortLabel,
  onPressSort,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <SearchBar
          value={searchValue}
          onChangeText={onChangeSearch}
          onClear={onClearSearch ?? (() => onChangeSearch(''))}
          placeholder={searchPlaceholder ?? t('common.search')}
          style={styles.searchBar}
        />

        {onPressSort && sortLabel ? (
          <Pressable
            onPress={onPressSort}
            accessibilityRole="button"
            accessibilityLabel={sortLabel}
            style={({ pressed }) => [
              styles.iconButton,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppIcon name="ArrowUpDown" size={16} color={theme.textSecondary} />
          </Pressable>
        ) : null}

        {showFilterButton ? (
          <Pressable
            onPress={onPressFilter}
            accessibilityRole="button"
            accessibilityLabel={
              activeFilterCount > 0
                ? `${t('workspace.common.filtersButton')} (${activeFilterCount})`
                : t('workspace.common.filtersButton')
            }
            style={({ pressed }) => [
              styles.filterButton,
              {
                backgroundColor: activeFilterCount > 0 ? theme.surfaceSubtle : theme.surface,
                borderColor: activeFilterCount > 0 ? theme.primary : theme.border,
                borderRadius: radius.md,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <AppIcon
              name="SlidersHorizontal"
              size={16}
              color={activeFilterCount > 0 ? theme.primary : theme.textSecondary}
            />
            <AppText
              variant="label"
              weight="500"
              color={activeFilterCount > 0 ? theme.primary : theme.text}
            >
              {t('workspace.common.filtersButton')}
            </AppText>
            {activeFilterCount > 0 ? (
              <View
                style={[
                  styles.countBadge,
                  { backgroundColor: theme.primary, borderRadius: radius.xs },
                ]}
              >
                <AppText variant="caption" color={theme.onPrimary} weight="600">
                  {activeFilterCount}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        ) : null}
      </View>

      {activeFilterCount > 0 && appliedSummary ? (
        <View style={styles.summaryRow}>
          <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.summaryText}>
            {appliedSummary}
          </AppText>
          {onResetFilters ? (
            <Pressable onPress={onResetFilters} accessibilityRole="button">
              <AppText variant="caption" tone="primary" weight="600">
                {t('workspace.common.resetFilters')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBar: { flex: 1 },
  iconButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 2,
  },
  summaryText: { flex: 1 },
});
