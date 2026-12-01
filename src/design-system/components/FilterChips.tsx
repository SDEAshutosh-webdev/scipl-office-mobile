import React from 'react';
import { ScrollView, Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface FilterChipOption {
  key: string;
  label: string;
  count?: number;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'accent';
}

export interface FilterChipsProps {
  options: FilterChipOption[];
  selectedKey: string;
  onSelect: (key: string) => void;
  accessibilityLabel?: string;
}

export const FilterChips: React.FC<FilterChipsProps> = ({
  options,
  selectedKey,
  onSelect,
  accessibilityLabel = 'Filter options',
}) => {
  const { theme, radius } = useAppTheme();

  const resolveChipColors = (option: FilterChipOption, isSelected: boolean) => {
    if (isSelected) {
      return {
        bg: theme.navy,
        border: theme.navy,
        fg: theme.onNavy,
      };
    }
    switch (option.tone) {
      case 'success':
        return { bg: theme.successLight, border: theme.successLight, fg: theme.success };
      case 'warning':
        return { bg: theme.warningLight, border: theme.warningLight, fg: theme.warning };
      case 'danger':
        return { bg: theme.dangerLight, border: theme.dangerLight, fg: theme.danger };
      case 'accent':
        return { bg: theme.accentLight, border: theme.accentBorder, fg: theme.accentDark };
      default:
        return { bg: theme.surface, border: theme.border, fg: theme.text };
    }
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const isSelected = option.key === selectedKey;
        const colors = resolveChipColors(option, isSelected);
        return (
          <Pressable
            key={option.key}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: colors.bg,
                borderColor: colors.border,
                borderRadius: radius.full,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
            onPress={() => onSelect(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={
              option.count !== undefined ? `${option.label} (${option.count})` : option.label
            }
          >
            <AppText variant="label" color={colors.fg} weight="700" numberOfLines={1}>
              {option.label}
            </AppText>
            {option.count !== undefined && (
              <View
                style={[
                  styles.countPill,
                  {
                    backgroundColor: isSelected ? 'rgba(255,255,255,0.18)' : theme.surfaceMuted,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <AppText
                  variant="captionMedium"
                  color={isSelected ? theme.onNavy : colors.fg}
                  weight="800"
                >
                  {option.count}
                </AppText>
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
