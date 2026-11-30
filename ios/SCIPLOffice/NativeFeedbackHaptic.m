#import "NativeFeedbackHaptic.h"
#import <UIKit/UIKit.h>

@implementation NativeFeedbackHaptic

RCT_EXPORT_MODULE();

RCT_EXPORT_METHOD(trigger:(NSString *)type)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if ([type isEqualToString:@"selection"]) {
      UISelectionFeedbackGenerator *gen = [[UISelectionFeedbackGenerator alloc] init];
      [gen prepare];
      [gen selectionChanged];
    } else if ([type isEqualToString:@"impactLight"]) {
      UIImpactFeedbackGenerator *gen = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleLight];
      [gen prepare];
      [gen impactOccurred];
    } else if ([type isEqualToString:@"impactMedium"]) {
      UIImpactFeedbackGenerator *gen = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleMedium];
      [gen prepare];
      [gen impactOccurred];
    } else if ([type isEqualToString:@"notificationSuccess"]) {
      UINotificationFeedbackGenerator *gen = [[UINotificationFeedbackGenerator alloc] init];
      [gen prepare];
      [gen notificationOccurred:UINotificationFeedbackTypeSuccess];
    } else if ([type isEqualToString:@"notificationWarning"]) {
      UINotificationFeedbackGenerator *gen = [[UINotificationFeedbackGenerator alloc] init];
      [gen prepare];
      [gen notificationOccurred:UINotificationFeedbackTypeWarning];
    } else if ([type isEqualToString:@"notificationError"]) {
      UINotificationFeedbackGenerator *gen = [[UINotificationFeedbackGenerator alloc] init];
      [gen prepare];
      [gen notificationOccurred:UINotificationFeedbackTypeError];
    }
  });
}

@end
