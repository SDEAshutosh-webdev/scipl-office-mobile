import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppButton } from '../primitives/AppButton';
import { AppIcon } from '../primitives/AppIcon';
import { useTranslation } from '@/i18n';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  error?: unknown;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  error,
  onRetry,
}) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();

  const resolvedTitle = title || t('states.unavailable');
  const resolvedMessage = error
    ? getLocalizedErrorMessage(error, language)
    : message || t('errors.unknown');

  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <AppIcon name="AlertTriangle" size={32} color={theme.warning} />
      </View>
      <AppText variant="h3" weight="700" align="center">
        {resolvedTitle}
      </AppText>
      <AppText
        variant="body"
        color={theme.danger}
        align="center"
        style={styles.message}
      >
        {resolvedMessage}
      </AppText>
      {onRetry && (
        <AppButton
          label={t('common.retry')}
          onPress={onRetry}
          variant="secondary"
          size="sm"
          style={styles.btn}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 32,
    marginBottom: 10,
  },
  message: {
    marginTop: 6,
    marginBottom: 14,
  },
  btn: {
    marginTop: 6,
  },
});
