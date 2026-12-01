import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { ScopedEmployeeSearchPicker } from '../components/ScopedEmployeeSearchPicker';

export const EmployeeDirectoryScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const navigation = useNavigation<any>();
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  const statusFilters = ['All', 'Present', 'Late', 'Absent'];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <AppText variant="h1" weight="700">
          Employees
        </AppText>
        <View style={styles.filterRow}>
          {statusFilters.map((st) => {
            const active =
              (st === 'All' && !selectedStatus) || selectedStatus === st;
            return (
              <Pressable
                key={st}
                onPress={() => setSelectedStatus(st === 'All' ? undefined : st)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.accent : theme.surface,
                    borderColor: active ? theme.accent : theme.border,
                    borderRadius: radius.full,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <AppText
                  variant="captionMedium"
                  color={active ? '#FFFFFF' : theme.textMuted}
                  weight={active ? '700' : '500'}
                >
                  {st}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.listWrap}>
        <ScopedEmployeeSearchPicker
          statusFilter={selectedStatus}
          onPressEmployee={(emp) =>
            navigation.navigate('EmployeeDetail', { employeeId: emp.id })
          }
          onViewEmployeeTasks={(emp) =>
            navigation.navigate('EmployeeDetail', { employeeId: emp.id })
          }
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  header: {
    gap: 10,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  listWrap: {
    flex: 1,
  },
});
