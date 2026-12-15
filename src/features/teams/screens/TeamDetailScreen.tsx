import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import type { TeamMemberDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useSessionStore } from '@/engines/session/session.service';
import { useCanCreateTask } from '@/features/tasks/hooks/useTaskRbacGuard';
import { useLanguageStore, useTranslation } from '@/i18n';
import { TeamDetailHeaderCard } from '../components/TeamDetailHeaderCard';
import { TeamFormSheet } from '../components/TeamFormSheet';
import { TeamMemberAssignSheet } from '../components/TeamMemberAssignSheet';
import { TeamMemberRoleSheet } from '../components/TeamMemberRoleSheet';
import { TeamRosterSection } from '../components/TeamRosterSection';
import {
  useDeleteTeamMutation,
  useTeamDetailQuery,
  useUpdateTeamMutation,
} from '../hooks/useTeams';
import {
  useAddTeamMemberMutation,
  useRemoveTeamMemberMutation,
  useTeamMembersQuery,
  useUpdateTeamMemberRoleMutation,
} from '../hooks/useTeamMembers';

export const TeamDetailScreen: React.FC = () => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const teamId = route.params?.teamId;

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const canSee = useSessionStore((s) => s.canSee);

  const isAdmin = isAuthorizedMasterAdmin({ isAuthenticated, sessionSource, roleAssignments });
  const canEditTeam = isAdmin || canSee('teams.edit') || canSee('teams.manage');
  const canDeleteTeam = isAdmin || canSee('teams.delete') || canSee('teams.manage');
  const canAssignTask = useCanCreateTask();

  const teamQuery = useTeamDetailQuery(teamId);
  const membersQuery = useTeamMembersQuery(teamId);
  const updateTeamMutation = useUpdateTeamMutation();
  const deleteTeamMutation = useDeleteTeamMutation();
  const addMemberMutation = useAddTeamMemberMutation();
  const updateRoleMutation = useUpdateTeamMemberRoleMutation();
  const removeMemberMutation = useRemoveTeamMemberMutation();

  const [editVisible, setEditVisible] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [lifecycleAction, setLifecycleAction] = useState<'ACTIVE' | 'ARCHIVED' | null>(null);
  const [assignMemberVisible, setAssignMemberVisible] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMemberDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (teamQuery.isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={theme.primary} size="large" />
      </View>
    );
  }

  if (teamQuery.isError) {
    return (
      <ErrorState
        message={getLocalizedErrorMessage(teamQuery.error, language)}
        onRetry={() => void teamQuery.refetch()}
      />
    );
  }

  const team = teamQuery.data;
  if (!team) {
    return <EmptyState title={t('org.teamNotFound')} description={t('org.teamNotFoundDesc')} />;
  }

  const members = membersQuery.data ?? team.members ?? [];
  const isMutatingMembers =
    addMemberMutation.isPending || updateRoleMutation.isPending || removeMemberMutation.isPending;

  const handleDeleteConfirm = async () => {
    setActionError(null);
    try {
      await deleteTeamMutation.mutateAsync(team.id);
      setDeleteDialogVisible(false);
      navigation.goBack();
    } catch (err) {
      setActionError(getLocalizedErrorMessage(err, language));
    }
  };

  const handleLifecycleConfirm = async () => {
    if (!lifecycleAction) return;
    setActionError(null);
    try {
      await updateTeamMutation.mutateAsync({ id: team.id, dto: { status: lifecycleAction } });
      setLifecycleAction(null);
    } catch (err) {
      setActionError(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <TeamDetailHeaderCard
          team={team}
          canEditTeam={canEditTeam}
          canDeleteTeam={canDeleteTeam}
          canAssignTask={canAssignTask}
          actionError={actionError}
          onPressEdit={() => setEditVisible(true)}
          onPressToggleStatus={(next) => setLifecycleAction(next)}
          onPressDelete={() => setDeleteDialogVisible(true)}
          onPressAssignTask={() =>
            navigation.navigate('AssignTask', {
              divisionId: String(team.divisionId),
              teamId: String(team.id),
            })
          }
        />

        <TeamRosterSection
          members={members}
          isLoading={membersQuery.isLoading}
          isError={membersQuery.isError}
          error={membersQuery.error}
          canManageMembers={canEditTeam}
          isMutating={isMutatingMembers}
          onRetry={() => void membersQuery.refetch()}
          onPressAddMember={() => setAssignMemberVisible(true)}
          onPressChangeRole={(member) => setEditingMember(member)}
          onConfirmRemoveMember={async (member) => {
            await removeMemberMutation.mutateAsync({ teamId: team.id, userId: member.userId });
          }}
        />
      </View>

      <TeamFormSheet
        visible={editVisible}
        initialTeam={team}
        submitting={updateTeamMutation.isPending}
        onClose={() => setEditVisible(false)}
        onSubmitCreate={async () => {}}
        onSubmitUpdate={async (id, dto) => {
          await updateTeamMutation.mutateAsync({ id, dto });
        }}
      />

      <TeamMemberAssignSheet
        visible={assignMemberVisible}
        divisionId={team.divisionId}
        existingMemberUserIds={members.map((m) => m.userId)}
        submitting={addMemberMutation.isPending}
        onClose={() => setAssignMemberVisible(false)}
        onAssign={async (dto) => {
          await addMemberMutation.mutateAsync({ teamId: team.id, dto });
        }}
      />

      <TeamMemberRoleSheet
        visible={editingMember !== null}
        member={editingMember}
        submitting={updateRoleMutation.isPending}
        onClose={() => setEditingMember(null)}
        onSaveRole={async (userId, dto) => {
          await updateRoleMutation.mutateAsync({ teamId: team.id, userId, dto });
        }}
      />

      <ConfirmationDialog
        visible={deleteDialogVisible}
        title={t('workspace.teams.deleteTitle')}
        message={t('workspace.teams.deleteMessage', { name: team.teamName, code: team.teamCode })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        isDestructive
        loading={deleteTeamMutation.isPending}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => !deleteTeamMutation.isPending && setDeleteDialogVisible(false)}
      />

      <ConfirmationDialog
        visible={lifecycleAction !== null}
        title={lifecycleAction === 'ARCHIVED' ? t('workspace.teams.archiveTitle') : t('workspace.teams.activateTitle')}
        message={
          lifecycleAction === 'ARCHIVED'
            ? t('workspace.teams.archiveMessage', { name: team.teamName })
            : t('workspace.teams.activateMessage', { name: team.teamName })
        }
        confirmLabel={lifecycleAction === 'ARCHIVED' ? t('workspace.teams.archiveAction') : t('workspace.teams.activateAction')}
        cancelLabel={t('common.cancel')}
        isDestructive={lifecycleAction === 'ARCHIVED'}
        loading={updateTeamMutation.isPending}
        onConfirm={() => void handleLifecycleConfirm()}
        onCancel={() => !updateTeamMutation.isPending && setLifecycleAction(null)}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
