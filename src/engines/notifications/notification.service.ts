import { Platform } from 'react-native';
import { create } from 'zustand';
import { TaskActionCode } from '@/contracts/models';
import { apiClient } from '@/core/api/client';
import {
  notificationAdapter,
  NotificationPermissionStatus,
} from '@/native/adapters/notification.adapter';
import {
  IncomingPushNotification,
  IPushRegistrationProvider,
  NotificationDeliveryState,
  ParsedDeepLinkResult,
  SafeDeepLinkTarget,
} from './notification.types';

export interface NotificationState {
  unreadCount: number;
  permissionStatus: NotificationPermissionStatus;
  registeredDeviceToken: string | null;
  pendingDeepLink: SafeDeepLinkTarget | null;
  setUnreadCount: (count: number) => void;
  decrementUnread: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  executeAction: (id: string, actionCode: TaskActionCode) => Promise<void>;
  refreshPermissionStatus: () => Promise<NotificationPermissionStatus>;
  requestPermission: () => Promise<NotificationPermissionStatus>;
  clearPendingDeepLink: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  unreadCount: 2,
  permissionStatus: 'denied',
  registeredDeviceToken: null,
  pendingDeepLink: null,

  setUnreadCount: (count: number) => set({ unreadCount: Math.max(0, count) }),

  decrementUnread: () =>
    set((state) => ({ unreadCount: Math.max(0, state.unreadCount - 1) })),

  markAsRead: async (id: string) => {
    try {
      await apiClient.patch(`/notifications/${id}/read`);
      get().decrementUnread();
    } catch {
      // Best-effort optimistic UI
    }
  },

  markAllAsRead: async () => {
    try {
      await apiClient.post('/notifications/read-all');
      set({ unreadCount: 0 });
    } catch {
      // Best effort
    }
  },

  executeAction: async (id: string, actionCode: TaskActionCode) => {
    await apiClient.post(`/notifications/${id}/action`, { actionCode });
    get().decrementUnread();
  },

  refreshPermissionStatus: async () => {
    const status = await notificationAdapter.getPermissionStatus();
    set({ permissionStatus: status });
    return status;
  },

  requestPermission: async () => {
    const status = await notificationAdapter.requestPermission();
    set({ permissionStatus: status });
    return status;
  },

  clearPendingDeepLink: () => set({ pendingDeepLink: null }),
}));

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_SEEN_NOTIFICATIONS = 250;

class NotificationEngine {
  private seenDeliveryIds: Set<string> = new Set();
  private seenTapIds: Set<string> = new Set();
  private registrationGeneration = 0;
  private registrationProvider: IPushRegistrationProvider | null = null;

  public setRegistrationProvider(provider: IPushRegistrationProvider | null): void {
    this.registrationProvider = provider;
  }

  public parseSafeDeepLink(rawUrl?: string): ParsedDeepLinkResult {
    if (!rawUrl || typeof rawUrl !== 'string') {
      return { valid: false, reason: 'Empty deep link.' };
    }
    const trimmed = rawUrl.trim();
    if (
      trimmed.includes('..') ||
      trimmed.includes('\\') ||
      /^(javascript|data|file|http|https):/i.test(trimmed)
    ) {
      return { valid: false, reason: 'Disallowed URI scheme or traversal.' };
    }

    let normalized = trimmed;
    if (normalized.startsWith('sciploffice://')) {
      normalized = normalized.slice('sciploffice://'.length);
    } else if (normalized.startsWith('/')) {
      normalized = normalized.slice(1);
    } else {
      return { valid: false, reason: 'Unsupported deep-link scheme.' };
    }

    const pathOnly = normalized.split('?')[0].replace(/\/+$/, '');
    const parts = pathOnly.split('/').filter(Boolean);

    if (parts.length === 0 || (parts.length === 1 && parts[0] === 'home')) {
      return { valid: true, target: { route: 'Home' } };
    }
    if (parts.length === 1 && parts[0] === 'notifications') {
      return { valid: true, target: { route: 'Notifications' } };
    }
    if (parts.length === 2 && parts[0] === 'tasks' && SAFE_ID_REGEX.test(parts[1])) {
      return { valid: true, target: { route: 'TaskDetail', params: { taskId: parts[1] } } };
    }
    if (parts.length === 2 && parts[0] === 'divisions' && SAFE_ID_REGEX.test(parts[1])) {
      return { valid: true, target: { route: 'DivisionDetail', params: { divisionId: parts[1] } } };
    }
    return { valid: false, reason: `Unknown or invalid deep-link route: ${pathOnly}` };
  }

  public resolveAuthorizedNavigation(
    rawUrl: string | undefined,
    notificationWorkspaceId?: string
  ): ParsedDeepLinkResult {
    const { useSessionStore } = require('@/engines/session/session.service');
    const session = useSessionStore.getState();

    if (!session.isAuthenticated || !session.user) {
      return { valid: false, reason: 'Authentication required for deep-link navigation.' };
    }
    if (session.isLocked) {
      return { valid: false, reason: 'App must be unlocked before navigating.' };
    }
    if (notificationWorkspaceId && notificationWorkspaceId !== session.activeWorkspaceId) {
      return { valid: false, reason: 'Notification belongs to a different workspace.' };
    }

    const parsed = this.parseSafeDeepLink(rawUrl);
    if (!parsed.valid || !parsed.target) {
      return parsed;
    }

    const caps = Array.isArray(session.capabilities) ? session.capabilities : [];
    if (
      parsed.target.route === 'TaskDetail' &&
      !caps.includes('tasks.read')
    ) {
      return { valid: false, reason: 'Missing tasks.read capability.' };
    }
    if (
      parsed.target.route === 'DivisionDetail' &&
      !caps.includes('divisions.read')
    ) {
      return { valid: false, reason: 'Missing divisions.read capability.' };
    }

    return parsed;
  }

  public async registerDeviceIfAuthorized(): Promise<string | null> {
    if (!this.registrationProvider) {
      return null;
    }
    const { useSessionStore, sessionService } = require('@/engines/session/session.service');
    const session = useSessionStore.getState();
    if (!session.isAuthenticated || !session.user || session.isLocked) {
      return null;
    }
    const gen = ++this.registrationGeneration;
    const expectedAccountId = session.user.userId;
    const expectedWorkspaceId = session.activeWorkspaceId;
    const expectedSessionGen = sessionService.getSessionGeneration();
    const expectedWorkspaceGen = sessionService.getWorkspaceGeneration();

    const perm = await useNotificationStore.getState().refreshPermissionStatus();
    const afterPerm = useSessionStore.getState();
    if (
      perm !== 'granted' ||
      gen !== this.registrationGeneration ||
      !afterPerm.isAuthenticated ||
      !afterPerm.user ||
      afterPerm.isLocked ||
      afterPerm.user.userId !== expectedAccountId ||
      afterPerm.activeWorkspaceId !== expectedWorkspaceId ||
      sessionService.getSessionGeneration() !== expectedSessionGen ||
      sessionService.getWorkspaceGeneration() !== expectedWorkspaceGen
    ) {
      return null;
    }

    const res = await this.registrationProvider.registerDevice({
      accountId: expectedAccountId,
      workspaceId: expectedWorkspaceId,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    const afterReg = useSessionStore.getState();
    if (
      gen !== this.registrationGeneration ||
      !afterReg.isAuthenticated ||
      !afterReg.user ||
      afterReg.isLocked ||
      afterReg.user.userId !== expectedAccountId ||
      afterReg.activeWorkspaceId !== expectedWorkspaceId ||
      sessionService.getSessionGeneration() !== expectedSessionGen ||
      sessionService.getWorkspaceGeneration() !== expectedWorkspaceGen
    ) {
      await this.registrationProvider.unregisterDevice(res.deviceToken).catch(() => undefined);
      return null;
    }
    useNotificationStore.setState({ registeredDeviceToken: res.deviceToken });
    return res.deviceToken;
  }

  public handleIncomingNotification(
    notification: IncomingPushNotification,
    deliveryState: NotificationDeliveryState
  ): { accepted: boolean; reason?: string; navigationTarget?: SafeDeepLinkTarget } {
    const { useSessionStore } = require('@/engines/session/session.service');
    const session = useSessionStore.getState();

    if (!session.isAuthenticated || !session.user) {
      return { accepted: false, reason: 'Unauthenticated session.' };
    }
    if (notification.accountId && notification.accountId !== session.user.userId) {
      return { accepted: false, reason: 'Account mismatch.' };
    }
    if (notification.workspaceId !== session.activeWorkspaceId) {
      return { accepted: false, reason: 'Workspace mismatch.' };
    }

    const alreadyDelivered = this.seenDeliveryIds.has(notification.id);
    if (deliveryState !== 'tapped' && alreadyDelivered) {
      return { accepted: false, reason: 'Duplicate notification.' };
    }
    if (deliveryState === 'tapped' && this.seenTapIds.has(notification.id)) {
      return { accepted: false, reason: 'Duplicate notification tap.' };
    }

    if (!alreadyDelivered) {
      if (this.seenDeliveryIds.size >= MAX_SEEN_NOTIFICATIONS) {
        const oldest = this.seenDeliveryIds.values().next().value;
        if (oldest) this.seenDeliveryIds.delete(oldest);
      }
      this.seenDeliveryIds.add(notification.id);
      useNotificationStore
        .getState()
        .setUnreadCount(useNotificationStore.getState().unreadCount + 1);
    }

    if (deliveryState === 'tapped') {
      if (this.seenTapIds.size >= MAX_SEEN_NOTIFICATIONS) {
        const oldestTap = this.seenTapIds.values().next().value;
        if (oldestTap) this.seenTapIds.delete(oldestTap);
      }
      this.seenTapIds.add(notification.id);

      if (notification.deepLink) {
        const nav = this.resolveAuthorizedNavigation(notification.deepLink, notification.workspaceId);
        if (nav.valid && nav.target) {
          useNotificationStore.setState({ pendingDeepLink: nav.target });
          return { accepted: true, navigationTarget: nav.target };
        }
        return { accepted: true, reason: nav.reason };
      }
    }

    return { accepted: true };
  }

  public resetForSessionChange(): void {
    this.registrationGeneration++;
    this.seenDeliveryIds.clear();
    this.seenTapIds.clear();
    const token = useNotificationStore.getState().registeredDeviceToken;
    useNotificationStore.setState({
      unreadCount: 0,
      registeredDeviceToken: null,
      pendingDeepLink: null,
    });
    if (token && this.registrationProvider) {
      void this.registrationProvider.unregisterDevice(token).catch(() => undefined);
    }
  }
}

export const notificationEngine = new NotificationEngine();
