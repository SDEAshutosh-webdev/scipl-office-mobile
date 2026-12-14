package com.sciploffice

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener

class NativeNotificationModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val REQ_POST_NOTIFICATIONS = 42001
  }

  override fun getName(): String = "NativeNotification"

  @ReactMethod
  fun getPermissionStatus(promise: Promise) {
    val enabled = NotificationManagerCompat.from(reactContext).areNotificationsEnabled()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      val status = ContextCompat.checkSelfPermission(reactContext, Manifest.permission.POST_NOTIFICATIONS)
      if (status == PackageManager.PERMISSION_GRANTED && enabled) {
        promise.resolve("granted")
      } else if (!enabled) {
        promise.resolve("blocked")
      } else {
        promise.resolve("denied")
      }
      return
    }
    promise.resolve(if (enabled) "granted" else "blocked")
  }

  @ReactMethod
  fun requestPermission(promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      val enabled = NotificationManagerCompat.from(reactContext).areNotificationsEnabled()
      promise.resolve(if (enabled) "granted" else "blocked")
      return
    }
    val status = ContextCompat.checkSelfPermission(reactContext, Manifest.permission.POST_NOTIFICATIONS)
    if (status == PackageManager.PERMISSION_GRANTED) {
      promise.resolve("granted")
      return
    }
    val activity = reactContext.currentActivity as? PermissionAwareActivity
    if (activity == null) {
      promise.resolve("denied")
      return
    }
    activity.requestPermissions(
      arrayOf(Manifest.permission.POST_NOTIFICATIONS),
      REQ_POST_NOTIFICATIONS,
      PermissionListener { reqCode, _, grantResults ->
        if (reqCode != REQ_POST_NOTIFICATIONS) return@PermissionListener false
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        if (granted) {
          promise.resolve("granted")
        } else {
          val act = reactContext.currentActivity
          val rationale = act?.shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) == true
          promise.resolve(if (rationale) "denied" else "blocked")
        }
        true
      }
    )
  }
}
