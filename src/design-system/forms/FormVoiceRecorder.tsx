import React, { useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppButton } from '../primitives/AppButton';
import { AppIcon } from '../primitives/AppIcon';

export interface FormVoiceRecorderProps {
  label?: string;
  onRecordingComplete: (audioUri: string, durationSeconds: number) => void;
  recordedUri?: string;
  recordedDuration?: number;
  onClear?: () => void;
}

export const FormVoiceRecorder: React.FC<FormVoiceRecorderProps> = ({
  label = 'Voice Note (Optional)',
  onRecordingComplete,
  recordedUri,
  recordedDuration,
  onClear,
}) => {
  const { theme, radius } = useAppTheme();
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const startRecord = () => {
    setIsRecording(true);
    setSeconds(0);
    // Simulates native audio recording adapter counter
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    (startRecord as any)._timer = timer;
  };

  const stopRecord = () => {
    setIsRecording(false);
    clearInterval((startRecord as any)._timer);
    const finalSecs = Math.max(1, seconds);
    onRecordingComplete(`file:///recordings/note_${Date.now()}.m4a`, finalSecs);
  };

  return (
    <View style={styles.container}>
      <AppText variant="label" weight="600" style={styles.label}>
        {label}
      </AppText>
      {recordedUri ? (
        <View
          style={[
            styles.recordedCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="Mic" size={16} color={theme.primary} />
            <AppText variant="bodyMedium">Voice note recorded</AppText>
          </View>
          <AppText variant="caption" tone="muted">
            {recordedDuration ? `${recordedDuration}s` : ''}
          </AppText>
          {onClear && (
            <Pressable onPress={onClear} hitSlop={6} style={styles.deleteBtn}>
              <AppText variant="caption" tone="danger">
                Delete
              </AppText>
            </Pressable>
          )}
        </View>
      ) : isRecording ? (
        <View
          style={[
            styles.recordingCard,
            {
              backgroundColor: theme.dangerLight,
              borderColor: theme.danger,
              borderRadius: radius.md,
            },
          ]}
        >
          <View style={styles.redDot} />
          <AppText variant="bodyMedium" color={theme.danger} weight="600">
            Recording voice note... {seconds}s
          </AppText>
          <AppButton
            label="Stop & Attach"
            size="sm"
            variant="danger"
            onPress={stopRecord}
          />
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [
            styles.recordButton,
            {
              borderColor: theme.border,
              backgroundColor: theme.surface,
              borderRadius: radius.md,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
          onPress={startRecord}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="Mic" size={16} color={theme.primary} />
            <AppText variant="label" color={theme.primary} weight="600">
              Record voice note
            </AppText>
          </View>
        </Pressable>
      )}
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
  recordedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  recordingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    gap: 10,
    justifyContent: 'space-between',
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#A74432',
  },
  recordButton: {
    borderWidth: 1,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  deleteBtn: {
    marginLeft: 'auto',
  },
});
