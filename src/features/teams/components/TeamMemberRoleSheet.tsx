import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import type { TeamMemberDto, UpdateMemberRoleDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormError, FormFooter } from '@/design-system/forms';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useLanguageStore, useTranslation } from '@/i18n';
import { useEligibleTeamMemberRolesQuery } from '../hooks/useTeamMembers';

export interface TeamMemberRoleSheetProps {
  visible: boolean;
  member: TeamMemberDto | null;
  submitting?: boolean;
  onClose: () => void;
  onSaveRole: (userId: number, dto: UpdateMemberRoleDto) => Promise<void>;
}

export const TeamMemberRoleSheet: React.FC<TeamMemberRoleSheetProps> = ({
  visible,
  member,
  submitting = false,
  onClose,
  onSaveRole,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);

  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rolesQuery = useEligibleTeamMemberRolesQuery(visible);
  const activeRoles = (rolesQuery.data ?? []).filter((r) => r.isActive);

  useEffect(() => {
    if (visible && member) {
      setSelectedRoleId(member.memberRoleId);
      setSubmitError(null);
    }
  }, [visible, member]);

  const handleSubmit = async () => {
    if (submitting || !member || !selectedRoleId) return;
    setSubmitError(null);
    try {
      await onSaveRole(member.userId, { memberRoleId: selectedRoleId });
      onClose();
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => !submitting && onClose()}
      title={t('workspace.members.changeRoleTitle')}
    >
      <View style={styles.body}>
        <FormError error={submitError} />

        {member ? (
          <View style={[styles.memberBanner, { backgroundColor: theme.surfaceSubtle, borderRadius: radius.md }]}>
            <AppText variant="bodyMedium" weight="700">
              {member.fullName}
            </AppText>
            <AppText variant="caption" tone="muted">
              {member.employeeCode} · {t('workspace.members.systemRoleLabel')}: {member.primaryCorporateRole}
            </AppText>
          </View>
        ) : null}

        {rolesQuery.isLoading ? (
          <ActivityIndicator color={theme.primary} size="small" />
        ) : activeRoles.length === 0 ? (
          <AppText variant="caption" tone="danger">
            {t('workspace.members.noActiveRoles')}
          </AppText>
        ) : (
          <View style={styles.roleList}>
            {activeRoles.map((role) => {
              const selected = selectedRoleId === role.id;
              return (
                <Pressable
                  key={role.id}
                  onPress={() => setSelectedRoleId(role.id)}
                  style={[
                    styles.roleOption,
                    {
                      borderColor: selected ? theme.primary : theme.border,
                      backgroundColor: selected ? theme.surfaceSubtle : theme.surface,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <View style={[styles.dot, { backgroundColor: role.colorHex || theme.primary }]} />
                  <View style={styles.flexOne}>
                    <AppText variant="bodyMedium" weight="600">
                      {role.roleName}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {role.roleCode}
                    </AppText>
                  </View>
                  {selected ? <AppIcon name="Check" size={18} color={theme.primary} /> : null}
                </Pressable>
              );
            })}
          </View>
        )}

        <FormFooter
          onCancel={() => !submitting && onClose()}
          onSubmit={handleSubmit}
          submitLabel={t('common.save')}
          cancelLabel={t('common.cancel')}
          loading={submitting}
          disabled={!selectedRoleId || activeRoles.length === 0}
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 16 },
  memberBanner: { padding: 10, gap: 2 },
  roleList: { gap: 8 },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    gap: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flexOne: { flex: 1 },
});
