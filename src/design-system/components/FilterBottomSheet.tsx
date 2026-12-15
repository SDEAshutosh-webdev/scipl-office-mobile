import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppButton } from '../primitives/AppButton';
import { AppIcon } from '../primitives/AppIcon';
import { AppIconButton } from '../primitives/AppIconButton';
import { AppText } from '../primitives/AppText';
import { BottomSheet } from './BottomSheet';
import { useTranslation } from '@/i18n';

export interface FilterGroupOption {
  key: string;
  label: string;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: FilterGroupOption[];
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  hint?: string;
}

export interface FilterBottomSheetProps {
  visible: boolean;
  title?: string;
  groups: FilterGroup[];
  appliedValues: Record<string, string>;
  defaultValues: Record<string, string>;
  onApply: (nextValues: Record<string, string>) => void;
  onClose: () => void;
}

export const FilterBottomSheet: React.FC<FilterBottomSheetProps> = ({
  visible,
  title,
  groups,
  appliedValues,
  defaultValues,
  onApply,
  onClose,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 900;

  const [pending, setPending] = useState<Record<string, string>>(appliedValues);
  const prevVisibleRef = useRef(false);

  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setPending(appliedValues);
    }
    prevVisibleRef.current = visible;
  }, [visible, appliedValues]);

  const handleReset = () => {
    setPending({ ...defaultValues });
  };

  const handleApply = () => {
    onApply(pending);
    onClose();
  };

  const body = (
    <>
      <ScrollView
        style={{ maxHeight: Math.max(260, Math.round(height * 0.58)) }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.groups}>
          {groups.map((group) => {
            const selectedKey = pending[group.id] ?? defaultValues[group.id] ?? '';
            return (
              <View key={group.id} style={styles.group}>
                <AppText variant="label" weight="600" tone="secondary">
                  {group.label}
                </AppText>
                {group.hint ? (
                  <AppText variant="caption" tone="muted">
                    {group.hint}
                  </AppText>
                ) : null}
                {group.isLoading ? (
                  <View style={styles.stateBox}>
                    <ActivityIndicator size="small" color={theme.primary} />
                  </View>
                ) : group.error ? (
                  <View style={styles.stateBox}>
                    <AppText variant="caption" tone="danger" style={styles.flexOne}>
                      {group.error}
                    </AppText>
                    {group.onRetry ? (
                      <Pressable onPress={group.onRetry} accessibilityRole="button">
                        <AppText variant="caption" tone="primary" weight="600">
                          {t('common.retry')}
                        </AppText>
                      </Pressable>
                    ) : null}
                  </View>
                ) : group.options.length <= 6 ? (
                  <View style={styles.chipGrid}>
                    {group.options.map((opt) => {
                      const isSelected = selectedKey === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() => setPending((prev) => ({ ...prev, [group.id]: opt.key }))}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: isSelected }}
                          style={({ pressed }) => [
                            styles.optionChip,
                            {
                              backgroundColor: isSelected ? theme.expressiveBlueSoft : theme.surfaceSubtle,
                              borderColor: isSelected ? theme.primary : theme.border,
                              borderRadius: radius.md,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                        >
                          <AppText variant="body" weight={isSelected ? '500' : '400'} color={isSelected ? theme.primary : theme.text}>
                            {opt.label}
                          </AppText>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <View style={[styles.optionsList, { borderColor: theme.border, borderRadius: radius.md }]}>
                    {group.options.map((opt, idx) => {
                      const isSelected = selectedKey === opt.key;
                      const isLast = idx === group.options.length - 1;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() =>
                            setPending((prev) => ({ ...prev, [group.id]: opt.key }))
                          }
                          accessibilityRole="radio"
                          accessibilityState={{ checked: isSelected }}
                          style={({ pressed }) => [
                            styles.optionRow,
                            {
                              backgroundColor: isSelected ? theme.surfaceSubtle : theme.surface,
                              borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                              borderBottomColor: theme.border,
                              opacity: pressed ? 0.8 : 1,
                            },
                          ]}
                        >
                          <AppText
                            variant="body"
                            weight={isSelected ? '600' : '400'}
                            color={isSelected ? theme.primary : theme.text}
                            style={styles.flexOne}
                          >
                            {opt.label}
                          </AppText>
                          {isSelected ? (
                            <AppIcon name="Check" size={16} color={theme.primary} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.border }]}>
        <AppButton
          label={t('workspace.common.resetFilters')}
          variant="secondary"
          size="sm"
          onPress={handleReset}
        />
        <View style={styles.rightActions}>
          <AppButton
            label={t('common.cancel')}
            variant="secondary"
            size="sm"
            onPress={onClose}
          />
          <AppButton
            label={t('workspace.common.applyFilters')}
            variant="primary"
            size="sm"
            onPress={handleApply}
          />
        </View>
      </View>
    </>
  );

  if (isDesktopWeb) {
    if (!visible) return null;
    return (
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.desktopOverlay}>
          <Pressable style={styles.backdrop} onPress={onClose} />
          <View
            style={[
              styles.desktopPanel,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                borderRadius: radius.lg,
              },
            ]}
          >
            <View style={[styles.desktopHeader, { borderBottomColor: theme.border }]}>
              <AppText variant="h3" weight="600">
                {title ?? t('workspace.common.filtersTitle')}
              </AppText>
              <AppIconButton
                icon={<AppIcon name="X" size={18} color={theme.textSecondary} />}
                onPress={onClose}
                accessibilityLabel={t('common.close')}
              />
            </View>
            <View style={styles.desktopBody}>{body}</View>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title ?? t('workspace.common.filtersTitle')}
    >
      {body}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  groups: { gap: 16, paddingBottom: 16 },
  group: { gap: 6 },
  stateBox: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  optionsList: { borderWidth: 1, overflow: 'hidden' },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  flexOne: { flex: 1 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  rightActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  desktopOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  desktopPanel: { width: '100%', maxWidth: 460, borderWidth: 1, overflow: 'hidden' },
  desktopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  desktopBody: { padding: 16 },
});
