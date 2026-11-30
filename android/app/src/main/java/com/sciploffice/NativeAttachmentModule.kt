package com.sciploffice

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.MediaStore
import android.provider.OpenableColumns
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest

class NativeAttachmentModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  companion object {
    private const val REQ_PICK_DOCUMENT = 41001
    private const val REQ_CAPTURE_PHOTO = 41002
    private const val REQ_CAMERA_PERMISSION = 41003
    private const val MAX_FILE_BYTES = 25L * 1024L * 1024L
  }

  private val lock = Any()
  private var pendingPromise: Promise? = null
  private var pendingRequestCode: Int = 0
  private var pendingSessionId: String? = null
  private var pendingOwnerScope: String = "default"
  private var pendingCaptureTempFile: File? = null

  private val activityListener: ActivityEventListener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_PICK_DOCUMENT && requestCode != REQ_CAPTURE_PHOTO) {
        return
      }
      val promise: Promise?
      val sessionId: String?
      val ownerScope: String
      val captureFile: File?
      synchronized(lock) {
        if (pendingPromise == null || pendingRequestCode != requestCode) {
          return
        }
        promise = pendingPromise
        sessionId = pendingSessionId
        ownerScope = pendingOwnerScope
        captureFile = pendingCaptureTempFile
        clearPendingLocked()
      }
      if (promise == null) return

      if (resultCode != Activity.RESULT_OK) {
        captureFile?.delete()
        val cancelled = Arguments.createMap().apply {
          putBoolean("cancelled", true)
        }
        promise.resolve(cancelled)
        return
      }

      if (requestCode == REQ_PICK_DOCUMENT) {
        val uri = data?.data
        if (uri == null) {
          val cancelled = Arguments.createMap().apply {
            putBoolean("cancelled", true)
          }
          promise.resolve(cancelled)
          return
        }
        handlePickedUri(uri, sessionId ?: "att", ownerScope, promise)
      } else {
        if (captureFile == null || !captureFile.exists() || captureFile.length() <= 0L) {
          captureFile?.delete()
          promise.reject("E_CAPTURE_FAILED", "Captured photo file is missing or empty.")
          return
        }
        handleCapturedFile(captureFile, sessionId ?: "cam", ownerScope, promise)
      }
    }
  }

  init {
    reactContext.addActivityEventListener(activityListener)
  }

  override fun getName(): String = "NativeAttachment"

  private fun clearPendingLocked() {
    pendingPromise = null
    pendingRequestCode = 0
    pendingSessionId = null
    pendingOwnerScope = "default"
    pendingCaptureTempFile = null
  }

  private fun sanitizeToken(raw: String, fallback: String): String {
    val clean = raw.replace(Regex("[^a-zA-Z0-9._-]"), "_").trim('.')
    return if (clean.isBlank()) fallback else clean.take(64)
  }

  private fun sanitizeFilename(raw: String?): String {
    val base = (raw ?: "attachment")
      .substringAfterLast('/')
      .substringAfterLast('\\')
      .replace(Regex("[\\x00-\\x1F\\x7F]"), "_")
      .replace("..", "_")
      .replace(Regex("[^a-zA-Z0-9._ -]"), "_")
      .trim()
    return if (base.isBlank()) "attachment" else base.take(120)
  }

  private fun getAttachmentsRootDir(): File {
    val dir = File(reactContext.filesDir, "attachments")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun getAttachmentsCacheDir(): File {
    val dir = File(reactContext.cacheDir, "attachments")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun resolveSafePrivateFile(uriString: String): File? {
    val parsed = Uri.parse(uriString)
    val path = parsed.path ?: return null
    val target = File(path).canonicalFile
    val filesBase = getAttachmentsRootDir().canonicalFile
    val cacheBase = getAttachmentsCacheDir().canonicalFile
    val inFiles = target.path.startsWith(filesBase.path + File.separator)
    val inCache = target.path.startsWith(cacheBase.path + File.separator)
    return if (inFiles || inCache) target else null
  }

  private fun detectMagicBytesHex(file: File): String {
    val buf = ByteArray(16)
    val read = FileInputStream(file).use { it.read(buf) }
    if (read <= 0) return ""
    return buf.take(read).joinToString("") { "%02x".format(it) }
  }

  private fun computeSha256(file: File): String {
    val md = MessageDigest.getInstance("SHA-256")
    val buf = ByteArray(8192)
    FileInputStream(file).use { fis ->
      var n = fis.read(buf)
      while (n > 0) {
        md.update(buf, 0, n)
        n = fis.read(buf)
      }
    }
    return md.digest().joinToString("") { "%02x".format(it) }
  }

  private fun handlePickedUri(uri: Uri, sessionId: String, ownerScope: String, promise: Promise) {
    try {
      val resolver = reactContext.contentResolver
      var displayName = "attachment"
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
        if (c.moveToFirst()) {
          val nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (nameIdx >= 0) {
            displayName = sanitizeFilename(c.getString(nameIdx))
          }
        }
      }
      val mimeType = resolver.getType(uri) ?: "application/octet-stream"
      val safeScope = sanitizeToken(ownerScope, "default")
      val safeId = sanitizeToken(sessionId, "att_${System.currentTimeMillis()}")
      val ownerDir = File(getAttachmentsRootDir(), safeScope).apply { if (!exists()) mkdirs() }
      val destFile = File(ownerDir, "${safeId}_$displayName")

      var totalBytes = 0L
      resolver.openInputStream(uri)?.use { input ->
        FileOutputStream(destFile).use { output ->
          val buf = ByteArray(8192)
          var read = input.read(buf)
          while (read > 0) {
            totalBytes += read
            if (totalBytes > MAX_FILE_BYTES) {
              destFile.delete()
              promise.reject("E_FILE_TOO_LARGE", "Selected file exceeds 25 MB limit.")
              return
            }
            output.write(buf, 0, read)
            read = input.read(buf)
          }
        }
      } ?: run {
        promise.reject("E_FILE_UNREADABLE", "Unable to open selected document stream.")
        return
      }

      if (!destFile.exists() || destFile.length() <= 0L) {
        destFile.delete()
        promise.reject("E_EMPTY_FILE", "Selected file is empty.")
        return
      }

      val map = Arguments.createMap().apply {
        putBoolean("cancelled", false)
        putString("uri", Uri.fromFile(destFile).toString())
        putString("name", displayName)
        putString("mimeType", mimeType)
        putDouble("sizeBytes", destFile.length().toDouble())
        putString("magicHex", detectMagicBytesHex(destFile))
        putString("sha256", computeSha256(destFile))
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("E_PICK_FAILED", e.message ?: "Failed to import selected document.", e)
    }
  }

  private fun handleCapturedFile(tempFile: File, sessionId: String, ownerScope: String, promise: Promise) {
    try {
      if (tempFile.length() > MAX_FILE_BYTES) {
        tempFile.delete()
        promise.reject("E_FILE_TOO_LARGE", "Captured photo exceeds 25 MB limit.")
        return
      }
      val safeScope = sanitizeToken(ownerScope, "default")
      val safeId = sanitizeToken(sessionId, "cam_${System.currentTimeMillis()}")
      val ownerDir = File(getAttachmentsRootDir(), safeScope).apply { if (!exists()) mkdirs() }
      val fileName = "photo_${safeId}.jpg"
      val destFile = File(ownerDir, fileName)
      tempFile.copyTo(destFile, overwrite = true)
      tempFile.delete()

      val map = Arguments.createMap().apply {
        putBoolean("cancelled", false)
        putString("uri", Uri.fromFile(destFile).toString())
        putString("name", fileName)
        putString("mimeType", "image/jpeg")
        putDouble("sizeBytes", destFile.length().toDouble())
        putString("magicHex", detectMagicBytesHex(destFile))
        putString("sha256", computeSha256(destFile))
      }
      promise.resolve(map)
    } catch (e: Exception) {
      tempFile.delete()
      promise.reject("E_CAPTURE_FAILED", e.message ?: "Failed to store captured photo.", e)
    }
  }

  @ReactMethod
  fun isCameraAvailable(promise: Promise) {
    val hasCam = reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)
    promise.resolve(hasCam)
  }

  @ReactMethod
  fun requestCameraPermission(promise: Promise) {
    val status = ContextCompat.checkSelfPermission(reactContext, Manifest.permission.CAMERA)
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
      arrayOf(Manifest.permission.CAMERA),
      REQ_CAMERA_PERMISSION,
      PermissionListener { reqCode, _, grantResults ->
        if (reqCode != REQ_CAMERA_PERMISSION) return@PermissionListener false
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        if (granted) {
          promise.resolve("granted")
        } else {
          val act = reactContext.currentActivity
          val rationale = act?.shouldShowRequestPermissionRationale(Manifest.permission.CAMERA) == true
          promise.resolve(if (rationale) "denied" else "blocked")
        }
        true
      }
    )
  }

  @ReactMethod
  fun pickDocument(sessionId: String, ownerScope: String, allowedMimeTypes: ReadableArray?, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "Current activity is unavailable.")
      return
    }
    synchronized(lock) {
      if (pendingPromise != null) {
        promise.reject("E_PICKER_BUSY", "An attachment picker operation is already active.")
        return
      }
      pendingPromise = promise
      pendingRequestCode = REQ_PICK_DOCUMENT
      pendingSessionId = sessionId
      pendingOwnerScope = ownerScope
    }
    try {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "*/*"
        if (allowedMimeTypes != null && allowedMimeTypes.size() > 0) {
          val mimes = Array(allowedMimeTypes.size()) { idx -> allowedMimeTypes.getString(idx) ?: "*/*" }
          putExtra(Intent.EXTRA_MIME_TYPES, mimes)
        }
      }
      activity.startActivityForResult(intent, REQ_PICK_DOCUMENT)
    } catch (e: Exception) {
      synchronized(lock) { clearPendingLocked() }
      promise.reject("E_PICK_FAILED", e.message ?: "Unable to launch document picker.", e)
    }
  }

  @ReactMethod
  fun capturePhoto(sessionId: String, ownerScope: String, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("E_NO_ACTIVITY", "Current activity is unavailable.")
      return
    }
    if (!reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)) {
      promise.reject("E_CAMERA_UNAVAILABLE", "Device camera hardware is unavailable.")
      return
    }
    if (ContextCompat.checkSelfPermission(reactContext, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
      promise.reject("E_PERMISSION_DENIED", "Camera permission is required.")
      return
    }
    val safeId = sanitizeToken(sessionId, "cam_${System.currentTimeMillis()}")
    val tempFile = File(getAttachmentsCacheDir(), "capture_${safeId}.jpg")
    synchronized(lock) {
      if (pendingPromise != null) {
        promise.reject("E_PICKER_BUSY", "An attachment operation is already active.")
        return
      }
      pendingPromise = promise
      pendingRequestCode = REQ_CAPTURE_PHOTO
      pendingSessionId = sessionId
      pendingOwnerScope = ownerScope
      pendingCaptureTempFile = tempFile
    }
    try {
      val authority = "${reactContext.packageName}.fileprovider"
      val contentUri = FileProvider.getUriForFile(reactContext, authority, tempFile)
      val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
        putExtra(MediaStore.EXTRA_OUTPUT, contentUri)
        addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      activity.startActivityForResult(intent, REQ_CAPTURE_PHOTO)
    } catch (e: Exception) {
      tempFile.delete()
      synchronized(lock) { clearPendingLocked() }
      promise.reject("E_CAPTURE_FAILED", e.message ?: "Unable to launch camera.", e)
    }
  }

  @ReactMethod
  fun deletePrivateFile(uriString: String, promise: Promise) {
    try {
      val safeFile = resolveSafePrivateFile(uriString)
      if (safeFile == null) {
        promise.reject("E_INVALID_PATH", "Refusing to delete file outside private attachment storage.")
        return
      }
      if (safeFile.exists() && !safeFile.delete()) {
        promise.reject("E_DELETE_FAILED", "Failed to delete private attachment file.")
        return
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_DELETE_FAILED", e.message, e)
    }
  }

  @ReactMethod
  fun cleanupAbandonedFiles(protectedUris: ReadableArray?, promise: Promise) {
    try {
      val protectedCanonical = HashSet<String>()
      if (protectedUris != null) {
        for (i in 0 until protectedUris.size()) {
          val u = protectedUris.getString(i) ?: continue
          resolveSafePrivateFile(u)?.canonicalPath?.let { protectedCanonical.add(it) }
        }
      }
      val failed = mutableListOf<String>()
      val dirs = listOf(getAttachmentsCacheDir(), getAttachmentsRootDir())
      for (dir in dirs) {
        dir.walkBottomUp().forEach { file ->
          if (file.isFile && !protectedCanonical.contains(file.canonicalPath)) {
            if (!file.delete()) {
              failed.add(file.name)
            }
          }
        }
      }
      if (failed.isNotEmpty()) {
        promise.reject("E_CLEANUP_FAILED", "Failed to delete attachment(s): ${failed.joinToString(", ")}")
        return
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("E_CLEANUP_FAILED", e.message, e)
    }
  }

  override fun invalidate() {
    super.invalidate()
    reactContext.removeActivityEventListener(activityListener)
    synchronized(lock) {
      pendingCaptureTempFile?.delete()
      clearPendingLocked()
    }
  }
}
