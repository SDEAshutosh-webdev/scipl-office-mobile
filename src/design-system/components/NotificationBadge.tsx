import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface NotificationBadgeProps {
  count: number;
}

export const NotificationBadge: React.FC<NotificationBadgeProps> = ({ count }) => {
  const { theme, radius } = useAppTheme();

  if (count <= 0) return null;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: theme.danger,
          borderRadius: radius.full,
        },
      ]}
    >
      <AppText variant="caption" color="#FFFFFF" weight="700">
        {count > 99 ? '99+' : count}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
