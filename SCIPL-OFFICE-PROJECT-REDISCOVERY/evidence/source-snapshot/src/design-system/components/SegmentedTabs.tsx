import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';

export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

export interface SegmentedTabsProps {
  tabs: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
}

export const SegmentedTabs: React.FC<SegmentedTabsProps> = ({
  tabs,
  activeKey,
  onChange,
}) => {
  const { theme } = useAppTheme();

  return (
    <View style={[styles.container, { borderBottomColor: theme.border }]}>
      {tabs.map((tab) => {
        const isActive = activeKey === tab.key;
        return (
          <Pressable
            key={tab.key}
            style={[
              styles.tab,
              isActive && [styles.activeTab, { borderBottomColor: theme.primary }],
            ]}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
          >
            <View style={styles.tabContent}>
              <AppText
                variant="bodyMedium"
                color={isActive ? theme.primary : theme.textSecondary}
                weight={isActive ? '700' : '500'}
              >
                {tab.label}
              </AppText>
              {tab.count !== undefined && (
                <AppText
                  variant="caption"
                  color={isActive ? theme.primary : theme.textMuted}
                >
                  ({tab.count})
                </AppText>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    minHeight: 44,
  },
  activeTab: {},
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
