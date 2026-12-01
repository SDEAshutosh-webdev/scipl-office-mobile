import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { AIInsightsResult } from '../providers/aiInsights.provider';

export interface AIInsightsCardProps {
  title: string;
  insights?: AIInsightsResult;
}

export const AIInsightsCard: React.FC<AIInsightsCardProps> = ({ title, insights }) => {
  const { theme, radius, elevation } = useAppTheme();

  if (!insights || !insights.isSimulated || insights.items.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <SectionHeader title={title} />
      <View
        style={[
          styles.badgeRow,
          {
            backgroundColor: theme.accentLight,
            borderColor: theme.accentBorder,
            borderRadius: radius.sm,
          },
        ]}
      >
        <AppText variant="captionMedium" color={theme.accentDark} weight="700">
          {insights.sourceLabel}
        </AppText>
      </View>

      <View style={styles.list}>
        {insights.items.map((item) => {
          const borderColor =
            item.tone === 'warning'
              ? theme.warning
              : item.tone === 'success'
                ? theme.success
                : item.tone === 'danger'
                  ? theme.danger
                  : theme.info;

          return (
            <View
              key={item.id}
              style={[
                styles.card,
                elevation.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderTopColor: borderColor,
                  borderRadius: radius.card,
                },
              ]}
            >
              <AppText variant="kpiLabel" color={borderColor} weight="700">
                {item.kicker}
              </AppText>
              <AppText variant="title" weight="700">
                {item.title}
              </AppText>
              <AppText variant="body" tone="secondary">
                {item.body}
              </AppText>
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  badgeRow: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  list: {
    gap: 8,
  },
  card: {
    borderWidth: 1,
    borderTopWidth: 4,
    padding: 12,
    gap: 4,
  },
});
