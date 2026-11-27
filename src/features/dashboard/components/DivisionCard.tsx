import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { DivisionItem } from '@/contracts/models';

export interface DivisionCardProps {
  division: DivisionItem;
  onPress: () => void;
  width?: number;
}

export const DivisionCard: React.FC<DivisionCardProps> = ({
  division,
  onPress,
  width = 175,
}) => {
  const { theme, radius } = useAppTheme();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        {
          width,
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Division ${division.name}, ${division.taskKpis.completionPercentage}% complete`}
    >
      <View style={styles.topRow}>
        <View style={[styles.codeBadge, { backgroundColor: theme.primaryLight }]}>
          <AppText variant="captionMedium" color={theme.primary}>
            {division.code}
          </AppText>
        </View>
        <AppText variant="caption" tone="muted">
          {division.peopleCount} Staff
        </AppText>
      </View>

      <AppText variant="title" weight="700" numberOfLines={2} style={styles.title}>
        {division.name}
      </AppText>

      <View style={styles.bottomSection}>
        <View style={styles.rateRow}>
          <AppText variant="metricSmall" color={theme.primary} weight="700">
            {division.taskKpis.completionPercentage}%
          </AppText>
          <AppText variant="caption" tone="muted">
            {division.taskKpis.open} open
          </AppText>
        </View>
        <ProgressBar
          progress={division.taskKpis.completionPercentage}
          height={3}
          color={theme.primary}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 12,
    borderWidth: 1,
    minHeight: 140,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  title: {
    lineHeight: 18,
    marginVertical: 4,
  },
  bottomSection: {
    gap: 6,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
});
