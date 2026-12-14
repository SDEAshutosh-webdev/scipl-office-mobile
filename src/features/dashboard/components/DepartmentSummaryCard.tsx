import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ProgressBar } from '@/design-system/primitives/ProgressBar';
import type { DepartmentSummaryDto } from '@/contracts/models';
import { useTranslation } from '@/i18n';
import { formatNumber, getLocalizedName } from '@/shared/utilities/formatting';

export interface DepartmentSummaryCardProps {
  department: DepartmentSummaryDto;
  onPress?: () => void;
  width?: number | `${number}%`;
}

export const DepartmentSummaryCard: React.FC<DepartmentSummaryCardProps> = ({
  department,
  onPress,
  width,
}) => {
  const { theme, radius, elevation } = useAppTheme();
  const { t, language, plural } = useTranslation();
  const {
    code,
    leadName,
    activeProjects,
    staffCount,
    openTasks,
    overdueTasks,
    completionPercentage,
    statusLabel,
  } = department;
  const localizedName = getLocalizedName(department as { name: string; nameLocal?: string | null }, language);

  // Separate canonical status classification from translated display labels
  type DeptStatusCode = 'on_track' | 'watch' | 'needs_attention';
  const rawStatus = (department as { statusCode?: string }).statusCode ?? statusLabel;
  const statusCode: DeptStatusCode | null =
    rawStatus === 'on_track' || rawStatus === 'On track'
      ? 'on_track'
      : rawStatus === 'watch' || rawStatus === 'Watch'
        ? 'watch'
        : rawStatus === 'needs_attention' || rawStatus === 'Needs attention'
          ? 'needs_attention'
          : null;

  const tone =
    statusCode === 'on_track'
      ? { bg: theme.successLight, fg: theme.success, label: t('home.statusOnTrack') }
      : statusCode === 'watch'
        ? { bg: theme.warningLight, fg: theme.warning, label: t('home.statusWatch') }
        : statusCode === 'needs_attention'
          ? { bg: theme.dangerLight, fg: theme.danger, label: t('home.statusNeedsAttention') }
          : null;

  const progressValue =
    completionPercentage !== null && completionPercentage !== undefined ? completionPercentage : 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={`${localizedName}${leadName ? `, ${leadName}` : ''}`}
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
        {tone ? (
          <View style={[styles.statusChip, { backgroundColor: tone.bg, borderRadius: radius.full }]}>
            <AppText variant="caption" color={tone.fg} weight="700" numberOfLines={1}>
              {tone.label}
            </AppText>
          </View>
        ) : null}
      </View>

      <AppText variant="bodyMedium" weight="700" numberOfLines={1} style={styles.name}>
        {localizedName}
      </AppText>
      <AppText variant="caption" tone="muted" numberOfLines={1}>
        {leadName || '—'} ·{' '}
        {activeProjects !== null && activeProjects !== undefined
          ? t('org.projectsCount', { count: formatNumber(activeProjects, language) })
          : '—'}{' '}
        ·{' '}
        {staffCount !== null && staffCount !== undefined
          ? plural('org.staffCount', staffCount)
          : '—'}
      </AppText>

      <View style={styles.metricsRow}>
        <AppText variant="metricSmall" color={theme.accent} weight="700" style={styles.tabular}>
          {completionPercentage !== null && completionPercentage !== undefined
            ? `${formatNumber(completionPercentage, language)}%`
            : '—'}
        </AppText>
        <AppText variant="caption" tone="muted" style={styles.tabular}>
          {openTasks !== null && openTasks !== undefined
            ? t('org.openCount', { count: formatNumber(openTasks, language) })
            : '—'}
          {overdueTasks !== null && overdueTasks !== undefined && overdueTasks > 0
            ? ` · ${t('org.lateCount', { count: formatNumber(overdueTasks, language) })}`
            : ''}
        </AppText>
      </View>

      <ProgressBar
        progress={progressValue}
        height={4}
        color={
          statusCode === 'on_track'
            ? theme.success
            : statusCode === 'watch'
              ? theme.warning
              : statusCode === 'needs_attention'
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
