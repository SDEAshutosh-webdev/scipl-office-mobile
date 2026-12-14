import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { useAppTheme } from '@/design-system/themes/ThemeContext';

export interface DevPreviewBannerProps {
  label?: string;
}

export const DevPreviewBanner: React.FC<DevPreviewBannerProps> = ({
  label = 'Dev UI Preview (Presentation Only — No Live API)',
}) => {
  const { theme, radius } = useAppTheme();

  return (
    <View
      accessibilityRole="text"
      style={[
        styles.banner,
        {
          backgroundColor: theme.warningLight,
          borderColor: theme.warning,
          borderRadius: radius.sm,
        },
      ]}
    >
      <Badge label="PREVIEW" tone="warning" size="sm" />
      <AppText variant="caption" color={theme.warning} style={styles.text}>
        {label}
      </AppText>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    marginBottom: 8,
  },
  text: {
    flex: 1,
  },
});
