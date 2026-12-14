import { Linking, PermissionsAndroid, Platform } from 'react-native';

export type AppPermissionKey = 'camera' | 'microphone' | 'notifications';

export type DevicePermissionStatus =
  | 'granted'
  | 'denied'
  | 'blocked'
  | 'unavailable';

export interface IDevicePermissionsAdapter {
  checkPermission(key: AppPermissionKey): Promise<DevicePermissionStatus>;
  checkAll(): Promise<Record<AppPermissionKey, DevicePermissionStatus>>;
  requestPermission(key: AppPermissionKey): Promise<DevicePermissionStatus>;
  openAppSettings(): Promise<void>;
}

function resolveAndroidPermission(key: AppPermissionKey): string | null {
  switch (key) {
    case 'camera':
      return PermissionsAndroid.PERMISSIONS.CAMERA;
    case 'microphone':
      return PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
    case 'notifications': {
      const apiLevel = typeof Platform.Version === 'number' ? Platform.Version : Number(Platform.Version);
      if (Number.isFinite(apiLevel) && apiLevel < 33) {
        return null; // Granted by default below Android 13
      }
      return (
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS ??
        'android.permission.POST_NOTIFICATIONS'
      );
    }
    default:
      return null;
  }
}

class NativeDevicePermissionsAdapter implements IDevicePermissionsAdapter {
  public async checkPermission(key: AppPermissionKey): Promise<DevicePermissionStatus> {
    if (Platform.OS !== 'android') {
      // iOS permissions are requested contextually by native modules when used
      return 'denied';
    }
    const perm = resolveAndroidPermission(key);
    if (!perm) {
      return 'granted';
    }
    try {
      const granted = await PermissionsAndroid.check(perm as never);
      return granted ? 'granted' : 'denied';
    } catch {
      return 'unavailable';
    }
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
    if (Platform.OS !== 'android') {
      return 'unavailable';
    }
    const perm = resolveAndroidPermission(key);
    if (!perm) {
      return 'granted';
    }
    try {
      const result = await PermissionsAndroid.request(perm as never);
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        return 'granted';
      }
      if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
        return 'blocked';
      }
      return 'denied';
    } catch {
      return 'unavailable';
    }
  }

  public async openAppSettings(): Promise<void> {
    await Linking.openSettings();
  }
}

export const devicePermissionsAdapter: IDevicePermissionsAdapter =
  new NativeDevicePermissionsAdapter();
