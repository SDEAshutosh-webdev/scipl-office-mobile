import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Pressable, Animated, AccessibilityInfo } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIcon } from '../primitives/AppIcon';

export interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'success' | 'danger' | 'warning' | 'info';
  showMascot?: boolean;
  onDismiss?: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  actionLabel,
  onAction,
  tone = 'success',
  showMascot = true,
  onDismiss: _onDismiss,
}) => {
  const { theme, radius } = useAppTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotion) => {
        if (cancelled) {
          return;
        }
        if (reduceMotion) {
          opacity.setValue(1);
          translateY.setValue(0);
        } else {
          opacity.setValue(0);
          translateY.setValue(10);
          Animated.parallel([
            Animated.timing(opacity, {
              toValue: 1,
              duration: 180,
              useNativeDriver: true,
            }),
            Animated.timing(translateY, {
              toValue: 0,
              duration: 180,
              useNativeDriver: true,
            }),
          ]).start();
        }
      })
      .catch(() => {
        opacity.setValue(1);
        translateY.setValue(0);
      });

    return () => {
      cancelled = true;
      opacity.stopAnimation();
      translateY.stopAnimation();
    };
  }, [message, tone, opacity, translateY]);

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
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: styleConfig.bg,
          borderRadius: radius.md,
          opacity,
          transform: [{ translateY }],
        },
      ]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      {showMascot && (
        <View style={styles.mascotBadge}>
          <AppIcon
            name={
              tone === 'danger'
                ? 'AlertCircle'
                : tone === 'warning'
                  ? 'AlertTriangle'
                  : tone === 'info'
                    ? 'Info'
                    : 'CheckCircle2'
            }
            size={16}
            color="#FFFFFF"
          />
        </View>
      )}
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
          <AppText variant="label" color="#FFFFFF" weight="600">
            {actionLabel}
          </AppText>
        </Pressable>
      )}
    </Animated.View>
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
