#import "AppDelegate.h"
#import <React/RCTBundleURLProvider.h>

@interface AppDelegate ()
@property (nonatomic, strong, nullable) UIView *privacyShieldView;
@end

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions
{
  self.moduleName = @"SCIPLOffice";
  self.initialProps = @{};

  return [super application:application didFinishLaunchingWithOptions:launchOptions];
}

- (void)applicationWillResignActive:(UIApplication *)application
{
  if (self.window != nil && self.privacyShieldView == nil) {
    UIView *shield = [[UIView alloc] initWithFrame:self.window.bounds];
    shield.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    shield.backgroundColor = [UIColor colorWithRed:0.06 green:0.09 blue:0.16 alpha:1.0];
    shield.tag = 99041;
    [self.window addSubview:shield];
    self.privacyShieldView = shield;
  }
}

- (void)applicationDidBecomeActive:(UIApplication *)application
{
  if (self.privacyShieldView != nil) {
    [self.privacyShieldView removeFromSuperview];
    self.privacyShieldView = nil;
  }
}

- (NSURL *)sourceURLForBridge:(RCTBridge *)bridge
{
  return [self bundleURL];
}

- (NSURL *)bundleURL
{
#if DEBUG
  return [[RCTBundleURLProvider sharedSettings] jsBundleURLForBundleRoot:@"index"];
#else
  return [[NSBundle mainBundle] URLForResource:@"main" withExtension:@"jsbundle"];
#endif
}

@end
