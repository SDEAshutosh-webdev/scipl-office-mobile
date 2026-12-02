import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { i18n, SupportedLanguage } from '@/i18n';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { SettingsLayout } from '@/design-system/layouts/SettingsLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { SECTION_LABELS } from '@/engines/preferences/preferences.types';

export interface ProfileSettingsScreenProps {
  onOpenPlayground?: () => void;
  onOpenAdmin?: () => void;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  onOpenPlayground,
  onOpenAdmin,
}) => {
  const { theme, isDark, setMode } = useAppTheme();
  const { user, signOut, lockApp, canSee } = useSessionStore();
  const [language, setLanguageState] = useState<SupportedLanguage>(i18n.getLanguage());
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
    emit('task.assigned', { message: 'Audible sound check: Sathi notification chime verified.' });
  };

  return (
    <SettingsLayout
      header={
        <View style={styles.header}>
          <AppText variant="h1" weight="700">
            Profile & Settings
          </AppText>
          <AppText variant="body" tone="secondary">
            User preferences, native audio/haptic feedback and security.
          </AppText>
        </View>
      }
    >
      {/* 1. User Identity & Active Role */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          SIGNED IN USER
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
          APPEARANCE & LANGUAGE
        </AppText>
        <FormSwitch
          label="Dark Mode"
          description="High-contrast dark palette for evening operations"
          value={isDark}
          onValueChange={(val) => setMode(val ? 'dark' : 'light')}
        />
        <FormSwitch
          label="Marathi (मराठी)"
          description="Switch workspace labels between English and Marathi"
          value={language === 'mr'}
          onValueChange={(val) => {
            const next: SupportedLanguage = val ? 'mr' : 'en';
            i18n.setLanguage(next);
            setLanguageState(next);
          }}
        />
      </View>

      {/* 3. Native Feedback & Sathi Mascot */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          NATIVE FEEDBACK & AUDIO
        </AppText>
        <FormSwitch
          label="Sound Feedback"
          description="Audible chimes for task assignment, approval and closure"
          value={soundEnabled}
          onValueChange={setSoundEnabled}
        />
        <FormSwitch
          label="Interaction Sounds"
          description="Soft native ticks when tapping tabs and filters"
          value={interactionSoundsEnabled}
          onValueChange={setInteractionSoundsEnabled}
        />
        <FormSwitch
          label="Haptic Feedback"
          description="Tactile vibration pulses on supported devices"
          value={hapticEnabled}
          onValueChange={setHapticEnabled}
        />
        <FormSwitch
          label="Sathi Mascot"
          description="Show Sathi mascot badge on confirmation toasts"
          value={mascotEnabled}
          onValueChange={setMascotEnabled}
        />
        <AppButton
          label="🔊 Test Sound & Haptics"
          variant="secondary"
          size="sm"
          onPress={handleTestAudio}
          style={styles.testBtn}
        />
      </View>

      {/* 4. Home Screen Customization */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          HOME SCREEN CUSTOMIZATION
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
          label="Reset to Default Order"
          variant="ghost"
          size="sm"
          onPress={resetDefaultSections}
          style={{ marginTop: 8 }}
        />
      </View>

      {/* 5. Security & App Lock */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          SECURITY & PRIVACY
        </AppText>
        <AppButton
          label="🔒 Lock App Now"
          variant="secondary"
          onPress={lockApp}
          style={styles.lockBtn}
        />
        <AppButton
          label="Sign Out"
          variant="danger"
          onPress={() => signOut()}
        />
      </View>

      {/* 6. Administration & Governance */}
      {canAccessAdmin && onOpenAdmin && (
        <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <AppText variant="captionMedium" tone="muted">
            ADMINISTRATION & GOVERNANCE
          </AppText>
          <AppButton
            label="🛡️ Administration & Governance"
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
});
