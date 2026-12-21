package com.cosmo.partsnote

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.InputMethodManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.snackbar.Snackbar
import java.util.concurrent.Executors
import kotlin.math.roundToInt

/**
 * 파츠노트 메인 액티비티 (v2.2.39 리팩토링)
 * - 역할 분리:
 *   1) MainActivity: 생명주기, 스플래시, Edge-to-Edge 시스템 바 여백, 뒤로가기 2회 종료 오케스트레이션
 *   2) WebViewConfigurator: 보안 WebSettings, AssetLoader, WebViewClient/ChromeClient, 외부 URL 화이트리스트, 카메라 권한
 *   3) NativeDocumentCoordinator: SAF JSON 백업 내보내기/불러오기 및 웹 파일 선택기
 *   4) WebAppBridge: WebView <-> Android @JavascriptInterface 브릿지
 */
class MainActivity : AppCompatActivity() {

    private lateinit var windowShell: FrameLayout
    private lateinit var rootContainer: FrameLayout
    private lateinit var statusBarScrimView: View
    private lateinit var webView: WebView
    private lateinit var bridge: WebAppBridge
    private lateinit var documentCoordinator: NativeDocumentCoordinator
    private lateinit var cameraPermissionCoordinator: CameraPermissionCoordinator

    private val mainHandler = Handler(Looper.getMainLooper())
    private val splashTimeoutRunnable = Runnable { isWebViewReady = true }

    private var lastBackPressedAt: Long = 0L
    private var renderCrashRecoveryCount: Int = 0
    private var lastRenderCrashAtMs: Long = 0L
    private var isThemeDark: Boolean = false
    private var lastBarsBottomPx: Int = 0
    private var imeInsetsSeenOnApi30: Boolean = false
    private var globalLayoutListener: ViewTreeObserver.OnGlobalLayoutListener? = null
    private val visibleRect = Rect()

    @Volatile
    private var pendingMaintDeepLinkKey: String = ""

    @Volatile
    private var isWebViewReady: Boolean = false
    @Volatile
    private var lastImeVisible: Boolean = false
    @Volatile
    private var lastImeCssPx: Int = 0

    companion object {
        @Volatile
        private var uncaughtHandlerInstalled: Boolean = false
        private const val CAMERA_PERMISSION_REQ_CODE = 1001
        private const val NOTIF_PERMISSION_REQ_CODE = 1002
        private const val SPLASH_FALLBACK_TIMEOUT_MS = 900L
        private const val BACK_EXIT_INTERVAL_MS = 2000L
        // OS 다크모드(values-night)와 무관하게 앱 내 테마 선택과 일치하는 고정 시스템바 색상 (v3.1 Bento Pulse)
        private const val LIGHT_STATUS_BAR_BG: Int = 0xFFF2F4F7.toInt()
        private const val LIGHT_NAV_BAR_BG: Int = 0xFFF2F4F7.toInt()
        private const val LIGHT_CANVAS_BG: Int = 0xFFF2F4F7.toInt()
        private const val DARK_STATUS_BAR_BG: Int = 0xFF0B0D12.toInt()
        private const val DARK_NAV_BAR_BG: Int = 0xFF0B0D12.toInt()
        private const val DARK_CANVAS_BG: Int = 0xFF0B0D12.toInt()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        setupSplashScreen()
        super.onCreate(savedInstanceState)
        installUncaughtExceptionLogger()
        recordDiagEvent("onCreate hasSavedState=${savedInstanceState != null}")

        setupEdgeToEdgeSystemBars()
        // 보안 규칙 준수: 릴리스 빌드(BuildConfig.DEBUG == false)에서는 WebView 원격 디버깅을 완전 비활성화
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        setupRootAndWebView()
        setupCoordinatorsAndBridge()
        setupBackPressHandler()
        setupNotificationsAndWorkers()
        captureNotificationDeepLink(intent)

        webView.loadUrl(WebViewConfigurator.APP_ENTRY_URL)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        captureNotificationDeepLink(intent)
        if (isWebViewReady) {
            dispatchPendingMaintDeepLink()
        }
    }

    private fun captureNotificationDeepLink(sourceIntent: Intent?) {
        val rawKey = sourceIntent?.getStringExtra(AppNotificationHelper.EXTRA_MAINT_ITEM_KEY)?.trim().orEmpty()
        if (rawKey.isEmpty()) return
        val safeKey = rawKey.replace(Regex("[^A-Za-z0-9_\\-]"), "").take(60)
        if (safeKey.isEmpty()) return
        pendingMaintDeepLinkKey = safeKey
        sourceIntent?.removeExtra(AppNotificationHelper.EXTRA_MAINT_ITEM_KEY)
        AppNotificationHelper.markMaintAlertAcknowledged(applicationContext, safeKey)
    }

    private fun dispatchPendingMaintDeepLink() {
        val key = pendingMaintDeepLinkKey
        if (key.isEmpty()) return
        if (!::webView.isInitialized || isFinishing || isDestroyed) return
        pendingMaintDeepLinkKey = ""
        webView.post {
            if (::webView.isInitialized && !isFinishing && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.onNativeOpenMaintDetail && window.onNativeOpenMaintDetail('$key');",
                    null
                )
            }
        }
    }

    private fun setupSplashScreen() {
        val splashScreen = installSplashScreen()
        splashScreen.setKeepOnScreenCondition { !isWebViewReady }
        mainHandler.postDelayed(splashTimeoutRunnable, SPLASH_FALLBACK_TIMEOUT_MS)
    }

    fun applySystemBarsTheme(isDark: Boolean) {
        isThemeDark = isDark
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            // 라이트 상단바(#F2F4F7)는 어두운 아이콘, 다크 상단바(#0B0D12)는 밝은 아이콘으로 테마에 맞춰 정확히 동기화
            val statusBgColor = if (isDark) DARK_STATUS_BAR_BG else LIGHT_STATUS_BAR_BG
            val navColor = if (isDark) DARK_NAV_BAR_BG else LIGHT_NAV_BAR_BG
            val canvasColor = if (isDark) DARK_CANVAS_BG else LIGHT_CANVAS_BG
            enableEdgeToEdge(
                statusBarStyle = if (isDark) SystemBarStyle.dark(statusBgColor) else SystemBarStyle.light(statusBgColor, statusBgColor),
                navigationBarStyle = if (isDark) SystemBarStyle.dark(navColor) else SystemBarStyle.light(navColor, navColor),
            )
            WindowCompat.getInsetsController(window, window.decorView).apply {
                isAppearanceLightStatusBars = !isDark
                isAppearanceLightNavigationBars = !isDark
            }
            if (::windowShell.isInitialized) windowShell.setBackgroundColor(navColor)
            if (::rootContainer.isInitialized) rootContainer.setBackgroundColor(navColor)
            if (::statusBarScrimView.isInitialized) statusBarScrimView.setBackgroundColor(statusBgColor)
            if (::webView.isInitialized) webView.setBackgroundColor(canvasColor)
        }
    }


    private fun setupEdgeToEdgeSystemBars() {
        val isSystemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val statusBarBgColor = if (isSystemDark) DARK_STATUS_BAR_BG else LIGHT_STATUS_BAR_BG
        val navBarBgColor = if (isSystemDark) DARK_NAV_BAR_BG else LIGHT_NAV_BAR_BG
        enableEdgeToEdge(
            statusBarStyle = if (isSystemDark) SystemBarStyle.dark(statusBarBgColor) else SystemBarStyle.light(statusBarBgColor, statusBarBgColor),
            navigationBarStyle = if (isSystemDark) SystemBarStyle.dark(navBarBgColor) else SystemBarStyle.light(navBarBgColor, navBarBgColor),
        )
    }

    private fun setupRootAndWebView() {
        val isSystemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        isThemeDark = isSystemDark
        val initialStatusBg = if (isSystemDark) DARK_STATUS_BAR_BG else LIGHT_STATUS_BAR_BG
        val initialNavBg = if (isSystemDark) DARK_NAV_BAR_BG else LIGHT_NAV_BAR_BG
        val initialCanvasBg = if (isSystemDark) DARK_CANVAS_BG else LIGHT_CANVAS_BG

        windowShell = FrameLayout(this).apply {
            setBackgroundColor(initialNavBg)
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        rootContainer = FrameLayout(this).apply {
            setBackgroundColor(initialNavBg)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }

        webView = createWebViewInstance(initialCanvasBg)

        statusBarScrimView = View(this).apply {
            setBackgroundColor(initialStatusBg)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                0,
                Gravity.TOP
            )
        }

        rootContainer.addView(webView)
        windowShell.addView(rootContainer)
        windowShell.addView(statusBarScrimView)
        setContentView(windowShell)

        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime())
            val ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime())
            var effectiveImePx = if (imeVisible) (ime.bottom - bars.bottom).coerceAtLeast(0) else 0
            lastBarsBottomPx = bars.bottom
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && (imeVisible || ime.bottom > 0)) {
                imeInsetsSeenOnApi30 = true
            }
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            if (effectiveImePx == 0) {
                window.decorView.getWindowVisibleDisplayFrame(visibleRect)
                val rootHeight = window.decorView.rootView.height
                if (rootHeight > 0 && visibleRect.bottom in 1 until rootHeight) {
                    val fallbackGap = (rootHeight - visibleRect.bottom - bars.bottom).coerceAtLeast(0)
                    if (fallbackGap > (100 * density).roundToInt()) {
                        effectiveImePx = fallbackGap
                    }
                }
            }

            // WebView 부모 FrameLayout에 시스템바 패딩을 적용하고 상단 스크림 높이를 bars.top과 일치화
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            val scrimLp = statusBarScrimView.layoutParams as FrameLayout.LayoutParams
            if (scrimLp.height != bars.top) {
                scrimLp.height = bars.top
                statusBarScrimView.layoutParams = scrimLp
            }

            val imeCssPx = (effectiveImePx / density).roundToInt()
            notifyWebKeyboardInset(imeCssPx > 0, imeCssPx)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)

        val listener = ViewTreeObserver.OnGlobalLayoutListener {
            if (isFinishing || isDestroyed || isInMultiWindowMode) return@OnGlobalLayoutListener
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && imeInsetsSeenOnApi30) {
                return@OnGlobalLayoutListener
            }
            window.decorView.getWindowVisibleDisplayFrame(visibleRect)
            val rootHeight = window.decorView.rootView.height
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            if (rootHeight > 0 && visibleRect.bottom in 1..rootHeight) {
                val gap = (rootHeight - visibleRect.bottom - lastBarsBottomPx).coerceAtLeast(0)
                val open = gap > (100 * density).roundToInt()
                val imeCssPx = if (open) (gap / density).roundToInt() else 0
                notifyWebKeyboardInset(open, imeCssPx)
            }
        }
        globalLayoutListener = listener
        window.decorView.viewTreeObserver.addOnGlobalLayoutListener(listener)
    }

    private fun recordDiagEvent(event: String, commitSync: Boolean = false) {
        try {
            Log.w("PartsNoteDiag", event)
            applicationContext.getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE).edit(commit = commitSync) {
                putString("lastLifecycleEvent", event.take(180))
                putLong("lastLifecycleAt", System.currentTimeMillis())
            }
        } catch (_: Throwable) {
        }
    }

    private fun installUncaughtExceptionLogger() {
        if (uncaughtHandlerInstalled) return
        uncaughtHandlerInstalled = true
        val appCtx = applicationContext
        val prevHandler = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                Log.e("PartsNoteCrash", "Uncaught exception on thread=${thread.name}", throwable)
                Log.e("PartsNoteDiag", "uncaught thread=${thread.name}", throwable)
                appCtx.getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE).edit(commit = true) {
                    putLong("lastUncaughtAt", System.currentTimeMillis())
                    putString("lastUncaughtClass", throwable.javaClass.name)
                    putString("lastUncaughtMsg", (throwable.message ?: "").take(240))
                    putString("lastUncaughtStack", Log.getStackTraceString(throwable).take(1500))
                }
            } catch (_: Throwable) {
            }
            prevHandler?.uncaughtException(thread, throwable)
        }
    }

    fun hideSoftKeyboard() {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            if (::webView.isInitialized) {
                webView.clearFocus()
            }
            if (::rootContainer.isInitialized) {
                rootContainer.isFocusableInTouchMode = true
                rootContainer.requestFocus()
            }
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return@runOnUiThread
            val token = currentFocus?.windowToken
                ?: if (::webView.isInitialized) webView.windowToken else window.decorView.windowToken
            if (token != null) {
                imm.hideSoftInputFromWindow(token, 0)
            }
        }
    }

    private fun createWebViewInstance(canvasBg: Int): WebView {
        return WebView(this).apply {
            setBackgroundColor(canvasBg)
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        }
    }

    private fun dispatchWebKeyboardInset(visible: Boolean, imeCssPx: Int) {
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                if (::webView.isInitialized && !isFinishing && !isDestroyed) {
                    webView.evaluateJavascript(
                        "window.onNativeKeyboardInset && window.onNativeKeyboardInset($visible, $imeCssPx);",
                        null
                    )
                }
            }
        }
    }

    private fun notifyWebKeyboardInset(visible: Boolean, imeCssPx: Int, force: Boolean = false) {
        val safePx = if (visible) imeCssPx.coerceAtLeast(0) else 0
        val effectiveVisible = visible && safePx > 0
        if (!force && effectiveVisible == lastImeVisible && safePx == lastImeCssPx) return
        lastImeVisible = effectiveVisible
        lastImeCssPx = safePx
        dispatchWebKeyboardInset(effectiveVisible, safePx)
    }

    private fun setupCoordinatorsAndBridge() {
        documentCoordinator = NativeDocumentCoordinator(
            activity = this,
            webViewProvider = { webView }
        )

        cameraPermissionCoordinator = CameraPermissionCoordinator(
            activity = this,
            rootContainerProvider = { rootContainer },
            requestCode = CAMERA_PERMISSION_REQ_CODE
        )

        bridge = WebAppBridge(
            activity = this,
            webViewProvider = { webView },
            documentCoordinator = documentCoordinator,
            externalUrlOpener = { url -> ExternalUrlPolicy.openSafeExternalUrl(this, url) }
        )

        attachWebViewConfig(webView)
    }

    private fun attachWebViewConfig(targetWebView: WebView) {
        WebViewConfigurator.configure(
            activity = this,
            webView = targetWebView,
            bridge = bridge,
            documentCoordinator = documentCoordinator,
            cameraPermissionCoordinator = cameraPermissionCoordinator,
            onFirstPageFinished = {
                isWebViewReady = true
                if (lastImeVisible) notifyWebKeyboardInset(true, lastImeCssPx, force = true)
                dispatchPendingMaintDeepLink()
            },
            onRenderProcessGoneCallback = { didCrash, priority ->
                recreateWebViewAfterRenderCrash(didCrash, priority)
            }
        )
    }

    private fun recreateWebViewAfterRenderCrash(didCrash: Boolean, priority: Int): Boolean {
        if (isFinishing || isDestroyed) return false
        val now = System.currentTimeMillis()
        renderCrashRecoveryCount = if (now - lastRenderCrashAtMs <= 30_000L) {
            renderCrashRecoveryCount + 1
        } else {
            1
        }
        lastRenderCrashAtMs = now
        if (renderCrashRecoveryCount > 2) {
            Log.e(
                "PartsNoteActivity",
                "Repeated WebView renderer crash ($renderCrashRecoveryCount, didCrash=$didCrash, priority=$priority)"
            )
            Log.e(
                "PartsNoteDiag",
                "renderer_crash_limit count=$renderCrashRecoveryCount didCrash=$didCrash priority=$priority"
            )
            return false
        }
        Log.e(
            "PartsNoteActivity",
            "Recovering WebView after renderer exit (attempt=$renderCrashRecoveryCount, didCrash=$didCrash, priority=$priority)"
        )
        Log.e(
            "PartsNoteDiag",
            "recreateWebViewAfterRenderCrash attempt=$renderCrashRecoveryCount didCrash=$didCrash priority=$priority"
        )
        isWebViewReady = false
        lastImeVisible = false
        lastImeCssPx = 0
        if (::webView.isInitialized) {
            try {
                webView.removeJavascriptInterface("AndroidBridge")
                webView.webViewClient = WebViewClient()
                (webView.parent as? ViewGroup)?.removeView(webView)
                webView.stopLoading()
                webView.destroy()
            } catch (e: Exception) {
                Log.e("PartsNoteActivity", "Failed tearing down crashed WebView", e)
            }
        }
        val canvasBg = if (isThemeDark) DARK_CANVAS_BG else LIGHT_CANVAS_BG
        val nextWebView = createWebViewInstance(canvasBg)
        webView = nextWebView
        rootContainer.addView(nextWebView, 0)
        attachWebViewConfig(nextWebView)
        mainHandler.post {
            if (!isFinishing && !isDestroyed && ::webView.isInitialized) {
                webView.loadUrl(WebViewConfigurator.APP_ENTRY_URL)
            }
        }
        return true
    }

    private fun setupBackPressHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!::webView.isInitialized || isFinishing || isDestroyed) return
                webView.evaluateJavascript(
                    "(window.handleAndroidHardwareBack && window.handleAndroidHardwareBack()) ? 'HANDLED' : 'EXIT'"
                ) { result ->
                    if (isFinishing || isDestroyed) return@evaluateJavascript
                    val trimmed = result?.trim()
                    if (trimmed == "\"EXIT\"") {
                        val now = System.currentTimeMillis()
                        if (now - lastBackPressedAt <= BACK_EXIT_INTERVAL_MS) {
                            recordDiagEvent("back_exit_confirmed", commitSync = true)
                            finish()
                        } else {
                            lastBackPressedAt = now
                            recordDiagEvent("back_exit_first_press")
                            Toast.makeText(
                                this@MainActivity,
                                getString(R.string.back_press_exit_toast),
                                Toast.LENGTH_SHORT
                            ).show()
                        }
                    }
                }
            }
        })
    }

    private fun setupNotificationsAndWorkers() {
        // 앱 초기 진입 시 알림 권한을 강제로 띄우지 않고 채널·워커만 백그라운드 비동기 초기화 후 즉시 스레드 종료
        val appCtx = applicationContext
        val initExecutor = Executors.newSingleThreadExecutor()
        initExecutor.execute {
            try {
                AppNotificationHelper.ensureChannel(appCtx)
                AppNotificationHelper.scheduleFixedWeeklyMileageReminder(appCtx)
                AppNotificationHelper.scheduleDailyMaintAlertCheck(appCtx)
            } catch (t: Throwable) {
                if (BuildConfig.DEBUG) t.printStackTrace()
            } finally {
                initExecutor.shutdown()
            }
        }
    }

    fun isNotificationPermissionGranted(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun openAppNotificationSettings() {
        val notifSettingsIntent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            startActivity(notifSettingsIntent)
        } catch (_: ActivityNotFoundException) {
            val detailIntent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", packageName, null)
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                startActivity(detailIntent)
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(
                    this,
                    getString(R.string.notif_permission_permanently_denied),
                    Toast.LENGTH_LONG
                ).show()
            }
        }
    }

    private fun notifyWebNotificationPermissionState(granted: Boolean) {
        if (!granted) {
            applicationContext
                .getSharedPreferences(AppNotificationHelper.PREFS_NAME, MODE_PRIVATE)
                .edit { putBoolean("enabled", false) }
        }
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                if (::webView.isInitialized && !isFinishing && !isDestroyed) {
                    webView.evaluateJavascript(
                        "window.onNativeNotificationPermissionResult && window.onNativeNotificationPermissionResult($granted);",
                        null
                    )
                }
            }
        }
    }

    fun requestNotificationPermissionIfNeeded() {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            AppNotificationHelper.ensureChannel(this)
            if (isNotificationPermissionGranted()) {
                notifyWebNotificationPermissionState(true)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    NOTIF_PERMISSION_REQ_CODE
                )
            }
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == NOTIF_PERMISSION_REQ_CODE) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            notifyWebNotificationPermissionState(granted)
            if (!granted) {
                val permanentlyDenied = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    !ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS)
                if (permanentlyDenied && ::rootContainer.isInitialized) {
                    Snackbar.make(
                        rootContainer,
                        getString(R.string.notif_permission_permanently_denied),
                        Snackbar.LENGTH_LONG
                    ).setAction(getString(R.string.action_open_settings)) {
                        openAppNotificationSettings()
                    }.show()
                } else {
                    Toast.makeText(
                        this,
                        getString(R.string.notif_permission_denied_toast),
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
            return
        }
        if (::cameraPermissionCoordinator.isInitialized) {
            cameraPermissionCoordinator.onRequestPermissionsResult(requestCode, grantResults)
        }
    }

    override fun onPause() {
        recordDiagEvent("onPause isFinishing=$isFinishing")
        super.onPause()
        if (::webView.isInitialized) {
            webView.evaluateJavascript("window.flushPersistAllState && window.flushPersistAllState();", null)
            webView.onPause()
        }
    }

    override fun onStop() {
        recordDiagEvent("onStop isFinishing=$isFinishing")
        super.onStop()
    }

    override fun finish() {
        val trace = Log.getStackTraceString(Throwable("finish_trace")).take(1200)
        Log.w("PartsNoteDiag", "finish() called isFinishing=$isFinishing\n$trace")
        try {
            applicationContext.getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE).edit(commit = true) {
                putLong("lastFinishAt", System.currentTimeMillis())
                putString("lastFinishStack", trace)
            }
        } catch (_: Throwable) {
        }
        super.finish()
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.onResume()
        }
        if (!isNotificationPermissionGranted()) {
            notifyWebNotificationPermissionState(false)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        recordDiagEvent("onConfigurationChanged uiMode=${newConfig.uiMode}")
        if (::rootContainer.isInitialized) {
            ViewCompat.requestApplyInsets(rootContainer)
        }
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                webView.evaluateJavascript("window.applyAppThemeMode && window.applyAppThemeMode()", null)
            }
        }
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        Log.w("PartsNoteActivity", "onTrimMemory level=$level")
        Log.w("PartsNoteDiag", "onTrimMemory level=$level")
        try {
            applicationContext.getSharedPreferences("partsnote_diag", Context.MODE_PRIVATE).edit {
                putInt("lastTrimMemoryLevel", level)
                putLong("lastTrimMemoryAt", System.currentTimeMillis())
            }
        } catch (_: Throwable) {
        }
    }

    override fun onDestroy() {
        recordDiagEvent("onDestroy isFinishing=$isFinishing isChangingConfig=$isChangingConfigurations", commitSync = true)
        mainHandler.removeCallbacks(splashTimeoutRunnable)
        globalLayoutListener?.let { listener ->
            val vto = window.decorView.viewTreeObserver
            if (vto.isAlive) vto.removeOnGlobalLayoutListener(listener)
        }
        globalLayoutListener = null
        if (::cameraPermissionCoordinator.isInitialized) {
            cameraPermissionCoordinator.cleanup()
        }
        if (::documentCoordinator.isInitialized) {
            documentCoordinator.cleanup()
        }
        if (::webView.isInitialized) {
            webView.removeJavascriptInterface("AndroidBridge")
            (webView.parent as? ViewGroup)?.removeView(webView)
            webView.stopLoading()
            webView.clearHistory()
            webView.destroy()
        }
        super.onDestroy()
    }
}
