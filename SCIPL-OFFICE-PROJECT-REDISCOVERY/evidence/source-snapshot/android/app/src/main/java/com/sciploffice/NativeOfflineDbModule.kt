package com.sciploffice

import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableMap

class NativeOfflineDbModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private class OfflineSqliteHelper(context: Context) :
    SQLiteOpenHelper(context, "scipl_office_offline.db", null, 1) {
    override fun onConfigure(db: SQLiteDatabase) {
      super.onConfigure(db)
      db.setForeignKeyConstraintsEnabled(true)
    }

    override fun onCreate(db: SQLiteDatabase) {
      db.execSQL("PRAGMA foreign_keys = ON;")
    }

    override fun onOpen(db: SQLiteDatabase) {
      super.onOpen(db)
      if (!db.isReadOnly) {
        db.execSQL("PRAGMA foreign_keys = ON;")
      }
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
      // Schema migrations are managed explicitly via versioned SQL migrations in JS.
    }
  }

  private val dbLock = Any()
  private var helper: OfflineSqliteHelper? = null

  override fun getName(): String = "NativeOfflineDb"

  private fun getDb(): SQLiteDatabase {
    val h = helper ?: OfflineSqliteHelper(reactContext.applicationContext).also { helper = it }
    return h.writableDatabase
  }

  private fun toBindArgs(params: ReadableArray?): Array<Any?> {
    if (params == null || params.size() == 0) return emptyArray()
    return Array(params.size()) { idx ->
      when (params.getType(idx)) {
        ReadableType.Null -> null
        ReadableType.Boolean -> if (params.getBoolean(idx)) 1L else 0L
        ReadableType.Number -> params.getDouble(idx)
        ReadableType.String -> params.getString(idx)
        else -> throw IllegalArgumentException("Unsupported SQLite bind parameter type at index $idx")
      }
    }
  }

  private fun toStringArgs(params: ReadableArray?): Array<String> {
    if (params == null || params.size() == 0) return emptyArray()
    return Array(params.size()) { idx ->
      when (params.getType(idx)) {
        ReadableType.Null -> ""
        ReadableType.Boolean -> if (params.getBoolean(idx)) "1" else "0"
        ReadableType.Number -> {
          val d = params.getDouble(idx)
          if (d == d.toLong().toDouble()) d.toLong().toString() else d.toString()
        }
        ReadableType.String -> params.getString(idx) ?: ""
        else -> ""
      }
    }
  }

  private fun cursorRowToMap(cursor: Cursor): WritableMap {
    val row = Arguments.createMap()
    for (i in 0 until cursor.columnCount) {
      val name = cursor.getColumnName(i)
      when (cursor.getType(i)) {
        Cursor.FIELD_TYPE_NULL -> row.putNull(name)
        Cursor.FIELD_TYPE_INTEGER -> row.putDouble(name, cursor.getLong(i).toDouble())
        Cursor.FIELD_TYPE_FLOAT -> row.putDouble(name, cursor.getDouble(i))
        Cursor.FIELD_TYPE_STRING -> row.putString(name, cursor.getString(i))
        Cursor.FIELD_TYPE_BLOB -> row.putNull(name)
      }
    }
    return row
  }

  @ReactMethod
  fun executeSql(sql: String, params: ReadableArray?, promise: Promise) {
    if (sql.isBlank()) {
      promise.reject("E_SQLITE_INVALID", "SQL statement must not be blank.")
      return
    }
    try {
      synchronized(dbLock) {
        val db = getDb()
        val args = toBindArgs(params)
        if (args.isEmpty()) {
          db.execSQL(sql)
        } else {
          db.execSQL(sql, args)
        }
      }
      promise.resolve(true)
    } catch (e: IllegalArgumentException) {
      promise.reject("E_SQLITE_BIND", e.message ?: "SQLite bind error", e)
    } catch (e: Exception) {
      promise.reject("E_SQLITE_EXEC", e.message ?: "SQLite execute error", e)
    }
  }

  @ReactMethod
  fun querySql(sql: String, params: ReadableArray?, promise: Promise) {
    if (sql.isBlank()) {
      promise.reject("E_SQLITE_INVALID", "SQL query must not be blank.")
      return
    }
    try {
      val rows = Arguments.createArray()
      synchronized(dbLock) {
        val db = getDb()
        val args = toStringArgs(params)
        db.rawQuery(sql, args).use { cursor ->
          while (cursor.moveToNext()) {
            rows.pushMap(cursorRowToMap(cursor))
          }
        }
      }
      promise.resolve(rows)
    } catch (e: Exception) {
      promise.reject("E_SQLITE_QUERY", e.message ?: "SQLite query error", e)
    }
  }

  @ReactMethod
  fun executeTransaction(statements: ReadableArray, promise: Promise) {
    try {
      synchronized(dbLock) {
        val db = getDb()
        db.beginTransaction()
        try {
          for (i in 0 until statements.size()) {
            val item = statements.getMap(i)
              ?: throw IllegalArgumentException("Transaction statement at index $i is null.")
            val sql = item.getString("sql")
            if (sql.isNullOrBlank()) {
              throw IllegalArgumentException("Transaction statement at index $i has blank SQL.")
            }
            val params = if (item.hasKey("params")) item.getArray("params") else null
            val args = toBindArgs(params)
            if (args.isEmpty()) {
              db.execSQL(sql)
            } else {
              db.execSQL(sql, args)
            }
          }
          db.setTransactionSuccessful()
        } finally {
          db.endTransaction()
        }
      }
      promise.resolve(true)
    } catch (e: IllegalArgumentException) {
      promise.reject("E_SQLITE_BIND", e.message ?: "SQLite transaction bind error", e)
    } catch (e: Exception) {
      promise.reject("E_SQLITE_TX", e.message ?: "SQLite transaction error", e)
    }
  }

  override fun invalidate() {
    super.invalidate()
    synchronized(dbLock) {
      helper?.close()
      helper = null
    }
  }
}
