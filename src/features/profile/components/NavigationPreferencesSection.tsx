import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { FormSwitch } from '@/design-system/forms/FormSwitch';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon } from '@/design-system/primitives/AppIcon';
import { AppText } from '@/design-system/primitives/AppText';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useTranslation } from '@/i18n';
import { useAuthorizedNavigation } from '@/navigation/useAuthorizedNavigation';

export const NavigationPreferencesSection: React.FC = () => {
  const { theme } = useAppTheme();
  const { t, tDynamic } = useTranslation();
  const {
    autoCollapseDock,
    alwaysShowDock,
    setAutoCollapseDock,
    setAlwaysShowDock,
    movePreferredNavItem,
    resetNavigationPreferences,
  } = usePreferencesStore();

  const resolved = useAuthorizedNavigation();
  const authorisedIds = resolved.allAuthorised.map((item) => item.id);

  return (
    <View style={[styles.section, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <AppText variant="captionMedium" tone="muted" weight="500">
        {t('settings.navigationPreferences')}
      </AppText>

      {Platform.OS !== 'web' ? (
        <>
          <FormSwitch
            label={t('settings.autoCollapseDock')}
            description={t('settings.autoCollapseDockDesc')}
            value={autoCollapseDock}
            onValueChange={setAutoCollapseDock}
          />
          <FormSwitch
            label={t('settings.alwaysShowDock')}
            description={t('settings.alwaysShowDockDesc')}
            value={alwaysShowDock}
            onValueChange={setAlwaysShowDock}
          />
        </>
      ) : null}

      <AppText variant="caption" tone="secondary" style={styles.subLabel}>
        {t('settings.preferredNavOrder')}
      </AppText>

      {resolved.allAuthorised.map((item, idx) => (
        <View key={item.id} style={[styles.orderRow, { borderColor: theme.border }]}>
          <AppIcon name={item.iconName} size={16} color={theme.textSecondary} />
          <AppText variant="captionMedium" weight="500" style={styles.flexOne}>
            {tDynamic(item.labelKey)}
          </AppText>
          <View style={styles.arrowGroup}>
            <Pressable
              testID={`nav-pref-up-${item.id}`}
              onPress={() => movePreferredNavItem(item.id, 'up', authorisedIds)}
              disabled={idx === 0}
              style={[styles.arrowBtn, { opacity: idx === 0 ? 0.3 : 1 }]}
              hitSlop={6}
            >
              <AppIcon name="ChevronUp" size={16} color={theme.textSecondary} />
            </Pressable>
            <Pressable
              testID={`nav-pref-down-${item.id}`}
              onPress={() => movePreferredNavItem(item.id, 'down', authorisedIds)}
              disabled={idx === resolved.allAuthorised.length - 1}
              style={[
                styles.arrowBtn,
                { opacity: idx === resolved.allAuthorised.length - 1 ? 0.3 : 1 },
              ]}
              hitSlop={6}
            >
              <AppIcon name="ChevronDown" size={16} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>
      ))}

      <AppButton
        testID="nav-pref-reset"
        label={t('settings.resetNavPreferences')}
        variant="ghost"
        size="sm"
        onPress={resetNavigationPreferences}
        style={styles.topGap}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  subLabel: {
    marginTop: 4,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  flexOne: { flex: 1 },
  arrowGroup: { flexDirection: 'row', gap: 6 },
  arrowBtn: { padding: 4 },
  topGap: { marginTop: 4 },
});
