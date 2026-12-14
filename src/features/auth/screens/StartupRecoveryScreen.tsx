import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import type { RestoreErrorKind } from '@/engines/session/session.service';
import { useTranslation } from '@/i18n';

export interface StartupRecoveryScreenProps {
  mode: 'loading' | 'recovery';
  errorKind?: RestoreErrorKind;
  onRetry?: () => Promise<boolean> | void;
  onSignOut?: () => Promise<void> | void;
}

export const StartupRecoveryScreen: React.FC<StartupRecoveryScreenProps> = ({
  mode,
  errorKind = null,
  onRetry,
  onSignOut,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);

  const resolveRecoveryCopy = () => {
    switch (errorKind) {
      case 'timeout':
        return {
          title: t('auth.recoveryTimeoutTitle'),
          detail: t('auth.recoveryTimeoutDetail'),
        };
      case 'storage':
        return {
          title: t('auth.recoveryStorageTitle'),
          detail: t('auth.recoveryStorageDetail'),
        };
      case 'network':
        return {
          title: t('auth.recoveryNetworkTitle'),
          detail: t('auth.recoveryNetworkDetail'),
        };
      case 'server_unavailable':
      default:
        return {
          title: t('auth.recoveryServerTitle'),
          detail: t('auth.recoveryServerDetail'),
        };
    }
  };

  const handleRetry = async () => {
    if (busy || !onRetry) {
      return;
    }
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (busy || !onSignOut) {
      return;
    }
    setBusy(true);
    try {
      await onSignOut();
    } finally {
      setBusy(false);
    }
  };

  const recoveryCopy = resolveRecoveryCopy();

  return (
    <AuthenticationLayout>
      <View
        testID={mode === 'loading' ? 'startup-loading-screen' : 'startup-recovery-screen'}
        style={[
          styles.container,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.lg,
          },
        ]}
      >
        {mode === 'loading' ? (
          <>
            <ActivityIndicator size="large" color={theme.primary} style={styles.spinner} />
            <AppText variant="h2" weight="700" align="center">
              {t('auth.restoringTitle')}
            </AppText>
            <AppText variant="body" tone="secondary" align="center" style={styles.detail}>
              {t('auth.restoringSubtitle')}
            </AppText>
          </>
        ) : (
          <>
            <View
              style={[
                styles.iconCircle,
                {
                  backgroundColor: theme.surfaceSubtle,
                  borderColor: theme.warning,
                  borderWidth: 1,
                  borderRadius: radius.full,
                },
              ]}
            >
              <AppIcon name="WifiOff" size={24} color={theme.warning} />
            </View>
            <AppText variant="h2" weight="700" align="center">
              {recoveryCopy.title}
            </AppText>
            <AppText variant="body" tone="secondary" align="center" style={styles.detail}>
              {recoveryCopy.detail}
            </AppText>
            <View style={styles.actions}>
              <AppButton
                testID="startup-retry-button"
                label={t('auth.retrySession')}
                onPress={() => {
                  void handleRetry();
                }}
                loading={busy}
                fullWidth
              />
              <AppButton
                testID="startup-signout-button"
                label={t('auth.signInAgain')}
                variant="secondary"
                onPress={() => {
                  void handleSignOut();
                }}
                disabled={busy}
                fullWidth
              />
            </View>
          </>
        )}
      </View>
    </AuthenticationLayout>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  spinner: {
    marginBottom: 4,
  },
  iconCircle: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  detail: {
    lineHeight: 20,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
});
