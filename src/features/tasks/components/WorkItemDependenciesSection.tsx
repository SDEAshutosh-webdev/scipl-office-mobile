import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FormError } from '@/design-system/forms/FormError';
import { FormSelect } from '@/design-system/forms/FormSelect';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import type {
  WorkDependencyTypeCatalogDto,
  WorkItemDependencyDto,
  WorkItemListDto,
} from '@/contracts/workItems';
import { useTranslation } from '@/i18n';
import { useDependencyMutations } from '../hooks/useWorkItems';
import { WorkItemDependencyPickerSheet } from './WorkItemDependencyPickerSheet';

export interface WorkItemDependenciesSectionProps {
  workItemId: number;
  predecessors: WorkItemDependencyDto[];
  successors: WorkItemDependencyDto[];
  dependencyTypes: WorkDependencyTypeCatalogDto[];
  canEdit: boolean;
  onAssertEdit?: () => void;
}

export const WorkItemDependenciesSection: React.FC<WorkItemDependenciesSectionProps> = ({
  workItemId,
  predecessors,
  successors,
  dependencyTypes,
  canEdit,
  onAssertEdit,
}) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();
  const { createDependency, deleteDependency } = useDependencyMutations(workItemId);
  const [selectedTarget, setSelectedTarget] = useState<WorkItemListDto | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dependencyTypeId, setDependencyTypeId] = useState(
    dependencyTypes[0] ? String(dependencyTypes[0].id) : ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAdd = async (overrideTargetId?: number) => {
    const successorItemId = overrideTargetId ?? selectedTarget?.id ?? 0;
    const typeId = Number(dependencyTypeId);
    if (!Number.isInteger(successorItemId) || successorItemId <= 0 || !Number.isInteger(typeId) || typeId <= 0) {
      setErrorMsg(t('errors.validationFailed'));
      return;
    }
    if (successorItemId === workItemId) {
      setErrorMsg(t('tasks.selfDependencyError'));
      return;
    }
    if (
      predecessors.some((p) => p.predecessorItemId === successorItemId) ||
      successors.some((s) => s.successorItemId === successorItemId)
    ) {
      setErrorMsg(t('tasks.circularDependencyError'));
      return;
    }

    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await createDependency.mutateAsync({ successorItemId, dependencyTypeId: typeId });
      setSelectedTarget(null);
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  const handleDelete = async (dependencyId: number) => {
    if (deleteDependency.isPending) return;
    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await deleteDependency.mutateAsync(dependencyId);
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  const renderDepRow = (dep: WorkItemDependencyDto, direction: 'pre' | 'suc') => {
    const key = direction === 'pre' ? dep.predecessorItemKey : dep.successorItemKey;
    const title = direction === 'pre' ? dep.predecessorTitle : dep.successorTitle;
    const status = direction === 'pre' ? dep.predecessorStatusName : dep.successorStatusName;
    const directionLabel = direction === 'pre' ? t('tasks.blockedBy') : t('tasks.blocksTask');
    return (
      <View key={dep.id} style={[styles.row, { borderColor: theme.borderSubtle }]}>
        <View style={styles.flexOne}>
          <AppText variant="captionMedium" weight="600">
            {directionLabel} · {dep.dependencyTypeName || dep.dependencyTypeCode || '—'} · {key || `#${dep.id}`}
          </AppText>
          <AppText variant="body" numberOfLines={1}>{title || '—'}</AppText>
          {status ? <AppText variant="caption" tone="secondary">{status}</AppText> : null}
        </View>
        {canEdit ? (
          <Pressable
            testID={`dependency-delete-${dep.id}`}
            disabled={deleteDependency.isPending}
            onPress={() => void handleDelete(dep.id)}
            hitSlop={8}
          >
            <AppIcon name="Trash2" size={16} color={theme.textMuted} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <AppText variant="h3" weight="600">
        {t('tasks.dependencies')} ({predecessors.length + successors.length})
      </AppText>
      <FormError error={errorMsg} />

      {predecessors.length === 0 && successors.length === 0 ? (
        <AppText variant="caption" tone="muted">{t('tasks.noDependencies')}</AppText>
      ) : (
        <>
          {predecessors.map((d) => renderDepRow(d, 'pre'))}
          {successors.map((d) => renderDepRow(d, 'suc'))}
        </>
      )}

      {canEdit && dependencyTypes.length > 0 ? (
        <View style={styles.addBlock}>
          <FormSelect
            label={t('masters.workDependencyType.title')}
            value={dependencyTypeId}
            onSelect={setDependencyTypeId}
            options={dependencyTypes.map((dt) => ({
              value: String(dt.id),
              label: dt.dependencyTypeName || dt.dependencyTypeCode || String(dt.id),
            }))}
          />
          <View style={styles.addRow}>
            <AppButton
              testID="dependency-pick-task-btn"
              label={
                selectedTarget
                  ? `${selectedTarget.itemKey || `#${selectedTarget.id}`} · ${selectedTarget.title || ''}`
                  : t('tasks.selectTargetTask')
              }
              size="sm"
              variant="secondary"
              onPress={() => setPickerOpen(true)}
              style={styles.flexOne}
            />
            <AppButton
              testID="dependency-add-btn"
              label={t('common.add')}
              size="sm"
              variant="secondary"
              loading={createDependency.isPending}
              onPress={() => void handleAdd()}
            />
          </View>
        </View>
      ) : null}

      <WorkItemDependencyPickerSheet
        visible={pickerOpen}
        excludeWorkItemId={workItemId}
        selectedId={selectedTarget?.id}
        onSelect={(item) => setSelectedTarget(item)}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1 },
  flexOne: { flex: 1, gap: 2 },
  addBlock: { gap: 8, marginTop: 4 },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
