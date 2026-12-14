import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { SupportedLanguage, useTranslation } from '@/i18n';

export interface LanguageToggleProps {
  compact?: boolean;
}

const OPTIONS: Array<{ code: SupportedLanguage; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'mr', label: 'मराठी' },
];

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ compact = false }) => {
  const { theme, radius } = useAppTheme();
  const { t, language, setLanguage } = useTranslation();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('settings.language')}
      style={[
        styles.container,
        {
          backgroundColor: theme.surfaceSubtle,
          borderColor: theme.border,
          borderRadius: radius.full,
        },
      ]}
    >
      {OPTIONS.map((opt) => {
        const active = language === opt.code;
        return (
          <Pressable
            key={opt.code}
            onPress={() => {
              void setLanguage(opt.code);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={opt.code === 'mr' ? 'Marathi' : 'English'}
            style={[
              styles.pill,
              compact && styles.pillCompact,
              {
                borderRadius: radius.full,
                backgroundColor: active ? theme.primary : 'transparent',
              },
            ]}
          >
            <AppText
              variant="captionMedium"
              weight="700"
              color={active ? '#FFFFFF' : theme.textSecondary}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    padding: 2,
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillCompact: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 36,
  },
});
