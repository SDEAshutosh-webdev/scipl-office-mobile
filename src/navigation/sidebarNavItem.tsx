import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { tabularNums } from '@/design-system/tokens/typography';
import { useTranslation } from '@/i18n';
import type { DockDestinationId, ResolvedDockItem } from './navigationRegistry';

export interface SidebarNavItemProps {
  item: ResolvedDockItem;
  isFocused: boolean;
  isCompact: boolean;
  showTooltip: boolean;
  onSelect: (id: DockDestinationId) => void;
  onHoverIn: (id: string) => void;
  onHoverOut: (id: string) => void;
}

export const SidebarNavItem: React.FC<SidebarNavItemProps> = ({
  item,
  isFocused,
  isCompact,
  showTooltip,
  onSelect,
  onHoverIn,
  onHoverOut,
}) => {
  const { theme, radius, elevation } = useAppTheme();
  const { tDynamic } = useTranslation();
  const label = tDynamic(item.labelKey);

  return (
    <View style={styles.itemWrapper}>
      <Pressable
        testID={`sidebar-item-${item.id}`}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label}
        accessibilityHint={isCompact ? label : undefined}
        onPress={() => onSelect(item.id)}
        onHoverIn={() => onHoverIn(item.id)}
        onHoverOut={() => onHoverOut(item.id)}
        style={({ pressed }) => [
          styles.navRow,
          isCompact && styles.navRowCompact,
          {
            borderRadius: radius.md,
            backgroundColor: isFocused
              ? theme.expressiveBlueSoft
              : pressed
                ? theme.surfaceSubtle
                : 'transparent',
          },
        ]}
      >
        <View style={styles.iconBox}>
          <AppIcon
            name={item.iconName}
            size={17}
            color={isFocused ? theme.onPrimarySoft : theme.textSecondary}
          />
          {isCompact && item.badgeCount !== undefined && item.badgeCount > 0 ? (
            <View style={[styles.compactDot, { backgroundColor: theme.danger }]} />
          ) : null}
        </View>
        {!isCompact ? (
          <>
            <AppText
              variant="body"
              weight={isFocused ? '500' : '400'}
              color={isFocused ? theme.onPrimarySoft : theme.text}
              numberOfLines={1}
              style={styles.navLabel}
            >
              {label}
            </AppText>
            {item.badgeCount !== undefined && item.badgeCount > 0 ? (
              <View
                style={[
                  styles.countBadge,
                  { backgroundColor: theme.surfaceSubtle, borderRadius: radius.xs },
                ]}
              >
                <AppText variant="caption" color={theme.textSecondary} style={tabularNums}>
                  {item.badgeCount > 99 ? '99+' : String(item.badgeCount)}
                </AppText>
              </View>
            ) : null}
          </>
        ) : null}
      </Pressable>

      {showTooltip ? (
        <View
          testID={`sidebar-tooltip-${item.id}`}
          pointerEvents="none"
          style={[
            styles.tooltip,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.sm,
              ...elevation.floating,
            },
          ]}
        >
          <AppText variant="captionMedium" weight="500" numberOfLines={1}>
            {label}
          </AppText>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  itemWrapper: { position: 'relative' },
  navRow: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
  },
  navRowCompact: { justifyContent: 'center', paddingHorizontal: 0 },
  iconBox: { width: 22, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  compactDot: { position: 'absolute', top: -2, right: -2, width: 7, height: 7, borderRadius: 4 },
  navLabel: { flex: 1 },
  countBadge: { paddingHorizontal: 6, paddingVertical: 2 },
  tooltip: {
    position: 'absolute',
    left: 60,
    top: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    zIndex: 100,
    minWidth: 100,
  },
});
