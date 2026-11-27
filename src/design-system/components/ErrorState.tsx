import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppButton } from '../primitives/AppButton';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message,
  onRetry,
}) => {
  const { theme } = useAppTheme();

  return (
    <View style={styles.container}>
      <AppText variant="h2" style={styles.icon}>
        ⚠️
      </AppText>
      <AppText variant="h3" weight="700" align="center">
        {title}
      </AppText>
      <AppText
        variant="body"
        color={theme.danger}
        align="center"
        style={styles.message}
      >
        {message}
      </AppText>
      {onRetry && (
        <AppButton
          label="Retry"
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
