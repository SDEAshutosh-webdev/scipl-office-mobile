import React from 'react';
import { View, StyleSheet } from 'react-native';
import { AppText } from '../primitives/AppText';
import { AppButton } from '../primitives/AppButton';
import { AppIcon } from '../primitives/AppIcon';
import { useAppTheme } from '../themes/ThemeContext';

export interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon = 'FileText',
}) => {
  const { theme } = useAppTheme();
  const isIconName = /^[a-zA-Z0-9_-]+$/.test(icon);

  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        {isIconName ? (
          <AppIcon name={icon} size={32} color={theme.textMuted} />
        ) : (
          <AppText variant="h2">{icon}</AppText>
        )}
      </View>
      <AppText variant="h3" weight="700" align="center">
        {title}
      </AppText>
      {description && (
        <AppText
          variant="body"
          tone="secondary"
          align="center"
          style={styles.desc}
        >
          {description}
        </AppText>
      )}
      {actionLabel && onAction && (
        <AppButton
          label={actionLabel}
          onPress={onAction}
          variant="secondary"
          size="sm"
          style={styles.btn}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 36,
    marginBottom: 12,
  },
  desc: {
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 18,
  },
  btn: {
    marginTop: 8,
  },
});
