#import "NativeNotification.h"
#import <UserNotifications/UserNotifications.h>

@implementation NativeNotification

RCT_EXPORT_MODULE();

RCT_EXPORT_METHOD(getPermissionStatus:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  [[UNUserNotificationCenter currentNotificationCenter] getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *settings) {
    switch (settings.authorizationStatus) {
      case UNAuthorizationStatusAuthorized:
      case UNAuthorizationStatusProvisional:
      case UNAuthorizationStatusEphemeral:
        resolve(@"granted");
        break;
      case UNAuthorizationStatusDenied:
        resolve(@"blocked");
        break;
      case UNAuthorizationStatusNotDetermined:
      default:
        resolve(@"denied");
        break;
    }
  }];
}

RCT_EXPORT_METHOD(requestPermission:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  UNAuthorizationOptions opts = (UNAuthorizationOptionAlert | UNAuthorizationOptionBadge | UNAuthorizationOptionSound);
  [[UNUserNotificationCenter currentNotificationCenter] requestAuthorizationWithOptions:opts completionHandler:^(BOOL granted, NSError * _Nullable error) {
    if (error) {
      resolve(@"denied");
      return;
    }
    resolve(granted ? @"granted" : @"denied");
  }];
}

@end
