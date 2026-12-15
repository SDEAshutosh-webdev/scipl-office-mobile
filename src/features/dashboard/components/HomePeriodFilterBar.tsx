import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FilterBottomSheet } from '@/design-system/components/FilterBottomSheet';
import { PeriodSelector, type PeriodPreset } from '@/design-system/components/PeriodSelector';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface HomeDivisionOption {
  id: string;
  name: string;
  code?: string;
}

export interface HomePeriodFilterBarProps {
  period: PeriodPreset;
  onSelectPeriod: (period: PeriodPreset) => void;
  canViewDivisions: boolean;
  divisions: HomeDivisionOption[];
  activeDivisionId: string | null;
  onSelectDivision: (divisionId: string | null) => void;
  hasUnsupportedHomeFilter?: boolean;
}

export const HomePeriodFilterBar: React.FC<HomePeriodFilterBarProps> = ({
  period,
  onSelectPeriod,
  canViewDivisions,
  divisions,
  activeDivisionId,
  onSelectDivision,
  hasUnsupportedHomeFilter,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const [sheetVisible, setSheetVisible] = useState(false);

  const divisionOptions = [
    { key: 'all', label: t('home.allDivisions') },
    ...divisions.map((d) => ({ key: d.id, label: d.name || d.code || d.id })),
  ];

  const selectedLabel = activeDivisionId
    ? divisions.find((d) => d.id === activeDivisionId)?.code ||
      divisions.find((d) => d.id === activeDivisionId)?.name ||
      t('home.allDivisions')
    : t('home.allDivisions');

  return (
    <View style={styles.section}>
      <View style={styles.toolbar}>
        <View style={styles.flexOne}>
          <PeriodSelector selected={period} onSelect={onSelectPeriod} />
        </View>
        {canViewDivisions && divisions.length > 0 ? (
          <Pressable
            onPress={() => setSheetVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Division filter: ${selectedLabel}`}
            style={[
              styles.trigger,
              {
                backgroundColor: activeDivisionId ? theme.surfaceSubtle : theme.surface,
                borderColor: activeDivisionId ? theme.primary : theme.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <AppIcon
              name="SlidersHorizontal"
              size={14}
              color={activeDivisionId ? theme.primary : theme.textSecondary}
            />
            <AppText
              variant="caption"
              weight="600"
              color={activeDivisionId ? theme.primary : theme.text}
              numberOfLines={1}
            >
              {selectedLabel}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {hasUnsupportedHomeFilter ? (
        <AppText variant="caption" tone="muted">
          {t('home.unsupportedFiltersNotice')}
        </AppText>
      ) : null}

      <FilterBottomSheet
        visible={sheetVisible}
        groups={[
          {
            id: 'divisionId',
            label: t('tasks.divisionLabel'),
            options: divisionOptions,
          },
        ]}
        appliedValues={{ divisionId: activeDivisionId ?? 'all' }}
        defaultValues={{ divisionId: 'all' }}
        onApply={(vals) =>
          onSelectDivision(vals.divisionId && vals.divisionId !== 'all' ? vals.divisionId : null)
        }
        onClose={() => setSheetVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: { marginBottom: 12, gap: 6 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexOne: { flex: 1 },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    minHeight: 36,
    borderWidth: 1,
    maxWidth: 140,
  },
});
