import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import type { WorkItemListDto } from '@/contracts/workItems';
import { useTranslation } from '@/i18n';

export interface WorkItemSubtasksSectionProps {
  subTasks: WorkItemListDto[];
  canCreate: boolean;
  onSelectSubtask: (taskId: string) => void;
  onAddSubtask?: () => void;
}

export const WorkItemSubtasksSection: React.FC<WorkItemSubtasksSectionProps> = ({
  subTasks,
  canCreate,
  onSelectSubtask,
  onAddSubtask,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <AppText variant="h3" weight="600">
          {t('tasks.subtasks')} ({subTasks.length})
        </AppText>
        {canCreate && onAddSubtask ? (
          <AppButton
            testID="subtask-add-btn"
            label={t('tasks.addSubtask')}
            size="sm"
            variant="secondary"
            onPress={onAddSubtask}
          />
        ) : null}
      </View>

      {subTasks.length === 0 ? (
        <AppText variant="caption" tone="muted">{t('tasks.noSubtasks')}</AppText>
      ) : (
        subTasks.map((sub) => (
          <Pressable
            key={sub.id}
            testID={`subtask-row-${sub.id}`}
            onPress={() => onSelectSubtask(String(sub.id))}
            style={[styles.row, { borderColor: theme.borderSubtle }]}
          >
            <View style={styles.flexOne}>
              <AppText variant="captionMedium" weight="600">
                {sub.itemKey || `#${sub.id}`} · {sub.statusName || '—'}
              </AppText>
              <AppText variant="body" numberOfLines={1}>{sub.title || '—'}</AppText>
            </View>
            <AppIcon name="ChevronRight" size={16} color={theme.textMuted} />
          </Pressable>
        ))
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1 },
  flexOne: { flex: 1, gap: 2 },
});
