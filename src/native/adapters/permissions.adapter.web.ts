import type {
  AppPermissionKey,
  DevicePermissionStatus,
  IDevicePermissionsAdapter,
} from './permissions.adapter';

interface WebNotificationApi {
  permission?: string;
  requestPermission?: () => Promise<string>;
}

interface WebNavigatorPermissions {
  permissions?: {
    query?: (desc: { name: string }) => Promise<{ state: string }>;
  };
}

class WebDevicePermissionsAdapter implements IDevicePermissionsAdapter {
  public async checkPermission(key: AppPermissionKey): Promise<DevicePermissionStatus> {
    const notif = (globalThis as { Notification?: WebNotificationApi }).Notification;
    if (key === 'notifications' && notif) {
      if (notif.permission === 'granted') return 'granted';
      if (notif.permission === 'denied') return 'blocked';
      return 'denied';
    }
    const nav = (globalThis as { navigator?: WebNavigatorPermissions }).navigator;
    if (nav?.permissions?.query) {
      try {
        const name = key === 'camera' ? 'camera' : key === 'microphone' ? 'microphone' : null;
        if (!name) return 'unavailable';
        const status = await nav.permissions.query({ name });
        if (status.state === 'granted') return 'granted';
        if (status.state === 'denied') return 'blocked';
        return 'denied';
      } catch {
        return 'unavailable';
      }
    }
    return 'unavailable';
  }

  public async checkAll(): Promise<Record<AppPermissionKey, DevicePermissionStatus>> {
    const [camera, microphone, notifications] = await Promise.all([
      this.checkPermission('camera'),
      this.checkPermission('microphone'),
      this.checkPermission('notifications'),
    ]);
    return { camera, microphone, notifications };
  }

  public async requestPermission(key: AppPermissionKey): Promise<DevicePermissionStatus> {
    const notif = (globalThis as { Notification?: WebNotificationApi }).Notification;
    if (key === 'notifications' && notif?.requestPermission) {
      try {
        const res = await notif.requestPermission();
        if (res === 'granted') return 'granted';
        if (res === 'denied') return 'blocked';
        return 'denied';
      } catch {
        return 'unavailable';
      }
    }
    return this.checkPermission(key);
  }

  public async openAppSettings(): Promise<void> {
    // Browsers manage site permissions via the address bar lock/site settings UI.
  }
}

export const devicePermissionsAdapter: IDevicePermissionsAdapter =
  new WebDevicePermissionsAdapter();
