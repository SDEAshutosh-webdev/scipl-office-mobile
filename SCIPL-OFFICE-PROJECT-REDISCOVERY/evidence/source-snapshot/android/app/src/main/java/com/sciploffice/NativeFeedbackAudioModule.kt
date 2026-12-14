package com.sciploffice

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.SoundPool
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class NativeFeedbackAudioModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private enum class SampleState {
    LOADING,
    READY,
    FAILED,
  }

  private data class PendingPlay(
    val promise: Promise,
    val generation: Long,
  )

  private val lock = Any()
  private var soundPool: SoundPool? = null
  private val sampleIds = mutableMapOf<String, Int>()
  private val sampleStates = mutableMapOf<Int, SampleState>()
  private val pendingPlays = mutableMapOf<Int, MutableList<PendingPlay>>()
  private var activeStreamId: Int = 0
  private var playbackGeneration: Long = 0L

  override fun getName(): String = "NativeFeedbackAudio"

  private fun ensureSoundPoolLocked(): SoundPool {
    soundPool?.let { return it }
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val pool = SoundPool.Builder()
      .setMaxStreams(1)
      .setAudioAttributes(attrs)
      .build()

    pool.setOnLoadCompleteListener { sp, sampleId, status ->
      synchronized(lock) {
        val waiters = pendingPlays.remove(sampleId) ?: emptyList()
        if (status != 0) {
          sampleStates[sampleId] = SampleState.FAILED
          val failedKey = sampleIds.entries.firstOrNull { it.value == sampleId }?.key
          if (failedKey != null) {
            sampleIds.remove(failedKey)
          }
          for (waiter in waiters) {
            waiter.promise.reject(
              "E_LOAD_FAILED",
              "Failed to load sound sampleId=$sampleId (status=$status)"
            )
          }
          return@synchronized
        }

        sampleStates[sampleId] = SampleState.READY
        for (waiter in waiters) {
          if (waiter.generation != playbackGeneration) {
            waiter.promise.resolve("cancelled")
            continue
          }
          if (!isSystemAudioAudible()) {
            waiter.promise.resolve("muted_by_system")
            continue
          }
          if (activeStreamId != 0) {
            sp.stop(activeStreamId)
            activeStreamId = 0
          }
          val streamId = sp.play(sampleId, 1.0f, 1.0f, 1, 0, 1.0f)
          if (streamId == 0) {
            waiter.promise.reject("E_PLAYBACK_FAILED", "SoundPool.play returned 0")
          } else {
            activeStreamId = streamId
            waiter.promise.resolve("played")
          }
        }
      }
    }

    soundPool = pool
    return pool
  }

  private fun isSystemAudioAudible(): Boolean {
    val audioManager = reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      ?: return true
    if (audioManager.ringerMode != AudioManager.RINGER_MODE_NORMAL) {
      return false
    }
    val volume = audioManager.getStreamVolume(AudioManager.STREAM_NOTIFICATION)
    return volume > 0
  }

  @ReactMethod
  fun playSound(soundName: String, promise: Promise) {
    try {
      synchronized(lock) {
        val requestGen = ++playbackGeneration

        if (!isSystemAudioAudible()) {
          promise.resolve("muted_by_system")
          return
        }

        val resName = "sound_$soundName"
        val resId = reactContext.resources.getIdentifier(resName, "raw", reactContext.packageName)
        if (resId == 0) {
          promise.reject("E_ASSET_MISSING", "Missing bundled sound asset: $resName")
          return
        }

        val pool = ensureSoundPoolLocked()
        if (activeStreamId != 0) {
          pool.stop(activeStreamId)
          activeStreamId = 0
        }

        val existingId = sampleIds[soundName]
        val existingState = existingId?.let { sampleStates[it] }

        if (existingId != null && existingState == SampleState.READY) {
          val streamId = pool.play(existingId, 1.0f, 1.0f, 1, 0, 1.0f)
          if (streamId == 0) {
            promise.reject("E_PLAYBACK_FAILED", "SoundPool.play returned 0 for $resName")
          } else {
            activeStreamId = streamId
            promise.resolve("played")
          }
          return
        }

        if (existingId != null && existingState == SampleState.LOADING) {
          pendingPlays.getOrPut(existingId) { mutableListOf() }
            .add(PendingPlay(promise, requestGen))
          return
        }

        val sampleId = pool.load(reactContext, resId, 1)
        if (sampleId <= 0) {
          promise.reject("E_LOAD_FAILED", "SoundPool.load returned $sampleId for $resName")
          return
        }
        sampleIds[soundName] = sampleId
        sampleStates[sampleId] = SampleState.LOADING
        pendingPlays.getOrPut(sampleId) { mutableListOf() }
          .add(PendingPlay(promise, requestGen))
      }
    } catch (e: Exception) {
      promise.reject("E_PLAYBACK_FAILED", e.message ?: "Native audio playback error", e)
    }
  }

  @ReactMethod
  fun stopAll(promise: Promise) {
    try {
      synchronized(lock) {
        playbackGeneration++
        val pool = soundPool
        if (pool != null && activeStreamId != 0) {
          pool.stop(activeStreamId)
          activeStreamId = 0
        }
        for ((_, waiters) in pendingPlays) {
          for (waiter in waiters) {
            waiter.promise.resolve("cancelled")
          }
        }
        pendingPlays.clear()
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_STOP_FAILED", e.message, e)
    }
  }

  override fun invalidate() {
    super.invalidate()
    synchronized(lock) {
      playbackGeneration++
      for ((_, waiters) in pendingPlays) {
        for (waiter in waiters) {
          waiter.promise.resolve("cancelled")
        }
      }
      pendingPlays.clear()
      try {
        soundPool?.release()
      } catch (_: Exception) {
      } finally {
        soundPool = null
        sampleIds.clear()
        sampleStates.clear()
        activeStreamId = 0
      }
    }
  }
}
