#import "NativeVoice.h"
#import <AVFoundation/AVFoundation.h>

@interface NativeVoice () <AVAudioRecorderDelegate, AVAudioPlayerDelegate>
@property(nonatomic, strong) AVAudioRecorder *recorder;
@property(nonatomic, strong) AVAudioPlayer *player;
@property(nonatomic, strong) NSURL *activeRecordingURL;
@property(nonatomic, copy) NSString *activeRecordingOpId;
@property(nonatomic, copy) NSString *activePlaybackOpId;
@end

@implementation NativeVoice

RCT_EXPORT_MODULE();

- (instancetype)init {
  self = [super init];
  if (self) {
    [[NSNotificationCenter defaultCenter]
        addObserver:self
           selector:@selector(handleAudioInterruption:)
               name:AVAudioSessionInterruptionNotification
             object:[AVAudioSession sharedInstance]];
  }
  return self;
}

- (void)dealloc {
  [[NSNotificationCenter defaultCenter] removeObserver:self];
}

- (NSArray<NSString *> *)supportedEvents {
  return @[
    @"VoiceInterrupted", @"VoicePlaybackCompleted", @"VoiceMaxDurationReached"
  ];
}

- (NSString *)voiceNotesDirectory {
  NSString *dir =
      [[NSTemporaryDirectory() stringByAppendingPathComponent:@"voice_notes"]
          stringByResolvingSymlinksInPath];
  [[NSFileManager defaultManager] createDirectoryAtPath:dir
                            withIntermediateDirectories:YES
                                             attributes:nil
                                                  error:nil];
  return [dir stringByResolvingSymlinksInPath];
}

- (NSString *)sanitizeSessionId:(NSString *)sessionId {
  if (!sessionId || sessionId.length == 0) {
    return nil;
  }
  NSRegularExpression *regex =
      [NSRegularExpression regularExpressionWithPattern:@"[^a-zA-Z0-9_-]"
                                                options:0
                                                  error:nil];
  NSString *sanitized =
      [regex stringByReplacingMatchesInString:sessionId
                                      options:0
                                        range:NSMakeRange(0, sessionId.length)
                                 withTemplate:@"_"];
  return sanitized.length > 0 ? sanitized : nil;
}

- (NSString *)resolveSafePrivatePath:(NSString *)uriString {
  if (!uriString || uriString.length == 0) {
    return nil;
  }
  NSURL *url = [NSURL URLWithString:uriString];
  NSString *rawPath = url.path;
  if (!rawPath || rawPath.length == 0) {
    return nil;
  }
  NSDictionary *attrs =
      [[NSFileManager defaultManager] attributesOfItemAtPath:rawPath error:nil];
  if (attrs && [attrs[NSFileType] isEqualToString:NSFileTypeSymbolicLink]) {
    return nil;
  }
  NSString *resolved = [rawPath stringByResolvingSymlinksInPath];
  if (!resolved) {
    return nil;
  }
  NSString *baseDir = [self voiceNotesDirectory];
  NSString *basePrefix = [baseDir stringByAppendingString:@"/"];
  if (![resolved hasPrefix:basePrefix]) {
    return nil;
  }
  return resolved;
}

- (void)handleAudioInterruption:(NSNotification *)notification {
  NSNumber *typeNum = notification.userInfo[AVAudioSessionInterruptionTypeKey];
  if (typeNum &&
      typeNum.unsignedIntegerValue == AVAudioSessionInterruptionTypeBegan) {
    dispatch_async(dispatch_get_main_queue(), ^{
      NSString *opId = self.activeRecordingOpId ?: self.activePlaybackOpId;
      BOOL hadActive = (self.recorder != nil || self.player != nil);
      if (self.player) {
        [self.player stop];
        self.player = nil;
        self.activePlaybackOpId = nil;
      }
      if (self.recorder) {
        [self.recorder stop];
        [self.recorder deleteRecording];
        self.recorder = nil;
        self.activeRecordingURL = nil;
        self.activeRecordingOpId = nil;
      }
      if (hadActive) {
        NSDictionary *body =
            opId ? @{
              @"operationId" : opId,
              @"detail" : @"iOS audio session interrupted"
            }
                 : @{@"detail" : @"iOS audio session interrupted"};
        [self sendEventWithName:@"VoiceInterrupted" body:body];
      }
    });
  }
}

RCT_EXPORT_METHOD(hasMicrophoneHardware : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  BOOL available = [[AVAudioSession sharedInstance] isInputAvailable];
  resolve(@(available));
}

RCT_EXPORT_METHOD(cleanupAbandonedTempFiles : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    NSString *dir = [self voiceNotesDirectory];
    NSString *activePath =
        [self.activeRecordingURL.path stringByResolvingSymlinksInPath];
    NSArray<NSString *> *files =
        [[NSFileManager defaultManager] contentsOfDirectoryAtPath:dir
                                                            error:nil];
    NSMutableArray<NSString *> *failedFiles = [NSMutableArray array];
    NSError *lastErr = nil;
    for (NSString *fileName in files) {
      NSString *fullPath = [[dir stringByAppendingPathComponent:fileName]
          stringByResolvingSymlinksInPath];
      if (!activePath || ![fullPath isEqualToString:activePath]) {
        NSError *delErr = nil;
        if (![[NSFileManager defaultManager] removeItemAtPath:fullPath
                                                        error:&delErr]) {
          [failedFiles addObject:fileName];
          lastErr = delErr;
        }
      }
    }
    if (failedFiles.count > 0) {
      reject(@"E_CLEANUP_FAILED",
             lastErr.localizedDescription
                 ?: @"Failed to delete one or more abandoned temporary files.",
             lastErr);
      return;
    }
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(requestPermission : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  AVAudioSessionRecordPermission status =
      [[AVAudioSession sharedInstance] recordPermission];
  if (status == AVAudioSessionRecordPermissionGranted) {
    resolve(@"granted");
    return;
  }
  if (status == AVAudioSessionRecordPermissionDenied) {
    resolve(@"blocked");
    return;
  }
  [[AVAudioSession sharedInstance] requestRecordPermission:^(BOOL granted) {
    resolve(granted ? @"granted" : @"denied");
  }];
}

RCT_EXPORT_METHOD(startRecording : (NSString *)sessionId maxDurationMs : (
    NSInteger)maxDurationMs resolver : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.recorder) {
      reject(@"E_ALREADY_RECORDING",
             @"A voice recording session is already active.", nil);
      return;
    }
    NSString *safeId = [self sanitizeSessionId:sessionId];
    if (!safeId) {
      reject(@"E_INVALID_SESSION",
             @"Invalid voice recording session identifier.", nil);
      return;
    }
    if (self.player) {
      [self.player stop];
      self.player = nil;
      self.activePlaybackOpId = nil;
    }

    NSError *err = nil;
    AVAudioSession *session = [AVAudioSession sharedInstance];
    if (![session setCategory:AVAudioSessionCategoryPlayAndRecord error:&err] ||
        ![session setActive:YES error:&err]) {
      reject(@"E_AUDIO_SESSION_FAILED",
             err.localizedDescription ?: @"Unable to activate audio session",
             err);
      return;
    }

    NSString *filePath = [[self voiceNotesDirectory]
        stringByAppendingPathComponent:[NSString
                                           stringWithFormat:@"%@.m4a", safeId]];
    NSURL *url = [NSURL fileURLWithPath:filePath];
    if (![self resolveSafePrivatePath:url.absoluteString]) {
      reject(@"E_INVALID_PATH",
             @"Refusing to create recording outside private voice cache.", nil);
      return;
    }

    NSDictionary *settings = @{
      AVFormatIDKey : @(kAudioFormatMPEG4AAC),
      AVSampleRateKey : @44100.0,
      AVNumberOfChannelsKey : @1,
      AVEncoderAudioQualityKey : @(AVAudioQualityMedium)
    };
    AVAudioRecorder *rec = [[AVAudioRecorder alloc] initWithURL:url
                                                       settings:settings
                                                          error:&err];
    if (!rec || err || ![rec prepareToRecord]) {
      reject(@"E_RECORD_START_FAILED",
             err.localizedDescription ?: @"Unable to prepare AVAudioRecorder",
             err);
      return;
    }
    rec.delegate = self;
    rec.meteringEnabled = YES;
    BOOL started =
        maxDurationMs > 0
            ? [rec recordForDuration:(NSTimeInterval)maxDurationMs / 1000.0]
            : [rec record];
    if (!started) {
      [rec deleteRecording];
      reject(@"E_RECORD_START_FAILED",
             @"AVAudioRecorder failed to start recording", nil);
      return;
    }
    self.recorder = rec;
    self.activeRecordingURL = url;
    self.activeRecordingOpId = sessionId;
    resolve(@{@"uri" : url.absoluteString, @"mimeType" : @"audio/mp4"});
  });
}

RCT_EXPORT_METHOD(stopRecording : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (!self.recorder || !self.activeRecordingURL) {
      reject(@"E_NOT_RECORDING", @"No active recording session.", nil);
      return;
    }
    NSTimeInterval durationSec = self.recorder.currentTime;
    [self.recorder stop];
    NSString *path = self.activeRecordingURL.path;
    NSDictionary *attrs =
        [[NSFileManager defaultManager] attributesOfItemAtPath:path error:nil];
    unsigned long long sizeBytes = [attrs fileSize];
    NSURL *url = self.activeRecordingURL;
    self.recorder = nil;
    self.activeRecordingURL = nil;
    self.activeRecordingOpId = nil;

    if (![[NSFileManager defaultManager] fileExistsAtPath:path] ||
        sizeBytes == 0 || durationSec <= 0) {
      [[NSFileManager defaultManager] removeItemAtPath:path error:nil];
      reject(
          @"E_CORRUPT_AUDIO",
          @"Recording file was not created, is empty, or has invalid duration.",
          nil);
      return;
    }
    resolve(@{
      @"uri" : url.absoluteString,
      @"durationMs" : @((long long)(durationSec * 1000.0)),
      @"sizeBytes" : @(sizeBytes),
      @"mimeType" : @"audio/mp4"
    });
  });
}

RCT_EXPORT_METHOD(cancelRecording : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.recorder) {
      [self.recorder stop];
      BOOL deleted = [self.recorder deleteRecording];
      self.recorder = nil;
      if (!deleted && self.activeRecordingURL.path &&
          [[NSFileManager defaultManager]
              fileExistsAtPath:self.activeRecordingURL.path]) {
        self.activeRecordingURL = nil;
        self.activeRecordingOpId = nil;
        reject(@"E_DELETE_FAILED",
               @"Failed to delete cancelled recording file.", nil);
        return;
      }
    }
    self.activeRecordingURL = nil;
    self.activeRecordingOpId = nil;
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(startPlayback : (NSString *)uriString operationId : (
    NSString *)operationId resolver : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.recorder) {
      reject(@"E_RECORDING_ACTIVE",
             @"Cannot play audio while recording is active.", nil);
      return;
    }
    NSString *safePath = [self resolveSafePrivatePath:uriString];
    if (!safePath ||
        ![[NSFileManager defaultManager] fileExistsAtPath:safePath]) {
      reject(@"E_FILE_NOT_FOUND", @"Temporary voice recording file not found.",
             nil);
      return;
    }
    if (self.player) {
      [self.player stop];
      self.player = nil;
      self.activePlaybackOpId = nil;
    }
    NSError *err = nil;
    NSURL *url = [NSURL fileURLWithPath:safePath];
    AVAudioPlayer *pl = [[AVAudioPlayer alloc] initWithContentsOfURL:url
                                                               error:&err];
    if (!pl || err || ![pl prepareToPlay] || pl.duration <= 0 || ![pl play]) {
      reject(@"E_PLAYBACK_FAILED",
             err.localizedDescription ?: @"Playback failed", err);
      return;
    }
    pl.delegate = self;
    self.player = pl;
    self.activePlaybackOpId = operationId;
    resolve(@{@"durationMs" : @((long long)(pl.duration * 1000.0))});
  });
}

RCT_EXPORT_METHOD(stopPlayback : (RCTPromiseResolveBlock)
                      resolve rejecter : (RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.player) {
      [self.player stop];
      self.player = nil;
      self.activePlaybackOpId = nil;
    }
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(deleteTempFile : (NSString *)uriString resolver : (
    RCTPromiseResolveBlock)resolve rejecter : (RCTPromiseRejectBlock)reject) {
  NSString *safePath = [self resolveSafePrivatePath:uriString];
  if (!safePath) {
    reject(@"E_INVALID_PATH",
           @"Refusing to delete path outside private voice cache.", nil);
    return;
  }
  if ([[NSFileManager defaultManager] fileExistsAtPath:safePath]) {
    NSError *err = nil;
    if (![[NSFileManager defaultManager] removeItemAtPath:safePath
                                                    error:&err]) {
      reject(@"E_DELETE_FAILED",
             err.localizedDescription ?: @"Failed to delete temporary file.",
             err);
      return;
    }
  }
  resolve(@(YES));
}

- (void)audioRecorderDidFinishRecording:(AVAudioRecorder *)recorder
                           successfully:(BOOL)flag {
  if (self.recorder == recorder && self.activeRecordingOpId) {
    NSString *opId = self.activeRecordingOpId;
    if (flag) {
      [self sendEventWithName:@"VoiceMaxDurationReached"
                         body:@{@"operationId" : opId}];
    } else {
      [self sendEventWithName:@"VoiceInterrupted"
                         body:@{
                           @"operationId" : opId,
                           @"detail" : @"Recording finished unsuccessfully"
                         }];
    }
  }
}

- (void)audioPlayerDidFinishPlaying:(AVAudioPlayer *)player
                       successfully:(BOOL)flag {
  if (self.player == player) {
    NSString *opId = self.activePlaybackOpId;
    self.player = nil;
    self.activePlaybackOpId = nil;
    if (opId) {
      [self sendEventWithName:@"VoicePlaybackCompleted"
                         body:@{@"operationId" : opId}];
    }
  }
}

@end
