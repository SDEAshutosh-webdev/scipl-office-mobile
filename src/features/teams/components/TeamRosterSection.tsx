import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { TeamMemberDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { Avatar } from '@/design-system/components/Avatar';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { EmptyState } from '@/design-system/components/EmptyState';
import { ErrorState } from '@/design-system/components/ErrorState';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useLanguageStore, useTranslation } from '@/i18n';

export interface TeamRosterSectionProps {
  members: TeamMemberDto[];
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  canManageMembers: boolean;
  isMutating?: boolean;
  onRetry: () => void;
  onPressAddMember: () => void;
  onPressChangeRole: (member: TeamMemberDto) => void;
  onConfirmRemoveMember: (member: TeamMemberDto) => Promise<void>;
}

export const TeamRosterSection: React.FC<TeamRosterSectionProps> = ({
  members,
  isLoading,
  isError,
  error,
  canManageMembers,
  isMutating = false,
  onRetry,
  onPressAddMember,
  onPressChangeRole,
  onConfirmRemoveMember,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);
  const [removingMember, setRemovingMember] = useState<TeamMemberDto | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const handleConfirmRemove = async () => {
    if (!removingMember || isMutating) return;
    setRemoveError(null);
    try {
      await onConfirmRemoveMember(removingMember);
      setRemovingMember(null);
    } catch (err) {
      setRemoveError(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <AppText variant="label" weight="700">
          {t('workspace.members.rosterTitle')} ({members.length})
        </AppText>
        {canManageMembers ? (
          <AppButton
            label={t('workspace.members.addAction')}
            size="sm"
            onPress={onPressAddMember}
          />
        ) : null}
      </View>

      {removeError ? (
        <AppText variant="caption" tone="danger">
          {removeError}
        </AppText>
      ) : null}

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="small" />
        </View>
      ) : isError ? (
        <ErrorState
          message={getLocalizedErrorMessage(error, language)}
          onRetry={onRetry}
        />
      ) : members.length === 0 ? (
        <EmptyState
          title={t('workspace.members.emptyTitle')}
          description={t('workspace.members.emptyDescription')}
        />
      ) : (
        <View style={styles.list}>
          {members.map((member) => (
            <View
              key={member.userId}
              style={[
                styles.memberCard,
                { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.md },
              ]}
            >
              <View style={styles.topRow}>
                <Avatar name={member.fullName} size={36} />
                <View style={styles.flexOne}>
                  <View style={styles.nameRow}>
                    <AppText variant="bodyMedium" weight="700" numberOfLines={1} style={styles.flexOne}>
                      {member.fullName}
                    </AppText>
                    <Badge label={member.employeeCode} tone="default" size="sm" />
                  </View>
                  <AppText variant="caption" tone="muted">
                    {t('workspace.members.systemRoleLabel')}: {member.primaryCorporateRole}
                  </AppText>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Badge
                  label={`${member.roleName || member.roleCode}`}
                  tone="info"
                  size="sm"
                />
                <Badge
                  label={t('workspace.members.activeTasks', { count: member.activeTasksCount })}
                  tone={member.activeTasksCount > 0 ? 'warning' : 'default'}
                  size="sm"
                />
                <AppText variant="caption" tone="muted">
                  {t('workspace.members.joinedOn', { date: member.joinedDate?.slice(0, 10) || '—' })}
                </AppText>
              </View>

              {canManageMembers ? (
                <View style={[styles.actionsRow, { borderTopColor: theme.border }]}>
                  <Pressable
                    onPress={() => onPressChangeRole(member)}
                    disabled={isMutating}
                    style={styles.actionBtn}
                  >
                    <AppText variant="caption" tone="primary" weight="600">
                      {t('workspace.members.changeRoleAction')}
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setRemoveError(null);
                      setRemovingMember(member);
                    }}
                    disabled={isMutating}
                    style={styles.actionBtn}
                  >
                    <AppText variant="caption" tone="danger" weight="600">
                      {t('workspace.members.removeAction')}
                    </AppText>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      )}

      <ConfirmationDialog
        visible={removingMember !== null}
        title={t('workspace.members.removeTitle')}
        message={t('workspace.members.removeMessage', {
          name: removingMember?.fullName ?? '',
        })}
        confirmLabel={t('workspace.members.removeAction')}
        cancelLabel={t('common.cancel')}
        isDestructive
        loading={isMutating}
        onConfirm={() => void handleConfirmRemove()}
        onCancel={() => !isMutating && setRemovingMember(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: { gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  centered: { paddingVertical: 20, alignItems: 'center' },
  list: { gap: 10 },
  memberCard: { padding: 12, borderWidth: 1, gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flexOne: { flex: 1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  actionBtn: { paddingVertical: 4, paddingHorizontal: 6 },
});
