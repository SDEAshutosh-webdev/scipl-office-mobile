import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useTranslation } from '@/i18n';
import { LanguageToggle } from '@/design-system/components/LanguageToggle';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { SettingsLayout } from '@/design-system/layouts/SettingsLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { SECTION_LABELS } from '@/engines/preferences/preferences.types';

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
  const { t } = useTranslation();
  const {
    user,
    signOut,
    lockApp,
    canSee,
    isAuthenticated,
    sessionSource,
    roleAssignments,
    capabilities,
  } = useSessionStore();
  const canAccessMasters = isAuthorizedSuperAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
    capabilities,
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

  const {
    homeSectionOrder,
    moveSectionUp,
    moveSectionDown,
    resetDefaultSections,
  } = usePreferencesStore();

  const handleTestAudio = () => {
    emit('task.assigned', { message: t('settings.audioCheckMsg') });
  };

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
      {/* 1. User Identity & Active Role */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.signedInUser').toUpperCase()}
        </AppText>
        <AppText variant="h2" weight="700">
          {user?.name || 'Managing Director'}
        </AppText>
        <AppText variant="caption" tone="secondary">
          {user?.phone} · SCIPL Head Office
        </AppText>
      </View>

      {/* 2. Theme & Language */}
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
          <View style={{ flex: 1 }}>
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

      {/* 3. Native Feedback & Sathi Mascot */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.nativeFeedback').toUpperCase()}
        </AppText>
        <FormSwitch
          label={t('settings.sound')}
          description={t('settings.soundDesc')}
          value={soundEnabled}
          onValueChange={setSoundEnabled}
        />
        <FormSwitch
          label={t('settings.interactionSounds')}
          description={t('settings.interactionSoundsDesc')}
          value={interactionSoundsEnabled}
          onValueChange={setInteractionSoundsEnabled}
        />
        <FormSwitch
          label={t('settings.haptics')}
          description={t('settings.hapticsDesc')}
          value={hapticEnabled}
          onValueChange={setHapticEnabled}
        />
        <FormSwitch
          label={t('settings.mascot')}
          description={t('settings.mascotDesc')}
          value={mascotEnabled}
          onValueChange={setMascotEnabled}
        />
        <AppButton
          label={`🔊 ${t('settings.testAudio')}`}
          variant="secondary"
          size="sm"
          onPress={handleTestAudio}
          style={styles.testBtn}
        />
      </View>

      {/* 4. Home Screen Customization */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.homeSections').toUpperCase()}
        </AppText>
        <AppText variant="caption" tone="secondary" style={{ marginBottom: 8 }}>
          Reorder secondary sections to suit your daily executive workflow:
        </AppText>
        {homeSectionOrder.map((key, idx) => (
          <View key={key} style={[styles.orderRow, { borderColor: theme.border }]}>
            <AppText variant="captionMedium" weight="600" style={{ flex: 1 }}>
              {SECTION_LABELS[key]}
            </AppText>
            <View style={styles.arrowGroup}>
              <Pressable
                onPress={() => moveSectionUp(idx)}
                disabled={idx === 0}
                style={[styles.arrowBtn, { opacity: idx === 0 ? 0.3 : 1 }]}
                hitSlop={6}
              >
                <AppText variant="caption">▲</AppText>
              </Pressable>
              <Pressable
                onPress={() => moveSectionDown(idx)}
                disabled={idx === homeSectionOrder.length - 1}
                style={[styles.arrowBtn, { opacity: idx === homeSectionOrder.length - 1 ? 0.3 : 1 }]}
                hitSlop={6}
              >
                <AppText variant="caption">▼</AppText>
              </Pressable>
            </View>
          </View>
        ))}
        <AppButton
          label={t('settings.resetSections')}
          variant="ghost"
          size="sm"
          onPress={resetDefaultSections}
          style={{ marginTop: 8 }}
        />
      </View>

      {/* 5. Security & App Lock */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          {t('settings.security').toUpperCase()}
        </AppText>
        <AppButton
          label={`🔒 ${t('settings.lockApp')}`}
          variant="secondary"
          onPress={lockApp}
          style={styles.lockBtn}
        />
        <AppButton
          label={t('settings.signOut')}
          variant="danger"
          onPress={() => signOut()}
        />
      </View>

      {/* 6. Super Admin Masters */}
      {canAccessMasters && onOpenMasters && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            {t('masters.hub.title').toUpperCase()}
          </AppText>
          <AppButton
            testID="settings-open-masters"
            label={t('masters.hub.openDirectory')}
            variant="primary"
            onPress={onOpenMasters}
            style={{ marginTop: 8 }}
          />
        </View>
      )}

      {/* 7. Administration & Governance */}
      {canAccessAdmin && onOpenAdmin && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            {t('admin.title').toUpperCase()}
          </AppText>
          <AppButton
            label={`🛡️ ${t('settings.adminConsole')}`}
            variant="secondary"
            onPress={onOpenAdmin}
            style={{ marginTop: 8 }}
          />
        </View>
      )}

      {/* 7. Developer & Design System Tools */}
      {onOpenPlayground && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            DESIGN SYSTEM & DEVELOPER TOOLS
          </AppText>
          <AppButton
            label="🎨 Open Component Playground"
            variant="secondary"
            onPress={onOpenPlayground}
            style={{ marginTop: 8 }}
          />
        </View>
      )}
    </SettingsLayout>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 4,
  },
  section: {
    padding: 16,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  testBtn: {
    marginTop: 6,
  },
  lockBtn: {
    marginBottom: 8,
  },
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
  arrowGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  arrowBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 6,
  },
});
