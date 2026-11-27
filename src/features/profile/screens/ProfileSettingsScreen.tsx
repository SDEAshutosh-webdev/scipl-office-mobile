import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { SettingsLayout } from '@/design-system/layouts/SettingsLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';

export interface ProfileSettingsScreenProps {
  onSwitchWorkspace: () => void;
  onOpenPlayground?: () => void;
}

export const ProfileSettingsScreen: React.FC<ProfileSettingsScreenProps> = ({
  onSwitchWorkspace,
  onOpenPlayground,
}) => {
  const { theme, isDark, setMode } = useAppTheme();
  const { user, signOut, lockApp } = useSessionStore();
  const {
    soundEnabled,
    setSoundEnabled,
    interactionSoundsEnabled,
    setInteractionSoundsEnabled,
    hapticEnabled,
    setHapticEnabled,
    emit,
  } = useFeedbackStore();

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
        <AppButton
          label="Switch Operational Workspace"
          variant="secondary"
          size="sm"
          onPress={onSwitchWorkspace}
          style={styles.switchBtn}
        />
      </View>

      {/* 2. Theme & Appearance */}
      <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <AppText variant="captionMedium" tone="muted">
          APPEARANCE & THEME
        </AppText>
        <FormSwitch
          label="Dark Mode"
          description="High-contrast dark palette for evening operations"
          value={isDark}
          onValueChange={(val) => setMode(val ? 'dark' : 'light')}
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
        <AppButton
          label="🔊 Test Sound & Haptics"
          variant="secondary"
          size="sm"
          onPress={handleTestAudio}
          style={styles.testBtn}
        />
      </View>

      {/* 4. Security & App Lock */}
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
          onPress={signOut}
        />
      </View>

      {/* 5. Developer & Design System Tools */}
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
  switchBtn: {
    marginTop: 8,
  },
  testBtn: {
    marginTop: 6,
  },
  lockBtn: {
    marginBottom: 8,
  },
});
