import React from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';

export interface ChoiceChipsProps {
  options: ReadonlyArray<{ id: string; name: string }>;
  /** Undefined means "all". */
  selectedId?: string;
  allLabel: string;
  onSelect: (id: string | undefined) => void;
}

/** Horizontal single-choice row with an "all" chip; tapping the active chip clears it. */
export const ChoiceChips: React.FC<ChoiceChipsProps> = ({ options, selectedId, allLabel, onSelect }) => {
  const { theme, radius } = useAppTheme();

  const renderChip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        {
          backgroundColor: active ? theme.primary : theme.surface,
          borderColor: active ? theme.primary : theme.border,
          borderRadius: radius.full,
        },
      ]}
    >
      <AppText
        variant="captionMedium"
        color={active ? '#FFFFFF' : theme.textMuted}
        weight={active ? '700' : '500'}
      >
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {renderChip('all', allLabel, !selectedId, () => onSelect(undefined))}
      {options.map((o) =>
        renderChip(o.id, o.name, selectedId === o.id, () =>
          onSelect(selectedId === o.id ? undefined : o.id)
        )
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
});
