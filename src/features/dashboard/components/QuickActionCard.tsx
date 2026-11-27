import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppButton } from '@/design-system/primitives/AppButton';

export interface QuickActionCardProps {
  searchQuery: string;
  onSearchChange: (text: string) => void;
  onMicPress: () => void;
  onAssignPress: () => void;
  onMyTasksPress: () => void;
  myTasksLabel?: string;
  myTasksCount?: number;
}

export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  searchQuery,
  onSearchChange,
  onMicPress,
  onAssignPress,
  onMyTasksPress,
  myTasksLabel = 'My tasks',
  myTasksCount = 4,
}) => {
  return (
    <View style={styles.container}>
      <SearchBar
        value={searchQuery}
        onChangeText={onSearchChange}
        onMicPress={onMicPress}
        placeholder="Search tasks, staff, teams..."
      />
      <View style={styles.buttonRow}>
        <AppButton
          label="Assign task"
          variant="primary"
          onPress={onAssignPress}
          style={styles.btn}
        />
        <AppButton
          label={`${myTasksLabel} (${myTasksCount})`}
          variant="secondary"
          onPress={onMyTasksPress}
          style={styles.btn}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginTop: 8,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btn: {
    flex: 1,
  },
});
