import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useCanCreateTask } from '@/features/tasks/hooks/useTaskRbacGuard';
import { useLanguageStore, useTranslation } from '@/i18n';
import { ProjectDetailCard } from '../components/ProjectDetailCard';
import { ProjectFormSheet } from '../components/ProjectFormSheet';
import { ProjectStatusSheet } from '../components/ProjectStatusSheet';
import {
  useDeleteProjectMutation,
  useProjectDetailQuery,
  useProjectWorkStatusesQuery,
  useUpdateProjectMutation,
} from '../hooks/useProjects';

export const ProjectDetailScreen: React.FC = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const projectId = route.params?.projectId;

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const canSee = useSessionStore((s) => s.canSee);

  const isAdmin = isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });
  const canEditProject = isAdmin || canSee('projects.edit') || canSee('projects.manage');
  const canDeleteProject = isAdmin || canSee('projects.delete') || canSee('projects.manage');
  const canAssignTask = useCanCreateTask();

  const projectQuery = useProjectDetailQuery(projectId);
  const statusesQuery = useProjectWorkStatusesQuery(canEditProject);
  const updateProjectMutation = useUpdateProjectMutation();
  const deleteProjectMutation = useDeleteProjectMutation();

  const [editVisible, setEditVisible] = useState(false);
  const [statusSheetVisible, setStatusSheetVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (projectQuery.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  if (projectQuery.isError) {
    return (
      <ErrorState
        message={getLocalizedErrorMessage(projectQuery.error, language)}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  const project = projectQuery.data;
  if (!project) {
    return (
      <EmptyState title={t('org.projectNotFound')} description={t('org.projectNotFoundDesc')} />
    );
  }

  const handleStatusSelect = async (statusId: number) => {
    if (updateProjectMutation.isPending) return;
    setActionError(null);
    try {
      await updateProjectMutation.mutateAsync({ id: project.id, dto: { statusId } });
      setStatusSheetVisible(false);
    } catch (err) {
      setActionError(getLocalizedErrorMessage(err, language));
    }
  };

  const handleDeleteConfirm = async () => {
    setActionError(null);
    try {
      await deleteProjectMutation.mutateAsync(project.id);
      setDeleteVisible(false);
      navigation.goBack();
    } catch (err) {
      setActionError(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <ProjectDetailCard
          project={project}
          canEditProject={canEditProject}
          canDeleteProject={canDeleteProject}
          canAssignTask={canAssignTask}
          actionError={actionError}
          onPressEdit={() => setEditVisible(true)}
          onPressChangeStatus={() => setStatusSheetVisible(true)}
          onPressDelete={() => setDeleteVisible(true)}
          onPressCreateTask={() =>
            navigation.navigate('AssignTask', {
              divisionId: String(project.divisionId),
              projectId: String(project.id),
            })
          }
        />
      </View>

      <ProjectFormSheet
        visible={editVisible}
        initialProject={project}
        submitting={updateProjectMutation.isPending}
        onClose={() => setEditVisible(false)}
        onSubmitCreate={async () => {}}
        onSubmitUpdate={async (id, dto) => {
          await updateProjectMutation.mutateAsync({ id, dto });
        }}
      />

      <ProjectStatusSheet
        visible={statusSheetVisible}
        statuses={statusesQuery.data ?? []}
        currentStatusId={project.statusId}
        submitting={updateProjectMutation.isPending}
        onSelect={(statusId) => void handleStatusSelect(statusId)}
        onClose={() => setStatusSheetVisible(false)}
      />

      <ConfirmationDialog
        visible={deleteVisible}
        title={t('workspace.projects.deleteTitle')}
        message={t('workspace.projects.deleteMessage', {
          name: project.projectName,
          key: project.projectKey,
        })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isDestructive
        loading={deleteProjectMutation.isPending}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => !deleteProjectMutation.isPending && setDeleteVisible(false)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
