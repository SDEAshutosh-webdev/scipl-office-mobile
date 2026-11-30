#import "NativeAttachment.h"
#import <AVFoundation/AVFoundation.h>
#import <CommonCrypto/CommonDigest.h>
#import <UIKit/UIKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static const unsigned long long kMaxAttachmentBytes = 25ULL * 1024ULL * 1024ULL;

@interface NativeAttachment () <UIDocumentPickerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate>
@property (nonatomic, copy) RCTPromiseResolveBlock pendingResolve;
@property (nonatomic, copy) RCTPromiseRejectBlock pendingReject;
@property (nonatomic, copy) NSString *pendingSessionId;
@property (nonatomic, copy) NSString *pendingOwnerScope;
@end

@implementation NativeAttachment

RCT_EXPORT_MODULE();

- (NSString *)attachmentsRootDirectory
{
  NSArray<NSString *> *paths = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES);
  NSString *base = paths.firstObject ?: NSTemporaryDirectory();
  NSString *dir = [[base stringByAppendingPathComponent:@"attachments"] stringByResolvingSymlinksInPath];
  [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  return [dir stringByResolvingSymlinksInPath];
}

- (NSString *)attachmentsCacheDirectory
{
  NSString *dir = [[NSTemporaryDirectory() stringByAppendingPathComponent:@"attachments"] stringByResolvingSymlinksInPath];
  [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  return [dir stringByResolvingSymlinksInPath];
}

- (NSString *)resolveSafePrivatePath:(NSString *)uriString
{
  if (!uriString || uriString.length == 0) {
    return nil;
  }
  NSURL *url = [NSURL URLWithString:uriString];
  NSString *rawPath = url.path;
  if (!rawPath || rawPath.length == 0) {
    return nil;
  }
  NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:rawPath error:nil];
  if (attrs && [attrs[NSFileType] isEqualToString:NSFileTypeSymbolicLink]) {
    return nil;
  }
  NSString *resolved = [rawPath stringByResolvingSymlinksInPath];
  if (!resolved) {
    return nil;
  }
  NSString *rootPrefix = [[self attachmentsRootDirectory] stringByAppendingString:@"/"];
  NSString *cachePrefix = [[self attachmentsCacheDirectory] stringByAppendingString:@"/"];
  if ([resolved hasPrefix:rootPrefix] || [resolved hasPrefix:cachePrefix]) {
    return resolved;
  }
  return nil;
}

- (NSString *)sanitizeToken:(NSString *)raw fallback:(NSString *)fallback
{
  if (!raw || raw.length == 0) return fallback;
  NSRegularExpression *regex = [NSRegularExpression regularExpressionWithPattern:@"[^a-zA-Z0-9._-]" options:0 error:nil];
  NSString *clean = [regex stringByReplacingMatchesInString:raw options:0 range:NSMakeRange(0, raw.length) withTemplate:@"_"];
  return clean.length > 0 ? clean : fallback;
}

- (NSString *)sha256ForFileAtPath:(NSString *)path
{
  NSData *data = [NSData dataWithContentsOfFile:path options:NSDataReadingMappedIfSafe error:nil];
  if (!data) return @"";
  uint8_t digest[CC_SHA256_DIGEST_LENGTH];
  CC_SHA256(data.bytes, (CC_LONG)data.length, digest);
  NSMutableString *hex = [NSMutableString stringWithCapacity:CC_SHA256_DIGEST_LENGTH * 2];
  for (int i = 0; i < CC_SHA256_DIGEST_LENGTH; i++) {
    [hex appendFormat:@"%02x", digest[i]];
  }
  return hex;
}

RCT_EXPORT_METHOD(isCameraAvailable:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    resolve(@([UIImagePickerController isSourceTypeAvailable:UIImagePickerControllerSourceTypeCamera]));
  });
}

RCT_EXPORT_METHOD(requestCameraPermission:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  AVAuthorizationStatus status = [AVCaptureDevice authorizationStatusForMediaType:AVMediaTypeVideo];
  if (status == AVAuthorizationStatusAuthorized) {
    resolve(@"granted");
    return;
  }
  if (status == AVAuthorizationStatusDenied || status == AVAuthorizationStatusRestricted) {
    resolve(@"blocked");
    return;
  }
  [AVCaptureDevice requestAccessForMediaType:AVMediaTypeVideo completionHandler:^(BOOL granted) {
    resolve(granted ? @"granted" : @"denied");
  }];
}

RCT_EXPORT_METHOD(pickDocument:(NSString *)sessionId
                  ownerScope:(NSString *)ownerScope
                  allowedMimeTypes:(NSArray<NSString *> *)allowedMimeTypes
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.pendingResolve) {
      reject(@"E_PICKER_BUSY", @"An attachment picker operation is already active.", nil);
      return;
    }
    UIViewController *root = UIApplication.sharedApplication.keyWindow.rootViewController;
    if (!root) {
      reject(@"E_NO_ACTIVITY", @"Root view controller is unavailable.", nil);
      return;
    }
    self.pendingResolve = resolve;
    self.pendingReject = reject;
    self.pendingSessionId = sessionId;
    self.pendingOwnerScope = ownerScope;

    NSArray<UTType *> *types = @[UTTypeItem];
    UIDocumentPickerViewController *picker = [[UIDocumentPickerViewController alloc] initForOpeningContentTypes:types asCopy:YES];
    picker.delegate = self;
    picker.allowsMultipleSelection = NO;
    [root presentViewController:picker animated:YES completion:nil];
  });
}

RCT_EXPORT_METHOD(capturePhoto:(NSString *)sessionId
                  ownerScope:(NSString *)ownerScope
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  dispatch_async(dispatch_get_main_queue(), ^{
    if (![UIImagePickerController isSourceTypeAvailable:UIImagePickerControllerSourceTypeCamera]) {
      reject(@"E_CAMERA_UNAVAILABLE", @"Device camera hardware is unavailable.", nil);
      return;
    }
    if (self.pendingResolve) {
      reject(@"E_PICKER_BUSY", @"An attachment operation is already active.", nil);
      return;
    }
    UIViewController *root = UIApplication.sharedApplication.keyWindow.rootViewController;
    if (!root) {
      reject(@"E_NO_ACTIVITY", @"Root view controller is unavailable.", nil);
      return;
    }
    self.pendingResolve = resolve;
    self.pendingReject = reject;
    self.pendingSessionId = sessionId;
    self.pendingOwnerScope = ownerScope;

    UIImagePickerController *picker = [[UIImagePickerController alloc] init];
    picker.sourceType = UIImagePickerControllerSourceTypeCamera;
    picker.delegate = self;
    [root presentViewController:picker animated:YES completion:nil];
  });
}

- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller
{
  RCTPromiseResolveBlock resolve = self.pendingResolve;
  self.pendingResolve = nil;
  self.pendingReject = nil;
  if (resolve) resolve(@{@"cancelled": @(YES)});
}

- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls
{
  RCTPromiseResolveBlock resolve = self.pendingResolve;
  RCTPromiseRejectBlock reject = self.pendingReject;
  NSString *sessionId = self.pendingSessionId;
  NSString *ownerScope = self.pendingOwnerScope;
  self.pendingResolve = nil;
  self.pendingReject = nil;
  if (!resolve || !reject) return;

  NSURL *srcURL = urls.firstObject;
  if (!srcURL) {
    resolve(@{@"cancelled": @(YES)});
    return;
  }
  NSString *safeScope = [self sanitizeToken:ownerScope fallback:@"default"];
  NSString *safeId = [self sanitizeToken:sessionId fallback:@"att"];
  NSString *ownerDir = [[self attachmentsRootDirectory] stringByAppendingPathComponent:safeScope];
  [[NSFileManager defaultManager] createDirectoryAtPath:ownerDir withIntermediateDirectories:YES attributes:nil error:nil];

  NSString *fileName = [self sanitizeToken:srcURL.lastPathComponent fallback:@"attachment"];
  NSString *destPath = [ownerDir stringByAppendingPathComponent:[NSString stringWithFormat:@"%@_%@", safeId, fileName]];
  NSURL *destURL = [NSURL fileURLWithPath:destPath];
  NSError *copyErr = nil;
  [[NSFileManager defaultManager] removeItemAtURL:destURL error:nil];
  if (![[NSFileManager defaultManager] copyItemAtURL:srcURL toURL:destURL error:&copyErr]) {
    reject(@"E_PICK_FAILED", copyErr.localizedDescription ?: @"Failed to copy document.", copyErr);
    return;
  }
  NSDictionary *attrs = [[NSFileManager defaultManager] attributesOfItemAtPath:destPath error:nil];
  unsigned long long sizeBytes = [attrs[NSFileSize] unsignedLongLongValue];
  if (sizeBytes == 0 || sizeBytes > kMaxAttachmentBytes) {
    [[NSFileManager defaultManager] removeItemAtPath:destPath error:nil];
    reject(sizeBytes == 0 ? @"E_EMPTY_FILE" : @"E_FILE_TOO_LARGE", @"Invalid attachment file size.", nil);
    return;
  }
  resolve(@{
    @"cancelled": @(NO),
    @"uri": destURL.absoluteString,
    @"name": fileName,
    @"mimeType": @"application/octet-stream",
    @"sizeBytes": @(sizeBytes),
    @"sha256": [self sha256ForFileAtPath:destPath]
  });
}

- (void)imagePickerControllerDidCancel:(UIImagePickerController *)picker
{
  [picker dismissViewControllerAnimated:YES completion:nil];
  RCTPromiseResolveBlock resolve = self.pendingResolve;
  self.pendingResolve = nil;
  self.pendingReject = nil;
  if (resolve) resolve(@{@"cancelled": @(YES)});
}

- (void)imagePickerController:(UIImagePickerController *)picker didFinishPickingMediaWithInfo:(NSDictionary<UIImagePickerControllerInfoKey, id> *)info
{
  [picker dismissViewControllerAnimated:YES completion:nil];
  RCTPromiseResolveBlock resolve = self.pendingResolve;
  RCTPromiseRejectBlock reject = self.pendingReject;
  NSString *sessionId = self.pendingSessionId;
  NSString *ownerScope = self.pendingOwnerScope;
  self.pendingResolve = nil;
  self.pendingReject = nil;
  if (!resolve || !reject) return;

  UIImage *img = info[UIImagePickerControllerOriginalImage];
  NSData *jpegData = img ? UIImageJPEGRepresentation(img, 0.9) : nil;
  if (!jpegData || jpegData.length == 0 || jpegData.length > kMaxAttachmentBytes) {
    reject(@"E_CAPTURE_FAILED", @"Captured photo is invalid or exceeds 25 MB.", nil);
    return;
  }
  NSString *safeScope = [self sanitizeToken:ownerScope fallback:@"default"];
  NSString *safeId = [self sanitizeToken:sessionId fallback:@"cam"];
  NSString *ownerDir = [[self attachmentsRootDirectory] stringByAppendingPathComponent:safeScope];
  [[NSFileManager defaultManager] createDirectoryAtPath:ownerDir withIntermediateDirectories:YES attributes:nil error:nil];
  NSString *fileName = [NSString stringWithFormat:@"photo_%@.jpg", safeId];
  NSString *destPath = [ownerDir stringByAppendingPathComponent:fileName];
  if (![jpegData writeToFile:destPath atomically:YES]) {
    reject(@"E_CAPTURE_FAILED", @"Failed to write captured photo.", nil);
    return;
  }
  resolve(@{
    @"cancelled": @(NO),
    @"uri": [NSURL fileURLWithPath:destPath].absoluteString,
    @"name": fileName,
    @"mimeType": @"image/jpeg",
    @"sizeBytes": @(jpegData.length),
    @"sha256": [self sha256ForFileAtPath:destPath]
  });
}

RCT_EXPORT_METHOD(deletePrivateFile:(NSString *)uriString
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSString *safePath = [self resolveSafePrivatePath:uriString];
  if (!safePath) {
    reject(@"E_INVALID_PATH", @"Refusing to delete file outside private attachment storage.", nil);
    return;
  }
  if ([[NSFileManager defaultManager] fileExistsAtPath:safePath]) {
    NSError *err = nil;
    if (![[NSFileManager defaultManager] removeItemAtPath:safePath error:&err]) {
      reject(@"E_DELETE_FAILED", err.localizedDescription ?: @"Failed to delete private attachment.", err);
      return;
    }
  }
  resolve(@(YES));
}

RCT_EXPORT_METHOD(cleanupAbandonedFiles:(NSArray<NSString *> *)protectedUris
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSMutableSet<NSString *> *protectedSet = [NSMutableSet set];
  for (NSString *uri in protectedUris) {
    NSString *resolved = [self resolveSafePrivatePath:uri];
    if (resolved) [protectedSet addObject:resolved];
  }
  NSMutableArray<NSString *> *failed = [NSMutableArray array];
  NSArray<NSString *> *dirs = @[[self attachmentsCacheDirectory], [self attachmentsRootDirectory]];
  for (NSString *dir in dirs) {
    NSDirectoryEnumerator *enumerator = [[NSFileManager defaultManager] enumeratorAtPath:dir];
    NSString *rel;
    while ((rel = [enumerator nextObject])) {
      NSString *full = [[dir stringByAppendingPathComponent:rel] stringByResolvingSymlinksInPath];
      BOOL isDir = NO;
      if ([[NSFileManager defaultManager] fileExistsAtPath:full isDirectory:&isDir] && !isDir && ![protectedSet containsObject:full]) {
        if (![[NSFileManager defaultManager] removeItemAtPath:full error:nil]) {
          [failed addObject:rel];
        }
      }
    }
  }
  if (failed.count > 0) {
    reject(@"E_CLEANUP_FAILED", @"Failed to delete one or more abandoned attachment files.", nil);
    return;
  }
  resolve(@(YES));
}

@end
