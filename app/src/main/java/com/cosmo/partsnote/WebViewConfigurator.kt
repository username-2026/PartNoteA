package com.cosmo.partsnote

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import android.util.Log
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.core.net.toUri
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewFeature
import com.google.android.material.snackbar.Snackbar
import java.net.URI

/**
 * 외부 브라우저 열기 HTTPS 화이트리스트 보안 정책
 */
object ExternalUrlPolicy {
    internal val ALLOWED_HOSTS = setOf("www.mobis-as.com", "mobis-as.com", "wpc.mobis.co.kr")

    /**
     * 순수 JVM 단위 테스트 및 런타임 공용 검증: 오직 허용된 HTTPS 도메인만 통과시킵니다.
     */
    internal fun isAllowedExternalUrl(rawUrl: String): Boolean {
        val trimmed = rawUrl.trim()
        if (trimmed.isEmpty()) return false
        return try {
            val parsed = URI(trimmed)
            val scheme = parsed.scheme?.lowercase() ?: return false
            val host = parsed.host?.lowercase() ?: return false
            scheme == "https" && host in ALLOWED_HOSTS
        } catch (_: Exception) {
            false
        }
    }

    fun openSafeExternalUrl(activity: AppCompatActivity, rawUrl: String) {
        try {
            if (!isAllowedExternalUrl(rawUrl)) return
            val uri = rawUrl.trim().toUri()
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            activity.startActivity(intent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(activity, activity.getString(R.string.no_browser_app_toast), Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            if (BuildConfig.DEBUG) e.printStackTrace()
        }
    }
}

/**
 * WebView 카메라 런타임 권한 요청 및 영구 거절(설정 이동 Snackbar) 안내 코디네이터
 */
class CameraPermissionCoordinator(
    private val activity: AppCompatActivity,
    private val rootContainerProvider: () -> View,
    private val requestCode: Int
) {
    private var pendingCameraPermissionRequest: PermissionRequest? = null

    fun handleWebPermissionRequest(request: PermissionRequest) {
        activity.runOnUiThread {
            val wantsCamera = request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)
            if (!wantsCamera) {
                request.deny()
                return@runOnUiThread
            }
            if (ContextCompat.checkSelfPermission(activity, Manifest.permission.CAMERA)
                == PackageManager.PERMISSION_GRANTED
            ) {
                request.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            } else {
                pendingCameraPermissionRequest?.deny()
                pendingCameraPermissionRequest = request
                ActivityCompat.requestPermissions(
                    activity,
                    arrayOf(Manifest.permission.CAMERA),
                    requestCode
                )
            }
        }
    }

    fun onRequestPermissionsResult(code: Int, grantResults: IntArray) {
        if (code != requestCode) return
        val req = pendingCameraPermissionRequest
        pendingCameraPermissionRequest = null
        if (req == null) return

        if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            req.grant(arrayOf(PermissionRequest.RESOURCE_VIDEO_CAPTURE))
            return
        }

        req.deny()
        if (activity.isFinishing || activity.isDestroyed) return
        val permanentlyDenied = !ActivityCompat.shouldShowRequestPermissionRationale(
            activity,
            Manifest.permission.CAMERA
        )
        if (permanentlyDenied) {
            Snackbar.make(
                rootContainerProvider(),
                activity.getString(R.string.camera_permission_permanently_denied),
                Snackbar.LENGTH_LONG
            ).setAction(activity.getString(R.string.action_open_settings)) {
                openAppSettings()
            }.show()
        } else {
            Toast.makeText(
                activity,
                activity.getString(R.string.camera_permission_denied_toast),
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    private fun openAppSettings() {
        val settingsIntent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", activity.packageName, null)
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            activity.startActivity(settingsIntent)
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(
                activity,
                activity.getString(R.string.camera_permission_permanently_denied),
                Toast.LENGTH_LONG
            ).show()
        }
    }

    fun cleanup() {
        pendingCameraPermissionRequest?.deny()
        pendingCameraPermissionRequest = null
    }
}

/**
 * WebView 보안 설정, WebViewAssetLoader, WebViewClient / WebChromeClient 조립 전담
 */
object WebViewConfigurator {
    private const val APP_INTERNAL_HOST = "appassets.androidplatform.net"
    const val APP_ENTRY_URL = "https://$APP_INTERNAL_HOST/assets/index.html"

    @SuppressLint("SetJavaScriptEnabled")
    fun configure(
        activity: AppCompatActivity,
        webView: WebView,
        bridge: WebAppBridge,
        documentCoordinator: NativeDocumentCoordinator,
        cameraPermissionCoordinator: CameraPermissionCoordinator,
        onFirstPageFinished: () -> Unit,
        onRenderProcessGoneCallback: ((Boolean, Int) -> Boolean)? = null
    ) {
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(activity))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            // 보안 강화: 로컬 파일 시스템 직접 접근 및 혼합 콘텐츠(HTTP) 완전 차단
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.settings, false)
        }
        @Suppress("DEPRECATION")
        if (WebViewFeature.isFeatureSupported(WebViewFeature.FORCE_DARK)) {
            WebSettingsCompat.setForceDark(webView.settings, WebSettingsCompat.FORCE_DARK_OFF)
        }

        // 길게 누르기: 입력창(붙여넣기 메뉴)이 아닌 곳에서는 WebView 기본 롱프레스(선택·컨텍스트 메뉴·진동)를 소비합니다.
        // 기본 처리가 동작하면 웹 페이지 터치가 중간에 취소되어 장바구니 2초 롱프레스 선택이 끊깁니다.
        webView.setOnLongClickListener { v ->
            val hitType = (v as? WebView)?.hitTestResult?.type ?: WebView.HitTestResult.UNKNOWN_TYPE
            hitType != WebView.HitTestResult.EDIT_TEXT_TYPE
        }

        webView.addJavascriptInterface(bridge, "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url
                if (uri.scheme == "https" && uri.host == APP_INTERNAL_HOST) {
                    return false
                }
                if (uri.scheme == "https") {
                    ExternalUrlPolicy.openSafeExternalUrl(activity, uri.toString())
                }
                return true
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                onFirstPageFinished()
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?
            ): Boolean {
                val didCrash = detail?.didCrash() ?: false
                val priority = detail?.rendererPriorityAtExit() ?: -1
                Log.e("PartsNoteWebView", "onRenderProcessGone didCrash=$didCrash priority=$priority")
                Log.e("PartsNoteDiag", "onRenderProcessGone didCrash=$didCrash priority=$priority")
                try {
                    activity.getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE).edit(commit = true) {
                        putLong("lastRenderCrashAt", System.currentTimeMillis())
                        putBoolean("lastRenderDidCrash", didCrash)
                        putInt("lastRenderPriority", priority)
                    }
                } catch (_: Exception) {
                }
                return onRenderProcessGoneCallback?.invoke(didCrash, priority) ?: false
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean = documentCoordinator.onShowWebFileChooser(filePathCallback, fileChooserParams)

            override fun onPermissionRequest(request: PermissionRequest) {
                cameraPermissionCoordinator.handleWebPermissionRequest(request)
            }

            override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                if (consoleMessage?.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.e(
                        "PartsNoteWebConsole",
                        "${consoleMessage.sourceId()}:${consoleMessage.lineNumber()} ${consoleMessage.message()}"
                    )
                }
                return super.onConsoleMessage(consoleMessage)
            }
        }
    }
}
