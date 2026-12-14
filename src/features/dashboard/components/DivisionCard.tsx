import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { claudePalette } from '@/design-system/tokens/colors';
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

const SOFT_DIVISION_TINTS = [
  claudePalette.divisionIndigoTint,
  claudePalette.divisionEmeraldTint,
  claudePalette.divisionAmberTint,
  claudePalette.divisionSlateTint,
] as const;

export const DivisionCard: React.FC<DivisionCardProps> = ({
  division,
  onPress,
  width,
  tintIndex = 0,
}) => {
  const { theme, isDark, radius, elevation } = useAppTheme();
  const { t, plural } = useTranslation();

  const completion = division.taskKpis.completionPercentage;
  const attentionCount = division.taskKpis.hold + division.taskKpis.reopened;
  const statusTone =
    attentionCount > 0
      ? { label: t('home.attentionCount', { count: attentionCount }), bg: theme.warningLight, fg: theme.warning }
      : { label: `${completion}%`, bg: theme.accentLight, fg: theme.accentDark };
  const bannerBg = isDark
    ? theme.surfaceElevated
    : SOFT_DIVISION_TINTS[tintIndex % SOFT_DIVISION_TINTS.length];

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        elevation.card,
        {
          width: width ?? '100%',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.card,
          opacity: pressed ? 0.82 : 1,
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Division ${division.name}, led by ${division.leader.name}, ${completion}% complete, ${division.peopleCount} staff`}
    >
      {/* Soft pastel top band inspired by latest Main.dc.html */}
      <View style={[styles.banner, { backgroundColor: bannerBg }]}>
        <View style={[styles.codeBadge, { backgroundColor: theme.surface, borderRadius: radius.sm }]}>
          <AppText variant="captionMedium" color={theme.text} weight="800">
            {division.code}
          </AppText>
        </View>
        <View style={[styles.statusPill, { backgroundColor: statusTone.bg, borderRadius: radius.full }]}>
          <AppText variant="captionMedium" color={statusTone.fg} weight="700" numberOfLines={1}>
            {statusTone.label}
          </AppText>
        </View>
      </View>

      <View style={styles.body}>
        <AppText variant="title" weight="700" numberOfLines={2} style={styles.title}>
          {division.name}
        </AppText>

        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {division.leader.name} · {plural('org.staffCount', division.peopleCount)}
        </AppText>

        <View style={styles.bottomSection}>
          <View style={styles.rateRow}>
            <AppText
              variant="metricSmall"
              color={theme.accent}
              weight="700"
              style={styles.tabular}
            >
              {completion}%
            </AppText>
            <AppText variant="captionMedium" tone="muted" style={styles.tabular}>
              {t('org.openCount', { count: division.taskKpis.open })}
            </AppText>
          </View>
          <ProgressBar
            progress={completion}
            height={5}
            color={attentionCount > 0 ? theme.warning : theme.accent}
          />
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
    minHeight: 152,
  },
  banner: {
    height: 40,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  codeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  body: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 6,
  },
  title: {
    lineHeight: 18,
  },
  bottomSection: {
    gap: 5,
    marginTop: 2,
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
