import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormError } from '@/design-system/forms/FormError';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { appConfig } from '@/core/config';
import { useRequestOtpMutation, useVerifyOtpMutation } from '../hooks/useAuth';
import { useSessionStore } from '@/engines/session/session.service';

export interface LoginScreenProps {
  onLoginSuccess?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const { theme, radius } = useAppTheme();
  const setUserSession = useSessionStore((s) => s.setUserSession);
  const requestOtpMutation = useRequestOtpMutation();
  const verifyOtpMutation = useVerifyOtpMutation();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState(appConfig.useMockApi ? '9822012345' : '');
  const [otp, setOtp] = useState(appConfig.useMockApi ? '123456' : '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await requestOtpMutation.mutateAsync(phone);
      setStep('otp');
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 4) {
      setError('Please enter the 6-digit OTP');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const { tokenResponse: data, workspaces } = await verifyOtpMutation.mutateAsync({
        phone,
        otp,
      });

      const userPayload = data?.user;
      const userId = userPayload?.id;
      const userName = userPayload?.name;

      if (!userId || !userName) {
        throw new Error('Authentication response did not contain valid user identity claims');
      }

      await setUserSession(
        {
          userId,
          name: userName,
          phone: userPayload?.phone || phone,
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
        },
        workspaces
      );

      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err: any) {
      setError(err.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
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
        <View style={styles.brandRow}>
          <View style={[styles.logoBadge, { backgroundColor: theme.primary }]}>
            <AppText variant="h3" color="#FFFFFF">
              🏢
            </AppText>
          </View>
          <View>
            <AppText variant="h2" weight="700">
              SCIPL Office
            </AppText>
            <AppText variant="caption" tone="muted">
              Executive & Employee Workspace
            </AppText>
          </View>
        </View>

        <FormError error={error} />

        {step === 'phone' ? (
          <View style={styles.formContent}>
            <AppText variant="body" tone="secondary" style={styles.sub}>
              Enter your registered mobile number to receive a secure one-time password.
            </AppText>
            <FormTextInput
              label="Mobile Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="e.g. 9822012345"
              keyboardType="phone-pad"
              maxLength={10}
              required
            />
            <AppButton
              label="Get One-Time Password"
              onPress={handleSendOtp}
              loading={loading}
              fullWidth
              style={styles.submitBtn}
            />
          </View>
        ) : (
          <View style={styles.formContent}>
            <AppText variant="body" tone="secondary" style={styles.sub}>
              Enter the 6-digit OTP sent to +91 {phone}.
            </AppText>
            <FormTextInput
              label="One-Time Password (OTP)"
              value={otp}
              onChangeText={setOtp}
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              required
            />
            <AppButton
              label="Verify & Enter Workspace"
              onPress={handleVerifyOtp}
              loading={loading}
              fullWidth
              style={styles.submitBtn}
            />
            <Pressable
              onPress={() => setStep('phone')}
              hitSlop={8}
              style={styles.backBtn}
            >
              <AppText variant="label" color={theme.primary} align="center">
                ← Change mobile number
              </AppText>
            </Pressable>
          </View>
        )}
      </View>
    </AuthenticationLayout>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sub: {
    marginBottom: 16,
    lineHeight: 20,
  },
  formContent: {
    marginTop: 8,
  },
  submitBtn: {
    marginTop: 8,
  },
  backBtn: {
    marginTop: 16,
    paddingVertical: 6,
  },
});
