import React from 'react';
import { View, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface KpiItem {
  key: string;
  label: string;
  value: number | string;
  tone?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'accent';
  sublabel?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}

export interface KpiStripProps {
  items: KpiItem[];
  compact?: boolean;
  variant?: 'strip' | 'grid';
}

export const KpiStrip: React.FC<KpiStripProps> = ({
  items,
  compact = true,
  variant = 'strip',
}) => {
  const { theme, radius, elevation } = useAppTheme();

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
      case 'accent':
        return theme.accent;
      default:
        return theme.text;
    }
  };

  if (variant === 'grid') {
    return (
      <View
        style={[
          styles.gridContainer,
          elevation.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.card,
          },
        ]}
        accessibilityRole="summary"
      >
        {items.map((item) => {
          const valueColor = getToneColor(item.tone);
          return (
            <Pressable
              key={item.key}
              style={({ pressed }) => [
                styles.gridCell,
                {
                  borderColor: theme.borderSubtle,
                  opacity: pressed && item.onPress ? 0.72 : 1,
                },
              ]}
              onPress={item.onPress}
              disabled={!item.onPress}
              accessibilityRole={item.onPress ? 'button' : 'text'}
              accessibilityLabel={item.accessibilityLabel || `${item.label}: ${item.value}`}
            >
              <AppText
                variant="kpiNumber"
                color={valueColor}
                align="center"
                numberOfLines={1}
                style={styles.tabular}
              >
                {item.value}
              </AppText>
              <AppText variant="kpiLabel" tone="muted" align="center" numberOfLines={1} style={styles.label}>
                {item.label}
              </AppText>
              {item.sublabel ? (
                <AppText variant="caption" color={valueColor} align="center" numberOfLines={1}>
                  {item.sublabel}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    );
  }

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
  gridContainer: {
    borderWidth: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 6,
    paddingHorizontal: 4,
    width: '100%',
  },
  gridCell: {
    width: '33.333%',
    minHeight: 54,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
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
