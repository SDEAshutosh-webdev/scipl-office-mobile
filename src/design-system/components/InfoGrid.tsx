import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface InfoGridField {
  label: string;
  value: string;
  action?: () => void;
  tone?: 'default' | 'primary' | 'danger';
}

export interface InfoGridProps {
  fields: InfoGridField[];
  columns?: 2 | 3;
}

export const InfoGrid: React.FC<InfoGridProps> = ({ fields, columns = 2 }) => {
  const { theme } = useAppTheme();

  return (
    <View style={styles.grid}>
      {fields.map((field, idx) => (
        <View
          key={idx}
          style={[styles.item, { width: columns === 2 ? '50%' : '33.33%' }]}
        >
          <AppText variant="caption" tone="muted">
            {field.label}
          </AppText>
          {field.action ? (
            <Pressable onPress={field.action} hitSlop={6}>
              <AppText
                variant="bodyMedium"
                color={field.tone === 'danger' ? theme.danger : theme.primary}
                weight="600"
              >
                {field.value}
              </AppText>
            </Pressable>
          ) : (
            <AppText variant="bodyMedium" weight="500" numberOfLines={1}>
              {field.value}
            </AppText>
          )}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginVertical: 6,
    gap: 8,
  },
  item: {
    flexGrow: 1,
    minWidth: '45%',
    paddingVertical: 4,
  },
});
