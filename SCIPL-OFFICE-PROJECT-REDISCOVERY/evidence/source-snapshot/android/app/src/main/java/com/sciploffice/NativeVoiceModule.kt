package com.sciploffice

import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import kotlin.math.log10

class NativeVoiceModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val lock = Any()
  private var recorder: MediaRecorder? = null
  private var player: MediaPlayer? = null
  private var activeRecordingFile: File? = null
  private var activeRecordingOpId: String? = null
  private var activePlaybackOpId: String? = null
  private var focusRequest: AudioFocusRequest? = null

  private val audioFocusListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
    if (
      focusChange == AudioManager.AUDIOFOCUS_LOSS ||
      focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT
    ) {
      synchronized(lock) {
        if (focusRequest == null) {
          return@synchronized
        }
        val recOp = activeRecordingOpId
        val playOp = activePlaybackOpId
        val opId = recOp ?: playOp
        if ((recorder != null || player != null) && opId != null) {
          stopAndReleasePlaybackLocked()
          if (recorder != null) {
            stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
          }
          emitEvent("VoiceInterrupted", opId, "Audio focus lost")
        }
      }
    }
  }

  override fun getName(): String = "NativeVoice"

  private fun getVoiceCacheDir(): File {
    val dir = File(reactContext.cacheDir, "voice_notes")
    if (!dir.exists()) {
      dir.mkdirs()
    }
    return dir
  }

  private fun resolveSafePrivateFile(uriString: String): File? {
    val parsed = Uri.parse(uriString)
    val path = parsed.path ?: return null
    val target = File(path).canonicalFile
    val base = getVoiceCacheDir().canonicalFile
    return if (target.path.startsWith(base.path + File.separator)) target else null
  }

  private fun emitEvent(eventName: String, operationId: String?, detail: String?) {
    if (!reactContext.hasActiveReactInstance()) return
    val map = Arguments.createMap().apply {
      if (operationId != null) putString("operationId", operationId)
      if (detail != null) putString("detail", detail)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, map)
  }

  private fun requestAudioFocus(exclusive: Boolean): Boolean {
    val am = reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return true
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
      .build()
    val gainType = if (exclusive) {
      AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_EXCLUSIVE
    } else {
      AudioManager.AUDIOFOCUS_GAIN_TRANSIENT
    }
    val req = AudioFocusRequest.Builder(gainType)
      .setAudioAttributes(attrs)
      .setOnAudioFocusChangeListener(audioFocusListener)
      .build()
    focusRequest = req
    return am.requestAudioFocus(req) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
  }

  private fun abandonAudioFocus() {
    val am = reactContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    focusRequest?.let { am.abandonAudioFocusRequest(it) }
    focusRequest = null
  }

  private fun stopAndReleaseRecorderLocked(deleteFile: Boolean, throwOnStopError: Boolean) {
    val mr = recorder
    var stopError: Exception? = null
    if (mr != null) {
      try {
        mr.stop()
      } catch (e: Exception) {
        stopError = e
      }
      try {
        mr.release()
      } catch (_: Exception) {
      }
    }
    recorder = null
    activeRecordingOpId = null
    abandonAudioFocus()

    if (deleteFile) {
      activeRecordingFile?.delete()
      activeRecordingFile = null
    }
    if (throwOnStopError && stopError != null) {
      throw stopError
    }
  }

  private fun stopAndReleasePlaybackLocked() {
    val mp = player
    if (mp != null) {
      try {
        mp.stop()
      } catch (_: Exception) {
      }
      try {
        mp.release()
      } catch (_: Exception) {
      }
    }
    player = null
    activePlaybackOpId = null
    abandonAudioFocus()
  }

  @ReactMethod
  fun hasMicrophoneHardware(promise: Promise) {
    val hasMic = reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE)
    promise.resolve(hasMic)
  }

  @ReactMethod
  fun cleanupAbandonedTempFiles(promise: Promise) {
    try {
      val failedFiles = mutableListOf<String>()
      synchronized(lock) {
        val dir = getVoiceCacheDir()
        val activeCanonical = activeRecordingFile?.canonicalPath
        val files = dir.listFiles() ?: emptyArray()
        for (file in files) {
          if (file.isFile && file.canonicalPath != activeCanonical) {
            if (!file.delete()) {
              failedFiles.add(file.name)
            }
          }
        }
      }
      if (failedFiles.isNotEmpty()) {
        promise.reject(
          "E_CLEANUP_FAILED",
          "Failed to delete abandoned file(s): ${failedFiles.joinToString(", ")}"
        )
        return
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_CLEANUP_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun startRecording(sessionId: String, maxDurationMs: Int, promise: Promise) {
    try {
      synchronized(lock) {
        if (!reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_MICROPHONE)) {
          promise.reject("E_HARDWARE_UNAVAILABLE", "Device microphone hardware is unavailable.")
          return
        }
        if (recorder != null) {
          promise.reject("E_ALREADY_RECORDING", "A voice recording session is already active.")
          return
        }
        stopAndReleasePlaybackLocked()

        val safeName = sessionId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
        if (safeName.isBlank()) {
          promise.reject("E_INVALID_SESSION", "Invalid voice recording session identifier.")
          return
        }
        val outFile = File(getVoiceCacheDir(), "$safeName.m4a")
        if (outFile.exists() && !outFile.delete()) {
          promise.reject("E_FILE_PREP_FAILED", "Unable to prepare temporary recording file.")
          return
        }

        if (!requestAudioFocus(exclusive = true)) {
          promise.reject("E_AUDIO_FOCUS_DENIED", "Unable to acquire audio focus for recording.")
          return
        }

        val mr = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          MediaRecorder(reactContext)
        } else {
          @Suppress("DEPRECATION")
          MediaRecorder()
        }

        try {
          mr.setAudioSource(MediaRecorder.AudioSource.MIC)
          mr.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
          mr.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
          mr.setAudioSamplingRate(44100)
          mr.setAudioEncodingBitRate(96000)
          if (maxDurationMs > 0) {
            mr.setMaxDuration(maxDurationMs)
          }
          mr.setOutputFile(outFile.absolutePath)
          mr.setOnInfoListener { infoMr, what, _ ->
            if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) {
              synchronized(lock) {
                if (recorder === infoMr && activeRecordingOpId == sessionId) {
                  emitEvent("VoiceMaxDurationReached", sessionId, Uri.fromFile(outFile).toString())
                }
              }
            }
          }
          mr.setOnErrorListener { errMr, what, extra ->
            synchronized(lock) {
              if (recorder === errMr && activeRecordingOpId == sessionId) {
                stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
                emitEvent("VoiceInterrupted", sessionId, "MediaRecorder error what=$what extra=$extra")
              }
            }
          }

          mr.prepare()
          mr.start()
        } catch (initErr: Exception) {
          try {
            mr.release()
          } catch (_: Exception) {
          }
          outFile.delete()
          abandonAudioFocus()
          throw initErr
        }

        recorder = mr
        activeRecordingFile = outFile
        activeRecordingOpId = sessionId

        val result = Arguments.createMap().apply {
          putString("uri", Uri.fromFile(outFile).toString())
          putString("mimeType", "audio/mp4")
        }
        promise.resolve(result)
      }
    } catch (e: Exception) {
      synchronized(lock) {
        stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
      }
      promise.reject("E_RECORD_START_FAILED", e.message ?: "Failed to start native recording.", e)
    }
  }

  @ReactMethod
  fun stopRecording(promise: Promise) {
    try {
      synchronized(lock) {
        val outFile = activeRecordingFile
        if (recorder == null || outFile == null) {
          promise.reject("E_NOT_RECORDING", "No active recording session to stop.")
          return
        }
        try {
          stopAndReleaseRecorderLocked(deleteFile = false, throwOnStopError = true)
        } catch (stopErr: Exception) {
          outFile.delete()
          activeRecordingFile = null
          promise.reject(
            "E_RECORD_STOP_FAILED",
            stopErr.message ?: "Failed to stop native recording.",
            stopErr
          )
          return
        }
        activeRecordingFile = null

        if (!outFile.exists() || outFile.length() <= 0L) {
          outFile.delete()
          promise.reject("E_EMPTY_RECORDING", "Recording file was not created or is empty.")
          return
        }

        var durationMs: Long = 0L
        val retriever = MediaMetadataRetriever()
        try {
          retriever.setDataSource(outFile.absolutePath)
          val durStr = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
          durationMs = durStr?.toLongOrNull() ?: 0L
        } catch (_: Exception) {
          durationMs = 0L
        } finally {
          try {
            retriever.release()
          } catch (_: Exception) {
          }
        }

        if (durationMs <= 0L) {
          outFile.delete()
          promise.reject("E_CORRUPT_AUDIO", "Recorded audio file is corrupt or unreadable.")
          return
        }

        val sizeBytes = outFile.length()
        val result = Arguments.createMap().apply {
          putString("uri", Uri.fromFile(outFile).toString())
          putDouble("durationMs", durationMs.toDouble())
          putDouble("sizeBytes", sizeBytes.toDouble())
          putString("mimeType", "audio/mp4")
        }
        promise.resolve(result)
      }
    } catch (e: Exception) {
      synchronized(lock) {
        stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
      }
      promise.reject("E_RECORD_STOP_FAILED", e.message ?: "Failed to stop native recording.", e)
    }
  }

  @ReactMethod
  fun cancelRecording(promise: Promise) {
    synchronized(lock) {
      val file = activeRecordingFile
      stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
      if (file != null && file.exists()) {
        promise.reject("E_DELETE_FAILED", "Failed to delete cancelled recording file.")
        return
      }
    }
    promise.resolve(true)
  }

  @ReactMethod
  fun getMeteringDb(promise: Promise) {
    try {
      val amp = synchronized(lock) { recorder?.maxAmplitude ?: 0 }
      val db = if (amp > 0) {
        (20.0 * log10(amp.toDouble() / 32767.0)).coerceIn(-60.0, 0.0)
      } else {
        -60.0
      }
      promise.resolve(db)
    } catch (_: Exception) {
      promise.resolve(-60.0)
    }
  }

  @ReactMethod
  fun startPlayback(uriString: String, operationId: String, promise: Promise) {
    try {
      synchronized(lock) {
        if (recorder != null) {
          promise.reject("E_RECORDING_ACTIVE", "Cannot play audio while recording is active.")
          return
        }
        val safeFile = resolveSafePrivateFile(uriString)
        if (safeFile == null || !safeFile.exists() || safeFile.length() <= 0L) {
          promise.reject("E_FILE_NOT_FOUND", "Temporary voice recording file not found or empty.")
          return
        }
        stopAndReleasePlaybackLocked()
        if (!requestAudioFocus(exclusive = false)) {
          promise.reject("E_AUDIO_FOCUS_DENIED", "Unable to acquire audio focus for playback.")
          return
        }

        val mp = MediaPlayer()
        try {
          mp.setDataSource(safeFile.absolutePath)
          mp.setOnCompletionListener { completedMp ->
            synchronized(lock) {
              if (player === completedMp && activePlaybackOpId == operationId) {
                stopAndReleasePlaybackLocked()
                emitEvent("VoicePlaybackCompleted", operationId, uriString)
              }
            }
          }
          mp.setOnErrorListener { errMp, what, extra ->
            synchronized(lock) {
              if (player === errMp && activePlaybackOpId == operationId) {
                stopAndReleasePlaybackLocked()
                emitEvent("VoiceInterrupted", operationId, "MediaPlayer error what=$what extra=$extra")
              }
            }
            true
          }
          mp.prepare()
          val durationMs = mp.duration
          if (durationMs <= 0) {
            throw IllegalStateException("Audio file has invalid duration.")
          }
          mp.start()
          player = mp
          activePlaybackOpId = operationId

          val result = Arguments.createMap().apply {
            putDouble("durationMs", durationMs.toDouble())
          }
          promise.resolve(result)
        } catch (playErr: Exception) {
          try {
            mp.release()
          } catch (_: Exception) {
          }
          abandonAudioFocus()
          throw playErr
        }
      }
    } catch (e: Exception) {
      synchronized(lock) {
        stopAndReleasePlaybackLocked()
      }
      promise.reject("E_PLAYBACK_FAILED", e.message ?: "Failed to play voice recording.", e)
    }
  }

  @ReactMethod
  fun stopPlayback(promise: Promise) {
    synchronized(lock) {
      stopAndReleasePlaybackLocked()
    }
    promise.resolve(true)
  }

  @ReactMethod
  fun deleteTempFile(uriString: String, promise: Promise) {
    try {
      val safeFile = resolveSafePrivateFile(uriString)
      if (safeFile == null) {
        promise.reject("E_INVALID_PATH", "Refusing to delete path outside private voice cache.")
        return
      }
      if (safeFile.exists() && !safeFile.delete()) {
        promise.reject("E_DELETE_FAILED", "Failed to delete temporary voice recording file.")
        return
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_DELETE_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter compatibility
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter compatibility
  }

  override fun invalidate() {
    super.invalidate()
    synchronized(lock) {
      stopAndReleasePlaybackLocked()
      stopAndReleaseRecorderLocked(deleteFile = true, throwOnStopError = false)
    }
  }
}
