package com.sciploffice

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class NativeFeedbackHapticModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "NativeFeedbackHaptic"

  private fun getVibrator(): Vibrator? {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val manager = reactContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
      manager?.defaultVibrator
    } else {
      @Suppress("DEPRECATION")
      reactContext.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }
  }

  private fun isSystemHapticEnabled(): Boolean {
    return try {
      Settings.System.getInt(
        reactContext.contentResolver,
        Settings.System.HAPTIC_FEEDBACK_ENABLED,
        1
      ) == 1
    } catch (_: Exception) {
      true
    }
  }

  @ReactMethod
  fun trigger(type: String) {
    try {
      if (!isSystemHapticEnabled()) {
        return
      }
      val vibrator = getVibrator() ?: return
      if (!vibrator.hasVibrator()) {
        return
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val effectId = when (type) {
          "selection", "impactLight" -> VibrationEffect.EFFECT_TICK
          "impactMedium", "notificationWarning" -> VibrationEffect.EFFECT_CLICK
          "notificationSuccess" -> VibrationEffect.EFFECT_DOUBLE_CLICK
          "notificationError" -> VibrationEffect.EFFECT_HEAVY_CLICK
          else -> VibrationEffect.EFFECT_CLICK
        }
        vibrator.vibrate(VibrationEffect.createPredefined(effectId))
      } else {
        val durationMs = when (type) {
          "selection" -> 12L
          "impactLight" -> 20L
          "impactMedium", "notificationWarning" -> 35L
          "notificationSuccess" -> 45L
          "notificationError" -> 70L
          else -> 25L
        }
        vibrator.vibrate(
          VibrationEffect.createOneShot(durationMs, VibrationEffect.DEFAULT_AMPLITUDE)
        )
      }
    } catch (_: Exception) {
      // Unsupported hardware or OS restriction must never crash business operations
    }
  }
}
