import React, { useState } from 'react';
import { View, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { useDashboardHomeQuery } from '@/features/dashboard/hooks/useDashboard';
import { useSessionStore } from '@/engines/session/session.service';
import { ScopedEmployeeSearchPicker } from '../components/ScopedEmployeeSearchPicker';
import { TranslationKey, useTranslation } from '@/i18n';

export const EmployeeDirectoryScreen: React.FC = () => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const canAssign = useSessionStore((s) => s.canSee)('tasks.assign');
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>();
  const [selectedDivisionId, setSelectedDivisionId] = useState<string | undefined>();
  const { data: homeData } = useDashboardHomeQuery('today', null);
  const authorisedDivisions = homeData?.divisions ?? [];

  const statusFilters: Array<{ key: string; labelKey: TranslationKey }> = [
    { key: 'All', labelKey: 'common.all' },
    { key: 'Present', labelKey: 'attendance.present' },
    { key: 'Late', labelKey: 'attendance.late' },
    { key: 'Absent', labelKey: 'attendance.absent' },
  ];

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="h1" weight="700">
            {t('org.employeesTitle')}
          </AppText>
          {canAssign ? (
            <AppButton
              label={`+ ${t('tasks.assignTask')}`}
              size="sm"
              onPress={() => navigation.navigate('AssignTask', {})}
            />
          ) : null}
        </View>
        <View style={styles.filterRow}>
          {statusFilters.map((st) => {
            const active =
              (st.key === 'All' && !selectedStatus) || selectedStatus === st.key;
            return (
              <Pressable
                key={st.key}
                onPress={() => setSelectedStatus(st.key === 'All' ? undefined : st.key)}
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
                  {t(st.labelKey)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {authorisedDivisions.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            <Pressable
              onPress={() => setSelectedDivisionId(undefined)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: !selectedDivisionId ? theme.primary : theme.surface,
                  borderColor: !selectedDivisionId ? theme.primary : theme.border,
                  borderRadius: radius.full,
                },
              ]}
            >
              <AppText
                variant="captionMedium"
                color={!selectedDivisionId ? '#FFFFFF' : theme.textMuted}
                weight={!selectedDivisionId ? '700' : '500'}
              >
                {t('home.allDivisions')}
              </AppText>
            </Pressable>
            {authorisedDivisions.map((div) => {
              const active = selectedDivisionId === div.id;
              return (
                <Pressable
                  key={div.id}
                  onPress={() => setSelectedDivisionId(active ? undefined : div.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? theme.primary : theme.surface,
                      borderColor: active ? theme.primary : theme.border,
                      borderRadius: radius.full,
                    },
                  ]}
                >
                  <AppText
                    variant="captionMedium"
                    color={active ? '#FFFFFF' : theme.textMuted}
                    weight={active ? '700' : '500'}
                  >
                    {div.name}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      <View style={styles.listWrap}>
        <ScopedEmployeeSearchPicker
          divisionId={selectedDivisionId}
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
