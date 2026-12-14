import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { Badge } from '@/design-system/primitives/Badge';
import { Divider } from '@/design-system/primitives/Divider';
import { useSessionStore } from '@/engines/session/session.service';
import { useTranslation } from '@/i18n';

export interface AccessSummaryStepProps {
  onContinue: () => void;
  onSignOut: () => void;
}

export const AccessSummaryStep: React.FC<AccessSummaryStepProps> = ({
  onContinue,
  onSignOut,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { profile, roleAssignments, capabilities, organisationId } = useSessionStore();

  const primaryRole = roleAssignments[0]?.roleId || 'EMPLOYEE';
  const hasUsableAccess = roleAssignments.length > 0 || capabilities.length > 0;
  const isSuperAdmin = roleAssignments.some((r) => r.roleId === 'SUPER_ADMIN');
  const isAdmin = isSuperAdmin || roleAssignments.some((r) => r.roleId === 'ADMIN');

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.lg,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: theme.primaryLight }]}>
          <AppIcon name="Shield" size={24} color={theme.primary} />
        </View>
        <View style={styles.headerText}>
          <AppText variant="h2" weight="700">
            {t('onboarding.accessTitle')}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {t('onboarding.accessSubtitle')}
          </AppText>
        </View>
      </View>

      <Divider />

      <View style={styles.metaList}>
        <View style={styles.metaRow}>
          <AppText variant="label" tone="secondary">
            {t('onboarding.identityLabel')}
          </AppText>
          <AppText variant="body" weight="600">
            {profile?.displayName || t('common.unavailable')}
          </AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="label" tone="secondary">
            {t('onboarding.roleLabel')}
          </AppText>
          <Badge label={primaryRole} tone={isAdmin ? 'info' : 'default'} />
        </View>
        <View style={styles.metaRow}>
          <AppText variant="label" tone="secondary">
            {t('onboarding.organisationLabel')}
          </AppText>
          <AppText variant="body" weight="600">
            {organisationId || t('common.unavailable')}
          </AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="label" tone="secondary">
            {t('onboarding.adminAccessLabel')}
          </AppText>
          <AppText variant="body" weight="600">
            {isSuperAdmin
              ? t('onboarding.adminFull')
              : isAdmin
                ? t('onboarding.adminOrg')
                : t('onboarding.adminStandard')}
          </AppText>
        </View>
      </View>

      {!hasUsableAccess ? (
        <View
          style={[
            styles.restrictedBox,
            { backgroundColor: theme.dangerLight, borderColor: theme.danger },
          ]}
        >
          <AppText variant="body" weight="600" tone="danger">
            {t('onboarding.restrictedAccessTitle')}
          </AppText>
          <AppText variant="caption" tone="secondary" style={styles.restrictedDesc}>
            {t('onboarding.restrictedAccessDetail')}
          </AppText>
          <AppButton
            label={t('auth.signInAgain')}
            variant="danger"
            onPress={onSignOut}
            fullWidth
            style={styles.actionBtn}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          <AppButton
            label={t('onboarding.continue')}
            onPress={onContinue}
            fullWidth
            testID="onboarding-access-continue"
          />
          <AppButton
            label={t('auth.signInAgain')}
            variant="ghost"
            onPress={onSignOut}
            fullWidth
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderWidth: 1,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  metaList: {
    gap: 10,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  restrictedBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  restrictedDesc: {
    marginBottom: 4,
  },
  actions: {
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    marginTop: 4,
  },
});
