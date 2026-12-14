import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { DailySummary } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface DailySummaryRowProps {
  summary: DailySummary;
  onActionPress?: () => void;
}

export const DailySummaryRow: React.FC<DailySummaryRowProps> = ({
  summary,
  onActionPress,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={() => setExpanded((prev) => !prev)}
        style={styles.pulseHeader}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={t('home.dailyPulse')}
      >
        <AppText variant="captionMedium" tone="muted" weight="700">
          {t('home.dailyPulse')}
        </AppText>
        <AppText variant="caption" color={theme.accent} weight="600">
          {expanded ? '▲' : '▼'}
        </AppText>
      </Pressable>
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
          {t('home.assignedToday')}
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
          {t('home.dueToday')}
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
          {t('home.myActions')}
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
      {expanded ? (
        <View
          style={[
            styles.expandedPulse,
            {
              backgroundColor: theme.surfaceSubtle,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <AppText variant="caption" tone="muted">
            {t('home.dailyPulseDetail', {
              assigned: summary.assignedToday,
              due: summary.dueToday,
              actions: summary.myActions,
            })}
          </AppText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 10,
    gap: 6,
  },
  pulseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  container: {
    flexDirection: 'row',
    gap: 8,
  },
  expandedPulse: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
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
