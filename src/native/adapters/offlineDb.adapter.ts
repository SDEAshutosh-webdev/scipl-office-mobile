import { NativeModules } from 'react-native';

export type SqlParam = string | number | boolean | null;
export type SqlRow = Record<string, SqlParam>;

export interface SqlStatement {
  sql: string;
  params?: SqlParam[];
}

export interface IOfflineDbDriver {
  executeSql(sql: string, params?: SqlParam[]): Promise<void>;
  querySql<T extends SqlRow = SqlRow>(sql: string, params?: SqlParam[]): Promise<T[]>;
  executeTransaction(statements: SqlStatement[]): Promise<void>;
}

interface NativeOfflineDbBridge {
  executeSql?: (sql: string, params?: SqlParam[]) => Promise<boolean>;
  querySql?: (sql: string, params?: SqlParam[]) => Promise<SqlRow[]>;
  executeTransaction?: (statements: SqlStatement[]) => Promise<boolean>;
}

export class NativeOfflineDbAdapter implements IOfflineDbDriver {
  private customDriver: IOfflineDbDriver | null = null;

  public setDriverForTesting(driver: IOfflineDbDriver | null): void {
    this.customDriver = driver;
  }

  private getNative(): NativeOfflineDbBridge | null {
    const mod = (NativeModules as { NativeOfflineDb?: NativeOfflineDbBridge }).NativeOfflineDb;
    return mod ?? null;
  }

  public isNativeAvailable(): boolean {
    if (this.customDriver) return true;
    const native = this.getNative();
    return Boolean(
      native &&
        typeof native.executeSql === 'function' &&
        typeof native.querySql === 'function' &&
        typeof native.executeTransaction === 'function'
    );
  }

  public async executeSql(sql: string, params: SqlParam[] = []): Promise<void> {
    if (this.customDriver) {
      await this.customDriver.executeSql(sql, params);
      return;
    }
    const native = this.getNative();
    if (!native || typeof native.executeSql !== 'function') {
      throw new Error('Native SQLite offline database is unavailable.');
    }
    await native.executeSql(sql, params);
  }

  public async querySql<T extends SqlRow = SqlRow>(
    sql: string,
    params: SqlParam[] = []
  ): Promise<T[]> {
    if (this.customDriver) {
      return this.customDriver.querySql<T>(sql, params);
    }
    const native = this.getNative();
    if (!native || typeof native.querySql !== 'function') {
      throw new Error('Native SQLite offline database is unavailable.');
    }
    const rows = await native.querySql(sql, params);
    return (Array.isArray(rows) ? rows : []) as T[];
  }

  public async executeTransaction(statements: SqlStatement[]): Promise<void> {
    if (this.customDriver) {
      await this.customDriver.executeTransaction(statements);
      return;
    }
    const native = this.getNative();
    if (!native || typeof native.executeTransaction !== 'function') {
      throw new Error('Native SQLite offline database is unavailable.');
    }
    await native.executeTransaction(statements);
  }
}

export const offlineDbAdapter = new NativeOfflineDbAdapter();
