import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DailySummary } from '@/contracts/models';

export interface DailySummaryRowProps {
  summary: DailySummary;
  onActionPress?: () => void;
}

export const DailySummaryRow: React.FC<DailySummaryRowProps> = ({
  summary,
  onActionPress,
}) => {
  const { theme, radius } = useAppTheme();

  return (
    <View style={styles.container}>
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
        <AppText variant="caption" tone="muted">
          Assigned today
        </AppText>
        <AppText variant="metricSmall" weight="700">
          {summary.assignedToday}
        </AppText>
      </View>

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
        <AppText variant="caption" tone="muted">
          Due today
        </AppText>
        <AppText
          variant="metricSmall"
          color={summary.dueToday > 0 ? theme.danger : theme.text}
          weight="700"
        >
          {summary.dueToday}
        </AppText>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: summary.myActions > 0 ? theme.warningLight : theme.surface,
            borderColor: summary.myActions > 0 ? theme.warning : theme.border,
            borderRadius: radius.md,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
        onPress={onActionPress}
        disabled={!onActionPress}
      >
        <AppText
          variant="caption"
          color={summary.myActions > 0 ? theme.warning : theme.textMuted}
          weight="600"
        >
          My actions
        </AppText>
        <AppText
          variant="metricSmall"
          color={summary.myActions > 0 ? theme.warning : theme.text}
          weight="700"
        >
          {summary.myActions}
        </AppText>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  card: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
});
