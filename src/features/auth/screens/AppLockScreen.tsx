import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { useSessionStore } from '@/engines/session/session.service';

export const AppLockScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { unlockApp, user, signOut } = useSessionStore();

  return (
    <AuthenticationLayout>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.lg,
          },
        ]}
      >
        <View style={styles.iconCircle}>
          <AppText variant="h1">🔒</AppText>
        </View>
        <AppText variant="h2" weight="700" align="center">
          SCIPL Office Locked
        </AppText>
        <AppText variant="body" tone="secondary" align="center" style={styles.sub}>
          Signed in as {user?.name || 'Authorized User'}. Unlock with device biometrics or passcode to continue.
        </AppText>

        <AppButton
          label="Unlock with Biometrics / PIN"
          onPress={unlockApp}
          fullWidth
          style={styles.unlockBtn}
        />

        <AppButton
          label="Sign Out"
          variant="ghost"
          onPress={signOut}
          fullWidth
          style={styles.signOutBtn}
        />
      </View>
    </AuthenticationLayout>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    borderWidth: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F0EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  sub: {
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 20,
  },
  unlockBtn: {
    marginBottom: 10,
  },
  signOutBtn: {
    marginTop: 4,
  },
});
