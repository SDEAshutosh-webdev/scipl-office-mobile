import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { WorkStatusDto } from '@/contracts/taskConfig';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { useTranslation } from '@/i18n';

export interface ProjectStatusSheetProps {
  visible: boolean;
  statuses: WorkStatusDto[];
  currentStatusId: number;
  submitting?: boolean;
  onSelect: (statusId: number) => void;
  onClose: () => void;
}

export const ProjectStatusSheet: React.FC<ProjectStatusSheetProps> = ({
  visible,
  statuses,
  currentStatusId,
  submitting = false,
  onSelect,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();

  return (
    <BottomSheet
      visible={visible}
      onClose={() => !submitting && onClose()}
      title={t('workspace.projects.statusModalTitle')}
    >
      <View style={styles.statusList}>
        {statuses.map((status) => {
          const selected = status.id === currentStatusId;
          return (
            <Pressable
              key={status.id}
              onPress={() => onSelect(status.id)}
              disabled={submitting}
              style={[
                styles.statusOption,
                {
                  borderColor: selected ? theme.primary : theme.border,
                  backgroundColor: selected ? theme.surfaceSubtle : theme.surface,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: status.colorHex || theme.primary }]} />
              <AppText variant="bodyMedium" weight="600" style={styles.flexOne}>
                {status.statusName}
              </AppText>
              {selected ? <AppIcon name="Check" size={18} color={theme.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  statusList: { gap: 8, paddingBottom: 16 },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flexOne: { flex: 1 },
});
