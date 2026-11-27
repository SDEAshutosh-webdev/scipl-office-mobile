import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AttachmentList, AttachmentItem } from '../components/AttachmentList';

export interface FormAttachmentPickerProps {
  label?: string;
  files: AttachmentItem[];
  onAddFile: (file: AttachmentItem) => void;
  onRemoveFile: (id: string) => void;
}

export const FormAttachmentPicker: React.FC<FormAttachmentPickerProps> = ({
  label = 'Attachments',
  files,
  onAddFile,
  onRemoveFile,
}) => {
  const { theme, radius } = useAppTheme();

  const handlePickMock = () => {
    const id = `att_${Date.now()}`;
    onAddFile({
      id,
      name: `document_spec_${files.length + 1}.pdf`,
      sizeBytes: 1024 * 340,
      mimeType: 'application/pdf',
      scanStatus: 'Ready',
    });
  };

  return (
    <View style={styles.container}>
      <AppText variant="label" weight="600" style={styles.label}>
        {label}
      </AppText>
      <Pressable
        style={({ pressed }) => [
          styles.pickerBtn,
          {
            borderColor: theme.border,
            backgroundColor: theme.surface,
            borderRadius: radius.md,
            opacity: pressed ? 0.75 : 1,
          },
        ]}
        onPress={handlePickMock}
      >
        <AppText variant="label" color={theme.primary} weight="600">
          📎 Attach File or Photo
        </AppText>
      </Pressable>
      <AttachmentList attachments={files} onRemove={onRemoveFile} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 14,
  },
  label: {
    marginBottom: 6,
  },
  pickerBtn: {
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
});
