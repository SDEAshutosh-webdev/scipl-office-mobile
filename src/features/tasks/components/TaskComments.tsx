import React, { useState } from 'react';
import { View, StyleSheet, TextInput, Pressable } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { fontFamilies } from '@/design-system/tokens/typography';
import { AppText } from '@/design-system/primitives/AppText';
import { Avatar } from '@/design-system/components/Avatar';
import { TaskComment } from '@/contracts/models';
import { useTranslation } from '@/i18n';

export interface TaskCommentsProps {
  comments: TaskComment[];
  onAddComment: (content: string) => Promise<void>;
}

export const TaskComments: React.FC<TaskCommentsProps> = ({
  comments,
  onAddComment,
}) => {
  const { theme, radius } = useAppTheme();
  const { t, locale, language } = useTranslation();
  const [newText, setNewText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!newText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(newText.trim());
      setNewText('');
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (isoString: string) => {
    const d = new Date(isoString);
    return d.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.commentsList}>
        {comments.map((comment) => (
          <View
            key={comment.id}
            style={[styles.commentRow, { borderBottomColor: theme.borderSubtle }]}
          >
            <Avatar name={comment.author.name} size={34} />
            <View style={styles.commentBody}>
              <View style={styles.commentHeader}>
                <AppText variant="bodyMedium" weight="700">
                  {comment.author.name}
                </AppText>
                <AppText variant="caption" tone="muted">
                  {formatTime(comment.createdAtUtc)}
                </AppText>
              </View>
              <AppText variant="body" style={styles.commentText}>
                {comment.content}
              </AppText>
            </View>
          </View>
        ))}
        {comments.length === 0 && (
          <View style={styles.empty}>
            <AppText variant="caption" tone="muted">
              {t('tasks.noCommentsYet')}
            </AppText>
          </View>
        )}
      </View>

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: radius.md,
          },
        ]}
      >
        <TextInput
          style={[
            styles.input,
            {
              color: theme.text,
              fontFamily: language === 'mr' ? fontFamilies.marathiFallback : fontFamilies.sans,
            },
          ]}
          placeholder={t('tasks.addCommentInputPlaceholder')}
          placeholderTextColor={theme.textMuted}
          value={newText}
          onChangeText={setNewText}
          multiline
        />
        <Pressable
          style={[
            styles.sendBtn,
            {
              backgroundColor: theme.primary,
              borderRadius: radius.sm,
              opacity: newText.trim() && !submitting ? 1 : 0.4,
            },
          ]}
          onPress={handleSubmit}
          disabled={!newText.trim() || submitting}
        >
          <AppText variant="label" color="#FFFFFF" weight="700">
            {t('tasks.postComment')}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 8,
  },
  commentsList: {
    marginBottom: 16,
  },
  commentRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  commentBody: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentText: {
    lineHeight: 20,
  },
  empty: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  inputContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 8,
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    fontSize: 14,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  sendBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
