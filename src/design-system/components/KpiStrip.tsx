import React from 'react';
import { View, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface KpiItem {
  key: string;
  label: string;
  value: number | string;
  tone?: 'default' | 'success' | 'danger' | 'warning' | 'info';
  onPress?: () => void;
  accessibilityLabel?: string;
}

export interface KpiStripProps {
  items: KpiItem[];
  compact?: boolean;
}

export const KpiStrip: React.FC<KpiStripProps> = ({ items, compact = true }) => {
  const { theme, radius } = useAppTheme();

  const getToneColor = (tone?: string) => {
    switch (tone) {
      case 'success':
        return theme.success;
      case 'danger':
        return theme.danger;
      case 'warning':
        return theme.warning;
      case 'info':
        return theme.info;
      default:
        return theme.text;
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.md,
        },
      ]}
      accessibilityRole="summary"
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {items.map((item, index) => {
          const valueColor = getToneColor(item.tone);
          const cellStyle = compact ? styles.cell : [styles.cell, { paddingVertical: 14 }];

          return (
            <React.Fragment key={item.key}>
              <Pressable
                style={({ pressed }) => [
                  cellStyle,
                  pressed && item.onPress ? { opacity: 0.7 } : undefined,
                ]}
                onPress={item.onPress}
                disabled={!item.onPress}
                accessibilityRole={item.onPress ? 'button' : 'text'}
                accessibilityLabel={
                  item.accessibilityLabel || `${item.label}: ${item.value}`
                }
              >
                <AppText
                  variant="kpiNumber"
                  color={valueColor}
                  align="center"
                  numberOfLines={1}
                >
                  {item.value}
                </AppText>
                <AppText
                  variant="kpiLabel"
                  tone="muted"
                  align="center"
                  numberOfLines={1}
                  style={styles.label}
                >
                  {item.label}
                </AppText>
              </Pressable>
              {index < items.length - 1 && (
                <View
                  style={[
                    styles.divider,
                    { backgroundColor: theme.borderSubtle },
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: StyleSheet.hairlineWidth * 1.5,
    overflow: 'hidden',
    width: '100%',
  },
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minWidth: '100%',
  },
  cell: {
    flex: 1,
    minWidth: 52,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: StyleSheet.hairlineWidth * 1.5,
    height: '60%',
  },
  label: {
    marginTop: 2,
  },
});
