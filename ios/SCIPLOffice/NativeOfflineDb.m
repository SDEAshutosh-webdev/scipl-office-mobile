#import "NativeOfflineDb.h"
#import <sqlite3.h>

@interface NativeOfflineDb ()
@property (nonatomic, assign) sqlite3 *db;
@end

@implementation NativeOfflineDb

RCT_EXPORT_MODULE();

- (NSString *)databasePath
{
  NSArray<NSString *> *paths = NSSearchPathForDirectoriesInDomains(NSApplicationSupportDirectory, NSUserDomainMask, YES);
  NSString *dir = paths.firstObject ?: NSTemporaryDirectory();
  NSDictionary *attrs = @{NSFileProtectionKey: NSFileProtectionCompleteUntilFirstUserAuthentication};
  [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:attrs error:nil];
  NSURL *dirUrl = [NSURL fileURLWithPath:dir];
  [dirUrl setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
  return [dir stringByAppendingPathComponent:@"scipl_office_offline.db"];
}

- (BOOL)ensureOpen:(NSError **)error
{
  if (self.db != NULL) return YES;
  NSString *path = [self databasePath];
  if (sqlite3_open_v2(path.UTF8String, &_db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE, NULL) != SQLITE_OK) {
    NSString *msg = self.db ? @(sqlite3_errmsg(self.db)) : @"Failed to open SQLite database";
    if (self.db != NULL) {
      sqlite3_close(self.db);
      self.db = NULL;
    }
    if (error) {
      *error = [NSError errorWithDomain:@"NativeOfflineDb" code:1 userInfo:@{NSLocalizedDescriptionKey: msg}];
    }
    return NO;
  }
  if (sqlite3_exec(self.db, "PRAGMA foreign_keys = ON;", NULL, NULL, NULL) != SQLITE_OK) {
    if (error) {
      *error = [NSError errorWithDomain:@"NativeOfflineDb" code:2 userInfo:@{NSLocalizedDescriptionKey: @(sqlite3_errmsg(self.db))}];
    }
    return NO;
  }
  return YES;
}

- (BOOL)bindParams:(NSArray *)params toStatement:(sqlite3_stmt *)stmt error:(NSError **)error
{
  for (NSUInteger i = 0; i < params.count; i++) {
    id val = params[i];
    int idx = (int)(i + 1);
    int rc = SQLITE_OK;
    if (val == [NSNull null] || val == nil) {
      rc = sqlite3_bind_null(stmt, idx);
    } else if ([val isKindOfClass:[NSNumber class]]) {
      rc = sqlite3_bind_double(stmt, idx, [val doubleValue]);
    } else if ([val isKindOfClass:[NSString class]]) {
      rc = sqlite3_bind_text(stmt, idx, [val UTF8String], -1, SQLITE_TRANSIENT);
    } else {
      if (error) {
        *error = [NSError errorWithDomain:@"NativeOfflineDb" code:3 userInfo:@{NSLocalizedDescriptionKey: @"Unsupported SQLite bind parameter type"}];
      }
      return NO;
    }
    if (rc != SQLITE_OK) {
      if (error) {
        *error = [NSError errorWithDomain:@"NativeOfflineDb" code:rc userInfo:@{NSLocalizedDescriptionKey: @(sqlite3_errmsg(self.db))}];
      }
      return NO;
    }
  }
  return YES;
}

RCT_EXPORT_METHOD(executeSql:(NSString *)sql
                  params:(NSArray *)params
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  if (![sql isKindOfClass:[NSString class]] || sql.length == 0) {
    reject(@"E_SQLITE_INVALID", @"SQL statement must not be empty.", nil);
    return;
  }
  @synchronized(self) {
    NSError *err = nil;
    if (![self ensureOpen:&err]) {
      reject(@"E_SQLITE_OPEN", err.localizedDescription, err);
      return;
    }
    sqlite3_stmt *stmt = NULL;
    if (sqlite3_prepare_v2(self.db, sql.UTF8String, -1, &stmt, NULL) != SQLITE_OK) {
      reject(@"E_SQLITE_PREPARE", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    if (![self bindParams:params toStatement:stmt error:&err]) {
      sqlite3_finalize(stmt);
      reject(@"E_SQLITE_BIND", err.localizedDescription, err);
      return;
    }
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE && rc != SQLITE_ROW) {
      reject(@"E_SQLITE_EXEC", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    resolve(@(YES));
  }
}

RCT_EXPORT_METHOD(querySql:(NSString *)sql
                  params:(NSArray *)params
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  if (![sql isKindOfClass:[NSString class]] || sql.length == 0) {
    reject(@"E_SQLITE_INVALID", @"SQL query must not be empty.", nil);
    return;
  }
  @synchronized(self) {
    NSError *err = nil;
    if (![self ensureOpen:&err]) {
      reject(@"E_SQLITE_OPEN", err.localizedDescription, err);
      return;
    }
    sqlite3_stmt *stmt = NULL;
    if (sqlite3_prepare_v2(self.db, sql.UTF8String, -1, &stmt, NULL) != SQLITE_OK) {
      reject(@"E_SQLITE_PREPARE", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    if (![self bindParams:params toStatement:stmt error:&err]) {
      sqlite3_finalize(stmt);
      reject(@"E_SQLITE_BIND", err.localizedDescription, err);
      return;
    }
    NSMutableArray *rows = [NSMutableArray array];
    int colCount = sqlite3_column_count(stmt);
    int rc = SQLITE_OK;
    while ((rc = sqlite3_step(stmt)) == SQLITE_ROW) {
      NSMutableDictionary *row = [NSMutableDictionary dictionary];
      for (int i = 0; i < colCount; i++) {
        NSString *name = @(sqlite3_column_name(stmt, i));
        int colType = sqlite3_column_type(stmt, i);
        if (colType == SQLITE_NULL) {
          row[name] = [NSNull null];
        } else if (colType == SQLITE_INTEGER) {
          row[name] = @(sqlite3_column_int64(stmt, i));
        } else if (colType == SQLITE_FLOAT) {
          row[name] = @(sqlite3_column_double(stmt, i));
        } else {
          const unsigned char *txt = sqlite3_column_text(stmt, i);
          row[name] = txt ? @((const char *)txt) : @"";
        }
      }
      [rows addObject:row];
    }
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) {
      reject(@"E_SQLITE_QUERY", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    resolve(rows);
  }
}

RCT_EXPORT_METHOD(executeTransaction:(NSArray<NSDictionary *> *)statements
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  @synchronized(self) {
    NSError *err = nil;
    if (![self ensureOpen:&err]) {
      reject(@"E_SQLITE_OPEN", err.localizedDescription, err);
      return;
    }
    if (sqlite3_exec(self.db, "BEGIN IMMEDIATE;", NULL, NULL, NULL) != SQLITE_OK) {
      reject(@"E_SQLITE_TX", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    for (NSDictionary *item in statements) {
      NSString *sql = [item isKindOfClass:[NSDictionary class]] ? item[@"sql"] : nil;
      NSArray *params = [item isKindOfClass:[NSDictionary class]] ? item[@"params"] : nil;
      if (![sql isKindOfClass:[NSString class]] || sql.length == 0) {
        sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
        reject(@"E_SQLITE_TX", @"Transaction statement missing valid SQL.", nil);
        return;
      }
      sqlite3_stmt *stmt = NULL;
      if (sqlite3_prepare_v2(self.db, sql.UTF8String, -1, &stmt, NULL) != SQLITE_OK) {
        sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
        reject(@"E_SQLITE_TX", @(sqlite3_errmsg(self.db)), nil);
        return;
      }
      if (![self bindParams:params toStatement:stmt error:&err]) {
        sqlite3_finalize(stmt);
        sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
        reject(@"E_SQLITE_BIND", err.localizedDescription, err);
        return;
      }
      int rc = sqlite3_step(stmt);
      sqlite3_finalize(stmt);
      if (rc != SQLITE_DONE && rc != SQLITE_ROW) {
        sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
        reject(@"E_SQLITE_TX", @(sqlite3_errmsg(self.db)), nil);
        return;
      }
    }
    if (sqlite3_exec(self.db, "COMMIT;", NULL, NULL, NULL) != SQLITE_OK) {
      sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
      reject(@"E_SQLITE_TX", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    resolve(@(YES));
  }
}

- (void)dealloc
{
  if (self.db != NULL) {
    sqlite3_close(self.db);
    self.db = NULL;
  }
}

@end
