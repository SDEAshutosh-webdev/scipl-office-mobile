import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { AppIcon } from '../primitives/AppIcon';
import { Badge } from '../primitives/Badge';
import { useTranslation } from '@/i18n';

export interface AttachmentItem {
  id: string;
  name: string;
  sizeBytes?: number;
  mimeType?: string;
  scanStatus?: 'PendingScan' | 'Ready' | 'Rejected';
  downloadUrl?: string;
}

export interface AttachmentListProps {
  attachments: AttachmentItem[];
  onDownload?: (item: AttachmentItem) => void;
  onRemove?: (id: string) => void;
}

export const AttachmentList: React.FC<AttachmentListProps> = ({
  attachments,
  onDownload,
  onRemove,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  if (attachments.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <AppText variant="caption" tone="muted">
          {t('tasks.noAttachments')}
        </AppText>
      </View>
    );
  }

  const formatSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <View style={styles.container}>
      {attachments.map((file) => (
        <View
          key={file.id}
          style={[
            styles.row,
            {
              borderBottomColor: theme.border,
            },
          ]}
        >
          <View style={styles.icon}>
            <AppIcon name="Paperclip" size={16} color={theme.textMuted} />
          </View>
          <View style={styles.fileInfo}>
            {(() => {
              const canOpen =
                Boolean(onDownload) &&
                Boolean(file.downloadUrl) &&
                file.scanStatus !== 'PendingScan' &&
                file.scanStatus !== 'Rejected';
              return (
                <Pressable
                  onPress={canOpen ? () => onDownload?.(file) : undefined}
                  disabled={!canOpen}
                  accessibilityRole={canOpen ? 'button' : 'text'}
                  accessibilityState={{ disabled: !canOpen }}
                >
                  <AppText
                    variant="bodyMedium"
                    color={canOpen ? theme.primary : theme.textSecondary}
                    weight="600"
                    numberOfLines={1}
                  >
                    {file.name}
                  </AppText>
                </Pressable>
              );
            })()}
            <View style={styles.metaRow}>
              {file.sizeBytes && (
                <AppText variant="caption" tone="muted">
                  {formatSize(file.sizeBytes)}
                </AppText>
              )}
              {file.scanStatus && file.scanStatus !== 'Ready' && (
                <Badge
                  label={file.scanStatus}
                  tone={file.scanStatus === 'Rejected' ? 'danger' : 'warning'}
                  size="sm"
                />
              )}
              {(!onDownload || !file.downloadUrl) && file.scanStatus === 'Ready' && (
                <AppText variant="caption" tone="muted">
                  Preview unavailable
                </AppText>
              )}
            </View>
          </View>
          {onRemove && (
            <Pressable
              onPress={() => onRemove(file.id)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${file.name}`}
            >
              <AppText variant="label" tone="danger">
                Remove
              </AppText>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
  },
  emptyContainer: {
    paddingVertical: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  icon: {
    width: 20,
    alignItems: 'center',
  },
  fileInfo: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
});
