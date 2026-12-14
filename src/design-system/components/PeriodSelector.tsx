import React from 'react';
import { StyleSheet, Pressable, ScrollView } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { useTranslation } from '@/i18n';

export type PeriodPreset = 'today' | 'week' | 'month' | 'custom';

export interface PeriodSelectorProps {
  selected: PeriodPreset;
  onSelect: (preset: PeriodPreset) => void;
  onOpenCalendar?: () => void;
  customLabel?: string;
}

export const PeriodSelector: React.FC<PeriodSelectorProps> = ({
  selected,
  onSelect,
  onOpenCalendar,
  customLabel,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  const presets: { key: PeriodPreset; label: string }[] = [
    { key: 'today', label: t('period.today') },
    { key: 'week', label: t('period.week') },
    { key: 'month', label: t('period.month') },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {presets.map((preset) => {
        const isActive = selected === preset.key;
        return (
          <Pressable
            key={preset.key}
            style={({ pressed }) => [
              styles.pill,
              {
                borderRadius: radius.full,
                borderColor: isActive ? theme.text : theme.border,
                backgroundColor: isActive ? theme.text : theme.surface,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
            onPress={() => onSelect(preset.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
          >
            <AppText
              variant="label"
              color={isActive ? theme.background : theme.text}
              weight={isActive ? '700' : '500'}
            >
              {preset.label}
            </AppText>
          </Pressable>
        );
      })}
      {onOpenCalendar && (
        <Pressable
          style={({ pressed }) => [
            styles.pill,
            {
              borderRadius: radius.full,
              borderColor: selected === 'custom' ? theme.text : theme.border,
              backgroundColor: selected === 'custom' ? theme.text : theme.surface,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
          onPress={onOpenCalendar}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === 'custom' }}
        >
          <AppText
            variant="label"
            color={selected === 'custom' ? theme.background : theme.text}
            weight={selected === 'custom' ? '700' : '500'}
          >
            {customLabel || t('period.custom')}
          </AppText>
        </Pressable>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
