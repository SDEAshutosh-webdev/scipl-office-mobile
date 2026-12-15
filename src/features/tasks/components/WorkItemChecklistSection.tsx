import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FormError } from '@/design-system/forms/FormError';
import { FormTextInput } from '@/design-system/forms/FormTextInput';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { getLocalizedErrorMessage } from '@/core/errors/AppError';
import type { WorkItemChecklistDto } from '@/contracts/workItems';
import { useTranslation } from '@/i18n';
import { useChecklistMutations } from '../hooks/useWorkItems';

export interface WorkItemChecklistSectionProps {
  workItemId: number;
  items: WorkItemChecklistDto[];
  canEdit: boolean;
  onAssertEdit?: () => void;
}

export const WorkItemChecklistSection: React.FC<WorkItemChecklistSectionProps> = ({
  workItemId,
  items,
  canEdit,
  onAssertEdit,
}) => {
  const { theme } = useAppTheme();
  const { t, language } = useTranslation();
  const { createChecklist, toggleChecklist, updateChecklistTitle, deleteChecklist } =
    useChecklistMutations(workItemId);
  const [draft, setDraft] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isBusy =
    createChecklist.isPending ||
    toggleChecklist.isPending ||
    updateChecklistTitle.isPending ||
    deleteChecklist.isPending;

  const handleAdd = async () => {
    const trimmed = draft.trim();
    if (!trimmed || isBusy) return;
    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await createChecklist.mutateAsync({
        title: trimmed,
        displayOrder: items.length + 1,
      });
      setDraft('');
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  const handleToggle = async (item: WorkItemChecklistDto) => {
    if (isBusy) return;
    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await toggleChecklist.mutateAsync({
        checklistId: item.id,
        isCompleted: !item.isCompleted,
      });
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  const handleSaveTitle = async (checklistId: number) => {
    const trimmed = editingTitle.trim();
    if (!trimmed || isBusy) return;
    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await updateChecklistTitle.mutateAsync({
        checklistId,
        dto: { title: trimmed },
      });
      setEditingId(null);
      setEditingTitle('');
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  const handleDelete = async (id: number) => {
    if (isBusy) return;
    setErrorMsg(null);
    try {
      onAssertEdit?.();
      await deleteChecklist.mutateAsync(id);
    } catch (err) {
      setErrorMsg(getLocalizedErrorMessage(err, language));
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <AppText variant="h3" weight="600">
        {t('tasks.checklist')} ({items.filter((i) => i.isCompleted).length}/{items.length})
      </AppText>
      <FormError error={errorMsg} />

      {items.length === 0 ? (
        <AppText variant="caption" tone="muted">{t('tasks.noChecklistItems')}</AppText>
      ) : (
        items.map((item) => (
          <View key={item.id} style={[styles.row, { borderColor: theme.borderSubtle }]}>
            <Pressable
              testID={`checklist-toggle-${item.id}`}
              disabled={!canEdit || isBusy}
              onPress={() => void handleToggle(item)}
              style={styles.checkBtn}
            >
              <AppIcon
                name={item.isCompleted ? 'CheckSquare' : 'Square'}
                size={18}
                color={item.isCompleted ? theme.primary : theme.textMuted}
              />
            </Pressable>

            {editingId === item.id ? (
              <View style={styles.editGroup}>
                <View style={styles.flexOne}>
                  <FormTextInput
                    label=""
                    value={editingTitle}
                    onChangeText={setEditingTitle}
                    placeholder={t('tasks.checklistPlaceholder')}
                  />
                </View>
                <AppButton
                  testID={`checklist-save-${item.id}`}
                  label={t('common.save')}
                  size="sm"
                  loading={updateChecklistTitle.isPending}
                  onPress={() => void handleSaveTitle(item.id)}
                />
                <Pressable onPress={() => setEditingId(null)} hitSlop={6}>
                  <AppIcon name="X" size={16} color={theme.textMuted} />
                </Pressable>
              </View>
            ) : (
              <>
                <AppText
                  variant="body"
                  style={[
                    styles.flexOne,
                    item.isCompleted && { textDecorationLine: 'line-through', color: theme.textMuted },
                  ]}
                >
                  {item.title || '—'}
                </AppText>
                {canEdit ? (
                  <View style={styles.rowActions}>
                    <Pressable
                      testID={`checklist-edit-${item.id}`}
                      disabled={isBusy}
                      onPress={() => {
                        setEditingId(item.id);
                        setEditingTitle(item.title || '');
                      }}
                      hitSlop={8}
                    >
                      <AppIcon name="Pencil" size={15} color={theme.textMuted} />
                    </Pressable>
                    <Pressable
                      testID={`checklist-delete-${item.id}`}
                      disabled={isBusy}
                      onPress={() => void handleDelete(item.id)}
                      hitSlop={8}
                    >
                      <AppIcon name="Trash2" size={16} color={theme.textMuted} />
                    </Pressable>
                  </View>
                ) : null}
              </>
            )}
          </View>
        ))
      )}

      {canEdit ? (
        <View style={styles.addRow}>
          <View style={styles.flexOne}>
            <FormTextInput
              label=""
              value={draft}
              onChangeText={setDraft}
              placeholder={t('tasks.checklistPlaceholder')}
            />
          </View>
          <AppButton
            testID="checklist-add-btn"
            label={t('common.add')}
            size="sm"
            variant="secondary"
            loading={createChecklist.isPending}
            onPress={() => void handleAdd()}
          />
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1 },
  checkBtn: { padding: 2 },
  flexOne: { flex: 1 },
  editGroup: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addRow: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
});
