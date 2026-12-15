import React from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import type { TaskSubScreenMasterDto, TeamRolePermissionItemDto } from '@/contracts/teamRbac';
import { isActionSupportedForSubScreen } from '../hooks/teamRbacDraft';
import { useTranslation } from '@/i18n';

export type TeamPermissionFlagKey =
  | 'canView'
  | 'canCreate'
  | 'canEdit'
  | 'canDelete'
  | 'canAssign'
  | 'canVerify'
  | 'canClose';

const FLAG_ACTION_MAP: ReadonlyArray<{ key: TeamPermissionFlagKey; action: string; labelKey: string }> = [
  { key: 'canView', action: 'View', labelKey: 'masters.teamPermissions.flags.view' },
  { key: 'canCreate', action: 'Create', labelKey: 'masters.teamPermissions.flags.create' },
  { key: 'canEdit', action: 'Edit', labelKey: 'masters.teamPermissions.flags.edit' },
  { key: 'canDelete', action: 'Delete', labelKey: 'masters.teamPermissions.flags.delete' },
  { key: 'canAssign', action: 'Assign', labelKey: 'masters.teamPermissions.flags.assign' },
  { key: 'canVerify', action: 'Verify', labelKey: 'masters.teamPermissions.flags.verify' },
  { key: 'canClose', action: 'Close', labelKey: 'masters.teamPermissions.flags.close' },
];

export interface TeamRolePermissionRowProps {
  subScreenCode: string;
  subScreenName: string;
  subScreenMeta?: TaskSubScreenMasterDto;
  draft: TeamRolePermissionItemDto;
  isDirty: boolean;
  readOnly: boolean;
  onToggle: (subScreenCode: string, key: TeamPermissionFlagKey, value: boolean) => void;
}

export const TeamRolePermissionRow: React.FC<TeamRolePermissionRowProps> = ({
  subScreenCode,
  subScreenName,
  subScreenMeta,
  draft,
  isDirty,
  readOnly,
  onToggle,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View
      testID={`team-perm-row-${subScreenCode}`}
      style={[
        styles.row,
        {
          backgroundColor: theme.surface,
          borderColor: isDirty ? theme.accent : theme.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <AppText variant="body" weight="700">
            {subScreenName}
          </AppText>
          <AppText variant="caption" tone="muted">
            {subScreenCode}
            {subScreenMeta?.routePath ? ` · ${subScreenMeta.routePath}` : ''}
          </AppText>
        </View>
        {isDirty ? (
          <Badge label={t('masters.permissions.unsavedBadge')} tone="info" />
        ) : null}
      </View>

      <View style={styles.flagsGrid}>
        {FLAG_ACTION_MAP.map(({ key, action, labelKey }) => {
          const supported = isActionSupportedForSubScreen(subScreenMeta, action);
          const hasExistingGrant = draft[key] === true;
          if (!supported && !hasExistingGrant) return null;

          const label = t(labelKey as Parameters<typeof t>[0]);
          const switchDisabled = readOnly || (!supported && !draft[key]);

          return (
            <View
              key={key}
              style={[
                styles.flagItem,
                {
                  borderColor: !supported && hasExistingGrant ? theme.warning : theme.border,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <AppText variant="caption" weight="600">
                {!supported && hasExistingGrant ? `${label} (${t('masters.teamPermissions.unsupportedTag')})` : label}
              </AppText>
              <Switch
                testID={`team-perm-${subScreenCode}-${key}`}
                value={draft[key]}
                disabled={switchDisabled}
                onValueChange={(val) => {
                  if (!supported && val) return;
                  onToggle(subScreenCode, key, val);
                }}
                accessibilityLabel={`${subScreenName} ${label}`}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { borderWidth: 1, padding: 12, gap: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  titleWrap: { flex: 1, gap: 2 },
  flagsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  flagItem: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
