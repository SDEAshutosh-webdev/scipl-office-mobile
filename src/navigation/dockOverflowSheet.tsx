import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import type { DockDestinationId, ResolvedDockItem } from './navigationRegistry';

export interface DockOverflowSheetProps {
  visible: boolean;
  reduceMotion: boolean;
  bottomOffset: number;
  items: ResolvedDockItem[];
  activeRouteName?: DockDestinationId;
  isPinned: boolean;
  onTogglePin: () => void;
  onSelect: (routeName: DockDestinationId) => void;
  onClose: () => void;
}

export const DockOverflowSheet: React.FC<DockOverflowSheetProps> = ({
  visible,
  reduceMotion,
  bottomOffset,
  items,
  activeRouteName,
  isPinned,
  onTogglePin,
  onSelect,
  onClose,
}) => {
  const { theme, elevation } = useAppTheme();
  const { t, tDynamic } = useTranslation();

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <Pressable
        testID="dock-overflow-backdrop"
        style={styles.modalBackdrop}
        onPress={onClose}
      >
        <View
          testID="dock-overflow-sheet"
          style={[
            styles.overflowSheet,
            {
              bottom: bottomOffset,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              ...elevation.floating,
            },
          ]}
        >
          {items.map((item) => {
            const isFocused = activeRouteName === item.id;
            const label = tDynamic(item.labelKey);
            return (
              <Pressable
                key={item.id}
                testID={`dock-overflow-item-${item.id}`}
                accessibilityRole="menuitem"
                accessibilityLabel={label}
                onPress={() => {
                  onClose();
                  onSelect(item.id);
                }}
                style={[
                  styles.overflowRow,
                  isFocused && { backgroundColor: theme.accentLight },
                ]}
              >
                <AppIcon
                  name={item.iconName}
                  size={18}
                  color={isFocused ? theme.onPrimarySoft : theme.text}
                />
                <AppText
                  variant="bodyMedium"
                  weight={isFocused ? '600' : '500'}
                  maxFontSizeMultiplier={1.3}
                  style={{ color: isFocused ? theme.onPrimarySoft : theme.text, flex: 1 }}
                >
                  {label}
                </AppText>
                {item.badgeCount !== undefined && item.badgeCount > 0 ? (
                  <View style={[styles.overflowBadge, { backgroundColor: theme.danger }]}>
                    <AppText variant="kpiLabel" weight="600" style={styles.badgeText}>
                      {String(item.badgeCount)}
                    </AppText>
                  </View>
                ) : null}
              </Pressable>
            );
          })}

          <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />

          <Pressable
            testID="dock-pin-toggle"
            accessibilityRole="switch"
            accessibilityState={{ checked: isPinned }}
            accessibilityLabel={isPinned ? t('nav.unpinDock') : t('nav.pinDock')}
            onPress={() => {
              onTogglePin();
              onClose();
            }}
            style={styles.overflowRow}
          >
            <AppIcon
              name={isPinned ? 'PinOff' : 'Pin'}
              size={18}
              color={isPinned ? theme.primary : theme.textSecondary}
            />
            <AppText variant="bodyMedium" weight="500" style={{ color: theme.text, flex: 1 }}>
              {isPinned ? t('nav.unpinDock') : t('nav.pinDock')}
            </AppText>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  overflowSheet: {
    position: 'absolute',
    right: 16,
    minWidth: 210,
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
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
});
