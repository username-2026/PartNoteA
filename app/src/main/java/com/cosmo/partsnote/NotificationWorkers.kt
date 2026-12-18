package com.cosmo.partsnote

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.Calendar
import java.util.concurrent.TimeUnit

internal data class MaintAlertSnapshot(
    val enabled: Boolean,
    val alertCount: Int,
    val itemKey: String,
    val itemName: String,
    val currentPct: Int,
    val remainPct: Int,
    val metricText: String,
    val lastSentAtMillis: Long = 0L,
    val lastAckAtMillis: Long = 0L,
    val lastItemKey: String = "",
    val lastNotifiedOverdue: Boolean = false,
)

internal sealed class MaintAlertDecision {
    object Skip : MaintAlertDecision()
    data class ScheduleDelayed(val delayMillis: Long, val itemKey: String) : MaintAlertDecision()
    data class DeliverNow(
        val title: String,
        val body: String,
        val itemKey: String,
        val isOverdue: Boolean,
    ) : MaintAlertDecision()
}

object AppNotificationHelper {
    const val CHANNEL_ID = "partsnote_maint_channel"
    const val PREFS_NAME = "partsnote_maint_alerts"
    const val EXTRA_MAINT_ITEM_KEY = "extra_maint_item_key"
    internal const val WEEKLY_MILEAGE_INTERVAL_DAYS = 7L
    internal const val DAILY_MAINT_CHECK_INTERVAL_HOURS = 24L
    internal const val MAINT_ALERT_THRESHOLD_PCT = 90
    internal const val REMIND_INTERVAL_DAYS = 4L
    internal const val READ_COOLDOWN_DAYS = 3L
    internal const val QUIET_START_HOUR = 22
    internal const val QUIET_END_HOUR = 8
    internal const val WEEKDAY_RELEASE_HOUR = 9
    internal const val WEEKEND_RELEASE_HOUR = 10
    private const val WORK_WEEKLY_MILEAGE = "partsnote_weekly_mileage_reminder_fixed"
    private const val WORK_DAILY_MAINT = "partsnote_daily_maint_alert_check"
    private const val WORK_DELAYED_MAINT = "partsnote_delayed_maint_alert_delivery"

    internal fun shouldDeliverMaintAlert(enabled: Boolean, alertCount: Int): Boolean {
        return enabled && alertCount > 0
    }

    internal fun shouldTriggerMaintThreshold(enabled: Boolean, alertCount: Int, currentPct: Int): Boolean {
        return enabled && alertCount > 0 && currentPct >= MAINT_ALERT_THRESHOLD_PCT
    }

    internal fun buildMaintAlertContent(
        itemName: String,
        currentPct: Int,
        remainPct: Int,
        metricText: String,
    ): Pair<String, String> {
        val safeName = itemName.trim().ifEmpty { "소모품" }
        val safeMetric = metricText.trim().ifEmpty { if (currentPct >= 100) "권장 주기" else "교체 임박" }
        return if (currentPct >= 100) {
            "[$safeName] 권장 교체 주기를 지났어요" to
                "교체 주기가 $safeMetric 지났습니다. 차량 컨디션 유지를 위해 점검해 보세요."
        } else {
            val safeRemain = remainPct.coerceIn(0, 100)
            "[$safeName] 교체까지 ${safeRemain}% 남았어요" to
                "현재 ${currentPct}% 도달 (약 $safeMetric 남음). 미리 일정을 잡아두시면 여유롭게 관리할 수 있어요."
        }
    }

    internal fun computeQuietHoursDelayMillis(now: Calendar): Long {
        val hour = now.get(Calendar.HOUR_OF_DAY)
        if (hour in QUIET_END_HOUR until QUIET_START_HOUR) {
            return 0L
        }
        val target = (now.clone() as Calendar).apply {
            if (hour >= QUIET_START_HOUR) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
            val dow = get(Calendar.DAY_OF_WEEK)
            val releaseHour = if (dow == Calendar.SATURDAY || dow == Calendar.SUNDAY) {
                WEEKEND_RELEASE_HOUR
            } else {
                WEEKDAY_RELEASE_HOUR
            }
            set(Calendar.HOUR_OF_DAY, releaseHour)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        return (target.timeInMillis - now.timeInMillis).coerceAtLeast(0L)
    }

    internal fun shouldSendMaintReminder(
        nowMillis: Long,
        lastSentAtMillis: Long,
        lastAckAtMillis: Long,
        lastItemKey: String,
        currentItemKey: String,
        lastNotifiedOverdue: Boolean,
        currentOverdue: Boolean,
    ): Boolean {
        if (lastSentAtMillis <= 0L) return true
        if (currentItemKey.isNotEmpty() && currentItemKey != lastItemKey) return true
        if (!lastNotifiedOverdue && currentOverdue) return true
        val cooldownMs = TimeUnit.DAYS.toMillis(READ_COOLDOWN_DAYS)
        if (lastAckAtMillis > 0L && (nowMillis - lastAckAtMillis) < cooldownMs) {
            return false
        }
        val remindMs = TimeUnit.DAYS.toMillis(REMIND_INTERVAL_DAYS)
        return (nowMillis - lastSentAtMillis) >= remindMs
    }

    internal fun evaluateMaintAlertDecision(
        snapshot: MaintAlertSnapshot,
        nowCal: Calendar,
    ): MaintAlertDecision {
        if (!shouldTriggerMaintThreshold(snapshot.enabled, snapshot.alertCount, snapshot.currentPct)) {
            return MaintAlertDecision.Skip
        }
        val currentOverdue = snapshot.currentPct >= 100
        if (!shouldSendMaintReminder(
                nowMillis = nowCal.timeInMillis,
                lastSentAtMillis = snapshot.lastSentAtMillis,
                lastAckAtMillis = snapshot.lastAckAtMillis,
                lastItemKey = snapshot.lastItemKey,
                currentItemKey = snapshot.itemKey,
                lastNotifiedOverdue = snapshot.lastNotifiedOverdue,
                currentOverdue = currentOverdue,
            )
        ) {
            return MaintAlertDecision.Skip
        }
        val delayMillis = computeQuietHoursDelayMillis(nowCal)
        if (delayMillis > 0L) {
            return MaintAlertDecision.ScheduleDelayed(delayMillis, snapshot.itemKey)
        }
        val (title, body) = buildMaintAlertContent(
            itemName = snapshot.itemName,
            currentPct = snapshot.currentPct,
            remainPct = snapshot.remainPct,
            metricText = snapshot.metricText,
        )
        return MaintAlertDecision.DeliverNow(title, body, snapshot.itemKey, currentOverdue)
    }

    fun markMaintAlertAcknowledged(context: Context, itemKey: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit {
            putLong("lastAckAtMillis", System.currentTimeMillis())
            if (itemKey.isNotEmpty()) {
                putString("lastAckItemKey", itemKey.take(60))
            }
        }
    }

    fun ensureChannel(context: Context) {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            context.getString(R.string.notif_channel_name),
            NotificationManager.IMPORTANCE_HIGH,
        ).apply {
            description = context.getString(R.string.notif_channel_desc)
            enableVibration(true)
        }
        manager.createNotificationChannel(channel)
    }

    fun showNotification(
        context: Context,
        notifId: Int,
        title: String,
        body: String,
        maintItemKey: String = "",
    ) {
        ensureChannel(context)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }
        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
            if (maintItemKey.isNotEmpty()) {
                putExtra(EXTRA_MAINT_ITEM_KEY, maintItemKey)
            }
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pendingIntent = PendingIntent.getActivity(context, notifId, launchIntent, piFlags)

        val builder = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_partsnote)
            .setColor(0xFF1E5EFF.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)

        NotificationManagerCompat.from(context).notify(notifId, builder.build())
    }

    fun scheduleFixedWeeklyMileageReminder(context: Context) {
        val req = PeriodicWorkRequestBuilder<MileageReminderWorker>(WEEKLY_MILEAGE_INTERVAL_DAYS, TimeUnit.DAYS)
            .setInitialDelay(WEEKLY_MILEAGE_INTERVAL_DAYS, TimeUnit.DAYS)
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            WORK_WEEKLY_MILEAGE,
            ExistingPeriodicWorkPolicy.KEEP,
            req,
        )
    }

    fun scheduleDailyMaintAlertCheck(context: Context) {
        val req = PeriodicWorkRequestBuilder<MaintAlertWorker>(DAILY_MAINT_CHECK_INTERVAL_HOURS, TimeUnit.HOURS)
            .setInitialDelay(DAILY_MAINT_CHECK_INTERVAL_HOURS, TimeUnit.HOURS)
            .build()
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            WORK_DAILY_MAINT,
            ExistingPeriodicWorkPolicy.KEEP,
            req,
        )
    }

    fun evaluateAndDeliverOrScheduleMaintAlert(context: Context, nowCal: Calendar = Calendar.getInstance()) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val currentPct = prefs.getInt("topPct", 0)
        val snapshot = MaintAlertSnapshot(
            enabled = prefs.getBoolean("enabled", true),
            alertCount = prefs.getInt("alertCount", 0),
            itemKey = prefs.getString("topItemKey", "")?.trim().orEmpty(),
            itemName = prefs.getString("topItemName", context.getString(R.string.default_part_name))?.trim().orEmpty()
                .ifEmpty { context.getString(R.string.default_part_name) },
            currentPct = currentPct,
            remainPct = prefs.getInt("remainPct", (100 - currentPct).coerceAtLeast(0)),
            metricText = prefs.getString("metricText", "")?.trim().orEmpty(),
            lastSentAtMillis = prefs.getLong("lastSentAtMillis", 0L),
            lastAckAtMillis = prefs.getLong("lastAckAtMillis", 0L),
            lastItemKey = prefs.getString("lastSentItemKey", "")?.trim().orEmpty(),
            lastNotifiedOverdue = prefs.getBoolean("lastSentOverdue", false),
        )
        when (val decision = evaluateMaintAlertDecision(snapshot, nowCal)) {
            is MaintAlertDecision.Skip -> return
            is MaintAlertDecision.ScheduleDelayed -> {
                val delayedReq = OneTimeWorkRequestBuilder<MaintDelayedAlertWorker>()
                    .setInitialDelay(decision.delayMillis, TimeUnit.MILLISECONDS)
                    .build()
                WorkManager.getInstance(context).enqueueUniqueWork(
                    WORK_DELAYED_MAINT,
                    ExistingWorkPolicy.REPLACE,
                    delayedReq,
                )
            }
            is MaintAlertDecision.DeliverNow -> {
                showNotification(context, 2102, decision.title, decision.body, decision.itemKey)
                prefs.edit {
                    putLong("lastSentAtMillis", nowCal.timeInMillis)
                    putString("lastSentItemKey", decision.itemKey)
                    putBoolean("lastSentOverdue", decision.isOverdue)
                }
            }
        }
    }

    fun showTestNotification(context: Context, kind: String) {
        if (kind == "mileage") {
            showNotification(
                context,
                2201,
                context.getString(R.string.notif_weekly_mileage_title),
                context.getString(R.string.notif_weekly_mileage_body),
            )
            return
        }

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val alertCount = prefs.getInt("alertCount", 0)
        val savedPct = prefs.getInt("topPct", 0)
        val hasRealAlert = alertCount > 0 && savedPct >= MAINT_ALERT_THRESHOLD_PCT
        val itemKey = if (hasRealAlert) {
            prefs.getString("topItemKey", "ENGINE_OIL")?.trim().orEmpty().ifEmpty { "ENGINE_OIL" }
        } else {
            "ENGINE_OIL"
        }
        val itemName = if (hasRealAlert) {
            prefs.getString("topItemName", "엔진오일 및 오일필터")?.trim().orEmpty().ifEmpty { "엔진오일 및 오일필터" }
        } else {
            "엔진오일 및 오일필터"
        }
        val currentPct = if (hasRealAlert) savedPct else 90
        val remainPct = if (hasRealAlert) prefs.getInt("remainPct", (100 - currentPct).coerceAtLeast(0)) else 10
        val metricText = if (hasRealAlert) {
            prefs.getString("metricText", "1,000km")?.trim().orEmpty().ifEmpty { "1,000km" }
        } else {
            "1,000km"
        }
        val (title, body) = buildMaintAlertContent(itemName, currentPct, remainPct, metricText)
        showNotification(context, 2202, title, body, itemKey)
    }
}

class MileageReminderWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        AppNotificationHelper.showNotification(
            applicationContext,
            2101,
            applicationContext.getString(R.string.notif_weekly_mileage_title),
            applicationContext.getString(R.string.notif_weekly_mileage_body),
        )
        return Result.success()
    }
}

class MaintAlertWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        AppNotificationHelper.evaluateAndDeliverOrScheduleMaintAlert(applicationContext)
        return Result.success()
    }
}

class MaintDelayedAlertWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {
    override fun doWork(): Result {
        AppNotificationHelper.evaluateAndDeliverOrScheduleMaintAlert(applicationContext)
        return Result.success()
    }
}
