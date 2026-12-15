import React, { useEffect } from 'react';
import { View, StyleSheet, Modal, Pressable } from 'react-native';
import { useDockVisibilityStore } from '@/navigation/dockVisibility';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIconButton } from '../primitives/AppIconButton';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  visible,
  onClose,
  title,
  children,
}) => {
  const { theme, radius, spacing } = useAppTheme();
  const incrementOverlay = useDockVisibilityStore((s) => s.incrementOverlay);
  const decrementOverlay = useDockVisibilityStore((s) => s.decrementOverlay);

  useEffect(() => {
    if (!visible) return;
    incrementOverlay();
    return () => {
      decrementOverlay();
    };
  }, [decrementOverlay, incrementOverlay, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surface,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              borderColor: theme.border,
            },
          ]}
        >
          <View style={styles.handleContainer}>
            <View style={[styles.handle, { backgroundColor: theme.border }]} />
          </View>
          {title && (
            <View style={[styles.header, { paddingHorizontal: spacing.lg, borderBottomColor: theme.border }]}>
              <AppText variant="h3" weight="700">
                {title}
              </AppText>
              <AppIconButton icon="X" size={20} onPress={onClose} accessibilityLabel="Close sheet" />
            </View>
          )}
          <View style={[styles.content, { padding: spacing.lg }]}>{children}</View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    maxHeight: '85%',
    borderTopWidth: 1,
  },
  handleContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  content: {
    paddingBottom: 32,
  },
});
