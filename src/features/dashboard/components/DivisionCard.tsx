import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import { DivisionItem } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface DivisionCardProps {
  division: DivisionItem;
  onPress: () => void;
  width?: number | `${number}%`;
  tintIndex?: number;
}

export const DivisionCard: React.FC<DivisionCardProps> = ({
  division,
  onPress,
  width,
}) => {
  const { theme, radius, motion } = useAppTheme();
  const { t, plural } = useTranslation();

  const completion = division.taskKpis.completionPercentage;
  const attentionCount = (division.taskKpis.hold ?? 0) + (division.taskKpis.reopened ?? 0);
  const statusTone =
    attentionCount > 0
      ? {
          label: t('home.attentionCount', { count: attentionCount }),
          bg: theme.expressiveYellow,
          fg: theme.onExpressiveYellow,
        }
      : {
          label: `${completion}%`,
          bg: theme.expressiveLime,
          fg: theme.onExpressiveLime,
        };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        {
          width: width ?? '100%',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.card,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? motion.pressScale : 1 }],
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Division ${division.name}, led by ${division.leader.name}, ${completion}% complete, ${division.peopleCount} staff`}
    >
      <View style={styles.topRow}>
        <View
          style={[
            styles.codeBadge,
            { backgroundColor: theme.expressiveAqua, borderRadius: radius.xs },
          ]}
        >
          <AppText variant="captionMedium" color={theme.onExpressiveAqua} weight="600">
            {division.code}
          </AppText>
        </View>
        <View
          style={[
            styles.statusTag,
            { backgroundColor: statusTone.bg, borderRadius: radius.xs },
          ]}
        >
          <AppText variant="captionMedium" color={statusTone.fg} weight="500" numberOfLines={1}>
            {statusTone.label}
          </AppText>
        </View>
      </View>

      <View style={styles.body}>
        <AppText variant="title" weight="600" numberOfLines={2} style={styles.title}>
          {division.name}
        </AppText>

        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {division.leader.name} · {plural('org.staffCount', division.peopleCount)}
        </AppText>
      </View>

      <View style={styles.bottomSection}>
        <View style={styles.rateRow}>
          <AppText
            variant="metricSmall"
            color={theme.text}
            weight="600"
            style={styles.tabular}
          >
            {completion}%
          </AppText>
          <AppText variant="caption" tone="muted" style={styles.tabular}>
            {t('org.openCount', { count: division.taskKpis.open })}
          </AppText>
        </View>
        <ProgressBar
          progress={completion}
          height={6}
          color={attentionCount > 0 ? theme.warning : theme.primary}
        />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
    minHeight: 148,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  body: {
    gap: 4,
  },
  title: {
    lineHeight: 20,
  },
  bottomSection: {
    gap: 8,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
