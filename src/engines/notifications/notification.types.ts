export type NotificationDeliveryState = 'foreground' | 'background' | 'tapped';

export interface IncomingPushNotification {
  id: string;
  workspaceId: string;
  accountId?: string;
  title: string;
  body?: string;
  deepLink?: string;
  receivedAtUtc?: string;
}

export type SafeDeepLinkTarget =
  | { route: 'Home'; params?: undefined }
  | { route: 'Notifications'; params?: undefined }
  | { route: 'TaskDetail'; params: { taskId: string } }
  | { route: 'DivisionDetail'; params: { divisionId: string } };

export interface ParsedDeepLinkResult {
  valid: boolean;
  target?: SafeDeepLinkTarget;
  reason?: string;
}

export interface IPushRegistrationProvider {
  registerDevice: (params: {
    accountId: string;
    workspaceId: string;
    platform: 'android' | 'ios';
  }) => Promise<{ deviceToken: string; registeredAtUtc: string }>;
  unregisterDevice: (deviceToken: string) => Promise<void>;
}
