import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import type { DepartmentSummaryDto } from '@/contracts/models';

export interface DepartmentSummaryCardProps {
  department: DepartmentSummaryDto;
  onPress?: () => void;
  width?: number | `${number}%`;
}

function formatMetric(value: number | null | undefined): string {
  return value === null || value === undefined || Number.isNaN(value) ? '—' : String(value);
}

export const DepartmentSummaryCard: React.FC<DepartmentSummaryCardProps> = ({
  department,
  onPress,
  width,
}) => {
  const { theme, radius, elevation } = useAppTheme();
  const {
    code,
    name,
    leadName,
    activeProjects,
    staffCount,
    openTasks,
    overdueTasks,
    completionPercentage,
    statusLabel,
  } = department;

  const tone =
    statusLabel === 'On track'
      ? { bg: theme.successLight, fg: theme.success }
      : statusLabel === 'Watch'
        ? { bg: theme.warningLight, fg: theme.warning }
        : statusLabel === 'Needs attention'
          ? { bg: theme.dangerLight, fg: theme.danger }
          : null;

  const progressValue =
    completionPercentage !== null && completionPercentage !== undefined ? completionPercentage : 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${name}${leadName ? `, lead ${leadName}` : ''}`}
      style={({ pressed }) => [
        styles.card,
        elevation.card,
        {
          width: width ?? '48.5%',
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
          opacity: pressed && onPress ? 0.84 : 1,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.codeChip, { backgroundColor: theme.accentLight, borderRadius: radius.xs }]}>
          <AppText variant="caption" color={theme.accentDark} weight="800">
            {code}
          </AppText>
        </View>
        {tone && statusLabel ? (
          <View style={[styles.statusChip, { backgroundColor: tone.bg, borderRadius: radius.full }]}>
            <AppText variant="caption" color={tone.fg} weight="700" numberOfLines={1}>
              {statusLabel}
            </AppText>
          </View>
        ) : null}
      </View>

      <AppText variant="bodyMedium" weight="700" numberOfLines={1} style={styles.name}>
        {name}
      </AppText>
      <AppText variant="caption" tone="muted" numberOfLines={1}>
        {leadName || '—'} · {formatMetric(activeProjects)} projects · {formatMetric(staffCount)} staff
      </AppText>

      <View style={styles.metricsRow}>
        <AppText variant="metricSmall" color={theme.accent} weight="700" style={styles.tabular}>
          {completionPercentage !== null && completionPercentage !== undefined
            ? `${completionPercentage}%`
            : '—'}
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.tabular}>
          {formatMetric(openTasks)} open
          {overdueTasks !== null && overdueTasks !== undefined && overdueTasks > 0
            ? ` · ${overdueTasks} late`
            : ''}
        </AppText>
      </View>

      <ProgressBar
        progress={progressValue}
        height={4}
        color={
          statusLabel === 'On track'
            ? theme.success
            : statusLabel === 'Watch'
              ? theme.warning
              : statusLabel === 'Needs attention'
                ? theme.danger
                : theme.border
        }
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
