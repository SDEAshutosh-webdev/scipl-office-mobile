import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { WorkProjectDto } from '@/contracts/projects';
import { Avatar } from '@/design-system/components/Avatar';
import { AppText } from '@/design-system/primitives/AppText';
import { getAccessibleContrastText } from '@/design-system/tokens/colors';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface ProjectCardProps {
  item: WorkProjectDto;
  isDesktopRow?: boolean;
  onPress: () => void;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ item, isDesktopRow = false, onPress }) => {
  const { theme, radius, motion } = useAppTheme();
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, item.progressPercentage));
  const statusBg = item.statusColorHex || theme.primary;
  const statusFg = getAccessibleContrastText(statusBg);

  if (isDesktopRow) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.projectName} ${item.projectKey}`}
        style={({ pressed }) => [
          styles.desktopRow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.md,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
      >
        <View style={styles.desktopColMain}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.keyTag,
                { backgroundColor: theme.expressiveAqua, borderRadius: radius.xs },
              ]}
            >
              <AppText variant="captionMedium" color={theme.onExpressiveAqua} weight="600">
                {item.projectKey}
              </AppText>
            </View>
            <AppText variant="title" weight="500" numberOfLines={1} style={styles.flexOne}>
              {item.projectName}
            </AppText>
          </View>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {item.divisionName}
            {item.departmentName ? ` · ${item.departmentName}` : ''}
          </AppText>
        </View>
        <AppText variant="body" tone="secondary" numberOfLines={1} style={styles.desktopColOwner}>
          {item.projectManagerName || t('workspace.common.unassigned')}
        </AppText>
        <View style={styles.desktopColProgress}>
          <AppText variant="captionMedium" style={tabularNums}>
            {pct}% ({item.completedWorkItemsCount}/{item.workItemCount})
          </AppText>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceSubtle }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${pct}%`, backgroundColor: statusBg },
              ]}
            />
          </View>
        </View>
        <AppText variant="caption" tone="muted" style={[styles.desktopColDate, tabularNums]}>
          {item.targetEndDate ? item.targetEndDate.slice(0, 10) : '—'}
        </AppText>
        <View
          style={[
            styles.statusTag,
            { backgroundColor: statusBg, borderRadius: radius.xs },
          ]}
        >
          <AppText variant="captionMedium" color={statusFg} weight="500">
            {item.statusName || item.statusCode}
          </AppText>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.projectName} ${item.projectKey}`}
      style={({ pressed }) => [
        styles.cardWrapper,
        {
          opacity: pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? motion.pressScale : 1 }],
        },
      ]}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.card },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.flexOne}>
            <View style={styles.titleRow}>
              <View
                style={[
                  styles.keyTag,
                  { backgroundColor: theme.expressiveAqua, borderRadius: radius.xs },
                ]}
              >
                <AppText variant="captionMedium" color={theme.onExpressiveAqua} weight="600">
                  {item.projectKey}
                </AppText>
              </View>
              <View
                style={[
                  styles.statusTag,
                  { backgroundColor: statusBg, borderRadius: radius.xs },
                ]}
              >
                <AppText variant="captionMedium" color={statusFg} weight="500">
                  {item.statusName || item.statusCode}
                </AppText>
              </View>
            </View>
            <AppText variant="h3" weight="600" numberOfLines={2}>
              {item.projectName}
            </AppText>
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {item.divisionName}
              {item.departmentName ? ` · ${item.departmentName}` : ''}
            </AppText>
          </View>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <AppText variant="caption" tone="secondary" style={tabularNums}>
              {t('workspace.projects.workItemsSummary', {
                completed: item.completedWorkItemsCount,
                total: item.workItemCount,
                active: item.activeWorkItemsCount,
              })}
            </AppText>
            <AppText variant="bodyMedium" weight="600" style={tabularNums}>
              {pct}%
            </AppText>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceSubtle }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${pct}%`, backgroundColor: statusBg },
              ]}
            />
          </View>
        </View>

        <View style={[styles.peopleRow, { borderTopColor: theme.borderSubtle }]}>
          <View style={styles.personChip}>
            <Avatar name={item.projectManagerName || 'PM'} size={24} />
            <AppText variant="caption" tone="secondary" numberOfLines={1}>
              {item.projectManagerName || t('workspace.common.unassigned')}
            </AppText>
          </View>
          {item.targetEndDate ? (
            <AppText variant="caption" tone="muted" style={tabularNums}>
              {item.targetEndDate.slice(0, 10)}
            </AppText>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  cardWrapper: { flex: 1 },
  desktopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  desktopColMain: { flex: 2, minWidth: 180, gap: 4 },
  desktopColOwner: { flex: 1.2, minWidth: 120 },
  desktopColProgress: { flex: 1.3, minWidth: 140, gap: 4 },
  desktopColDate: { width: 96 },
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  flexOne: { flex: 1, gap: 6 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  keyTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  progressSection: { gap: 8 },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressTrack: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  peopleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  personChip: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
});
