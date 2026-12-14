import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { FormError } from '@/design-system/forms/FormError';
import { AuthenticationLayout } from '@/design-system/layouts/AuthenticationLayout';
import { LanguageToggle } from '@/design-system/components/LanguageToggle';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import { useTranslation } from '@/i18n';
import { useRequestOtpMutation, useVerifyOtpMutation } from '../hooks/useAuth';
import { authRepository } from '../repositories/auth.repository';
import { useSessionStore } from '@/engines/session/session.service';

export interface LoginScreenProps {
  onLoginSuccess?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const activateSession = useSessionStore((s) => s.activateSession);
  const requestOtpMutation = useRequestOtpMutation();
  const verifyOtpMutation = useVerifyOtpMutation();

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [pendingAuth, setPendingAuth] = useState<{
    mobileNo: string;
    token: string;
    refreshToken: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState<
    | { kind: 'invalidPhone' }
    | { kind: 'invalidOtp' }
    | { kind: 'api'; err: unknown; fallbackKey: 'auth.otpSendFailed' | 'auth.otpVerifyFailed' }
    | null
  >(null);

  const error =
    errorState === null
      ? null
      : errorState.kind === 'invalidPhone'
        ? t('auth.invalidPhone')
        : errorState.kind === 'invalidOtp'
          ? t('auth.invalidOtpLength')
          : getLocalizedErrorMessage(errorState.err, language) || t(errorState.fallbackKey);

  const handleSendOtp = async () => {
    if (phone.length < 10) {
      setErrorState({ kind: 'invalidPhone' });
      return;
    }
    setErrorState(null);
    setPendingAuth(null);
    setLoading(true);
    try {
      await requestOtpMutation.mutateAsync(phone);
      setStep('otp');
    } catch (err: unknown) {
      setErrorState({ kind: 'api', err, fallbackKey: 'auth.otpSendFailed' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 4) {
      setErrorState({ kind: 'invalidOtp' });
      return;
    }
    setErrorState(null);
    setLoading(true);
    try {
      let authTokens =
        pendingAuth && pendingAuth.mobileNo === phone
          ? { token: pendingAuth.token, refreshToken: pendingAuth.refreshToken }
          : null;

      if (!authTokens) {
        const data = await verifyOtpMutation.mutateAsync({
          mobileNo: phone,
          otp,
        });
        authTokens = { token: data.token, refreshToken: data.refreshToken };
        setPendingAuth({
          mobileNo: phone,
          token: data.token,
          refreshToken: data.refreshToken,
        });
      }

      const profile = await authRepository.fetchProfileWithToken(authTokens.token);

      await activateSession(
        {
          accessToken: authTokens.token,
          refreshToken: authTokens.refreshToken,
        },
        profile
      );
      setPendingAuth(null);

      if (onLoginSuccess) {
        onLoginSuccess();
      }
    } catch (err: unknown) {
      setErrorState({ kind: 'api', err, fallbackKey: 'auth.otpVerifyFailed' });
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
        <View style={styles.topLanguageRow}>
          <LanguageToggle compact />
        </View>

        <View style={styles.brandRow}>
          <View style={[styles.logoBadge, { backgroundColor: theme.primary }]}>
            <AppText variant="h3" color="#FFFFFF">
              🏢
            </AppText>
          </View>
          <View style={styles.brandTextWrap}>
            <AppText variant="h2" weight="700">
              {t('common.appName')}
            </AppText>
            <AppText variant="caption" tone="muted">
              {t('auth.subtitle')}
            </AppText>
          </View>
        </View>

        <FormError error={error} />

        {step === 'phone' ? (
          <View style={styles.formContent}>
            <AppText variant="body" tone="secondary" style={styles.sub}>
              {t('auth.enterMobilePrompt')}
            </AppText>
            <FormTextInput
              label={t('auth.mobileLabel')}
              value={phone}
              onChangeText={setPhone}
              placeholder={t('auth.mobilePlaceholder')}
              keyboardType="phone-pad"
              maxLength={10}
              required
            />
            <AppButton
              label={t('auth.getOtp')}
              onPress={handleSendOtp}
              loading={loading}
              fullWidth
              style={styles.submitBtn}
            />
          </View>
        ) : (
          <View style={styles.formContent}>
            <AppText variant="body" tone="secondary" style={styles.sub}>
              {t('auth.otpSentPrompt', { phone })}
            </AppText>
            <FormTextInput
              label={t('auth.otpLabel')}
              value={otp}
              onChangeText={setOtp}
              placeholder={t('auth.otpPlaceholder')}
              keyboardType="number-pad"
              maxLength={6}
              required
            />
            <AppButton
              label={t('auth.verifyAndEnter')}
              onPress={handleVerifyOtp}
              loading={loading}
              fullWidth
              style={styles.submitBtn}
            />
            <Pressable
              onPress={() => {
                setPendingAuth(null);
                setStep('phone');
              }}
              hitSlop={8}
              style={styles.backBtn}
            >
              <AppText variant="label" color={theme.primary} align="center">
                ← {t('auth.changeMobile')}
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
    width: '100%',
    padding: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  topLanguageRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  brandTextWrap: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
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
