import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Avatar } from '@/design-system/components/Avatar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useSessionStore } from '@/engines/session/session.service';
import { useTranslation } from '@/i18n';
import type { DockDestinationId, ResolvedDockItem } from './navigationRegistry';
import { SidebarNavItem } from './sidebarNavItem';
import { useAuthorizedNavigation } from './useAuthorizedNavigation';

export interface SidebarShellProps {
  activeRouteName?: DockDestinationId;
  onSelectRoute: (routeName: DockDestinationId) => void;
  viewportWidth?: number;
}

export const SidebarShell: React.FC<SidebarShellProps> = ({
  activeRouteName,
  onSelectRoute,
  viewportWidth,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { width: windowWidth } = useWindowDimensions();
  const effectiveWidth = viewportWidth ?? windowWidth;

  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const user = useSessionStore((s) => s.user);
  const profile = useSessionStore((s) => s.profile);
  const desktopSidebarMode = usePreferencesStore((s) => s.desktopSidebarMode);
  const setDesktopSidebarMode = usePreferencesStore((s) => s.setDesktopSidebarMode);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const resolved = useAuthorizedNavigation(activeRouteName, onSelectRoute);

  if (!isAuthenticated || resolved.allAuthorised.length === 0) {
    return null;
  }

  const isCompact =
    desktopSidebarMode === 'collapsed'
      ? true
      : desktopSidebarMode === 'expanded'
        ? false
        : effectiveWidth < 1100;

  const workspaceItems = resolved.allAuthorised.filter((i) => i.group === 'workspace');
  const insightsItems = resolved.allAuthorised.filter((i) => i.group === 'insights');
  const adminItems = resolved.allAuthorised.filter((i) => i.group === 'administration');
  const profileItem = resolved.allAuthorised.find((i) => i.group === 'profile');

  const displayName = profile?.displayName || user?.name || t('common.unavailable');
  const designation = profile?.designation || '';

  const renderGroup = (title: string, items: ResolvedDockItem[], topGap: boolean) => {
    if (items.length === 0) return null;
    return (
      <View style={[styles.group, topGap && styles.nextGroup]}>
        {!isCompact ? (
          <AppText variant="caption" tone="muted" weight="500" style={styles.sectionLabel}>
            {title}
          </AppText>
        ) : null}
        <View style={styles.itemsList}>
          {items.map((item) => (
            <SidebarNavItem
              key={item.id}
              item={item}
              isFocused={activeRouteName === item.id}
              isCompact={isCompact}
              showTooltip={isCompact && hoveredId === item.id}
              onSelect={onSelectRoute}
              onHoverIn={(id) => setHoveredId(id)}
              onHoverOut={(id) => setHoveredId((prev) => (prev === id ? null : prev))}
            />
          ))}
        </View>
      </View>
    );
  };

  return (
    <View
      testID="desktop-sidebar"
      style={[
        styles.sidebar,
        isCompact ? styles.sidebarCompact : styles.sidebarExpanded,
        { backgroundColor: theme.surface, borderRightColor: theme.border },
      ]}
    >
      <View style={[styles.brandRow, isCompact && styles.brandRowCompact]}>
        <View style={[styles.brandMark, { backgroundColor: theme.primary, borderRadius: radius.md }]}>
          <AppIcon name="Compass" size={16} color={theme.onPrimary} />
        </View>
        {!isCompact ? (
          <View style={styles.brandText}>
            <AppText variant="title" weight="600" numberOfLines={1}>
              {t('common.appName')}
            </AppText>
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {'Sthapatya'}
            </AppText>
          </View>
        ) : null}
        <Pressable
          testID="desktop-sidebar-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: !isCompact }}
          accessibilityLabel={isCompact ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
          onPress={() => setDesktopSidebarMode(isCompact ? 'expanded' : 'collapsed')}
          style={({ pressed }) => [
            styles.toggleBtn,
            { borderRadius: radius.sm, backgroundColor: pressed ? theme.surfaceSubtle : 'transparent' },
          ]}
        >
          <AppIcon
            name={isCompact ? 'PanelLeftOpen' : 'PanelLeftClose'}
            size={16}
            color={theme.textSecondary}
          />
        </Pressable>
      </View>

      <ScrollView style={styles.navScroll} showsVerticalScrollIndicator={false}>
        {renderGroup(t('nav.workspace'), workspaceItems, false)}
        {renderGroup(t('nav.insights'), insightsItems, true)}
        {renderGroup(t('nav.administration'), adminItems, true)}
      </ScrollView>

      {profileItem ? (
        <Pressable
          testID="sidebar-item-ProfileTab"
          onPress={() => onSelectRoute('ProfileTab')}
          accessibilityRole="button"
          accessibilityLabel={displayName}
          style={({ pressed }) => [
            styles.userFooter,
            isCompact && styles.userFooterCompact,
            {
              borderTopColor: theme.borderSubtle,
              backgroundColor:
                activeRouteName === 'ProfileTab'
                  ? theme.expressiveBlueSoft
                  : pressed
                    ? theme.surfaceSubtle
                    : 'transparent',
            },
          ]}
        >
          <Avatar name={displayName} size={32} />
          {!isCompact ? (
            <>
              <View style={styles.userMeta}>
                <AppText variant="bodyMedium" weight="500" numberOfLines={1}>
                  {displayName}
                </AppText>
                {designation ? (
                  <AppText variant="caption" tone="muted" numberOfLines={1}>
                    {designation}
                  </AppText>
                ) : null}
              </View>
              <AppIcon name="Settings" size={16} color={theme.textMuted} />
            </>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
};

export const DesktopSidebar: React.FC<BottomTabBarProps> = ({ state, navigation }) => {
  const activeRouteName = state.routes[state.index]?.name as DockDestinationId | undefined;
  const handleSelect = useCallback(
    (routeName: DockDestinationId) => {
      if (activeRouteName !== routeName) {
        navigation.navigate(routeName);
      }
    },
    [activeRouteName, navigation]
  );

  return <SidebarShell activeRouteName={activeRouteName} onSelectRoute={handleSelect} />;
};

const styles = StyleSheet.create({
  sidebar: {
    borderRightWidth: 1,
    paddingTop: 16,
    justifyContent: 'space-between',
    overflow: 'visible',
    zIndex: 10,
  },
  sidebarExpanded: { width: 240 },
  sidebarCompact: { width: 72 },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 16,
  },
  brandRowCompact: { flexDirection: 'column', gap: 8, paddingHorizontal: 8 },
  brandMark: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  brandText: { flex: 1, gap: 2 },
  toggleBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  navScroll: { flex: 1, paddingHorizontal: 10 },
  group: { gap: 4 },
  nextGroup: { marginTop: 18 },
  sectionLabel: { paddingHorizontal: 8, marginBottom: 4 },
  itemsList: { gap: 4 },
  userFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  userFooterCompact: { justifyContent: 'center', paddingHorizontal: 8 },
  userMeta: { flex: 1, gap: 2 },
});
