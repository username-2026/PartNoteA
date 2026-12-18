package com.cosmo.partsnote

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar
import java.util.concurrent.TimeUnit

class MaintAlertPolicyTest {

    private fun fakeClock(year: Int, month: Int, day: Int, hour: Int, minute: Int = 0): Calendar {
        return Calendar.getInstance().apply {
            set(year, month, day, hour, minute, 0)
            set(Calendar.MILLISECOND, 0)
        }
    }

    private fun advanceDays(base: Calendar, days: Int): Calendar {
        return (base.clone() as Calendar).apply {
            add(Calendar.DAY_OF_YEAR, days)
        }
    }

    @Test
    fun firstReach90_deliversOnceWithExactMessageAndDeepLinkKey() {
        val clock = fakeClock(2026, Calendar.DECEMBER, 16, 11, 0)
        val snapshot = MaintAlertSnapshot(
            enabled = true,
            alertCount = 1,
            itemKey = "ENGINE_OIL",
            itemName = "엔진오일 및 오일필터",
            currentPct = 90,
            remainPct = 10,
            metricText = "1,000km",
        )

        val decision = AppNotificationHelper.evaluateMaintAlertDecision(snapshot, clock)

        assertTrue(decision is MaintAlertDecision.DeliverNow)
        val delivered = decision as MaintAlertDecision.DeliverNow
        assertEquals("[엔진오일 및 오일필터] 교체까지 10% 남았어요", delivered.title)
        assertEquals(
            "현재 90% 도달 (약 1,000km 남음). 미리 일정을 잡아두시면 여유롭게 관리할 수 있어요.",
            delivered.body,
        )
        assertEquals("ENGINE_OIL", delivered.itemKey)
        assertEquals("extra_maint_item_key", AppNotificationHelper.EXTRA_MAINT_ITEM_KEY)
    }

    @Test
    fun reminderSchedule_blocks24hRepeatAndRemindsAfter4Days() {
        val sentAt = fakeClock(2026, Calendar.DECEMBER, 14, 10, 0)
        val baseSnapshot = MaintAlertSnapshot(
            enabled = true,
            alertCount = 1,
            itemKey = "ENGINE_OIL",
            itemName = "엔진오일 및 오일필터",
            currentPct = 92,
            remainPct = 8,
            metricText = "800km",
            lastSentAtMillis = sentAt.timeInMillis,
            lastItemKey = "ENGINE_OIL",
        )

        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(baseSnapshot, advanceDays(sentAt, 1)),
        )
        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(baseSnapshot, advanceDays(sentAt, 2)),
        )
        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(baseSnapshot, advanceDays(sentAt, 3)),
        )
        assertTrue(
            AppNotificationHelper.evaluateMaintAlertDecision(baseSnapshot, advanceDays(sentAt, 4))
                is MaintAlertDecision.DeliverNow,
        )
    }

    @Test
    fun clickAck_applies3DayCooldownWhileSwipeIgnoreDoesNot() {
        val sentAt = fakeClock(2026, Calendar.DECEMBER, 14, 10, 0)
        val clickedAt = advanceDays(sentAt, 2)
        val day4 = advanceDays(sentAt, 4)
        val day5 = advanceDays(sentAt, 5)

        val clickedSnapshot = MaintAlertSnapshot(
            enabled = true,
            alertCount = 1,
            itemKey = "CABIN_FILTER",
            itemName = "에어컨 필터",
            currentPct = 93,
            remainPct = 7,
            metricText = "25일",
            lastSentAtMillis = sentAt.timeInMillis,
            lastAckAtMillis = clickedAt.timeInMillis,
            lastItemKey = "CABIN_FILTER",
        )
        val swipedIgnoredSnapshot = clickedSnapshot.copy(lastAckAtMillis = 0L)

        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(clickedSnapshot, day4),
        )
        assertTrue(
            AppNotificationHelper.evaluateMaintAlertDecision(clickedSnapshot, day5)
                is MaintAlertDecision.DeliverNow,
        )
        assertTrue(
            AppNotificationHelper.evaluateMaintAlertDecision(swipedIgnoredSnapshot, day4)
                is MaintAlertDecision.DeliverNow,
        )
    }

    @Test
    fun quietHours_delaysNightAlertsToWeekday9amOrWeekend10am() {
        val snapshot = MaintAlertSnapshot(
            enabled = true,
            alertCount = 1,
            itemKey = "ENGINE_OIL",
            itemName = "엔진오일 및 오일필터",
            currentPct = 91,
            remainPct = 9,
            metricText = "900km",
        )

        val wedNight = fakeClock(2026, Calendar.DECEMBER, 16, 22, 0)
        val wedDecision = AppNotificationHelper.evaluateMaintAlertDecision(snapshot, wedNight)
        assertTrue(wedDecision is MaintAlertDecision.ScheduleDelayed)
        assertEquals(11L, TimeUnit.MILLISECONDS.toHours((wedDecision as MaintAlertDecision.ScheduleDelayed).delayMillis))

        val thuEarly = fakeClock(2026, Calendar.DECEMBER, 17, 3, 0)
        val thuDecision = AppNotificationHelper.evaluateMaintAlertDecision(snapshot, thuEarly)
        assertTrue(thuDecision is MaintAlertDecision.ScheduleDelayed)
        assertEquals(6L, TimeUnit.MILLISECONDS.toHours((thuDecision as MaintAlertDecision.ScheduleDelayed).delayMillis))

        val friNight = fakeClock(2026, Calendar.DECEMBER, 18, 23, 0)
        val friDecision = AppNotificationHelper.evaluateMaintAlertDecision(snapshot, friNight)
        assertTrue(friDecision is MaintAlertDecision.ScheduleDelayed)
        assertEquals(11L, TimeUnit.MILLISECONDS.toHours((friDecision as MaintAlertDecision.ScheduleDelayed).delayMillis))

        val sunEarly = fakeClock(2026, Calendar.DECEMBER, 20, 7, 59)
        val sunDecision = AppNotificationHelper.evaluateMaintAlertDecision(snapshot, sunEarly)
        assertTrue(sunDecision is MaintAlertDecision.ScheduleDelayed)
        assertEquals(121L, TimeUnit.MILLISECONDS.toMinutes((sunDecision as MaintAlertDecision.ScheduleDelayed).delayMillis))

        val daytimeStart = fakeClock(2026, Calendar.DECEMBER, 16, 8, 0)
        assertTrue(AppNotificationHelper.evaluateMaintAlertDecision(snapshot, daytimeStart) is MaintAlertDecision.DeliverNow)

        val daytimeEnd = fakeClock(2026, Calendar.DECEMBER, 16, 21, 59)
        assertTrue(AppNotificationHelper.evaluateMaintAlertDecision(snapshot, daytimeEnd) is MaintAlertDecision.DeliverNow)
    }

    @Test
    fun suddenJumpFrom88To103_sendsSingleOverdueMessageWithoutDuplicateOrOmission() {
        val clock = fakeClock(2026, Calendar.DECEMBER, 16, 13, 0)
        val beforeJump = MaintAlertSnapshot(
            enabled = true,
            alertCount = 1,
            itemKey = "BRAKE_OIL",
            itemName = "브레이크 오일",
            currentPct = 88,
            remainPct = 12,
            metricText = "4,800km",
        )
        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(beforeJump, clock),
        )

        val jumped = beforeJump.copy(
            currentPct = 103,
            remainPct = 0,
            metricText = "1,200km",
        )
        val firstOverdue = AppNotificationHelper.evaluateMaintAlertDecision(jumped, clock)
        assertTrue(firstOverdue is MaintAlertDecision.DeliverNow)
        val delivered = firstOverdue as MaintAlertDecision.DeliverNow
        assertEquals("[브레이크 오일] 권장 교체 주기를 지났어요", delivered.title)
        assertEquals(
            "교체 주기가 1,200km 지났습니다. 차량 컨디션 유지를 위해 점검해 보세요.",
            delivered.body,
        )
        assertTrue(delivered.isOverdue)

        val nextDaySameOverdue = jumped.copy(
            lastSentAtMillis = clock.timeInMillis,
            lastItemKey = "BRAKE_OIL",
            lastNotifiedOverdue = true,
        )
        assertEquals(
            MaintAlertDecision.Skip,
            AppNotificationHelper.evaluateMaintAlertDecision(nextDaySameOverdue, advanceDays(clock, 1)),
        )
    }
}
