import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AttendanceKpis, DivisionItem, EmployeeItem, TaskItem, TaskStatus } from '@/contracts/models';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { Avatar } from '@/design-system/components/Avatar';
import { EmptyState } from '@/design-system/components/EmptyState';
import { SectionHeader } from '@/design-system/components/SectionHeader';
import { tabularNums } from '@/design-system/tokens/typography';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';
import { formatNumber } from '@/shared/utilities/formatting';
import { TaskCard } from '@/features/tasks/components/TaskCard';
import { DivisionCard } from './DivisionCard';

export const ExecutiveDivisionsSection: React.FC<{
  divisions: DivisionItem[];
  isDesktop: boolean;
  onOpenDivision: (id: string) => void;
}> = ({ divisions, isDesktop, onOpenDivision }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.sectionBlock}>
      <SectionHeader
        title={t('home.divisions')}
        count={divisions.length}
        actionLabel={divisions[0] ? t('common.viewAll') : undefined}
        onAction={divisions[0] ? () => onOpenDivision(divisions[0].id) : undefined}
      />
      {divisions.length > 0 ? (
        <View style={isDesktop ? styles.divisionGridDesktop : styles.divisionStack}>
          {divisions.map((div, index) => (
            <View key={div.id} style={isDesktop ? styles.divisionGridItemDesktop : undefined}>
              <DivisionCard division={div} tintIndex={index} onPress={() => onOpenDivision(div.id)} />
            </View>
          ))}
        </View>
      ) : (
        <EmptyState title={t('home.noDivisionsTitle')} description={t('home.noDivisionsDesc')} />
      )}
    </View>
  );
};

export const ExecutiveTasksSection: React.FC<{
  priorityTasks: TaskItem[];
  needsAttentionList: TaskItem[] | null;
  activeDivisionId: string | null;
  period: string;
  onSelectTask: (taskId: string) => void;
  onNavigateTasks: (params: { tab: 'all'; statusFilter: TaskStatus | 'all'; divisionId: string | null; period: string }) => void;
}> = ({ priorityTasks, needsAttentionList, activeDivisionId, period, onSelectTask, onNavigateTasks }) => {
  const { t } = useTranslation();
  return (
    <View style={styles.sectionBlock}>
      <SectionHeader
        title={t('home.needsAttention')}
        count={needsAttentionList !== null ? priorityTasks.length : undefined}
        actionLabel={t('common.viewAll')}
        onAction={() => onNavigateTasks({ tab: 'all', statusFilter: 'all', divisionId: activeDivisionId, period })}
      />
      {needsAttentionList === null ? (
        <EmptyState title={t('home.needsAttentionUnavailableTitle')} description={t('home.needsAttentionUnavailableDesc')} />
      ) : priorityTasks.length > 0 ? (
        <View style={styles.taskList}>
          {priorityTasks.map((task) => (
            <TaskCard key={task.id} task={task} onPress={() => onSelectTask(task.id)} />
          ))}
        </View>
      ) : (
        <EmptyState title={t('home.allCaughtUpTitle')} description={t('home.allCaughtUpDesc')} />
      )}
    </View>
  );
};

export const ExecutiveAttendanceSection: React.FC<{
  attKpis?: AttendanceKpis;
  period: string;
  activeDivisionId: string | null;
  onNavigateAttendance: (params: { period: string; divisionId: string | null; statusFilter?: 'Present' | 'Late' | 'Absent' | 'Leave' }) => void;
}> = ({ attKpis, period, activeDivisionId, onNavigateAttendance }) => {
  const { theme, radius } = useAppTheme();
  const { t, language } = useTranslation();
  const items = [
    { key: 'Present', label: t('attendance.present'), value: attKpis?.present, color: theme.success },
    { key: 'Late', label: t('attendance.late'), value: attKpis?.late, color: theme.warning },
    { key: 'Absent', label: t('attendance.absent'), value: attKpis?.absent, color: theme.danger },
    { key: 'Leave', label: t('attendance.onLeave'), value: attKpis?.leave, color: theme.primary },
  ] as const;

  return (
    <View style={styles.sectionBlock}>
      <SectionHeader
        title={t('home.todayAttendance')}
        actionLabel={t('common.details')}
        onAction={() => onNavigateAttendance({ period, divisionId: activeDivisionId })}
      />
      <View style={[styles.attendanceCard, { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.card }]}>
        {items.map((item) => (
          <Pressable
            key={item.key}
            style={styles.attCol}
            onPress={() => onNavigateAttendance({ statusFilter: item.key, period, divisionId: activeDivisionId })}
            accessibilityRole="button"
          >
            <AppText variant="metricSmall" color={item.color} weight="500" style={tabularNums}>
              {item.value !== undefined && item.value !== null ? formatNumber(item.value, language) : '—'}
            </AppText>
            <AppText variant="caption" tone="muted">{item.label}</AppText>
          </Pressable>
        ))}
      </View>
    </View>
  );
};

export const ExecutivePeopleSection: React.FC<{
  employees: EmployeeItem[];
  onSelectEmployee?: (id: string) => void;
  onNavigateDirectory?: () => void;
}> = ({ employees, onSelectEmployee, onNavigateDirectory }) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  if (employees.length === 0) return null;
  return (
    <View style={styles.sectionBlock}>
      <SectionHeader
        title={t('home.keyPersonnel')}
        count={employees.length}
        actionLabel={onNavigateDirectory ? t('common.viewAll') : undefined}
        onAction={onNavigateDirectory}
      />
      <View style={[styles.peopleCard, { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: radius.card }]}>
        {employees.slice(0, 4).map((item, idx) => (
          <Pressable
            key={item.id}
            style={[styles.personRow, idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.borderSubtle }]}
            onPress={() => onSelectEmployee?.(item.id)}
            accessibilityRole="button"
          >
            <Avatar name={item.name} size={32} />
            <View style={styles.personMeta}>
              <AppText variant="bodyMedium" weight="500" numberOfLines={1}>{item.name}</AppText>
              <AppText variant="caption" tone="muted" numberOfLines={1}>{item.designation}</AppText>
            </View>
            <AppIcon name="ChevronRight" size={16} color={theme.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sectionBlock: { gap: 8 },
  divisionGridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  divisionGridItemDesktop: { flexBasis: '48%', flexGrow: 1, minWidth: 260 },
  divisionStack: { gap: 12 },
  taskList: { gap: 4 },
  attendanceCard: { borderWidth: 1, paddingVertical: 16, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center' },
  attCol: { flex: 1, alignItems: 'center', gap: 4 },
  peopleCard: { borderWidth: 1, overflow: 'hidden' },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  personMeta: { flex: 1, gap: 2 },
});
