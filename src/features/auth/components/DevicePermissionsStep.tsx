import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useAppTheme } from '@/design-system/themes/ThemeContext';
import { AppText } from '@/design-system/primitives/AppText';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppIcon, IconName } from '@/design-system/primitives/AppIcon';
import { Badge } from '@/design-system/primitives/Badge';
import { Divider } from '@/design-system/primitives/Divider';
import {
  AppPermissionKey,
  DevicePermissionStatus,
  devicePermissionsAdapter,
} from '@/native/adapters/permissions.adapter';
import { useAppState } from '@/shared/hooks/useAppState';
import { useTranslation } from '@/i18n';

export interface DevicePermissionsStepProps {
  onContinue: () => void;
}

interface PermissionDescriptor {
  key: AppPermissionKey;
  icon: IconName;
  titleKey: 'onboarding.permNotificationsTitle' | 'onboarding.permCameraTitle' | 'onboarding.permMicTitle';
  reasonKey: 'onboarding.permNotificationsReason' | 'onboarding.permCameraReason' | 'onboarding.permMicReason';
}

const PERMISSION_ITEMS: PermissionDescriptor[] = [
  {
    key: 'notifications',
    icon: 'bell',
    titleKey: 'onboarding.permNotificationsTitle',
    reasonKey: 'onboarding.permNotificationsReason',
  },
  {
    key: 'camera',
    icon: 'camera',
    titleKey: 'onboarding.permCameraTitle',
    reasonKey: 'onboarding.permCameraReason',
  },
  {
    key: 'microphone',
    icon: 'mic',
    titleKey: 'onboarding.permMicTitle',
    reasonKey: 'onboarding.permMicReason',
  },
];

export const DevicePermissionsStep: React.FC<DevicePermissionsStepProps> = ({
  onContinue,
}) => {
  const { theme, radius } = useAppTheme();
  const { t } = useTranslation();
  const appState = useAppState();
  const [statuses, setStatuses] = useState<Record<AppPermissionKey, DevicePermissionStatus>>({
    camera: 'denied',
    microphone: 'denied',
    notifications: 'denied',
  });
  const [busyKey, setBusyKey] = useState<AppPermissionKey | null>(null);

  const refreshPermissions = useCallback(async () => {
    const latest = await devicePermissionsAdapter.checkAll();
    setStatuses(latest);
  }, []);

  useEffect(() => {
    void refreshPermissions();
  }, [refreshPermissions]);

  useEffect(() => {
    if (appState === 'active') {
      void refreshPermissions();
    }
  }, [appState, refreshPermissions]);

  const handleRequest = async (key: AppPermissionKey) => {
    setBusyKey(key);
    try {
      const next = await devicePermissionsAdapter.requestPermission(key);
      setStatuses((prev) => ({ ...prev, [key]: next }));
    } finally {
      setBusyKey(null);
    }
  };

  const renderBadge = (status: DevicePermissionStatus) => {
    switch (status) {
      case 'granted':
        return <Badge label={t('onboarding.permGranted')} tone="success" />;
      case 'blocked':
        return <Badge label={t('onboarding.permBlocked')} tone="warning" />;
      case 'unavailable':
        return <Badge label={t('common.unavailable')} tone="default" />;
      default:
        return <Badge label={t('onboarding.permNotGranted')} tone="default" />;
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          borderRadius: radius.lg,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: theme.primaryLight }]}>
          <AppIcon name="Sliders" size={24} color={theme.primary} />
        </View>
        <View style={styles.headerText}>
          <AppText variant="h2" weight="700">
            {t('onboarding.permissionsTitle')}
          </AppText>
          <AppText variant="caption" tone="secondary">
            {t('onboarding.permissionsSubtitle')}
          </AppText>
        </View>
      </View>

      <Divider />

      <View style={styles.list}>
        {PERMISSION_ITEMS.map((item) => {
          const status = statuses[item.key];
          return (
            <View
              key={item.key}
              style={[styles.permRow, { borderColor: theme.borderSubtle }]}
            >
              <View style={styles.permInfo}>
                <View style={styles.permTitleRow}>
                  <AppIcon name={item.icon} size={18} color={theme.text} />
                  <AppText variant="body" weight="600" style={styles.permTitle}>
                    {t(item.titleKey)}
                  </AppText>
                  {renderBadge(status)}
                </View>
                <AppText variant="caption" tone="secondary">
                  {t(item.reasonKey)}
                </AppText>
              </View>
              {status === 'denied' && Platform.OS !== 'ios' && (
                <AppButton
                  label={t('onboarding.allowAction')}
                  size="sm"
                  variant="secondary"
                  loading={busyKey === item.key}
                  onPress={() => void handleRequest(item.key)}
                  testID={`perm-allow-${item.key}`}
                />
              )}
              {status === 'blocked' && Platform.OS !== 'web' && (
                <AppButton
                  label={t('onboarding.openSettings')}
                  size="sm"
                  variant="secondary"
                  onPress={() => void devicePermissionsAdapter.openAppSettings()}
                  testID={`perm-settings-${item.key}`}
                />
              )}
            </View>
          );
        })}
      </View>

      <AppText variant="caption" tone="secondary">
        {t('onboarding.permissionsOptionalNote')}
      </AppText>

      <AppButton
        label={t('onboarding.continue')}
        onPress={onContinue}
        fullWidth
        testID="onboarding-permissions-continue"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 20,
    borderWidth: 1,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  list: {
    gap: 10,
  },
  permRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  permInfo: {
    gap: 4,
  },
  permTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  permTitle: {
    flex: 1,
  },
});
