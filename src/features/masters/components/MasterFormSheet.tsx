import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/design-system/components/BottomSheet';
import { ConfirmationDialog } from '@/design-system/components/ConfirmationDialog';
import { FormError } from '@/design-system/forms/FormError';
import { FormFooter } from '@/design-system/forms/FormFooter';
import { useTranslation } from '@/i18n';

export interface MasterFormSheetProps {
  visible: boolean;
  title: string;
  submitLabel: string;
  isDirty: boolean;
  isSubmitting: boolean;
  submitError?: string | null;
  onSubmit: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

export const MasterFormSheet: React.FC<MasterFormSheetProps> = ({
  visible,
  title,
  submitLabel,
  isDirty,
  isSubmitting,
  submitError,
  onSubmit,
  onClose,
  children,
}) => {
  const { t } = useTranslation();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const handleRequestClose = () => {
    if (isSubmitting) {
      return;
    }
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  return (
    <>
      <BottomSheet visible={visible} onClose={handleRequestClose} title={title}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {submitError ? <FormError error={submitError} /> : null}
            <View style={styles.fields}>{children}</View>
          </ScrollView>
          <View style={styles.footer}>
            <FormFooter
              submitLabel={submitLabel}
              onSubmit={onSubmit}
              loading={isSubmitting}
              disabled={isSubmitting}
              cancelLabel={t('common.cancel')}
              onCancel={handleRequestClose}
            />
          </View>
        </KeyboardAvoidingView>
      </BottomSheet>

      <ConfirmationDialog
        visible={confirmDiscard}
        title={t('masters.common.discardChangesTitle')}
        message={t('masters.common.discardChangesMessage')}
        confirmLabel={t('masters.common.discard')}
        cancelLabel={t('common.cancel')}
        isDestructive
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        onCancel={() => setConfirmDiscard(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  keyboardView: {
    maxHeight: 540,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 12,
  },
  fields: {
    gap: 12,
  },
  footer: {
    paddingTop: 10,
  },
});
