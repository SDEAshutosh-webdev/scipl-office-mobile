import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { AssignableUserDto, AssignTeamMemberDto } from '@/contracts/teams';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { Avatar } from '@/design-system/components/Avatar';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { FormError, FormFooter } from '@/design-system/forms';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useLanguageStore, useTranslation } from '@/i18n';
import { useEligibleTeamMemberRolesQuery } from '../hooks/useTeamMembers';
import { AssignableUserPickerSheet } from './AssignableUserPickerSheet';

export interface TeamMemberAssignSheetProps {
  visible: boolean;
  divisionId?: number;
  existingMemberUserIds: number[];
  submitting?: boolean;
  onClose: () => void;
  onAssign: (dto: AssignTeamMemberDto) => Promise<void>;
}

export const TeamMemberAssignSheet: React.FC<TeamMemberAssignSheetProps> = ({
  visible,
  divisionId,
  existingMemberUserIds,
  submitting = false,
  onClose,
  onAssign,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const language = useLanguageStore((s) => s.language);

  const [selectedUser, setSelectedUser] = useState<AssignableUserDto | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rolesQuery = useEligibleTeamMemberRolesQuery(visible);
  const activeRoles = (rolesQuery.data ?? []).filter((r) => r.isActive);

  useEffect(() => {
    if (!visible) {
      setSelectedUser(null);
      setSelectedRoleId(null);
      setUserPickerOpen(false);
      setSubmitError(null);
    }
  }, [visible]);

  useEffect(() => {
    if (visible && !selectedRoleId && activeRoles.length > 0) {
      setSelectedRoleId(activeRoles[0].id);
    }
  }, [visible, selectedRoleId, activeRoles]);

  const isDuplicateMember =
    selectedUser !== null && existingMemberUserIds.includes(selectedUser.userId);

  const handleSubmit = async () => {
    if (submitting || !selectedUser || !selectedRoleId) return;
    setSubmitError(null);
    try {
      await onAssign({
        userId: selectedUser.userId,
        memberRoleId: selectedRoleId,
      });
      onClose();
    } catch (err) {
      setSubmitError(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={() => !submitting && onClose()}
      title={t('workspace.members.assignTitle')}
    >
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.body}>
          <FormError error={submitError} />

          <View style={styles.section}>
            <AppText variant="label" weight="600">
              {t('workspace.members.selectEmployee')} *
            </AppText>
            <Pressable
              onPress={() => setUserPickerOpen(true)}
              style={[
                styles.pickerBox,
                { borderColor: theme.border, backgroundColor: theme.surface, borderRadius: radius.md },
              ]}
            >
              {selectedUser ? (
                <View style={styles.selectedUserRow}>
                  <Avatar name={selectedUser.fullName} size={32} />
                  <View style={styles.flexOne}>
                    <AppText variant="bodyMedium" weight="700">
                      {selectedUser.fullName}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {selectedUser.employeeCode} · {selectedUser.primaryRole}
                    </AppText>
                  </View>
                  <AppIcon name="ChevronRight" size={16} color={theme.textMuted} />
                </View>
              ) : (
                <View style={styles.selectedUserRow}>
                  <AppText variant="body" tone="muted" style={styles.flexOne}>
                    {t('workspace.common.select')}
                  </AppText>
                  <AppIcon name="Search" size={16} color={theme.textMuted} />
                </View>
              )}
            </Pressable>

            {isDuplicateMember ? (
              <View
                style={[
                  styles.noticeBox,
                  { backgroundColor: theme.surfaceSubtle, borderColor: theme.info, borderRadius: radius.sm },
                ]}
              >
                <AppText variant="caption" tone="info">
                  {t('workspace.members.duplicateNotice')}
                </AppText>
              </View>
            ) : null}
          </View>

          <View style={styles.section}>
            <AppText variant="label" weight="600">
              {t('workspace.members.selectRole')} *
            </AppText>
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
                        styles.roleChip,
                        {
                          borderColor: selected ? theme.primary : theme.border,
                          backgroundColor: selected ? theme.surfaceSubtle : theme.surface,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      <View style={[styles.colorDot, { backgroundColor: role.colorHex || theme.primary }]} />
                      <View style={styles.flexOne}>
                        <AppText variant="bodyMedium" weight="600">
                          {role.roleName}
                        </AppText>
                        <AppText variant="caption" tone="muted">
                          {role.roleCode}
                        </AppText>
                      </View>
                      {selected ? <Badge label={t('workspace.common.select')} tone="info" size="sm" /> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <FormFooter
            onCancel={() => !submitting && onClose()}
            onSubmit={handleSubmit}
            submitLabel={t('common.save')}
            cancelLabel={t('common.cancel')}
            loading={submitting}
            disabled={!selectedUser || !selectedRoleId}
          />
        </View>
      </ScrollView>

      <AssignableUserPickerSheet
        visible={userPickerOpen}
        divisionId={divisionId}
        selectedUserId={selectedUser?.userId}
        existingMemberUserIds={existingMemberUserIds}
        onSelect={(user) => {
          setSelectedUser(user);
          setUserPickerOpen(false);
        }}
        onClose={() => setUserPickerOpen(false)}
      />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  scroll: { maxHeight: 520 },
  body: { gap: 14, paddingBottom: 16 },
  section: { gap: 6 },
  pickerBox: { borderWidth: 1, padding: 10, minHeight: 48, justifyContent: 'center' },
  selectedUserRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flexOne: { flex: 1 },
  noticeBox: { padding: 8, borderWidth: 1, marginTop: 4 },
  roleList: { gap: 8 },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    gap: 10,
  },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
});
