import React, { useState } from 'react';
import { View, StyleSheet, FlatList, Pressable, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useEmployeesQuery } from '../hooks/useEmployees';
import { EmployeeItem } from '../types/employee.types';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { Badge } from '@/design-system/primitives/Badge';
import { SearchBar } from '@/design-system/components/SearchBar';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { EmptyState } from '@/design-system/components/EmptyState';

export const EmployeeDirectoryScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const navigation = useNavigation<any>();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();

  const { data: employees, isLoading, refetch } = useEmployeesQuery({
    query: searchQuery,
    status: selectedStatus,
  });

  const statusFilters = ['All', 'Present', 'Late', 'Absent'];

  const getAttendanceTone = (status: string): 'success' | 'warning' | 'danger' | 'default' => {
    switch (status) {
      case 'Present':
        return 'success';
      case 'Late':
        return 'warning';
      case 'Absent':
        return 'danger';
      default:
        return 'default';
    }
  };

  const renderEmployeeItem = ({ item }: { item: EmployeeItem }) => (
    <Pressable
      onPress={() => navigation.navigate('EmployeeDetail', { employeeId: item.id })}
      style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
    >
      <View
        style={[
          styles.employeeCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <View style={styles.cardRow}>
          <View style={[styles.avatarCircle, { backgroundColor: theme.primary + '20' }]}>
            <AppText variant="label" tone="primary" weight="700">
              {item.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)}
            </AppText>
          </View>

          <View style={styles.infoCol}>
            <View style={styles.nameRow}>
              <AppText variant="bodyMedium" weight="700">
                {item.name}
              </AppText>
              <Badge
                label={item.todayAttendance}
                tone={getAttendanceTone(item.todayAttendance)}
                size="sm"
              />
            </View>

            <AppText variant="caption" tone="muted">
              {item.designation} • {item.employeeCode}
            </AppText>

            <View style={styles.divisionRow}>
              <AppIcon name="Briefcase" size={12} color={theme.textMuted} />
              <AppText variant="caption" tone="secondary" style={{ marginLeft: 4 }}>
                {item.divisionName}
              </AppText>
            </View>
          </View>
        </View>

        <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
          <View style={styles.statItem}>
            <AppText variant="caption" tone="muted">Open Tasks</AppText>
            <AppText variant="label" tone="warning" weight="700">
              {item.openTasksCount}
            </AppText>
          </View>
          <View style={styles.statItem}>
            <AppText variant="caption" tone="muted">Closed</AppText>
            <AppText variant="label" tone="success" weight="700">
              {item.closedTasksCount}
            </AppText>
          </View>
          <Pressable
            style={[styles.assignActionBtn, { backgroundColor: theme.primary + '15' }]}
            onPress={() => navigation.navigate('AssignTask', { recipientId: item.id })}
          >
            <AppIcon name="Plus" size={14} color={theme.primary} />
            <AppText variant="caption" tone="primary" weight="700" style={{ marginLeft: 4 }}>
              Assign
            </AppText>
          </Pressable>
        </View>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.searchSection}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name, code, designation..."
          onClear={() => setSearchQuery('')}
        />
        <View style={styles.filterChipRow}>
          {statusFilters.map((st) => {
            const isSelected = (!selectedStatus && st === 'All') || selectedStatus === st;
            return (
              <Pressable
                key={st}
                onPress={() => setSelectedStatus(st === 'All' ? undefined : st)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isSelected ? theme.primary : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                  },
                ]}
              >
                <AppText
                  variant="caption"
                  style={{
                    color: isSelected ? theme.surface : theme.textSecondary,
                    fontWeight: isSelected ? '700' : '500',
                  }}
                >
                  {st}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.primary} size="large" />
        </View>
      ) : employees && employees.length > 0 ? (
        <FlatList
          data={employees}
          keyExtractor={(item) => item.id}
          renderItem={renderEmployeeItem}
          initialNumToRender={15}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews
          contentContainerStyle={styles.listContent}
          onRefresh={refetch}
          refreshing={isLoading}
        />
      ) : (
        <EmptyState
          title="No employees found"
          description="Try adjusting your search criteria or status filter"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    padding: 16,
    paddingBottom: 8,
  },
  filterChipRow: {
    flexDirection: 'row',
    marginTop: 8,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
    gap: 12,
  },
  employeeCard: {
    padding: 14,
    borderWidth: 1,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoCol: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  divisionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  assignActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
