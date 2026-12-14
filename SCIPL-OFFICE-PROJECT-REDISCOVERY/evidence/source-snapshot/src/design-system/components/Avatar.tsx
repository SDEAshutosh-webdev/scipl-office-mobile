import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface AvatarProps {
  name: string;
  size?: number;
  presence?: 'online' | 'offline' | 'busy';
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  size = 40,
  presence,
}) => {
  const { theme, radius } = useAppTheme();

  const getInitials = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return 'SC';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getPresenceColor = () => {
    switch (presence) {
      case 'online':
        return theme.success;
      case 'busy':
        return theme.danger;
      case 'offline':
      default:
        return theme.textMuted;
    }
  };

  const initials = getInitials(name);
  const fontSize = Math.max(11, Math.round(size * 0.38));

  return (
    <View style={{ width: size, height: size, position: 'relative' }}>
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: radius.full,
            backgroundColor: theme.primaryLight || '#E8ECE3',
            borderColor: theme.border,
          },
        ]}
      >
        <AppText
          variant="label"
          color={theme.primary}
          weight="600"
          style={{ fontSize }}
        >
          {initials}
        </AppText>
      </View>
      {presence && (
        <View
          style={[
            styles.presenceDot,
            {
              backgroundColor: getPresenceColor(),
              borderColor: theme.surface,
            },
          ]}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  presenceDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
  },
});
