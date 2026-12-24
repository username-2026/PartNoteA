package com.cosmo.partsnote

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.LocaleList
import android.content.res.Configuration
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.text.InputType
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import java.util.Locale
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebView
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
import androidx.webkit.WebViewCompat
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
    private var webCanvasColor: Int = LIGHT_CANVAS_BG
    private val rendererGoneHistory = ArrayDeque<Long>()

    private val mainHandler = Handler(Looper.getMainLooper())
    private val splashTimeoutRunnable = Runnable { isWebViewReady = true }

    private var lastBackPressedAt: Long = 0L

    @Volatile
    private var pendingMaintDeepLinkKey: String = ""

    @Volatile
    private var isWebViewReady: Boolean = false
    @Volatile
    private var lastImeVisible: Boolean = false
    @Volatile
    private var lastImeCssPx: Int = 0
    private var legacyImeLayoutListener: ViewTreeObserver.OnGlobalLayoutListener? = null
    private val legacyImeVisibleRect = Rect()
    private val imeRecheck180 = Runnable { syncCurrentKeyboardInset(force = false) }
    private val imeRecheck380 = Runnable { syncCurrentKeyboardInset(force = false) }

    private fun scheduleLegacyImeRechecks() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) return
        mainHandler.removeCallbacks(imeRecheck180)
        mainHandler.removeCallbacks(imeRecheck380)
        mainHandler.postDelayed(imeRecheck180, 180L)
        mainHandler.postDelayed(imeRecheck380, 380L)
    }

    companion object {
        private const val TAG = "PartsNote"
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

        setupEdgeToEdgeSystemBars()
        // 보안 규칙 준수: 릴리스 빌드(BuildConfig.DEBUG == false)에서는 WebView 원격 디버깅을 완전 비활성화
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)

        setupRootAndWebView()
        setupCoordinatorsAndBridge()
        setupBackPressHandler()
        setupNotificationsAndWorkers()
        captureNotificationDeepLink(intent)

        Log.i(TAG, "WebView package: ${webViewPackageLabel()}")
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
            webCanvasColor = canvasColor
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
        val initialStatusBg = if (isSystemDark) DARK_STATUS_BAR_BG else LIGHT_STATUS_BAR_BG
        val initialNavBg = if (isSystemDark) DARK_NAV_BAR_BG else LIGHT_NAV_BAR_BG
        val initialCanvasBg = if (isSystemDark) DARK_CANVAS_BG else LIGHT_CANVAS_BG

        // WebView는 자체 setPadding()을 무시하므로 부모 rootContainer(FrameLayout)에 시스템 바 패딩을 적용하고,
        // 바깥 windowShell에 상단 상태바 스크림(#F2F4F7 / #0B0D12)을 분리 배치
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

        webCanvasColor = initialCanvasBg
        webView = createWebView(initialCanvasBg)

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
            val effectiveImePx = if (imeVisible) (ime.bottom - bars.bottom).coerceAtLeast(0) else 0

            // WebView 부모 FrameLayout에 시스템바 패딩을 적용하고 상단 스크림 높이를 bars.top과 일치화
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            val scrimLp = statusBarScrimView.layoutParams as FrameLayout.LayoutParams
            if (scrimLp.height != bars.top) {
                scrimLp.height = bars.top
                statusBarScrimView.layoutParams = scrimLp
            }

            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val imeCssPx = (effectiveImePx / density).roundToInt()
            notifyWebKeyboardInset(imeVisible && imeCssPx > 0, imeCssPx)
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)
        setupLegacyKeyboardInsetFallback()
    }

    private fun syncWebSystemFontScale() {
        val fontScale = resources.configuration.fontScale.coerceIn(0.85f, 2.5f)
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                if (::webView.isInitialized && !isFinishing && !isDestroyed) {
                    webView.evaluateJavascript(
                        "window.onNativeFontScale && window.onNativeFontScale($fontScale);",
                        null
                    )
                }
            }
        }
    }

    private fun syncCurrentKeyboardInset(force: Boolean = false) {
        if (!::rootContainer.isInitialized || isFinishing || isDestroyed) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val insets = ViewCompat.getRootWindowInsets(rootContainer)
            if (insets != null) {
                val bars = insets.getInsets(
                    WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
                )
                val imeVisible = insets.isVisible(WindowInsetsCompat.Type.ime())
                val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
                val effectiveImePx = if (imeVisible) (ime.bottom - bars.bottom).coerceAtLeast(0) else 0
                val density = resources.displayMetrics.density.coerceAtLeast(1f)
                val imeCssPx = (effectiveImePx / density).roundToInt()
                notifyWebKeyboardInset(imeVisible && imeCssPx > 0, imeCssPx, force = force)
            }
            ViewCompat.requestApplyInsets(rootContainer)
            return
        }
        if (isInMultiWindowMode) return
        window.decorView.getWindowVisibleDisplayFrame(legacyImeVisibleRect)
        val rootHeight = window.decorView.rootView.height
        if (rootHeight > 0) {
            val keypadHeight = rootHeight - legacyImeVisibleRect.bottom
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val imeVisible = keypadHeight > (rootHeight * 0.15f)
            val imeCssPx = if (imeVisible) (keypadHeight / density).roundToInt() else 0
            notifyWebKeyboardInset(imeVisible && imeCssPx > 0, imeCssPx, force = force)
        }
    }

    private fun setupLegacyKeyboardInsetFallback() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) return
        val listener = ViewTreeObserver.OnGlobalLayoutListener {
            if (isFinishing || isDestroyed || isInMultiWindowMode) return@OnGlobalLayoutListener
            window.decorView.getWindowVisibleDisplayFrame(legacyImeVisibleRect)
            val rootHeight = window.decorView.rootView.height
            if (rootHeight <= 0) return@OnGlobalLayoutListener
            val keypadHeight = rootHeight - legacyImeVisibleRect.bottom
            val density = resources.displayMetrics.density.coerceAtLeast(1f)
            val imeVisible = keypadHeight > (rootHeight * 0.15f)
            val imeCssPx = if (imeVisible) (keypadHeight / density).roundToInt() else 0
            notifyWebKeyboardInset(imeVisible && imeCssPx > 0, imeCssPx)
            if (imeVisible) scheduleLegacyImeRechecks()
        }
        legacyImeLayoutListener = listener
        window.decorView.viewTreeObserver.addOnGlobalLayoutListener(listener)
    }

    fun hideSoftKeyboard() {
        runOnUiThread {
            if (isFinishing || isDestroyed) return@runOnUiThread
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager ?: return@runOnUiThread
            val token = currentFocus?.windowToken
                ?: if (::webView.isInitialized) webView.windowToken else window.decorView.windowToken
            if (token != null) {
                imm.hideSoftInputFromWindow(token, 0)
            }
            if (::webView.isInitialized) {
                webView.clearFocus()
            }
            if (::rootContainer.isInitialized) {
                rootContainer.isFocusable = true
                rootContainer.isFocusableInTouchMode = true
                rootContainer.requestFocus()
            }
        }
    }

    private fun createWebView(canvasColor: Int): WebView = PartsNoteWebView(this).apply {
        setBackgroundColor(canvasColor)
        setLayerType(View.LAYER_TYPE_HARDWARE, null)
        layoutParams = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        )
    }

    fun setPreferAsciiIme(prefer: Boolean) {
        runOnUiThread {
            if (isFinishing || isDestroyed || !::webView.isInitialized) return@runOnUiThread
            val pnwv = webView as? PartsNoteWebView ?: return@runOnUiThread
            if (pnwv.preferAsciiIme == prefer) return@runOnUiThread
            pnwv.preferAsciiIme = prefer
            val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            imm?.restartInput(pnwv)
            if (prefer) scheduleLegacyImeRechecks()
        }
    }

    private class PartsNoteWebView(context: Context) : WebView(context) {
        @Volatile
        var preferAsciiIme: Boolean = false

        override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
            val ic = super.onCreateInputConnection(outAttrs)
            if (preferAsciiIme) {
                outAttrs.imeOptions = outAttrs.imeOptions or EditorInfo.IME_FLAG_FORCE_ASCII
                outAttrs.inputType = outAttrs.inputType or
                    InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS or
                    InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    outAttrs.hintLocales = LocaleList(Locale.US)
                }
            }
            return ic
        }
    }

    private fun notifyWebKeyboardInset(visible: Boolean, imeCssPx: Int, force: Boolean = false) {
        val safePx = if (visible) imeCssPx.coerceAtLeast(0) else 0
        val effectiveVisible = visible && safePx > 0
        if (!force && effectiveVisible == lastImeVisible && safePx == lastImeCssPx) return
        lastImeVisible = effectiveVisible
        lastImeCssPx = safePx
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                if (::webView.isInitialized && !isFinishing && !isDestroyed) {
                    webView.evaluateJavascript(
                        "window.onNativeKeyboardInset && window.onNativeKeyboardInset($effectiveVisible, $safePx);",
                        null
                    )
                }
            }
        }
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

        configureWebView()
    }

    private fun configureWebView() {
        WebViewConfigurator.configure(
            activity = this,
            webView = webView,
            bridge = bridge,
            documentCoordinator = documentCoordinator,
            cameraPermissionCoordinator = cameraPermissionCoordinator,
            onFirstPageFinished = {
                isWebViewReady = true
                syncWebSystemFontScale()
                syncCurrentKeyboardInset(force = true)
                dispatchPendingMaintDeepLink()
            },
            onRendererGone = ::handleRenderProcessGone
        )
    }

    private fun handleRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
        Log.w(
            TAG,
            "WebView renderer gone: didCrash=${detail.didCrash()}, " +
                "priorityAtExit=${detail.rendererPriorityAtExit()}, webView=${webViewPackageLabel()}"
        )
        if (view !== webView || isFinishing || isDestroyed) return true
        (view.parent as? ViewGroup)?.removeView(view)
        view.destroy()

        if (!RendererRecoveryPolicy.registerAndShouldRecover(rendererGoneHistory, SystemClock.elapsedRealtime())) {
            finish()
            return true
        }

        cameraPermissionCoordinator.cleanup()
        webView = createWebView(webCanvasColor)
        rootContainer.addView(webView, 0)
        configureWebView()
        webView.loadUrl(WebViewConfigurator.APP_ENTRY_URL)
        Toast.makeText(this, getString(R.string.webview_reloaded_toast), Toast.LENGTH_LONG).show()
        return true
    }

    private fun webViewPackageLabel(): String {
        val pkg = WebViewCompat.getCurrentWebViewPackage(this) ?: return "unknown"
        return "${pkg.packageName} ${pkg.versionName}"
    }

    private fun setupBackPressHandler() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (!::webView.isInitialized || isFinishing || isDestroyed) return
                webView.evaluateJavascript(
                    "(window.handleAndroidHardwareBack && window.handleAndroidHardwareBack()) ? 'HANDLED' : 'EXIT'"
                ) { result ->
                    if (isFinishing || isDestroyed) return@evaluateJavascript
                    if (result != null && result.contains("EXIT")) {
                        val now = System.currentTimeMillis()
                        if (now - lastBackPressedAt <= BACK_EXIT_INTERVAL_MS) {
                            finish()
                        } else {
                            lastBackPressedAt = now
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
        super.onPause()
        if (::webView.isInitialized) {
            webView.evaluateJavascript("window.flushPersistAllState && window.flushPersistAllState();", null)
            webView.onPause()
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.onResume()
        }
        if (::rootContainer.isInitialized) {
            rootContainer.post {
                if (!isFinishing && !isDestroyed) {
                    syncCurrentKeyboardInset(force = true)
                    syncWebSystemFontScale()
                }
            }
            mainHandler.postDelayed({
                if (!isFinishing && !isDestroyed) {
                    syncCurrentKeyboardInset(force = true)
                }
            }, 150L)
        }
        if (!isNotificationPermissionGranted()) {
            notifyWebNotificationPermissionState(false)
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (::rootContainer.isInitialized) {
            ViewCompat.requestApplyInsets(rootContainer)
        }
        if (::webView.isInitialized && !isFinishing && !isDestroyed) {
            webView.post {
                webView.evaluateJavascript("window.applyAppThemeMode && window.applyAppThemeMode()", null)
            }
        }
        syncWebSystemFontScale()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacksAndMessages(null)
        legacyImeLayoutListener?.let { listener ->
            if (window.decorView.viewTreeObserver.isAlive) {
                window.decorView.viewTreeObserver.removeOnGlobalLayoutListener(listener)
            }
            legacyImeLayoutListener = null
        }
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
