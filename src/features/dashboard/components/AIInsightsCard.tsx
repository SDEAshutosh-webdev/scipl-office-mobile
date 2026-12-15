import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { AIInsightsResult } from '../providers/aiInsights.provider';

export interface AIInsightsCardProps {
  title: string;
  insights?: AIInsightsResult;
}

export const AIInsightsCard: React.FC<AIInsightsCardProps> = ({ title, insights }) => {
  const { theme, radius } = useAppTheme();

  if (!insights || insights.items.length === 0) {
    return null;
  }

  return (
    <View style={styles.wrapper}>
      <SectionHeader title={title} />
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.card,
          },
        ]}
      >
        <View style={[styles.sourceRow, { borderBottomColor: theme.borderSubtle }]}>
          <View
            style={[
              styles.sourceTag,
              { backgroundColor: theme.expressiveCoral, borderRadius: radius.xs },
            ]}
          >
            <AppIcon name="Sparkles" size={12} color={theme.onExpressiveCoral} />
            <AppText variant="captionMedium" color={theme.onExpressiveCoral} weight="500">
              {insights.sourceLabel}
            </AppText>
          </View>
        </View>

        {insights.items.map((item, idx) => {
          const dotColor =
            item.tone === 'warning'
              ? theme.warning
              : item.tone === 'success'
                ? theme.success
                : item.tone === 'danger'
                  ? theme.danger
                  : theme.primary;

          return (
            <View
              key={item.id}
              style={[
                styles.row,
                idx < insights.items.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.borderSubtle,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: dotColor }]} />
              <View style={styles.rowBody}>
                <AppText variant="captionMedium" color={dotColor} weight="500">
                  {item.kicker}
                </AppText>
                <AppText variant="title" weight="500">
                  {item.title}
                </AppText>
                <AppText variant="body" tone="secondary">
                  {item.body}
                </AppText>
              </View>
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
  container: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  sourceRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  sourceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  rowBody: {
    flex: 1,
    gap: 4,
  },
});
