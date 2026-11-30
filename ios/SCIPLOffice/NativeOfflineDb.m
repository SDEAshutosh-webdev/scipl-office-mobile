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
  [[NSFileManager defaultManager] createDirectoryAtPath:dir withIntermediateDirectories:YES attributes:nil error:nil];
  return [dir stringByAppendingPathComponent:@"scipl_office_offline.db"];
}

- (BOOL)ensureOpen:(NSError **)error
{
  if (self.db != NULL) return YES;
  NSString *path = [self databasePath];
  if (sqlite3_open(path.UTF8String, &_db) != SQLITE_OK) {
    if (error) {
      *error = [NSError errorWithDomain:@"NativeOfflineDb" code:1 userInfo:@{NSLocalizedDescriptionKey: @"Failed to open SQLite database"}];
    }
    return NO;
  }
  sqlite3_exec(self.db, "PRAGMA foreign_keys = ON;", NULL, NULL, NULL);
  return YES;
}

- (BOOL)bindParams:(NSArray *)params toStatement:(sqlite3_stmt *)stmt
{
  for (NSUInteger i = 0; i < params.count; i++) {
    id val = params[i];
    int idx = (int)(i + 1);
    if (val == [NSNull null] || val == nil) {
      sqlite3_bind_null(stmt, idx);
    } else if ([val isKindOfClass:[NSNumber class]]) {
      sqlite3_bind_double(stmt, idx, [val doubleValue]);
    } else if ([val isKindOfClass:[NSString class]]) {
      sqlite3_bind_text(stmt, idx, [val UTF8String], -1, SQLITE_TRANSIENT);
    } else {
      sqlite3_bind_text(stmt, idx, [[val description] UTF8String], -1, SQLITE_TRANSIENT);
    }
  }
  return YES;
}

RCT_EXPORT_METHOD(executeSql:(NSString *)sql
                  params:(NSArray *)params
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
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
  [self bindParams:params toStatement:stmt];
  int rc = sqlite3_step(stmt);
  sqlite3_finalize(stmt);
  if (rc != SQLITE_DONE && rc != SQLITE_ROW) {
    reject(@"E_SQLITE_EXEC", @(sqlite3_errmsg(self.db)), nil);
    return;
  }
  resolve(@(YES));
}

RCT_EXPORT_METHOD(querySql:(NSString *)sql
                  params:(NSArray *)params
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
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
  [self bindParams:params toStatement:stmt];
  NSMutableArray *rows = [NSMutableArray array];
  int colCount = sqlite3_column_count(stmt);
  while (sqlite3_step(stmt) == SQLITE_ROW) {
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
  resolve(rows);
}

RCT_EXPORT_METHOD(executeTransaction:(NSArray<NSDictionary *> *)statements
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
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
    NSString *sql = item[@"sql"];
    NSArray *params = item[@"params"];
    if (!sql) continue;
    sqlite3_stmt *stmt = NULL;
    if (sqlite3_prepare_v2(self.db, sql.UTF8String, -1, &stmt, NULL) != SQLITE_OK) {
      sqlite3_exec(self.db, "ROLLBACK;", NULL, NULL, NULL);
      reject(@"E_SQLITE_TX", @(sqlite3_errmsg(self.db)), nil);
      return;
    }
    [self bindParams:params toStatement:stmt];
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

- (void)dealloc
{
  if (self.db != NULL) {
    sqlite3_close(self.db);
    self.db = NULL;
  }
}

@end
