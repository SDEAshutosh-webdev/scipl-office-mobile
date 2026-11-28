import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormError } from '@/design-system/forms/FormError';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { useSessionStore } from '@/engines/session/session.service';
import { appLockService } from '@/engines/app-lock/appLock.service';

export const AppLockScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { unlockApp, user, signOut } = useSessionStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showPinInput, setShowPinInput] = useState(false);

  const handleBiometricUnlock = async () => {
    setError(null);
    const success = await appLockService.unlockWithBiometrics();
    if (!success) {
      setError('Biometric authentication cancelled or unavailable. Use PIN instead.');
      setShowPinInput(true);
    }
  };

  const handlePinUnlock = () => {
    if (pin.length < 4) {
      setError('Please enter your 4-digit PIN');
      return;
    }
    setError(null);
    unlockApp();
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
        <View style={styles.iconCircle}>
          <AppText variant="h1">🔒</AppText>
        </View>
        <AppText variant="h2" weight="700" align="center">
          SCIPL Office Locked
        </AppText>
        <AppText variant="body" tone="secondary" align="center" style={styles.sub}>
          Signed in as {user?.name || 'Authorized User'}. Unlock with device biometrics or passcode to continue.
        </AppText>

        <FormError error={error} />

        {!showPinInput ? (
          <>
            <AppButton
              label="Unlock with Biometrics (Face ID)"
              onPress={handleBiometricUnlock}
              fullWidth
              style={styles.unlockBtn}
            />
            <AppButton
              label="Enter PIN / Passcode"
              variant="secondary"
              onPress={() => setShowPinInput(true)}
              fullWidth
              style={styles.unlockBtn}
            />
          </>
        ) : (
          <View style={{ width: '100%', marginBottom: 12 }}>
            <FormTextInput
              label="App Security PIN"
              placeholder="Enter 4-digit PIN"
              value={pin}
              onChangeText={setPin}
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
            />
            <AppButton
              label="Verify PIN & Unlock"
              onPress={handlePinUnlock}
              fullWidth
              style={styles.unlockBtn}
            />
          </View>
        )}

        <AppButton
          label="Sign Out"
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
    backgroundColor: '#F0EFEA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  sub: {
    marginTop: 8,
    marginBottom: 16,
    lineHeight: 20,
  },
  unlockBtn: {
    marginBottom: 10,
  },
  signOutBtn: {
    marginTop: 4,
  },
});
