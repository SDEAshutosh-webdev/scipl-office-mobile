import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';

export interface DepartmentSummaryCardProps {
  code: string;
  name: string;
  leadName: string;
  activeProjects: number;
  staffCount: number;
  openTasks: number;
  overdueTasks: number;
  completionPct: number;
  statusLabel: 'On track' | 'Watch' | 'Needs attention';
  onPress: () => void;
  width?: number | `${number}%`;
}

export const DepartmentSummaryCard: React.FC<DepartmentSummaryCardProps> = ({
  code,
  name,
  leadName,
  activeProjects,
  staffCount,
  openTasks,
  overdueTasks,
  completionPct,
  statusLabel,
  onPress,
  width,
}) => {
  const { theme, radius, elevation } = useAppTheme();

  const tone =
    statusLabel === 'On track'
      ? { bg: theme.successLight, fg: theme.success }
      : statusLabel === 'Watch'
        ? { bg: theme.warningLight, fg: theme.warning }
        : { bg: theme.dangerLight, fg: theme.danger };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, lead ${leadName}, ${completionPct}% complete, ${openTasks} open tasks`}
      style={({ pressed }) => [
        styles.card,
        elevation.card,
        {
          width: width ?? '48.5%',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
          opacity: pressed ? 0.84 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.codeChip, { backgroundColor: theme.accentLight, borderRadius: radius.xs }]}>
          <AppText variant="caption" color={theme.accentDark} weight="800">
            {code}
          </AppText>
        </View>
        <View style={[styles.statusChip, { backgroundColor: tone.bg, borderRadius: radius.full }]}>
          <AppText variant="caption" color={tone.fg} weight="700" numberOfLines={1}>
            {statusLabel}
          </AppText>
        </View>
      </View>

      <AppText variant="bodyMedium" weight="700" numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
      <AppText variant="caption" tone="muted" numberOfLines={1}>
        {leadName} · {activeProjects} projects · {staffCount} staff
      </AppText>

      <View style={styles.metricsRow}>
        <AppText variant="metricSmall" color={theme.accent} weight="700" style={styles.tabular}>
          {completionPct}%
        </AppText>
        <AppText variant="caption" tone={overdueTasks > 0 ? 'muted' : 'muted'} style={styles.tabular}>
          {openTasks} open{overdueTasks > 0 ? ` · ${overdueTasks} late` : ''}
        </AppText>
      </View>

      <ProgressBar
        progress={completionPct}
        height={4}
        color={statusLabel === 'On track' ? theme.success : statusLabel === 'Watch' ? theme.warning : theme.danger}
      />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    padding: 12,
    gap: 5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  codeChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  statusChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  name: {
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
