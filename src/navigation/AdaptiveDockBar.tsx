import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Keyboard,
  Modal,
  PixelRatio,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useSessionStore } from '@/engines/session/session.service';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { hapticAdapter } from '@/native/adapters/haptic.adapter';
import { useFeedbackStore } from '@/engines/feedback/feedback.service';
import { i18n } from '@/i18n';
import {
  DockDestinationId,
  ResolvedDockItem,
  resolveDockNavigation,
} from './navigationRegistry';

const FULLSCREEN_FORM_ROUTES = new Set(['AssignTask', 'BulkAssign', 'RecurringAssign']);

function getActiveNestedRouteName(state: BottomTabBarProps['state']): string | undefined {
  let current: any = state.routes[state.index];
  while (current?.state && typeof current.state.index === 'number') {
    current = current.state.routes[current.state.index];
  }
  return current?.name;
}

interface DockItemButtonProps {
  item: ResolvedDockItem;
  isFocused: boolean;
  reduceMotion: boolean;
  compactWidth: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

const DockItemButton: React.FC<DockItemButtonProps> = ({
  item,
  isFocused,
  reduceMotion,
  compactWidth,
  onPress,
  onLongPress,
}) => {
  const { theme } = useAppTheme();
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

  const label = i18n.t(item.labelKey);
  const iconColor = isFocused ? theme.accent : theme.textMuted;

  const animatedBackgroundColor = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['transparent', theme.accentLight],
  });
  const animatedPaddingHorizontal = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [compactWidth ? 8 : 10, compactWidth ? 10 : 14],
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
      style={({ pressed }) => [
        styles.dockItemPressable,
        pressed && styles.pressedItem,
      ]}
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
          <AppIcon name={item.iconName} size={20} color={iconColor} />
          {item.badgeCount !== undefined && item.badgeCount > 0 ? (
            <View
              testID={`dock-badge-${item.id}`}
              style={[styles.badge, { backgroundColor: theme.danger }]}
            >
              <AppText variant="kpiLabel" weight="700" style={styles.badgeText}>
                {item.badgeCount > 99 ? '99+' : String(item.badgeCount)}
              </AppText>
            </View>
          ) : null}
        </View>
        {isFocused ? (
          <AppText
            testID={`dock-label-${item.id}`}
            variant="captionMedium"
            weight="700"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
            style={[
              styles.activeLabel,
              {
                color: theme.accent,
                maxWidth: compactWidth ? 72 : 96,
              },
            ]}
          >
            {label}
          </AppText>
        ) : null}
      </Animated.View>
    </Pressable>
  );
};

export const AdaptiveDockBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const { theme, elevation } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const compactWidth = width < 360 || fontScale > 1.2;

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const organisationId = useSessionStore((s) => s.organisationId);
  const canSee = useSessionStore((s) => s.canSee);
  const canAccess = useSessionStore((s) => s.canAccess);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const unreadCount = useNotificationStore((s) => s.unreadCount);
  const hapticEnabled = useFeedbackStore((s) => s.hapticEnabled);

  const [reduceMotion, setReduceMotion] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => undefined);

    const motionSub = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      (enabled) => {
        if (mounted) {
          setReduceMotion(enabled);
        }
      }
    );

    const showSub = Keyboard.addListener('keyboardDidShow', () => {
      if (mounted) {
        setKeyboardVisible(true);
      }
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      if (mounted) {
        setKeyboardVisible(false);
      }
    });

    return () => {
      mounted = false;
      motionSub?.remove?.();
      showSub?.remove?.();
      hideSub?.remove?.();
    };
  }, []);

  const resolved = useMemo(
    () =>
      resolveDockNavigation(
        {
          isAuthenticated,
          organisationId,
          canSee,
          canAccess,
        },
        unreadCount
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAuthenticated, organisationId, canSee, canAccess, permissionGeneration, unreadCount]
  );

  const activeRouteName = state.routes[state.index]?.name as DockDestinationId | undefined;
  const activeNestedRouteName = getActiveNestedRouteName(state);
  const isFormRouteActive = Boolean(
    activeNestedRouteName && FULLSCREEN_FORM_ROUTES.has(activeNestedRouteName)
  );
  const isOverflowFocused = resolved.overflowItems.some((item) => item.id === activeRouteName);

  // Safe fallback if the currently active tab's permissions are revoked mid-session
  useEffect(() => {
    if (!isAuthenticated || resolved.allAuthorised.length === 0 || !activeRouteName) {
      return;
    }
    const stillAuthorised = resolved.allAuthorised.some((item) => item.id === activeRouteName);
    if (!stillAuthorised) {
      setMoreOpen(false);
      navigation.navigate(resolved.safeFallbackRoute);
    }
  }, [activeRouteName, isAuthenticated, navigation, resolved]);

  if (!isAuthenticated || resolved.primaryItems.length === 0 || keyboardVisible || isFormRouteActive) {
    return null;
  }

  const navigateToTab = (routeName: DockDestinationId) => {
    const targetRoute = state.routes.find((r) => r.name === routeName);
    if (!targetRoute) {
      return;
    }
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

  return (
    <>
      <View
        testID="adaptive-dock-bar"
        style={[
          styles.container,
          {
            left: horizontalInset,
            right: horizontalInset,
            bottom: Math.max(insets.bottom, 8) + 6,
            backgroundColor: theme.surface,
            borderColor: theme.border,
            ...elevation.floating,
          },
        ]}
      >
        {resolved.primaryItems.map((item) => {
          const route = state.routes.find((r) => r.name === item.id);
          const isFocused = activeRouteName === item.id;
          return (
            <DockItemButton
              key={item.id}
              item={item}
              isFocused={isFocused}
              reduceMotion={reduceMotion}
              compactWidth={compactWidth}
              onPress={() => navigateToTab(item.id)}
              onLongPress={() => {
                if (route) {
                  navigation.emit({
                    type: 'tabLongPress',
                    target: route.key,
                  });
                }
              }}
            />
          );
        })}

        {resolved.hasOverflow ? (
          <Pressable
            testID="dock-item-more"
            accessibilityRole="button"
            accessibilityLabel={i18n.t('nav.more')}
            accessibilityState={{ expanded: moreOpen, selected: isOverflowFocused }}
            onPress={() => {
              if (hapticEnabled) {
                hapticAdapter.trigger('selection');
              }
              setMoreOpen((prev) => !prev);
            }}
            style={({ pressed }) => [
              styles.dockItemPressable,
              pressed && styles.pressedItem,
            ]}
          >
            <View
              style={[
                styles.dockItemPill,
                isOverflowFocused
                  ? { backgroundColor: theme.accentLight, paddingHorizontal: compactWidth ? 10 : 14 }
                  : { backgroundColor: 'transparent', paddingHorizontal: compactWidth ? 8 : 10 },
              ]}
            >
              <View style={styles.iconWrapper}>
                <AppIcon
                  name="MoreHorizontal"
                  size={20}
                  color={isOverflowFocused ? theme.accent : theme.textMuted}
                />
                {overflowBadgeTotal > 0 ? (
                  <View
                    testID="dock-badge-more"
                    style={[styles.badge, { backgroundColor: theme.danger }]}
                  >
                    <AppText variant="kpiLabel" weight="700" style={styles.badgeText}>
                      {overflowBadgeTotal > 99 ? '99+' : String(overflowBadgeTotal)}
                    </AppText>
                  </View>
                ) : null}
              </View>
              {isOverflowFocused ? (
                <AppText
                  variant="captionMedium"
                  weight="700"
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.3}
                  style={[styles.activeLabel, { color: theme.accent, maxWidth: compactWidth ? 72 : 96 }]}
                >
                  {i18n.t('nav.more')}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        ) : null}
      </View>

      {resolved.hasOverflow ? (
        <Modal
          visible={moreOpen}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          onRequestClose={() => setMoreOpen(false)}
        >
          <Pressable
            testID="dock-overflow-backdrop"
            style={styles.modalBackdrop}
            onPress={() => setMoreOpen(false)}
          >
            <View
              testID="dock-overflow-sheet"
              style={[
                styles.overflowSheet,
                {
                  bottom: Math.max(insets.bottom, 8) + 76,
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  ...elevation.floating,
                },
              ]}
            >
              {resolved.overflowItems.map((item) => {
                const isFocused = activeRouteName === item.id;
                const label =
                  (descriptors[state.routes.find((r) => r.name === item.id)?.key || '']?.options
                    ?.tabBarLabel as string | undefined) || i18n.t(item.labelKey);
                return (
                  <Pressable
                    key={item.id}
                    testID={`dock-overflow-item-${item.id}`}
                    accessibilityRole="menuitem"
                    accessibilityLabel={label}
                    onPress={() => {
                      setMoreOpen(false);
                      navigateToTab(item.id);
                    }}
                    style={[
                      styles.overflowRow,
                      isFocused && { backgroundColor: theme.accentLight },
                    ]}
                  >
                    <AppIcon
                      name={item.iconName}
                      size={18}
                      color={isFocused ? theme.accent : theme.text}
                    />
                    <AppText
                      variant="bodyMedium"
                      weight={isFocused ? '700' : '500'}
                      maxFontSizeMultiplier={1.3}
                      style={{ color: isFocused ? theme.accent : theme.text, flex: 1 }}
                    >
                      {label}
                    </AppText>
                    {item.badgeCount !== undefined && item.badgeCount > 0 ? (
                      <View style={[styles.overflowBadge, { backgroundColor: theme.danger }]}>
                        <AppText variant="kpiLabel" weight="700" style={styles.badgeText}>
                          {String(item.badgeCount)}
                        </AppText>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Modal>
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
  dockItemPressable: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedItem: {
    opacity: 0.78,
  },
  dockItemPill: {
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  iconWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeLabel: {
    fontSize: 12,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  overflowSheet: {
    position: 'absolute',
    right: 16,
    minWidth: 200,
    borderRadius: 18,
    borderWidth: 1,
    padding: 8,
    gap: 4,
  },
  overflowRow: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  overflowBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
