import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppButton } from '../primitives/AppButton';

export interface FormFooterProps {
  submitLabel: string;
  onSubmit: () => void;
  loading?: boolean;
  disabled?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
}

export const FormFooter: React.FC<FormFooterProps> = ({
  submitLabel,
  onSubmit,
  loading = false,
  disabled = false,
  cancelLabel,
  onCancel,
}) => {
  return (
    <View style={styles.container}>
      {cancelLabel && onCancel && (
        <AppButton
          label={cancelLabel}
          variant="secondary"
          onPress={onCancel}
          disabled={loading}
          style={styles.cancelBtn}
        />
      )}
      <AppButton
        label={submitLabel}
        variant="primary"
        onPress={onSubmit}
        loading={loading}
        disabled={disabled}
        fullWidth={!cancelLabel}
        style={cancelLabel ? styles.submitBtn : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
  },
  submitBtn: {
    flex: 2,
  },
});
