import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface SectionHeaderProps {
  title: string;
  count?: number | string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  count,
  actionLabel,
  onAction,
}) => {
  const { theme } = useAppTheme();

  return (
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
      </View>
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${title}`}
        >
          <AppText variant="label" color={theme.primary} weight="600">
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
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 8,
    marginTop: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
});
