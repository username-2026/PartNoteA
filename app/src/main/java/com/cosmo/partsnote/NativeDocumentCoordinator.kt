package com.cosmo.partsnote

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * SAF JSON 백업 내보내기/불러오기 및 WebView 파일 선택기(<input type="file">) 전담 코디네이터
 * - v2.2.42: 모든 SAF 파일 읽기/쓰기 및 Base64 인코딩을 백그라운드 스레드(ExecutorService)로 비동기 전환
 * - OOM 방지를 위해 JSON 파일 크기를 최대 5MB(5,242,880 bytes)로 엄격히 제한합니다.
 */
class NativeDocumentCoordinator(
    private val activity: AppCompatActivity,
    private val webViewProvider: () -> WebView
) {
    companion object {
        internal const val MAX_JSON_FILE_BYTES = 5 * 1024 * 1024 // 5MB 상한
        private const val IO_BUFFER_SIZE = 8192

        internal fun sanitizeBackupFileName(fileName: String): String {
            return fileName
                .trim()
                .replace(Regex("[^A-Za-z0-9._-]"), "_")
                .replace(Regex("\\.{2,}"), "_")
                .trim('.', '_')
                .ifBlank { "partsnote_backup.json" }
        }

        internal fun readStreamWithLimit(stream: InputStream, maxBytes: Int): ByteArray? {
            val out = ByteArrayOutputStream()
            val buf = ByteArray(IO_BUFFER_SIZE)
            var total = 0
            while (true) {
                val read = stream.read(buf)
                if (read == -1) break
                total += read
                if (total > maxBytes) return null
                out.write(buf, 0, read)
            }
            return out.toByteArray()
        }
    }

    private val ioExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private var pendingExportJsonContent: String? = null
    private var webFilePathCallback: ValueCallback<Array<Uri>>? = null

    private fun isActivityAlive(): Boolean = !activity.isFinishing && !activity.isDestroyed

    private fun queryFileSizeOrNull(uri: Uri): Long? {
        return try {
            activity.contentResolver.query(uri, arrayOf(OpenableColumns.SIZE), null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.SIZE)
                    if (idx >= 0 && !cursor.isNull(idx)) cursor.getLong(idx) else null
                } else {
                    null
                }
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun readBytesWithLimit(uri: Uri, maxBytes: Int): ByteArray? {
        val reportedSize = queryFileSizeOrNull(uri)
        if (reportedSize != null && reportedSize > maxBytes.toLong()) {
            return null
        }
        val input = activity.contentResolver.openInputStream(uri) ?: return null
        return input.use { stream -> readStreamWithLimit(stream, maxBytes) }
    }

    private val createJsonDocLauncher: ActivityResultLauncher<String> =
        activity.registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri: Uri? ->
            val content = pendingExportJsonContent
            pendingExportJsonContent = null
            if (!isActivityAlive()) return@registerForActivityResult
            if (uri == null || content == null) {
                notifyJsonExportResult(false, "CANCELLED")
                return@registerForActivityResult
            }
            ioExecutor.execute {
                try {
                    val bytes = content.toByteArray(Charsets.UTF_8)
                    if (bytes.size > MAX_JSON_FILE_BYTES) {
                        activity.runOnUiThread {
                            notifyJsonExportResult(false, "백업 데이터 크기가 5MB를 초과하여 저장할 수 없어요.")
                        }
                        return@execute
                    }
                    val out = activity.contentResolver.openOutputStream(uri)
                        ?: throw IOException("파일 출력 스트림을 열 수 없어요.")
                    out.use { stream ->
                        stream.write(bytes)
                        stream.flush()
                    }
                    activity.runOnUiThread {
                        notifyJsonExportResult(true, "선택한 위치에 백업 JSON 파일을 저장했어요!")
                    }
                } catch (e: Exception) {
                    activity.runOnUiThread {
                        notifyJsonExportResult(false, e.message ?: "저장 실패")
                    }
                }
            }
        }

    private val openJsonDocLauncher: ActivityResultLauncher<Array<String>> =
        activity.registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
            if (uri == null || !isActivityAlive()) return@registerForActivityResult
            ioExecutor.execute {
                try {
                    val bytes = readBytesWithLimit(uri, MAX_JSON_FILE_BYTES)
                    if (bytes == null) {
                        activity.runOnUiThread {
                            if (isActivityAlive()) {
                                Toast.makeText(activity, "백업 파일은 최대 5MB 이하만 불러올 수 있어요.", Toast.LENGTH_SHORT).show()
                            }
                        }
                        return@execute
                    }
                    val b64 = Base64.encodeToString(bytes, Base64.NO_WRAP)
                    activity.runOnUiThread {
                        if (isActivityAlive()) {
                            webViewProvider().evaluateJavascript(
                                "window.onNativeJsonImportBase64 && window.onNativeJsonImportBase64('$b64');",
                                null
                            )
                        }
                    }
                } catch (_: Exception) {
                    activity.runOnUiThread {
                        if (isActivityAlive()) {
                            Toast.makeText(activity, "백업 파일을 읽는 중 오류가 발생했어요.", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            }
        }

    private val webFileChooserLauncher: ActivityResultLauncher<Intent> =
        activity.registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = webFilePathCallback
            webFilePathCallback = null
            if (callback == null) return@registerForActivityResult
            val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
            callback.onReceiveValue(uris)
        }

    fun launchExportJson(fileName: String, jsonContent: String) {
        if (!isActivityAlive()) return
        if (jsonContent.toByteArray(Charsets.UTF_8).size > MAX_JSON_FILE_BYTES) {
            notifyJsonExportResult(false, "백업 데이터 크기가 5MB를 초과하여 내보낼 수 없어요.")
            return
        }
        val safeName = sanitizeBackupFileName(fileName)
        pendingExportJsonContent = jsonContent
        try {
            createJsonDocLauncher.launch(safeName)
        } catch (_: ActivityNotFoundException) {
            pendingExportJsonContent = null
            notifyJsonExportResult(false, "파일 저장 화면을 열 수 있는 앱이 없어요.")
        }
    }

    fun launchImportJson() {
        if (!isActivityAlive()) return
        try {
            openJsonDocLauncher.launch(arrayOf("application/json", "text/plain", "*/*"))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(activity, "파일 선택 화면을 열 수 있는 앱이 없어요.", Toast.LENGTH_SHORT).show()
        }
    }

    fun onShowWebFileChooser(
        filePathCallback: ValueCallback<Array<Uri>>?,
        fileChooserParams: WebChromeClient.FileChooserParams?
    ): Boolean {
        if (!isActivityAlive()) {
            filePathCallback?.onReceiveValue(null)
            return false
        }
        webFilePathCallback?.onReceiveValue(null)
        webFilePathCallback = filePathCallback
        return try {
            val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
            }
            webFileChooserLauncher.launch(intent)
            true
        } catch (_: Exception) {
            webFilePathCallback = null
            false
        }
    }

    fun cleanup() {
        pendingExportJsonContent = null
        webFilePathCallback?.onReceiveValue(null)
        webFilePathCallback = null
        ioExecutor.shutdown()
    }

    private fun notifyJsonExportResult(success: Boolean, message: String) {
        if (!isActivityAlive()) return
        val quotedMsg = JSONObject.quote(message)
        webViewProvider().evaluateJavascript(
            "window.onNativeJsonExportResult && window.onNativeJsonExportResult($success, $quotedMsg);",
            null
        )
    }
}
