import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { WorkProjectDto } from '@/contracts/projects';
import { Avatar } from '@/design-system/components/Avatar';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface ProjectDetailCardProps {
  project: WorkProjectDto;
  canEditProject: boolean;
  canDeleteProject: boolean;
  canAssignTask: boolean;
  actionError: string | null;
  onPressEdit: () => void;
  onPressChangeStatus: () => void;
  onPressDelete: () => void;
  onPressCreateTask: () => void;
}

export const ProjectDetailCard: React.FC<ProjectDetailCardProps> = ({
  project,
  canEditProject,
  canDeleteProject,
  canAssignTask,
  actionError,
  onPressEdit,
  onPressChangeStatus,
  onPressDelete,
  onPressCreateTask,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const pct = Math.max(0, Math.min(100, project.progressPercentage));

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <View style={styles.keyRow}>
            <Badge label={project.projectKey} tone="info" size="sm" />
            <Badge label={project.methodology} tone="default" size="sm" />
          </View>
          <AppText variant="h3" weight="700">
            {project.projectName}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {project.divisionName}
            {project.municipalCorporationName ? ` · ${project.municipalCorporationName}` : ''}
            {project.departmentName ? ` · ${project.departmentName}` : ''}
          </AppText>
        </View>
        <View style={[styles.statusTag, { backgroundColor: project.statusColorHex || theme.primary, borderRadius: radius.xs }]}>
          <AppText variant="caption" weight="600" style={styles.statusText}>
            {project.statusName || project.statusCode}
          </AppText>
        </View>
      </View>

      {project.description ? (
        <AppText variant="body" tone="secondary">
          {project.description}
        </AppText>
      ) : null}

      <View style={[styles.progressBox, { borderTopColor: theme.border }]}>
        <View style={styles.progressHeader}>
          <AppText variant="label" weight="600" style={tabularNums}>
            {t('workspace.projects.progressLabel')} ({pct}%)
          </AppText>
          <AppText variant="caption" tone="secondary" style={tabularNums}>
            {t('workspace.projects.workItemsSummary', {
              completed: project.completedWorkItemsCount,
              total: project.workItemCount,
              active: project.activeWorkItemsCount,
            })}
          </AppText>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.surfaceSubtle }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${pct}%`, backgroundColor: project.statusColorHex || theme.primary },
            ]}
          />
        </View>
      </View>

      <View style={[styles.peopleRow, { borderTopColor: theme.border }]}>
        <View style={styles.personItem}>
          <Avatar name={project.projectManagerName || 'PM'} size={32} />
          <View>
            <AppText variant="caption" tone="muted">
              {t('workspace.projects.managerLabel')}
            </AppText>
            <AppText variant="label" weight="700">
              {project.projectManagerName || t('workspace.common.unassigned')}
            </AppText>
          </View>
        </View>
        <View style={styles.personItem}>
          <Avatar name={project.leadCoordinatorName || 'LC'} size={32} />
          <View>
            <AppText variant="caption" tone="muted">
              {t('workspace.projects.coordinatorLabel')}
            </AppText>
            <AppText variant="label" weight="700">
              {project.leadCoordinatorName || t('workspace.common.unassigned')}
            </AppText>
          </View>
        </View>
      </View>

      <View style={[styles.timelineRow, { borderTopColor: theme.border }]}>
        <View style={styles.timelineItem}>
          <AppText variant="caption" tone="muted">
            {t('workspace.projects.startDateLabel')}
          </AppText>
          <AppText variant="label" weight="600">
            {project.startDate ? project.startDate.slice(0, 10) : '—'}
          </AppText>
        </View>
        <View style={styles.timelineItem}>
          <AppText variant="caption" tone="muted">
            {t('workspace.projects.targetEndDateLabel')}
          </AppText>
          <AppText variant="label" weight="600">
            {project.targetEndDate ? project.targetEndDate.slice(0, 10) : '—'}
          </AppText>
        </View>
        <View style={styles.timelineItem}>
          <AppText variant="caption" tone="muted">
            {t('workspace.projects.actualEndDateLabel')}
          </AppText>
          <AppText variant="label" weight="600">
            {project.actualEndDate ? project.actualEndDate.slice(0, 10) : '—'}
          </AppText>
        </View>
      </View>

      {actionError ? (
        <AppText variant="caption" tone="danger">
          {actionError}
        </AppText>
      ) : null}

      <View style={styles.actionsRow}>
        {canEditProject ? (
          <>
            <AppButton label={t('common.edit')} size="sm" variant="secondary" onPress={onPressEdit} />
            <AppButton
              label={t('workspace.projects.changeStatusAction')}
              size="sm"
              variant="secondary"
              onPress={onPressChangeStatus}
            />
          </>
        ) : null}
        {canDeleteProject ? (
          <AppButton label={t('common.delete')} size="sm" variant="danger" onPress={onPressDelete} />
        ) : null}
        {canAssignTask ? (
          <AppButton label={t('workspace.projects.createTask')} size="sm" onPress={onPressCreateTask} />
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { padding: 16, borderWidth: 1, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  keyRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  flexOne: { flex: 1 },
  statusTag: { paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { color: '#FFFFFF' },
  progressBox: { paddingTop: 10, borderTopWidth: 1, gap: 6 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  peopleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingTop: 10, borderTopWidth: 1 },
  personItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timelineRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 10, borderTopWidth: 1 },
  timelineItem: { gap: 2 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
