import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../themes/ThemeContext';
import { AppText } from '../primitives/AppText';
import { useTranslation } from '@/i18n';

export interface ListFooterStatusProps {
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  isFetchNextPageError?: boolean;
  onRetryNextPage?: () => void;
  itemCount: number;
}

export const ListFooterStatus: React.FC<ListFooterStatusProps> = ({
  isFetchingNextPage,
  hasNextPage,
  isFetchNextPageError = false,
  onRetryNextPage,
  itemCount,
}) => {
  const { theme } = useAppTheme();
  const { t } = useTranslation();

  if (isFetchingNextPage) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="small" color={theme.primary} />
        <AppText variant="caption" tone="muted">
          {t('workspace.common.loadingMore')}
        </AppText>
      </View>
    );
  }

  if (isFetchNextPageError && onRetryNextPage) {
    return (
      <Pressable
        onPress={onRetryNextPage}
        accessibilityRole="button"
        style={styles.container}
      >
        <AppText variant="caption" tone="danger">
          {t('workspace.common.loadMoreError')} ·{' '}
          <AppText variant="caption" tone="primary" weight="600">
            {t('workspace.common.tapToRetry')}
          </AppText>
        </AppText>
      </Pressable>
    );
  }

  if (!hasNextPage && itemCount > 0) {
    return (
      <View style={styles.container}>
        <AppText variant="caption" tone="muted">
          {t('workspace.common.endOfList')}
        </AppText>
      </View>
    );
  }

  return null;
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
});
