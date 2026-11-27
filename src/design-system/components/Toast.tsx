import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'success' | 'danger' | 'warning' | 'info';
  onDismiss?: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  actionLabel,
  onAction,
  tone = 'success',
  onDismiss: _onDismiss,
}) => {
  const { theme, radius } = useAppTheme();

  const getToneStyle = () => {
    switch (tone) {
      case 'danger':
        return { bg: theme.danger, text: '#FFFFFF' };
      case 'warning':
        return { bg: theme.warning, text: '#FFFFFF' };
      case 'info':
        return { bg: theme.info, text: '#FFFFFF' };
      case 'success':
      default:
        return { bg: theme.primary, text: '#FFFFFF' };
    }
  };

  const styleConfig = getToneStyle();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: styleConfig.bg,
          borderRadius: radius.md,
        },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <View style={styles.mascotBadge}>
        <AppText variant="captionMedium" color="#FFFFFF">
          🌟 Sathi
        </AppText>
      </View>
      <AppText
        variant="bodyMedium"
        color={styleConfig.text}
        weight="600"
        style={styles.message}
      >
        {message}
      </AppText>
      {actionLabel && onAction && (
        <Pressable onPress={onAction} hitSlop={6} style={styles.actionBtn}>
          <AppText variant="label" color="#FFFFFF" weight="700">
            {actionLabel}
          </AppText>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
    gap: 8,
  },
  mascotBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  message: {
    flex: 1,
  },
  actionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 6,
  },
});
