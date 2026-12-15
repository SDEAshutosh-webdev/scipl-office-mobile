import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { TeamDto } from '@/contracts/teams';
import { Avatar } from '@/design-system/components/Avatar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface TeamCardProps {
  item: TeamDto;
  isDesktopRow?: boolean;
  onPress: () => void;
}

export const TeamCard: React.FC<TeamCardProps> = ({ item, isDesktopRow = false, onPress }) => {
  const { theme, radius, motion } = useAppTheme();
  const { t } = useTranslation();
  const isActive = item.status?.toUpperCase() === 'ACTIVE';

  if (isDesktopRow) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.teamName} ${item.teamCode}`}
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
            <Avatar name={item.teamName} size={28} />
            <View style={styles.flexOne}>
              <AppText variant="title" weight="500" numberOfLines={1}>
                {item.teamName}
              </AppText>
              <AppText variant="caption" tone="muted" numberOfLines={1}>
                {item.divisionName} · {item.teamCode}
              </AppText>
            </View>
          </View>
        </View>
        <View style={styles.desktopColOwner}>
          <AppText variant="body" weight="500" numberOfLines={1}>
            {item.leadName || t('workspace.common.unassigned')}
          </AppText>
          {item.managerName ? (
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {item.managerName}
            </AppText>
          ) : null}
        </View>
        <View style={styles.desktopColStat}>
          <Badge
            label={t('workspace.teams.membersCount', { count: item.memberCount })}
            tone="lavender"
            size="sm"
          />
        </View>
        <AppText variant="captionMedium" color={theme.onExpressiveYellow} style={[styles.desktopColStat, tabularNums]}>
          {t('workspace.teams.activeTasksCount', { count: item.activeWorkItemsCount })}
        </AppText>
        <Badge
          label={isActive ? t('workspace.common.active') : t('workspace.common.archived')}
          tone={isActive ? 'lime' : 'default'}
          size="sm"
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.teamName} ${item.teamCode}`}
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
          <View
            style={[
              styles.teamAvatarBox,
              { backgroundColor: theme.expressiveLavender, borderRadius: radius.md },
            ]}
          >
            <AppIcon name="Users" size={18} color={theme.onExpressiveLavender} />
          </View>
          <View style={styles.flexOne}>
            <AppText variant="title" weight="600" numberOfLines={1}>
              {item.teamName}
            </AppText>
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {item.divisionName} · {item.teamCode}
            </AppText>
          </View>
          <Badge
            label={isActive ? t('workspace.common.active') : t('workspace.common.archived')}
            tone={isActive ? 'lime' : 'default'}
            size="sm"
          />
        </View>

        <View style={[styles.peopleRow, { borderTopColor: theme.borderSubtle }]}>
          <View style={styles.personChip}>
            <Avatar name={item.leadName || 'TL'} size={28} />
            <View>
              <AppText variant="caption" tone="muted">
                {t('workspace.teams.leadLabel')}
              </AppText>
              <AppText variant="bodyMedium" weight="500" numberOfLines={1}>
                {item.leadName || t('workspace.common.unassigned')}
              </AppText>
            </View>
          </View>
          {item.managerName ? (
            <View style={styles.personChip}>
              <Avatar name={item.managerName} size={28} />
              <View>
                <AppText variant="caption" tone="muted">
                  {t('workspace.teams.managerLabel')}
                </AppText>
                <AppText variant="body" tone="secondary" numberOfLines={1}>
                  {item.managerName}
                </AppText>
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.metricsRow}>
          <View
            style={[
              styles.memberHighlight,
              { backgroundColor: theme.expressiveLavender, borderRadius: radius.xs },
            ]}
          >
            <AppIcon name="Users" size={13} color={theme.onExpressiveLavender} />
            <AppText variant="captionMedium" color={theme.onExpressiveLavender} style={tabularNums}>
              {t('workspace.teams.membersCount', { count: item.memberCount })}
            </AppText>
          </View>
          <AppText variant="captionMedium" color={theme.warning} style={tabularNums}>
            {t('workspace.teams.activeTasksCount', { count: item.activeWorkItemsCount })}
          </AppText>
          <AppText variant="caption" tone="muted" style={[styles.doneCount, tabularNums]}>
            {t('workspace.teams.completedTasksCount', { count: item.completedWorkItemsCount })}
          </AppText>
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
  desktopColMain: { flex: 2, minWidth: 180 },
  desktopColOwner: { flex: 1.4, minWidth: 140, gap: 2 },
  desktopColStat: { width: 120 },
  card: {
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  teamAvatarBox: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  peopleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  personChip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  },
  memberHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  doneCount: {
    marginLeft: 'auto',
  },
});
