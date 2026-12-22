package com.cosmo.partsnote

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.util.Calendar
import java.util.concurrent.TimeUnit

/**
 * 파츠노트 안드로이드 네이티브 보안·백업·알림 불변 정책 단위 테스트 (JUnit 4)
 * - 출시용 APK에는 포함되지 않습니다 (src/test 전용).
 */
class PartsNoteNativePolicyTest {

    @Test
    fun externalUrlPolicy_allowsOnlyWhitelistedHttpsHosts() {
        assertTrue(ExternalUrlPolicy.isAllowedExternalUrl("https://www.mobis-as.com"))
        assertTrue(ExternalUrlPolicy.isAllowedExternalUrl("https://mobis-as.com/wpc"))
        assertTrue(ExternalUrlPolicy.isAllowedExternalUrl("  HTTPS://WPC.MOBIS.CO.KR/main  "))

        // HTTP 평문, 스킴 변조, 서브도메인 위장, 빈 문자열은 모두 차단되어야 함
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("http://www.mobis-as.com"))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("javascript:alert(1)"))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("file:///android_asset/index.html"))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("https://mobis-as.com.evil.example"))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("https://evil.example/https://www.mobis-as.com"))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl(""))
        assertFalse(ExternalUrlPolicy.isAllowedExternalUrl("   "))
    }

    @Test
    fun webViewEntryUrl_usesAndroidAssetLoaderHttpsOrigin() {
        assertEquals(
            "https://appassets.androidplatform.net/assets/index.html",
            WebViewConfigurator.APP_ENTRY_URL
        )
    }

    @Test
    fun backupFileNameSanitizer_blocksTraversalAndSpecialChars() {
        assertEquals(
            "partsnote_backup_2026-12-03.json",
            NativeDocumentCoordinator.sanitizeBackupFileName("partsnote_backup_2026-12-03.json")
        )
        assertEquals(
            "partsnote_backup.json",
            NativeDocumentCoordinator.sanitizeBackupFileName("   ")
        )
        assertEquals(
            "partsnote_backup.json",
            NativeDocumentCoordinator.sanitizeBackupFileName("...")
        )
        val sanitized = NativeDocumentCoordinator.sanitizeBackupFileName("../../<evil>:backup?.json")
        assertFalse(sanitized.contains(".."))
        assertFalse(sanitized.contains("/"))
        assertFalse(sanitized.contains("<"))
    }

    @Test
    fun streamLimitReader_enforcesMaxBytesBoundary() {
        val exactPayload = ByteArray(1024) { (it % 127).toByte() }
        val okResult = NativeDocumentCoordinator.readStreamWithLimit(
            ByteArrayInputStream(exactPayload),
            maxBytes = 1024
        )
        assertNotNull(okResult)
        assertArrayEquals(exactPayload, okResult)

        // 상한(1024 bytes)을 1바이트라도 초과하면 즉시 null 반환 (OOM 방지)
        val overPayload = ByteArray(1025) { 1 }
        val rejected = NativeDocumentCoordinator.readStreamWithLimit(
            ByteArrayInputStream(overPayload),
            maxBytes = 1024
        )
        assertNull(rejected)
        assertEquals(5 * 1024 * 1024, NativeDocumentCoordinator.MAX_JSON_FILE_BYTES)
    }

    @Test
    fun notificationPolicy_enforcesFixedWeeklyMileageAndAlertGate() {
        assertEquals(7L, AppNotificationHelper.WEEKLY_MILEAGE_INTERVAL_DAYS)
        assertEquals(24L, AppNotificationHelper.DAILY_MAINT_CHECK_INTERVAL_HOURS)
        assertEquals(90, AppNotificationHelper.MAINT_ALERT_THRESHOLD_PCT)
        assertEquals(4L, AppNotificationHelper.REMIND_INTERVAL_DAYS)
        assertEquals(3L, AppNotificationHelper.READ_COOLDOWN_DAYS)

        assertTrue(AppNotificationHelper.shouldDeliverMaintAlert(enabled = true, alertCount = 1))
        assertFalse(AppNotificationHelper.shouldDeliverMaintAlert(enabled = false, alertCount = 3))
        assertFalse(AppNotificationHelper.shouldDeliverMaintAlert(enabled = true, alertCount = 0))

        assertFalse(AppNotificationHelper.shouldTriggerMaintThreshold(true, 1, 89))
        assertTrue(AppNotificationHelper.shouldTriggerMaintThreshold(true, 1, 90))
        assertTrue(AppNotificationHelper.shouldTriggerMaintThreshold(true, 1, 108))
    }

    @Test
    fun notificationContent_matches90AndOverdueTemplates() {
        val (title90, body90) = AppNotificationHelper.buildMaintAlertContent(
            itemName = "엔진오일 및 오일필터",
            currentPct = 90,
            remainPct = 10,
            metricText = "1,000km",
        )
        assertEquals("[엔진오일 및 오일필터] 교체까지 10% 남았어요", title90)
        assertEquals(
            "현재 90% 도달 (약 1,000km 남음). 미리 일정을 잡아두시면 여유롭게 관리할 수 있어요.",
            body90,
        )

        val (title100, body100) = AppNotificationHelper.buildMaintAlertContent(
            itemName = "브레이크 오일",
            currentPct = 105,
            remainPct = 0,
            metricText = "2,000km",
        )
        assertEquals("[브레이크 오일] 권장 교체 주기를 지났어요", title100)
        assertEquals(
            "교체 주기가 2,000km 지났습니다. 차량 컨디션 유지를 위해 점검해 보세요.",
            body100,
        )
    }

    @Test
    fun notificationSchedule_respectsQuietHoursAndCooldown() {
        val lateNightWeekday = Calendar.getInstance().apply {
            set(2026, Calendar.DECEMBER, 16, 23, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val weekdayDelayHours = TimeUnit.MILLISECONDS.toHours(
            AppNotificationHelper.computeQuietHoursDelayMillis(lateNightWeekday),
        )
        assertEquals(10L, weekdayDelayHours)

        val earlySaturday = Calendar.getInstance().apply {
            set(2026, Calendar.DECEMBER, 19, 6, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val weekendDelayHours = TimeUnit.MILLISECONDS.toHours(
            AppNotificationHelper.computeQuietHoursDelayMillis(earlySaturday),
        )
        assertEquals(4L, weekendDelayHours)

        val daytime = Calendar.getInstance().apply {
            set(2026, Calendar.DECEMBER, 16, 14, 0, 0)
            set(Calendar.MILLISECOND, 0)
        }
        assertEquals(0L, AppNotificationHelper.computeQuietHoursDelayMillis(daytime))

        val dayMs = TimeUnit.DAYS.toMillis(1)
        val base = 10_000_000_000L
        assertTrue(
            AppNotificationHelper.shouldSendMaintReminder(base, 0L, 0L, "", "ENGINE_OIL", false, false),
        )
        assertFalse(
            AppNotificationHelper.shouldSendMaintReminder(base + 2 * dayMs, base, 0L, "ENGINE_OIL", "ENGINE_OIL", false, false),
        )
        assertTrue(
            AppNotificationHelper.shouldSendMaintReminder(base + 4 * dayMs, base, 0L, "ENGINE_OIL", "ENGINE_OIL", false, false),
        )
        assertFalse(
            AppNotificationHelper.shouldSendMaintReminder(base + 4 * dayMs, base, base + 2 * dayMs, "ENGINE_OIL", "ENGINE_OIL", false, false),
        )
        assertTrue(
            AppNotificationHelper.shouldSendMaintReminder(base + 5 * dayMs, base, base + 2 * dayMs, "ENGINE_OIL", "ENGINE_OIL", false, false),
        )
    }

    @Test
    fun rendererRecoveryPolicy_allowsTwoRecoveriesPerMinute() {
        assertEquals(60_000L, RendererRecoveryPolicy.WINDOW_MS)
        val history = ArrayDeque<Long>()
        assertTrue(RendererRecoveryPolicy.registerAndShouldRecover(history, 0L))
        assertTrue(RendererRecoveryPolicy.registerAndShouldRecover(history, 10_000L))
        assertFalse(RendererRecoveryPolicy.registerAndShouldRecover(history, 20_000L))

        assertTrue(RendererRecoveryPolicy.registerAndShouldRecover(history, 90_000L))
        assertEquals(1, history.size)
        assertTrue(RendererRecoveryPolicy.registerAndShouldRecover(history, 100_000L))
        assertFalse(RendererRecoveryPolicy.registerAndShouldRecover(history, 110_000L))
    }

    @Test
    fun webAppBridge_exposesAsyncClipboardAndMaintAlertDetail() {
        val methods = WebAppBridge::class.java.declaredMethods.map { it.name }.toSet()
        assertTrue(methods.contains("requestClipboardTextAsync"))
        assertTrue(methods.contains("isNotificationPermissionGranted"))
        assertTrue(methods.contains("syncMaintAlertDetail"))
        assertFalse(methods.contains("getClipboardText"))
    }
}
