import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { TeamDto } from '@/contracts/teams';
import { Avatar } from '@/design-system/components/Avatar';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface TeamDetailHeaderCardProps {
  team: TeamDto;
  canEditTeam: boolean;
  canDeleteTeam: boolean;
  canAssignTask: boolean;
  actionError: string | null;
  onPressEdit: () => void;
  onPressToggleStatus: (nextStatus: 'ACTIVE' | 'ARCHIVED') => void;
  onPressDelete: () => void;
  onPressAssignTask: () => void;
}

export const TeamDetailHeaderCard: React.FC<TeamDetailHeaderCardProps> = ({
  team,
  canEditTeam,
  canDeleteTeam,
  canAssignTask,
  actionError,
  onPressEdit,
  onPressToggleStatus,
  onPressDelete,
  onPressAssignTask,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const isActive = team.status?.toUpperCase() === 'ACTIVE';

  return (
    <View
      style={[
        styles.headerCard,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.titleRow}>
        <View style={styles.flexOne}>
          <AppText variant="h3" weight="600">
            {team.teamName}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {team.divisionName}
          </AppText>
        </View>
        <View style={styles.badgesCol}>
          <Badge label={team.teamCode} tone="info" size="sm" />
          <Badge
            label={isActive ? t('workspace.common.active') : t('workspace.common.archived')}
            tone={isActive ? 'success' : 'default'}
            size="sm"
          />
        </View>
      </View>

      {team.description ? (
        <AppText variant="body" tone="secondary">
          {team.description}
        </AppText>
      ) : null}

      <View style={[styles.peopleRow, { borderTopColor: theme.border }]}>
        <View style={styles.personItem}>
          <Avatar name={team.leadName || 'TL'} size={32} />
          <View>
            <AppText variant="caption" tone="muted">
              {t('workspace.teams.leadLabel')}
            </AppText>
            <AppText variant="label" weight="700">
              {team.leadName || t('workspace.common.unassigned')}
            </AppText>
          </View>
        </View>
        <View style={styles.personItem}>
          <Avatar name={team.managerName || 'MG'} size={32} />
          <View>
            <AppText variant="caption" tone="muted">
              {t('workspace.teams.managerLabel')}
            </AppText>
            <AppText variant="label" weight="700">
              {team.managerName || t('workspace.common.unassigned')}
            </AppText>
          </View>
        </View>
      </View>

      <View style={[styles.statsRow, tabularNums]}>
        <Badge label={t('workspace.teams.membersCount', { count: team.memberCount })} tone="default" size="sm" />
        <Badge label={t('workspace.teams.activeTasksCount', { count: team.activeWorkItemsCount })} tone="warning" size="sm" />
        <Badge label={t('workspace.teams.completedTasksCount', { count: team.completedWorkItemsCount })} tone="success" size="sm" />
      </View>

      {actionError ? (
        <AppText variant="caption" tone="danger">
          {actionError}
        </AppText>
      ) : null}

      <View style={styles.actionsRow}>
        {canEditTeam ? (
          <>
            <AppButton label={t('common.edit')} size="sm" variant="secondary" onPress={onPressEdit} />
            <AppButton
              label={isActive ? t('workspace.teams.archiveAction') : t('workspace.teams.activateAction')}
              size="sm"
              variant="secondary"
              onPress={() => onPressToggleStatus(isActive ? 'ARCHIVED' : 'ACTIVE')}
            />
          </>
        ) : null}
        {canDeleteTeam ? (
          <AppButton label={t('common.delete')} size="sm" variant="danger" onPress={onPressDelete} />
        ) : null}
        {canAssignTask ? (
          <AppButton label={t('workspace.teams.assignTask')} size="sm" onPress={onPressAssignTask} />
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerCard: { padding: 16, borderWidth: 1, gap: 12 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  flexOne: { flex: 1 },
  badgesCol: { alignItems: 'flex-end', gap: 4 },
  peopleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingTop: 10, borderTopWidth: 1 },
  personItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
