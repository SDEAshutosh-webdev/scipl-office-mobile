import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AttachmentList, AttachmentItem } from '../components/AttachmentList';

export interface FormAttachmentPickerProps {
  label?: string;
  files: AttachmentItem[];
  onAddFile: (file: AttachmentItem) => void;
  onRemoveFile: (id: string) => void;
  onPickDocument?: () => Promise<AttachmentItem | null>;
  onCapturePhoto?: () => Promise<AttachmentItem | null>;
}

export const FormAttachmentPicker: React.FC<FormAttachmentPickerProps> = ({
  label = 'Attachments',
  files,
  onAddFile,
  onRemoveFile,
  onPickDocument,
  onCapturePhoto,
}) => {
  const { theme, radius } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPicker = async (picker?: () => Promise<AttachmentItem | null>) => {
    if (!picker || busy) return;
    setBusy(true);
    setError(null);
    try {
      const picked = await picker();
      if (picked) {
        onAddFile(picked);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to attach file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <AppText variant="label" weight="600" style={styles.label}>
        {label}
      </AppText>
      <View style={styles.actionRow}>
        <Pressable
          style={({ pressed }) => [
            styles.pickerBtn,
            {
              borderColor: theme.border,
              backgroundColor: theme.surface,
              borderRadius: radius.md,
              opacity: pressed || busy || !onPickDocument ? 0.6 : 1,
            },
          ]}
          disabled={busy || !onPickDocument}
          onPress={() => {
            void runPicker(onPickDocument);
          }}
        >
          <AppText variant="label" color={theme.primary} weight="600">
            Attach File
          </AppText>
        </Pressable>
        {onCapturePhoto ? (
          <Pressable
            style={({ pressed }) => [
              styles.pickerBtn,
              {
                borderColor: theme.border,
                backgroundColor: theme.surface,
                borderRadius: radius.md,
                opacity: pressed || busy ? 0.6 : 1,
              },
            ]}
            disabled={busy}
            onPress={() => {
              void runPicker(onCapturePhoto);
            }}
          >
            <AppText variant="label" color={theme.primary} weight="600">
              Take Photo
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={theme.danger} style={styles.errorText}>
          {error}
        </AppText>
      ) : null}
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
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pickerBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: 4,
  },
});
