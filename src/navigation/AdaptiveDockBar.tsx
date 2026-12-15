import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  PixelRatio,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { motion } from '@/design-system/tokens/motion';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useTranslation } from '@/i18n';
import { hapticAdapter } from '@/native/adapters/haptic.adapter';
import { DockItemButton } from './dockItemButton';
import { DockOverflowSheet } from './dockOverflowSheet';
import { useDockVisibilityStore } from './dockVisibility';
import type { DockDestinationId } from './navigationRegistry';
import { useAuthorizedNavigation } from './useAuthorizedNavigation';

const FULLSCREEN_FORM_ROUTES = new Set(['AssignTask', 'BulkAssign', 'RecurringAssign']);

function getActiveNestedRouteName(state: BottomTabBarProps['state']): string | undefined {
  let current: any = state.routes[state.index];
  while (current?.state && typeof current.state.index === 'number') {
    current = current.state.routes[current.state.index];
  }
  return current?.name;
}

export const AdaptiveDockBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors: _descriptors,
  navigation,
}) => {
  const { t } = useTranslation();
  const { theme, elevation } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const compactWidth = width < 360 || fontScale > 1.2;

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const hapticEnabled = useFeedbackStore((s) => s.hapticEnabled);
  const alwaysShowDock = usePreferencesStore((s) => s.alwaysShowDock);
  const autoCollapseDock = usePreferencesStore((s) => s.autoCollapseDock);
  const setAlwaysShowDock = usePreferencesStore((s) => s.setAlwaysShowDock);

  const isCollapsed = useDockVisibilityStore((s) => s.isCollapsed);
  const activeOverlayCount = useDockVisibilityStore((s) => s.activeOverlayCount);
  const expandDock = useDockVisibilityStore((s) => s.expandDock);
  const resetScrollTracking = useDockVisibilityStore((s) => s.resetScrollTracking);

  const [reduceMotion, setReduceMotion] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  const activeRouteName = state.routes[state.index]?.name as DockDestinationId | undefined;
  const activeNestedRouteName = getActiveNestedRouteName(state);
  const handleSafeRedirect = useCallback(
    (fallback: DockDestinationId) => {
      setMoreOpen(false);
      navigation.navigate(fallback);
    },
    [navigation]
  );
  const resolved = useAuthorizedNavigation(activeRouteName, handleSafeRedirect);

  const collapseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => undefined);

    const motionSub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      if (mounted) setKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      if (mounted) setKeyboardVisible(false);
    });

    return () => {
      mounted = false;
      motionSub?.remove?.();
      showSub?.remove?.();
      hideSub?.remove?.();
    };
  }, []);

  useEffect(() => {
    resetScrollTracking();
  }, [activeRouteName, activeNestedRouteName, resetScrollTracking]);

  const effectiveCollapsed =
    isCollapsed && !alwaysShowDock && autoCollapseDock && activeOverlayCount === 0 && !moreOpen;

  useEffect(() => {
    const target = effectiveCollapsed ? 1 : 0;
    if (reduceMotion) {
      collapseAnim.setValue(target);
      return;
    }
    Animated.timing(collapseAnim, {
      toValue: target,
      duration: motion.normal,
      useNativeDriver: true,
    }).start();
  }, [collapseAnim, effectiveCollapsed, reduceMotion]);

  const isFormRouteActive = Boolean(
    activeNestedRouteName && FULLSCREEN_FORM_ROUTES.has(activeNestedRouteName)
  );
  const isOverflowFocused = resolved.overflowItems.some((item) => item.id === activeRouteName);

  if (!isAuthenticated || resolved.primaryItems.length === 0 || keyboardVisible || isFormRouteActive) {
    return null;
  }

  const navigateToTab = (routeName: DockDestinationId) => {
    const targetRoute = state.routes.find((r) => r.name === routeName);
    if (!targetRoute) return;
    const isFocused = activeRouteName === routeName;
    const event = navigation.emit({
      type: 'tabPress',
      target: targetRoute.key,
      canPreventDefault: true,
    });
    if (hapticEnabled) {
      hapticAdapter.trigger('selection');
    }
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(routeName);
    }
  };

  const overflowBadgeTotal = resolved.overflowItems.reduce(
    (sum, item) => sum + (item.badgeCount || 0),
    0
  );
  const horizontalInset = width < 360 ? 8 : 14;
  const bottomInset = Math.max(insets.bottom, 8) + 6;

  const dockTranslateY = collapseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 96],
  });
  const dockOpacity = collapseAnim.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [1, 0.25, 0],
  });

  return (
    <>
      <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        {effectiveCollapsed ? (
          <Pressable
            testID="dock-expand-handle"
            accessibilityRole="button"
            accessibilityLabel={t('nav.expandDock')}
            hitSlop={{ top: 10, bottom: 10, left: 16, right: 16 }}
            onPress={() => {
              if (hapticEnabled) hapticAdapter.trigger('selection');
              expandDock();
            }}
            style={[
              styles.expandHandle,
              {
                bottom: Math.max(insets.bottom, 8) + 4,
                backgroundColor: theme.surface,
                borderColor: theme.border,
                ...elevation.floating,
              },
            ]}
          >
            <AppIcon name="ChevronUp" size={16} color={theme.primary} />
            <AppText variant="captionMedium" weight="500" style={{ color: theme.text }}>
              {t('nav.menu')}
            </AppText>
          </Pressable>
        ) : null}

        <Animated.View
          testID="adaptive-dock-bar"
          pointerEvents={effectiveCollapsed ? 'none' : 'auto'}
          accessibilityElementsHidden={effectiveCollapsed}
          importantForAccessibility={effectiveCollapsed ? 'no-hide-descendants' : 'auto'}
          aria-hidden={effectiveCollapsed}
          style={[
            styles.container,
            {
              left: horizontalInset,
              right: horizontalInset,
              bottom: bottomInset,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              ...elevation.floating,
              opacity: dockOpacity,
              transform: [{ translateY: dockTranslateY }],
            },
          ]}
        >
          {resolved.primaryItems.map((item) => {
            const route = state.routes.find((r) => r.name === item.id);
            return (
              <DockItemButton
                key={item.id}
                item={item}
                isFocused={activeRouteName === item.id}
                reduceMotion={reduceMotion}
                compactWidth={compactWidth}
                onPress={() => navigateToTab(item.id)}
                onLongPress={() => {
                  if (route) {
                    navigation.emit({ type: 'tabLongPress', target: route.key });
                  }
                }}
              />
            );
          })}

          {resolved.hasOverflow ? (
            <Pressable
              testID="dock-item-more"
              accessibilityRole="button"
              accessibilityLabel={t('nav.more')}
              accessibilityState={{ expanded: moreOpen, selected: isOverflowFocused }}
              onPress={() => {
                if (hapticEnabled) hapticAdapter.trigger('selection');
                setMoreOpen((prev) => !prev);
              }}
              style={({ pressed }) => [styles.morePressable, pressed && styles.pressedItem]}
            >
              <View
                style={[
                  styles.morePill,
                  isOverflowFocused
                    ? { backgroundColor: theme.accentLight, paddingHorizontal: compactWidth ? 8 : 12 }
                    : { backgroundColor: 'transparent', paddingHorizontal: compactWidth ? 6 : 8 },
                ]}
              >
                <View style={styles.iconWrapper}>
                  <AppIcon
                    name="MoreHorizontal"
                    size={19}
                    color={isOverflowFocused ? theme.onPrimarySoft : theme.textMuted}
                  />
                  {overflowBadgeTotal > 0 ? (
                    <View
                      testID="dock-badge-more"
                      style={[styles.badge, { backgroundColor: theme.danger }]}
                    >
                      <AppText variant="kpiLabel" weight="600" style={styles.badgeText}>
                        {overflowBadgeTotal > 99 ? '99+' : String(overflowBadgeTotal)}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText
                  variant="captionMedium"
                  weight={isOverflowFocused ? '600' : '400'}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  maxFontSizeMultiplier={1.2}
                  style={[
                    styles.moreLabel,
                    { color: isOverflowFocused ? theme.onPrimarySoft : theme.textSecondary },
                  ]}
                >
                  {t('nav.more')}
                </AppText>
              </View>
            </Pressable>
          ) : null}
        </Animated.View>
      </View>

      {resolved.hasOverflow ? (
        <DockOverflowSheet
          visible={moreOpen}
          reduceMotion={reduceMotion}
          bottomOffset={bottomInset + 70}
          items={resolved.overflowItems}
          activeRouteName={activeRouteName}
          isPinned={alwaysShowDock}
          onTogglePin={() => setAlwaysShowDock(!alwaysShowDock)}
          onSelect={navigateToTab}
          onClose={() => setMoreOpen(false)}
        />
      ) : null}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    height: 62,
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  expandHandle: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
  },
  morePressable: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedItem: {
    opacity: 0.78,
  },
  morePill: {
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
  moreLabel: {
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
