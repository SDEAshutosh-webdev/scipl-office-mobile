import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import type { ResolvedDockItem } from './navigationRegistry';

export interface DockItemButtonProps {
  item: ResolvedDockItem;
  isFocused: boolean;
  reduceMotion: boolean;
  compactWidth: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

export const DockItemButton: React.FC<DockItemButtonProps> = ({
  item,
  isFocused,
  reduceMotion,
  compactWidth,
  onPress,
  onLongPress,
}) => {
  const { theme } = useAppTheme();
  const { tDynamic } = useTranslation();
  const anim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      anim.setValue(isFocused ? 1 : 0);
      return;
    }
    Animated.timing(anim, {
      toValue: isFocused ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [anim, isFocused, reduceMotion]);

  const label = tDynamic(item.labelKey);
  const iconColor = isFocused ? theme.onPrimarySoft : theme.textMuted;

  const animatedBackgroundColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', theme.accentLight],
  });
  const animatedPaddingHorizontal = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [compactWidth ? 6 : 8, compactWidth ? 8 : 12],
  });
  const animatedScale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1],
  });

  return (
    <Pressable
      testID={`dock-item-${item.id}`}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.dockItemPressable, pressed && styles.pressedItem]}
    >
      <Animated.View
        style={[
          styles.dockItemPill,
          {
            backgroundColor: animatedBackgroundColor,
            paddingHorizontal: animatedPaddingHorizontal,
            transform: [{ scale: animatedScale }],
          },
        ]}
      >
        <View style={styles.iconWrapper}>
          <AppIcon name={item.iconName} size={19} color={iconColor} />
          {item.badgeCount !== undefined && item.badgeCount > 0 ? (
            <View
              testID={`dock-badge-${item.id}`}
              style={[styles.badge, { backgroundColor: theme.danger }]}
            >
              <AppText variant="kpiLabel" weight="600" style={styles.badgeText}>
                {item.badgeCount > 99 ? '99+' : String(item.badgeCount)}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText
          testID={`dock-label-${item.id}`}
          variant="captionMedium"
          weight={isFocused ? '600' : '400'}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          maxFontSizeMultiplier={1.2}
          style={[
            styles.activeLabel,
            {
              color: isFocused ? theme.onPrimarySoft : theme.textSecondary,
              maxWidth: compactWidth ? 68 : 88,
            },
          ]}
        >
          {label}
        </AppText>
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  dockItemPressable: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  pressedItem: {
    opacity: 0.78,
  },
  dockItemPill: {
    height: 46,
    borderRadius: 16,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
  },
});
