package com.cosmo.partsnote

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.res.Configuration
import android.content.Intent
import android.util.Base64
import android.util.Log
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.edit
import androidx.core.net.toUri
import org.json.JSONArray
import org.json.JSONObject

/**
 * WebView <-> Android 네이티브 @JavascriptInterface 브릿지
 * - 모든 UI/시스템 작업 전 Activity 생명주기(isFinishing / isDestroyed)를 방어합니다.
 * - 기존 JS 호환성 유지를 위해 모든 메서드명과 시그니처를 100% 보존합니다.
 */
@Suppress("unused")
class WebAppBridge(
    private val activity: AppCompatActivity,
    private val webViewProvider: () -> WebView,
    private val documentCoordinator: NativeDocumentCoordinator,
    private val externalUrlOpener: (String) -> Unit
) {

    private fun isActivityAlive(): Boolean = !activity.isFinishing && !activity.isDestroyed

    private inline fun runOnUiSafe(crossinline block: () -> Unit) {
        if (!isActivityAlive()) return
        activity.runOnUiThread {
            if (!isActivityAlive()) return@runOnUiThread
            block()
        }
    }

    private fun readClipboardTextOnUiThread(): String {
        val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return ""
        val desc = cm.primaryClipDescription ?: return ""
        val hasText = cm.hasPrimaryClip() && (
            desc.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN) ||
                desc.hasMimeType(ClipDescription.MIMETYPE_TEXT_HTML)
            )
        if (!hasText) return ""
        val clip = cm.primaryClip ?: return ""
        if (clip.itemCount <= 0) return ""
        return clip.getItemAt(0)?.coerceToText(activity)?.toString()?.take(4000) ?: ""
    }

    @JavascriptInterface
    fun copyTextToClipboard(text: String): Boolean {
        if (!isActivityAlive()) return false
        val safeText = text.take(8000)
        if (safeText.isEmpty()) return false
        runOnUiSafe {
            try {
                val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                cm?.setPrimaryClip(ClipData.newPlainText(activity.getString(R.string.clipboard_label), safeText))
            } catch (e: Exception) {
                if (BuildConfig.DEBUG) e.printStackTrace()
            }
        }
        return true
    }

    @JavascriptInterface
    fun requestClipboardTextAsync() {
        runOnUiSafe {
            val webView = webViewProvider()
            webView.postDelayed({
                if (!isActivityAlive()) return@postDelayed
                val text = try {
                    readClipboardTextOnUiThread()
                } catch (e: Exception) {
                    if (BuildConfig.DEBUG) e.printStackTrace()
                    ""
                }
                val b64 = Base64.encodeToString(text.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
                if (isActivityAlive()) {
                    webView.evaluateJavascript(
                        "window.onNativeClipboardText && window.onNativeClipboardText('$b64');",
                        null
                    )
                }
            }, 80L)
        }
    }

    @JavascriptInterface
    fun shareText(title: String, text: String) {
        runOnUiSafe {
            try {
                val safeTitle = title.take(120)
                val safeText = text.take(8000)
                val cm = activity.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                cm?.setPrimaryClip(ClipData.newPlainText(safeTitle, safeText))

                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    putExtra(Intent.EXTRA_TITLE, safeTitle)
                    putExtra(Intent.EXTRA_SUBJECT, safeTitle)
                    putExtra(Intent.EXTRA_TEXT, safeText)
                    type = "text/plain"
                }
                val shareIntent = Intent.createChooser(sendIntent, safeTitle)
                activity.startActivity(shareIntent)
            } catch (_: ActivityNotFoundException) {
                if (isActivityAlive()) {
                    Toast.makeText(activity, activity.getString(R.string.no_share_app_toast), Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                if (BuildConfig.DEBUG) e.printStackTrace()
            }
        }
    }

    @JavascriptInterface
    fun openEmailApp(toEmail: String, subject: String, body: String) {
        runOnUiSafe {
            try {
                val safeTo = toEmail.trim().take(120)
                val safeSubject = subject.take(160)
                val safeBody = body.take(4000)
                val emailIntent = Intent(Intent.ACTION_SENDTO).apply {
                    data = "mailto:".toUri()
                    putExtra(Intent.EXTRA_EMAIL, arrayOf(safeTo))
                    putExtra(Intent.EXTRA_SUBJECT, safeSubject)
                    putExtra(Intent.EXTRA_TEXT, safeBody)
                }
                val chooser = Intent.createChooser(
                    emailIntent,
                    activity.getString(R.string.email_chooser_title)
                )
                activity.startActivity(chooser)
            } catch (_: ActivityNotFoundException) {
                if (isActivityAlive()) {
                    Toast.makeText(activity, activity.getString(R.string.no_email_app_toast), Toast.LENGTH_SHORT).show()
                }
            } catch (e: Exception) {
                if (BuildConfig.DEBUG) e.printStackTrace()
            }
        }
    }

    @JavascriptInterface
    fun openExternalBrowser(url: String) {
        runOnUiSafe {
            externalUrlOpener(url)
        }
    }

    @JavascriptInterface
    fun showNativeToast(message: String) {
        val safeMsg = message.trim().take(140)
        if (safeMsg.isEmpty()) return
        runOnUiSafe {
            Toast.makeText(activity, safeMsg, Toast.LENGTH_SHORT).show()
        }
    }

    @JavascriptInterface
    fun syncMaintAlertSummary(
        carName: String,
        alertCount: Int,
        topItemName: String,
        topPct: Int,
        enabled: Boolean
    ) {
        try {
            val appCtx = activity.applicationContext
            val prefs = appCtx.getSharedPreferences(AppNotificationHelper.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit {
                putString("carName", carName.take(60))
                putInt("alertCount", alertCount.coerceAtLeast(0))
                putString("topItemName", topItemName.take(60))
                putInt("topPct", topPct.coerceIn(0, 999))
                putBoolean("enabled", enabled)
            }
        } catch (e: Exception) {
            Log.e("PartsNoteBridge", "syncMaintAlertSummary failed", e)
        }
    }

    @JavascriptInterface
    fun syncMaintAlertDetail(
        itemKey: String,
        itemName: String,
        currentPct: Int,
        remainPct: Int,
        metricText: String,
        alertCount: Int,
        enabled: Boolean
    ) {
        try {
            val appCtx = activity.applicationContext
            val safeKey = itemKey.trim().take(60)
            val safeName = itemName.trim().take(60)
            val safePct = currentPct.coerceIn(0, 999)
            val safeRemain = remainPct.coerceIn(0, 100)
            val safeMetric = metricText.trim().take(60)
            val safeCount = alertCount.coerceAtLeast(0)
            val prefs = appCtx.getSharedPreferences(AppNotificationHelper.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit {
                putString("topItemKey", safeKey)
                putString("topItemName", safeName)
                putInt("topPct", safePct)
                putInt("remainPct", safeRemain)
                putString("metricText", safeMetric)
                putInt("alertCount", safeCount)
                putBoolean("enabled", enabled)
            }
            if (AppNotificationHelper.shouldTriggerMaintThreshold(enabled, safeCount, safePct)) {
                AppNotificationHelper.evaluateAndDeliverOrScheduleMaintAlert(appCtx)
            }
        } catch (e: Exception) {
            Log.e("PartsNoteBridge", "syncMaintAlertDetail failed", e)
        }
    }

    @JavascriptInterface
    fun exportJsonFile(fileName: String, jsonContent: String) {
        runOnUiSafe {
            documentCoordinator.launchExportJson(fileName, jsonContent)
        }
    }

    @JavascriptInterface
    fun importJsonFile() {
        runOnUiSafe {
            documentCoordinator.launchImportJson()
        }
    }

    @JavascriptInterface
    fun setMaintAlertEnabled(enabled: Boolean) {
        try {
            val appCtx = activity.applicationContext
            val prefs = appCtx.getSharedPreferences(AppNotificationHelper.PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit { putBoolean("enabled", enabled) }
        } catch (e: Exception) {
            Log.e("PartsNoteBridge", "setMaintAlertEnabled failed", e)
        }
    }

    @JavascriptInterface
    fun isNotificationPermissionGranted(): Boolean {
        return try {
            (activity as? MainActivity)?.isNotificationPermissionGranted() ?: true
        } catch (e: Exception) {
            Log.e("PartsNoteBridge", "isNotificationPermissionGranted failed", e)
            true
        }
    }

    @JavascriptInterface
    fun requestNotificationPermission() {
        runOnUiSafe {
            (activity as? MainActivity)?.requestNotificationPermissionIfNeeded()
        }
    }

    // 임시 알림 테스트용
    @JavascriptInterface
    fun triggerTestNotification(kind: String) {
        runOnUiSafe {
            try {
                val mainAct = activity as? MainActivity
                if (mainAct != null && !mainAct.isNotificationPermissionGranted()) {
                    mainAct.requestNotificationPermissionIfNeeded()
                    Toast.makeText(activity, "알림 권한을 허용한 뒤 다시 눌러 주세요", Toast.LENGTH_SHORT).show()
                    return@runOnUiSafe
                }
                AppNotificationHelper.showTestNotification(
                    activity.applicationContext,
                    kind.trim().take(20),
                )
            } catch (e: Exception) {
                Log.e("PartsNoteBridge", "triggerTestNotification failed", e)
            }
        }
    }

    @JavascriptInterface
    fun isSystemDarkMode(): Boolean {
        return try {
            val mask = activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
            mask == Configuration.UI_MODE_NIGHT_YES
        } catch (_: Exception) {
            false
        }
    }

    @JavascriptInterface
    fun setSystemBarsDarkMode(isDark: Boolean) {
        runOnUiSafe {
            (activity as? MainActivity)?.applySystemBarsTheme(isDark)
        }
    }

    /**
     * v2.3.8: 대리점 제시 탭 · 통화 브리핑 모달 화면 꺼짐 방지
     * - Android WebView는 웹 navigator.wakeLock 지원이 기기별로 불안정하므로
     *   네이티브 FLAG_KEEP_SCREEN_ON 플래그로 확실하게 제어합니다.
     * - 별도 권한(WAKE_LOCK) 없이 액티비티가 전면에 있을 때만 유효합니다.
     */
    @JavascriptInterface
    fun setKeepScreenOn(enabled: Boolean) {
        runOnUiSafe {
            if (enabled) {
                activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            } else {
                activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            }
        }
    }

    @JavascriptInterface
    fun hideSoftKeyboard() {
        runOnUiSafe {
            (activity as? MainActivity)?.hideSoftKeyboard()
        }
    }

    @JavascriptInterface
    fun logWebError(source: String, message: String) {
        try {
            val safeSrc = source.trim().take(60)
            val safeMsg = message.trim().take(400)
            Log.e("PartsNoteJsError", "[$safeSrc] $safeMsg")
            Log.e("PartsNoteDiag", "web_error[$safeSrc] $safeMsg")
            activity.applicationContext
                .getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE)
                .edit {
                    putLong("lastJsErrorAt", System.currentTimeMillis())
                    putString("lastJsErrorSource", safeSrc)
                    putString("lastJsErrorMsg", safeMsg)
                }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun logLifecycleBreadcrumb(step: String) {
        try {
            val safeStep = step.trim().take(80)
            if (safeStep.isEmpty()) return
            Log.w("PartsNoteDiag", "web_step=$safeStep")
            activity.applicationContext
                .getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE)
                .edit {
                    putString("lastWebStep", safeStep)
                    putLong("lastWebStepAt", System.currentTimeMillis())
                }
        } catch (_: Exception) {
        }
    }

    @JavascriptInterface
    fun saveCriticalStateSync(carsJson: String, activeCarId: String): Boolean {
        return try {
            val safeJson = carsJson.trim()
            if (safeJson.isEmpty() || safeJson.length > 512 * 1024) return false
            val parsedCars = JSONArray(safeJson)
            val safeActiveId = activeCarId.trim().take(80)
            val prefs = activity.applicationContext.getSharedPreferences(
                "partsnote_critical_state",
                Context.MODE_PRIVATE
            )
            prefs.edit(commit = true) {
                putString("myCarsJson", parsedCars.toString())
                putString("activeCarId", safeActiveId)
                putLong("savedAt", System.currentTimeMillis())
            }
            Log.w("PartsNoteDiag", "critical_state_saved count=${parsedCars.length()}")
            true
        } catch (e: Exception) {
            Log.e("PartsNoteDiag", "saveCriticalStateSync failed", e)
            false
        }
    }

    @JavascriptInterface
    fun loadCriticalStateSync(): String {
        return try {
            val prefs = activity.applicationContext.getSharedPreferences(
                "partsnote_critical_state",
                Context.MODE_PRIVATE
            )
            val carsRaw = prefs.getString("myCarsJson", "") ?: ""
            if (carsRaw.isEmpty()) return ""
            val activeId = prefs.getString("activeCarId", "") ?: ""
            JSONObject().apply {
                put("myCars", JSONArray(carsRaw))
                put("activeCarId", activeId)
            }.toString()
        } catch (e: Exception) {
            Log.e("PartsNoteDiag", "loadCriticalStateSync failed", e)
            ""
        }
    }
}
