import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';

export interface ProgressBarProps {
  progress: number; // 0 to 100
  height?: number;
  color?: string;
  trackColor?: string;
  style?: ViewStyle;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  height = 4,
  color,
  trackColor,
  style,
}) => {
  const { theme, radius } = useAppTheme();
  const clamped = Math.min(100, Math.max(0, progress));

  return (
    <View
      style={[
        {
          height,
          backgroundColor: trackColor || theme.cardTrack,
          borderRadius: radius.full,
          overflow: 'hidden',
          width: '100%',
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
    >
      <View
        style={{
          width: `${clamped}%`,
          height: '100%',
          backgroundColor: color || theme.primary,
          borderRadius: radius.full,
        }}
      />
    </View>
  );
};
