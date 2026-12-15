import { useEffect, useMemo } from 'react';
import { isAuthorizedMasterAdmin, isAuthorizedSuperAdmin } from '@/contracts/backendAuth';
import { useNotificationStore } from '@/engines/notifications/notification.service';
import { usePreferencesStore } from '@/engines/preferences/preferences.service';
import { useSessionStore } from '@/engines/session/session.service';
import {
  DockDestinationId,
  ResolvedDockNavigation,
  resolveDockNavigation,
} from './navigationRegistry';

/**
 * Shared reactive hook for resolved backend-driven navigation.
 * Synchronizes automatically on login, session restoration, Auth/me refresh,
 * company switch, account switch, and permission revocation.
 */
export function useAuthorizedNavigation(
  activeRouteName?: DockDestinationId,
  onSafeRedirect?: (fallbackRoute: DockDestinationId) => void
): ResolvedDockNavigation {
  const isAuthenticated = useSessionStore((s) => s.isAuthenticated);
  const isRestoring = useSessionStore((s) => s.isRestoring);
  const accountId = useSessionStore((s) => s.accountId);
  const organisationId = useSessionStore((s) => s.organisationId);
  const sessionSource = useSessionStore((s) => s.sessionSource);
  const roleAssignments = useSessionStore((s) => s.roleAssignments);
  const profile = useSessionStore((s) => s.profile);
  const canSee = useSessionStore((s) => s.canSee);
  const canAccess = useSessionStore((s) => s.canAccess);
  const permissionGeneration = useSessionStore((s) => s.permissionGeneration);
  const unreadCount = useNotificationStore((s) => s.unreadCount);

  const preferredNavOrder = usePreferencesStore((s) => s.preferredNavOrder);
  const syncScope = usePreferencesStore((s) => s.syncScope);

  useEffect(() => {
    syncScope(isAuthenticated ? accountId : null, isAuthenticated ? organisationId : null);
  }, [accountId, isAuthenticated, organisationId, syncScope]);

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

  const resolved = useMemo(
    () =>
      resolveDockNavigation(
        {
          isAuthenticated,
          isRestoring,
          organisationId,
          sessionSource,
          isMasterAdmin,
          isSuperAdmin,
          screenPermissions: profile?.screenPermissions,
          canSee,
          canAccess,
        },
        unreadCount,
        { preferredNavOrder }
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      isAuthenticated,
      isRestoring,
      organisationId,
      sessionSource,
      isMasterAdmin,
      isSuperAdmin,
      profile,
      canSee,
      canAccess,
      permissionGeneration,
      unreadCount,
      preferredNavOrder,
    ]
  );

  // Safe fallback if the currently active tab's permissions are revoked mid-session
  useEffect(() => {
    if (!isAuthenticated || isRestoring || !activeRouteName || !resolved.safeFallbackRoute) {
      return;
    }
    const stillAuthorised = resolved.allAuthorised.some((item) => item.id === activeRouteName);
    if (!stillAuthorised && resolved.safeFallbackRoute !== activeRouteName) {
      onSafeRedirect?.(resolved.safeFallbackRoute);
    }
  }, [activeRouteName, isAuthenticated, isRestoring, onSafeRedirect, resolved]);

  return resolved;
}
