import { NativeModules } from 'react-native';

export type NotificationPermissionStatus = 'granted' | 'denied' | 'blocked';

interface NativeNotificationBridge {
  getPermissionStatus?: () => Promise<NotificationPermissionStatus>;
  requestPermission?: () => Promise<NotificationPermissionStatus>;
}

export class NativeNotificationAdapter {
  private getNative(): NativeNotificationBridge | null {
    const mod = (NativeModules as { NativeNotification?: NativeNotificationBridge })
      .NativeNotification;
    return mod ?? null;
  }

  public async getPermissionStatus(): Promise<NotificationPermissionStatus> {
    const native = this.getNative();
    if (!native || typeof native.getPermissionStatus !== 'function') {
      return 'denied';
    }
    try {
      return await native.getPermissionStatus();
    } catch {
      return 'denied';
    }
  }

  public async requestPermission(): Promise<NotificationPermissionStatus> {
    const native = this.getNative();
    if (!native || typeof native.requestPermission !== 'function') {
      return 'denied';
    }
    try {
      return await native.requestPermission();
    } catch {
      return 'denied';
    }
  }
}

export const notificationAdapter = new NativeNotificationAdapter();
