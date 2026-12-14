#import "NativeFeedbackAudio.h"
#import <AVFoundation/AVFoundation.h>

@interface NativeFeedbackAudio ()
@property (nonatomic, strong) AVAudioPlayer *activePlayer;
@property (nonatomic, assign) NSUInteger playbackGeneration;
@end

@implementation NativeFeedbackAudio

RCT_EXPORT_MODULE();

- (instancetype)init
{
  self = [super init];
  if (self) {
    [[NSNotificationCenter defaultCenter] addObserver:self
                                             selector:@selector(handleAudioInterruption:)
                                                 name:AVAudioSessionInterruptionNotification
                                               object:nil];
  }
  return self;
}

- (void)dealloc
{
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}

- (void)handleAudioInterruption:(NSNotification *)notification
{
  NSNumber *typeValue = notification.userInfo[AVAudioSessionInterruptionTypeKey];
  if (typeValue && typeValue.unsignedIntegerValue == AVAudioSessionInterruptionTypeBegan) {
    @synchronized (self) {
      self.playbackGeneration += 1;
    }
    dispatch_async(dispatch_get_main_queue(), ^{
      if (self.activePlayer && self.activePlayer.isPlaying) {
        [self.activePlayer stop];
      }
      self.activePlayer = nil;
    });
  }
}

RCT_EXPORT_METHOD(playSound:(NSString *)soundName
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSUInteger requestGen;
  @synchronized (self) {
    self.playbackGeneration += 1;
    requestGen = self.playbackGeneration;
  }

  dispatch_async(dispatch_get_main_queue(), ^{
    @try {
      @synchronized (self) {
        if (requestGen != self.playbackGeneration) {
          resolve(@"cancelled");
          return;
        }
      }

      NSError *sessionError = nil;
      // Ambient category respects iOS hardware mute switch and mixes with background audio
      [[AVAudioSession sharedInstance] setCategory:AVAudioSessionCategoryAmbient error:&sessionError];
      [[AVAudioSession sharedInstance] setActive:YES error:&sessionError];

      NSString *resourceName = [NSString stringWithFormat:@"sound_%@", soundName];
      NSURL *soundURL = [[NSBundle mainBundle] URLForResource:resourceName withExtension:@"wav"];
      if (!soundURL) {
        reject(@"E_ASSET_MISSING", [NSString stringWithFormat:@"Missing bundled sound asset: %@", resourceName], nil);
        return;
      }

      if (self.activePlayer && self.activePlayer.isPlaying) {
        [self.activePlayer stop];
      }

      NSError *playerError = nil;
      AVAudioPlayer *player = [[AVAudioPlayer alloc] initWithContentsOfURL:soundURL error:&playerError];
      if (!player || playerError) {
        reject(@"E_PLAYBACK_FAILED", playerError.localizedDescription ?: @"Unable to initialize AVAudioPlayer", playerError);
        return;
      }

      self.activePlayer = player;
      [player prepareToPlay];
      if (![player play]) {
        reject(@"E_PLAYBACK_FAILED", @"AVAudioPlayer failed to start playback", nil);
        return;
      }
      resolve(@"played");
    } @catch (NSException *exception) {
      reject(@"E_PLAYBACK_FAILED", exception.reason ?: @"Native audio playback error", nil);
    }
  });
}

RCT_EXPORT_METHOD(stopAll:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  @synchronized (self) {
    self.playbackGeneration += 1;
  }
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.activePlayer && self.activePlayer.isPlaying) {
      [self.activePlayer stop];
    }
    self.activePlayer = nil;
    resolve(@(YES));
  });
}

@end
