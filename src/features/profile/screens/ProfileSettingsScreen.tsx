import React, { useState } from 'react';
import { View, StyleSheet, Pressable, Platform } from 'react-native';
import { useTranslation } from '@/i18n';
import { LanguageToggle } from '@/design-system/components/LanguageToggle';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { Badge } from '@/design-system/primitives/Badge';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { FormError } from '@/design-system/forms/FormError';
import { SettingsLayout } from '@/design-system/layouts/SettingsLayout';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { appConfig } from '@/core/config';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin } from '@/contracts/backendAuth';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { SECTION_LABELS } from '@/engines/preferences/preferences.types';
import { devicePermissionsAdapter } from '@/native/adapters/permissions.adapter';

export interface ProfileSettingsScreenProps {
  onOpenPlayground?: () => void;
  onOpenAdmin?: () => void;
  onOpenMasters?: () => void;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  onOpenPlayground,
  onOpenAdmin,
  onOpenMasters,
}) => {
  const { theme, isDark, setMode } = useAppTheme();
  const { t, language } = useTranslation();
  const {
    user,
    profile,
    organisationId,
    appLockEnabled,
    enableAppLockWithAuth,
    disableAppLock,
    signOut,
    lockApp,
    canSee,
    isAuthenticated,
    sessionSource,
    roleAssignments,
  } = useSessionStore();

  const canAccessMasters = isAuthorizedMasterAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
  });
  const canAccessAdmin =
    canSee('roles.read') ||
    canSee('roles.manage') ||
    canSee('employees.manage') ||
    canSee('org.units.manage') ||
    canSee('delegations.read') ||
    canSee('delegations.manage') ||
    canSee('admins.manage_delegations') ||
    canSee('audit.view') ||
    canSee('config.manage') ||
    canSee('admin.view') ||
    canSee('admin.manage');

  const {
    soundEnabled,
    setSoundEnabled,
    interactionSoundsEnabled,
    setInteractionSoundsEnabled,
    hapticEnabled,
    setHapticEnabled,
    mascotEnabled,
    setMascotEnabled,
    emit,
  } = useFeedbackStore();

  const { homeSectionOrder, moveSectionUp, moveSectionDown, resetDefaultSections } =
    usePreferencesStore();
  const [isUpdatingAppLock, setIsUpdatingAppLock] = useState(false);
  const [appLockError, setAppLockError] = useState<string | null>(null);

  const handleToggleAppLock = async (nextValue: boolean) => {
    if (Platform.OS === 'web' || isUpdatingAppLock) return;
    setAppLockError(null);
    setIsUpdatingAppLock(true);
    try {
      const result = nextValue
        ? await enableAppLockWithAuth(t('onboarding.securityPrompt'))
        : await disableAppLock();
      if (!result.success) {
        setAppLockError(
          result.error ||
            (nextValue ? t('onboarding.securityVerifyFailed') : t('errors.appLockStorageFailed'))
        );
      }
    } catch (err) {
      setAppLockError(
        getLocalizedErrorMessage(err, language) ||
          (nextValue ? t('onboarding.securityVerifyFailed') : t('errors.appLockStorageFailed'))
      );
    } finally {
      setIsUpdatingAppLock(false);
    }
  };

  const displayName = profile?.displayName || user?.name || t('common.unavailable');
  const primaryRole = roleAssignments[0]?.roleCode || roleAssignments[0]?.roleId || null;
  const contactParts = [
    user?.phone || profile?.phone,
    profile?.designation,
    organisationId ? `Org: ${organisationId}` : undefined,
  ].filter(Boolean);

  return (
    <SettingsLayout
      header={
        <View style={styles.header}>
          <AppText variant="h1" weight="700">
            {t('settings.title')}
          </AppText>
          <AppText variant="body" tone="secondary">
            {t('settings.subtitle')}
          </AppText>
        </View>
      }
    >
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View style={styles.identityHeader}>
          <AppText variant="captionMedium" tone="muted">
            {t('settings.signedInUser').toUpperCase()}
          </AppText>
          <Badge
            label={primaryRole ?? t('common.unavailable')}
            tone={canAccessMasters ? 'info' : 'default'}
            size="sm"
          />
        </View>
        <AppText variant="h2" weight="700">
          {displayName}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {contactParts.length > 0 ? contactParts.join(' · ') : t('common.unavailable')}
        </AppText>
      </View>

      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.appearanceAndLanguage').toUpperCase()}
        </AppText>
        <FormSwitch
          label={t('settings.darkMode')}
          description={t('settings.darkModeDesc')}
          value={isDark}
          onValueChange={(val) => setMode(val ? 'dark' : 'light')}
        />
        <View style={styles.langRow}>
          <View style={styles.flexOne}>
            <AppText variant="bodyMedium" weight="600">
              {t('settings.language')}
            </AppText>
            <AppText variant="caption" tone="secondary">
              {t('settings.languageDesc')}
            </AppText>
          </View>
          <LanguageToggle />
        </View>
      </View>

      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.nativeFeedback').toUpperCase()}
        </AppText>
        <FormSwitch label={t('settings.sound')} description={t('settings.soundDesc')} value={soundEnabled} onValueChange={setSoundEnabled} />
        <FormSwitch label={t('settings.interactionSounds')} description={t('settings.interactionSoundsDesc')} value={interactionSoundsEnabled} onValueChange={setInteractionSoundsEnabled} />
        <FormSwitch label={t('settings.haptics')} description={t('settings.hapticsDesc')} value={hapticEnabled} onValueChange={setHapticEnabled} />
        <FormSwitch label={t('settings.mascot')} description={t('settings.mascotDesc')} value={mascotEnabled} onValueChange={setMascotEnabled} />
        <AppButton label={t('settings.testAudio')} variant="secondary" size="sm" onPress={() => emit('task.assigned', { message: t('settings.audioCheckMsg') })} style={styles.topGap} />
      </View>

      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.homeSections').toUpperCase()}
        </AppText>
        {homeSectionOrder.map((key, idx) => (
          <View key={key} style={[styles.orderRow, { borderColor: theme.border }]}>
            <AppText variant="captionMedium" weight="600" style={styles.flexOne}>
              {SECTION_LABELS[key]}
            </AppText>
            <View style={styles.arrowGroup}>
              <Pressable onPress={() => moveSectionUp(idx)} disabled={idx === 0} style={[styles.arrowBtn, { opacity: idx === 0 ? 0.3 : 1 }]} hitSlop={6}>
                <AppText variant="caption">▲</AppText>
              </Pressable>
              <Pressable onPress={() => moveSectionDown(idx)} disabled={idx === homeSectionOrder.length - 1} style={[styles.arrowBtn, { opacity: idx === homeSectionOrder.length - 1 ? 0.3 : 1 }]} hitSlop={6}>
                <AppText variant="caption">▼</AppText>
              </Pressable>
            </View>
          </View>
        ))}
        <AppButton label={t('settings.resetSections')} variant="ghost" size="sm" onPress={resetDefaultSections} style={styles.topGap} />
      </View>

      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.security').toUpperCase()}
        </AppText>
        {Platform.OS !== 'web' && (
          <>
            <FormSwitch
              label={t('settings.appLock')}
              description={t('settings.appLockDesc')}
              accessibilityLabel={t('settings.appLockAccessibility')}
              value={appLockEnabled}
              disabled={isUpdatingAppLock}
              onValueChange={(val) => void handleToggleAppLock(val)}
            />
            <FormError error={appLockError} />
          </>
        )}
        {Platform.OS !== 'web' && (
          <AppButton
            label={t('onboarding.openSettings')}
            variant="ghost"
            size="sm"
            onPress={() => void devicePermissionsAdapter.openAppSettings()}
          />
        )}
        {Platform.OS !== 'web' && appLockEnabled && (
          <AppButton
            label={t('settings.lockApp')}
            variant="secondary"
            disabled={isUpdatingAppLock}
            onPress={lockApp}
            style={styles.lockBtn}
          />
        )}
        <AppButton label={t('settings.signOut')} variant="danger" onPress={() => void signOut()} />
      </View>

      {(canAccessMasters || canAccessAdmin) && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            {t('masters.hub.title').toUpperCase()}
          </AppText>
          {canAccessMasters && onOpenMasters && (
            <AppButton testID="settings-open-masters" label={t('masters.hub.openDirectory')} variant="primary" onPress={onOpenMasters} style={styles.topGap} />
          )}
          {canAccessAdmin && onOpenAdmin && (
            <AppButton label={t('settings.adminConsole')} variant="secondary" onPress={onOpenAdmin} style={styles.topGap} />
          )}
        </View>
      )}

      {__DEV__ && onOpenPlayground && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            DEVELOPER TOOLS
          </AppText>
          <AppButton label="Open Component Playground" variant="secondary" onPress={onOpenPlayground} style={styles.topGap} />
        </View>
      )}

      <AppText variant="caption" tone="muted" align="center" style={styles.versionText}>
        {appConfig.appName} v{appConfig.version}
      </AppText>
    </SettingsLayout>
  );
};

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 8, gap: 4 },
  identityHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  section: { padding: 16, borderWidth: 1, borderRadius: 12, marginBottom: 12, gap: 8 },
  flexOne: { flex: 1 },
  topGap: { marginTop: 6 },
  lockBtn: { marginBottom: 8 },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 8,
    marginBottom: 4,
  },
  arrowGroup: { flexDirection: 'row', gap: 8 },
  arrowBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  langRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 },
  versionText: { marginVertical: 12 },
});
