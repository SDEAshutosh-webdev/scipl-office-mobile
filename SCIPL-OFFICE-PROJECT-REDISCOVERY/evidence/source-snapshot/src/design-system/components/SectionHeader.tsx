import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  count?: number | string;
  badgeCount?: number | string;
  actionLabel?: string;
  onAction?: () => void;
  rightElement?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  count,
  badgeCount,
  actionLabel,
  onAction,
  rightElement,
}) => {
  const { theme, radius } = useAppTheme();

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <View style={styles.titleRow}>
          <AppText variant="h3" weight="700">
            {title}
          </AppText>
          {count !== undefined && (
            <AppText variant="bodyMedium" tone="muted">
              ({count})
            </AppText>
          )}
          {badgeCount !== undefined && (
            <View
              style={[
                styles.badge,
                { backgroundColor: theme.badgeSuccess, borderRadius: radius.full },
              ]}
            >
              <AppText variant="captionMedium" color={theme.onPrimary} weight="800">
                {badgeCount}
              </AppText>
            </View>
          )}
        </View>
        <View style={styles.rightRow}>
          {actionLabel && onAction && (
            <Pressable
              onPress={onAction}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${actionLabel} ${title}`}
            >
              <AppText variant="label" color={theme.accent} weight="700">
                {actionLabel}
              </AppText>
            </Pressable>
          )}
          {rightElement}
        </View>
      </View>
      {subtitle ? (
        <AppText variant="caption" tone="muted" style={styles.subtitle}>
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 14,
    marginBottom: 8,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    marginTop: 2,
  },
});
