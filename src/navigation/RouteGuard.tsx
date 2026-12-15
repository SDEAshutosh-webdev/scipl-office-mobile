import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ScreenLayout } from '@/design-system/layouts/ScreenLayout';
import { EmptyState } from '@/design-system/components/EmptyState';
import { AppButton } from '@/design-system/primitives/AppButton';
import { AppText } from '@/design-system/primitives/AppText';
import { useSessionStore } from '@/engines/session/session.service';
import { isAuthorizedMasterAdmin, isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useTranslation } from '@/i18n';
import { canAccessRoute } from './navigationRegistry';

export interface RouteGuardProps {
  routeName: string;
  children: React.ReactNode;
  onGoHome?: () => void;
}

export const RouteGuard: React.FC<RouteGuardProps> = ({
  routeName,
  children,
  onGoHome,
}) => {
  const { t } = useTranslation();
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const organisationId = useSessionStore((s) => s.organisationId);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const profile = useSessionStore((s) => s.profile);
  const canSee = useSessionStore((s) => s.canSee);
  const canAccess = useSessionStore((s) => s.canAccess);

  void permissionGeneration;
  const isMasterAdmin = isAuthorizedMasterAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
  });
  const isSuperAdmin = isAuthorizedSuperAdmin({
    isAuthenticated,
    sessionSource,
    roleAssignments,
  });
  const permitted = canAccessRoute(routeName, {
    isAuthenticated,
    organisationId,
    sessionSource,
    isMasterAdmin,
    isSuperAdmin,
    screenPermissions: profile?.screenPermissions,
    canSee,
    canAccess,
  });

  if (!permitted) {
    return (
      <ScreenLayout>
        <View testID={`route-guard-denied-${routeName}`} style={styles.container}>
          <AppText variant="h2" weight="700">
            {t('common.restricted')}
          </AppText>
          <EmptyState
            title={t('common.restricted')}
            description={t('nav.accessDenied')}
          />
          {onGoHome ? (
            <AppButton
              testID={`route-guard-back-${routeName}`}
              label={t('nav.goHome')}
              variant="secondary"
              onPress={onGoHome}
            />
          ) : null}
        </View>
      </ScreenLayout>
    );
  }

  return <>{children}</>;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    gap: 16,
    justifyContent: 'center',
  },
});
