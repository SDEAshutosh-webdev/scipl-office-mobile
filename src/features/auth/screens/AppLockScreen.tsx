import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { FormError } from '@/design-system/forms/FormError';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { appLockService } from '@/engines/app-lock/appLock.service';
import { useTranslation } from '@/i18n';

export const AppLockScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { signOut } = useSessionStore();
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleBiometricUnlock = async () => {
    if (isAuthenticating) {
      return;
    }
    setError(null);
    setIsAuthenticating(true);
    try {
      const success = await appLockService.unlockWithBiometrics();
      if (!success) {
        setError(
          appLockService.getLastAuthError() ||
            'Biometric authentication failed or was cancelled. Please try again or sign out.'
        );
      }
    } finally {
      setIsAuthenticating(false);
    }
  };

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
        <View style={[styles.iconCircle, { backgroundColor: theme.primaryLight }]}>
          <AppIcon name="Lock" size={28} color={theme.primary} />
        </View>
        <AppText variant="h2" weight="700" align="center">
          {t('appLock.title')}
        </AppText>
        <AppText variant="body" tone="secondary" align="center" style={styles.sub}>
          {t('appLock.subtitle')}
        </AppText>

        <FormError error={error} />

        <AppButton
          label={isAuthenticating ? t('appLock.unlocking') : t('appLock.unlockButton')}
          onPress={handleBiometricUnlock}
          disabled={isAuthenticating}
          fullWidth
          style={styles.unlockBtn}
        />

        <AppButton
          label={t('appLock.signOutInstead')}
          variant="ghost"
          onPress={() => signOut()}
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
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  sub: {
    marginTop: 8,
    marginBottom: 24,
  },
  unlockBtn: {
    marginBottom: 12,
  },
  signOutBtn: {
    marginTop: 4,
  },
});
