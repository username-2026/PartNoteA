const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "../..");
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const MODULE_ORDER = [
  "store.js",
  "utils_common.js",
  "core_store.js",
  "icons.js",
  "data_static_docs.js",
  "modals_shell.js",
  "view_sync.js",
  "vin_and_garage.js",
  "navigation.js",
  "maint_catalog.js",
  "maint_tab.js",
  "maint_detail.js",
  "tab_sets.js",
  "tab_counter.js",
  "offline_barcode_engine.js",
  "scanner.js",
  "ledger_calendar.js",
  "backup_manager.js",
  "drawer_settings.js",
  "event_delegation.js",
  "app_init.js"
];

function createFakeClock(initialIso) {
  let currentMs = new Date(initialIso).getTime();
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(currentMs);
      else super(...args);
    }
    static now() {
      return currentMs;
    }
    static parse(str) {
      return RealDate.parse(str);
    }
    static UTC(...args) {
      return RealDate.UTC(...args);
    }
  }
  return {
    DateClass: FakeDate,
    now: () => currentMs,
    set: (iso) => {
      currentMs = new RealDate(iso).getTime();
    },
    advanceMs: (ms) => {
      currentMs += ms;
    },
    advanceDays: (days) => {
      currentMs += days * DAY_MS;
    }
  };
}

function createNotificationPolicySimulator() {
  const state = {
    lastSentAt: 0,
    lastAckAt: 0,
    lastItemKey: "",
    lastOverdue: false,
    delivered: [],
    scheduled: []
  };

  function buildMessage(itemName, currentPct, remainPct, metricText) {
    if (currentPct >= 100) {
      return {
        title: `[${itemName}] 권장 교체 주기를 지났어요`,
        body: `교체 주기가 ${metricText} 지났습니다. 차량 컨디션 유지를 위해 점검해 보세요.`
      };
    }
    return {
      title: `[${itemName}] 교체까지 ${remainPct}% 남았어요`,
      body: `현재 ${currentPct}% 도달 (약 ${metricText} 남음). 미리 일정을 잡아두시면 여유롭게 관리할 수 있어요.`
    };
  }

  function computeQuietDelayMs(nowMs) {
    const d = new Date(nowMs);
    const hour = d.getHours();
    if (hour >= 8 && hour < 22) return 0;
    const target = new Date(nowMs);
    if (hour >= 22) target.setDate(target.getDate() + 1);
    const day = target.getDay();
    const releaseHour = (day === 0 || day === 6) ? 10 : 9;
    target.setHours(releaseHour, 0, 0, 0);
    return Math.max(0, target.getTime() - nowMs);
  }

  function evaluate(payload, nowMs) {
    if (!payload.enabled || payload.alertCount <= 0 || payload.currentPct < 90) {
      return { action: "SKIP" };
    }
    const isOverdue = payload.currentPct >= 100;
    const isFirst = state.lastSentAt === 0 || (payload.itemKey && payload.itemKey !== state.lastItemKey);
    const escalatedToOverdue = !state.lastOverdue && isOverdue;

    if (!isFirst && !escalatedToOverdue) {
      if (state.lastAckAt > 0 && (nowMs - state.lastAckAt) < 3 * DAY_MS) {
        return { action: "SKIP" };
      }
      if ((nowMs - state.lastSentAt) < 4 * DAY_MS) {
        return { action: "SKIP" };
      }
    }

    const delayMs = computeQuietDelayMs(nowMs);
    if (delayMs > 0) {
      const entry = {
        action: "DELAYED",
        delayMs,
        releaseAt: nowMs + delayMs,
        itemKey: payload.itemKey
      };
      state.scheduled.push(entry);
      return entry;
    }

    const msg = buildMessage(payload.itemName, payload.currentPct, payload.remainPct, payload.metricText);
    const entry = {
      action: "DELIVERED",
      sentAt: nowMs,
      itemKey: payload.itemKey,
      title: msg.title,
      body: msg.body,
      isOverdue
    };
    state.lastSentAt = nowMs;
    state.lastItemKey = payload.itemKey;
    state.lastOverdue = isOverdue;
    state.delivered.push(entry);
    return entry;
  }

  function acknowledge(nowMs) {
    state.lastAckAt = nowMs;
  }

  function swipeIgnore() {}

  return { state, evaluate, acknowledge, swipeIgnore };
}

function createAppHarness(initialIso = "2026-12-18T11:00:00+09:00") {
  const clock = createFakeClock(initialIso);
  const elements = {};
  const storage = new Map();
  const alertCalls = [];
  const summaryCalls = [];

  function makeEl(id) {
    if (!elements[id]) {
      const classes = new Set();
      const attrs = new Map();
      const styleMap = new Map();
      elements[id] = {
        id,
        value: "",
        checked: false,
        innerHTML: "",
        textContent: "",
        dataset: {},
        options: [],
        clientWidth: 412,
        scrollWidth: 412,
        offsetWidth: 412,
        style: {
          setProperty: (k, v) => styleMap.set(String(k), String(v)),
          getPropertyValue: (k) => styleMap.get(String(k)) || ""
        },
        classList: {
          add: (...c) => c.forEach(x => classes.add(x)),
          remove: (...c) => c.forEach(x => classes.delete(x)),
          toggle: (c, force) => {
            const next = force === undefined ? !classes.has(c) : Boolean(force);
            if (next) classes.add(c);
            else classes.delete(c);
            return next;
          },
          contains: (c) => classes.has(c)
        },
        querySelector: () => null,
        querySelectorAll: () => [],
        addEventListener: () => {},
        insertAdjacentHTML: (_pos, html) => {
          elements[id].innerHTML += html;
        },
        setAttribute: (k, v) => attrs.set(k, String(v)),
        getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : ""),
        hasAttribute: (k) => attrs.has(k),
        closest: () => null
      };
    }
    return elements[id];
  }

  const sandbox = {
    console,
    Math,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    RegExp,
    Error,
    Promise,
    Date: clock.DateClass,
    parseInt,
    parseFloat,
    isNaN,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: () => 1,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
      clear: () => storage.clear()
    },
    navigator: {
      userAgent: "Mozilla/5.0 (Linux; Android 15)",
      clipboard: { writeText: async () => {}, readText: async () => "" }
    },
    document: {
      readyState: "loading",
      visibilityState: "visible",
      documentElement: makeEl("__html"),
      body: makeEl("__body"),
      getElementById: (id) => makeEl(id),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      createElement: () => makeEl("__tmp_" + Math.random())
    },
    MutationObserver: function () {
      return { observe: () => {}, disconnect: () => {} };
    },
    innerHeight: 840,
    addEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    AndroidBridge: {
      setKeepScreenOn: () => {},
      requestNotificationPermission: () => {},
      setMaintAlertEnabled: () => {},
      copyTextToClipboard: () => true,
      requestClipboardTextAsync: () => {},
      isSystemDarkMode: () => false,
      setSystemBarsDarkMode: () => {},
      syncMaintAlertSummary: (carName, count, topName, topPct, enabled) => {
        summaryCalls.push({ carName, count, topName, topPct, enabled });
      },
      syncMaintAlertDetail: (itemKey, itemName, currentPct, remainPct, metricText, alertCount, enabled) => {
        alertCalls.push({ itemKey, itemName, currentPct, remainPct, metricText, alertCount, enabled });
      }
    }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  for (const mod of MODULE_ORDER) {
    const raw = fs.readFileSync(path.join(ROOT, "app/src/main/assets/js", mod), "utf8");
    const transpiled = raw
      .replace(/^[ \t]*import\s+\{[^}]+\}\s+from\s+"\.\/[^"]+";\s*$/gm, "")
      .replace(/^([ \t]*)export\s+(async\s+function|function|const|let)\b/gm, "$1$2");
    vm.runInContext(transpiled, sandbox, { filename: mod });
  }

  return {
    clock,
    sandbox,
    alertCalls,
    summaryCalls,
    run: (code) => vm.runInContext(code, sandbox)
  };
}

test("1-1) 거리 기준 90% 도달 시 최초 1회 알림 페이로드 및 문구 정확성 검증", () => {
  const harness = createAppHarness("2026-12-16T11:00:00+09:00");
  const policy = createNotificationPolicySimulator();

  harness.run(`
    bootstrapPartsNoteApp();
    document.getElementById("newCarNameInput").value = "현대 아반떼 CN7 (2024년형)";
    document.getElementById("newCarVinInput").value = "KMHL341EBRA012345";
    registerNewVehicle();
    const car = store.myCars[0];
    car.currentKm = 19000;
    car.maintRecords.ENGINE_OIL = {
      recorded: true,
      lastKm: 10000,
      lastDate: "2026-11-01",
      intervalKm: 10000,
      intervalMonths: 12,
      logs: [{ id: "eo-1", date: "2026-11-01", km: 10000, place: "정비소", cost: 90000, memo: "" }]
    };
    syncHomeMaintAlertAndNativeSummary();
  `);

  const payload = harness.alertCalls.at(-1);
  assert.equal(payload.itemKey, "ENGINE_OIL");
  assert.equal(payload.currentPct, 90);
  assert.equal(payload.remainPct, 10);
  assert.equal(payload.metricText, "1,000km");

  const result = policy.evaluate(payload, harness.clock.now());
  assert.equal(result.action, "DELIVERED");
  assert.equal(result.title, "[엔진오일 및 오일필터] 교체까지 10% 남았어요");
  assert.equal(
    result.body,
    "현재 90% 도달 (약 1,000km 남음). 미리 일정을 잡아두시면 여유롭게 관리할 수 있어요."
  );
  assert.equal(policy.state.delivered.length, 1);
});

test("1-2) 24시간 연속 발송 방지, 미조치 4일 리마인드, 클릭 3일 쿨다운 vs 스와이프 무시 비교 검증", () => {
  const clock = createFakeClock("2026-12-14T10:00:00+09:00");
  const payload = {
    enabled: true,
    alertCount: 1,
    itemKey: "ENGINE_OIL",
    itemName: "엔진오일 및 오일필터",
    currentPct: 92,
    remainPct: 8,
    metricText: "800km"
  };

  const ignoredFlow = createNotificationPolicySimulator();
  assert.equal(ignoredFlow.evaluate(payload, clock.now()).action, "DELIVERED");

  clock.advanceDays(1);
  assert.equal(ignoredFlow.evaluate(payload, clock.now()).action, "SKIP");

  clock.advanceDays(1);
  ignoredFlow.swipeIgnore();
  assert.equal(ignoredFlow.evaluate(payload, clock.now()).action, "SKIP");

  clock.advanceDays(1);
  assert.equal(ignoredFlow.evaluate(payload, clock.now()).action, "SKIP");

  clock.advanceDays(1);
  assert.equal(ignoredFlow.evaluate(payload, clock.now()).action, "DELIVERED");
  assert.equal(ignoredFlow.state.delivered.length, 2);

  clock.set("2026-12-14T10:00:00+09:00");
  const clickedFlow = createNotificationPolicySimulator();
  assert.equal(clickedFlow.evaluate(payload, clock.now()).action, "DELIVERED");

  clock.advanceDays(2);
  clickedFlow.acknowledge(clock.now());

  clock.advanceDays(2);
  assert.equal(clickedFlow.evaluate(payload, clock.now()).action, "SKIP");

  clock.advanceDays(1);
  assert.equal(clickedFlow.evaluate(payload, clock.now()).action, "DELIVERED");
});

test("1-3) 야간(22:00~08:00) 발송 지연 — 평일 09:00 및 주말 10:00 예약 검증", () => {
  const payload = {
    enabled: true,
    alertCount: 1,
    itemKey: "ENGINE_OIL",
    itemName: "엔진오일 및 오일필터",
    currentPct: 91,
    remainPct: 9,
    metricText: "900km"
  };

  const wedNight = createFakeClock("2026-12-16T22:30:00+09:00");
  const wedResult = createNotificationPolicySimulator().evaluate(payload, wedNight.now());
  assert.equal(wedResult.action, "DELAYED");
  const wedRelease = new Date(wedResult.releaseAt);
  assert.equal(wedRelease.getDay(), 4);
  assert.equal(wedRelease.getHours(), 9);
  assert.equal(wedRelease.getMinutes(), 0);

  const friNight = createFakeClock("2026-12-18T23:15:00+09:00");
  const friResult = createNotificationPolicySimulator().evaluate(payload, friNight.now());
  assert.equal(friResult.action, "DELAYED");
  const friRelease = new Date(friResult.releaseAt);
  assert.equal(friRelease.getDay(), 6);
  assert.equal(friRelease.getHours(), 10);
  assert.equal(friRelease.getMinutes(), 0);

  const sunDawn = createFakeClock("2026-12-20T06:40:00+09:00");
  const sunResult = createNotificationPolicySimulator().evaluate(payload, sunDawn.now());
  assert.equal(sunResult.action, "DELAYED");
  const sunRelease = new Date(sunResult.releaseAt);
  assert.equal(sunRelease.getDay(), 0);
  assert.equal(sunRelease.getHours(), 10);
  assert.equal(sunRelease.getMinutes(), 0);

  const daytime = createFakeClock("2026-12-16T08:00:00+09:00");
  assert.equal(createNotificationPolicySimulator().evaluate(payload, daytime.now()).action, "DELIVERED");
});

test("1-4) 거리·기간 기준 동시 존재 시 선도래 기준 판정 및 남은 수치 계산 검증", () => {
  const harness = createAppHarness("2026-12-18T11:00:00+09:00");

  const evals = harness.run(`
    bootstrapPartsNoteApp();
    document.getElementById("newCarNameInput").value = "기아 쏘렌토 MQ4 (2024년형)";
    document.getElementById("newCarVinInput").value = "KNAPH81BBRA012345";
    registerNewVehicle();
    const car = store.myCars[0];
    car.currentKm = 13000;
    car.maintRecords.CABIN_FILTER = {
      recorded: true,
      lastKm: 10000,
      lastDate: "2026-01-20",
      intervalKm: 15000,
      intervalMonths: 12,
      logs: [{ id: "cf-1", date: "2026-01-20", km: 10000, place: "자가정비", cost: 15000, memo: "" }]
    };
    const cabinDef = MAINT_CATALOG_ITEMS.find(x => x.key === "CABIN_FILTER");
    const dateDriven = computeMaintItemEval(car, cabinDef);
    const dateMetric = formatMaintAlertMetricText(dateDriven);

    car.currentKm = 19200;
    car.maintRecords.ENGINE_OIL = {
      recorded: true,
      lastKm: 10000,
      lastDate: "2026-10-01",
      intervalKm: 10000,
      intervalMonths: 12,
      logs: [{ id: "eo-2", date: "2026-10-01", km: 10000, place: "정비소", cost: 90000, memo: "" }]
    };
    const oilDef = MAINT_CATALOG_ITEMS.find(x => x.key === "ENGINE_OIL");
    const kmDriven = computeMaintItemEval(car, oilDef);
    const kmMetric = formatMaintAlertMetricText(kmDriven);
    ({ dateDriven, dateMetric, kmDriven, kmMetric });
  `);

  assert.ok(evals.dateDriven.rawPct >= 90);
  assert.ok(evals.dateMetric.endsWith("일"));
  assert.equal(evals.kmDriven.rawPct, 92);
  assert.equal(evals.kmMetric, "800km");
});

test("1-5) 88%에서 103%로 급등 시 중복·누락 없이 100% 초과 문구 단건 처리 검증", () => {
  const harness = createAppHarness("2026-12-16T14:00:00+09:00");
  const policy = createNotificationPolicySimulator();

  harness.run(`
    bootstrapPartsNoteApp();
    document.getElementById("newCarNameInput").value = "현대 그랜저 GN7 (2024년형)";
    document.getElementById("newCarVinInput").value = "KMHL341EBRA099999";
    registerNewVehicle();
    const car = store.myCars[0];
    car.currentKm = 18800;
    car.maintRecords.ENGINE_OIL = {
      recorded: true,
      lastKm: 10000,
      lastDate: "2026-11-15",
      intervalKm: 10000,
      intervalMonths: 12,
      logs: [{ id: "eo-jump", date: "2026-11-15", km: 10000, place: "정비소", cost: 95000, memo: "" }]
    };
    syncHomeMaintAlertAndNativeSummary();
  `);

  const at88 = harness.alertCalls.at(-1);
  assert.equal(at88.alertCount, 0);
  assert.equal(policy.evaluate(at88, harness.clock.now()).action, "SKIP");

  harness.run(`
    store.myCars[0].currentKm = 20300;
    syncHomeMaintAlertAndNativeSummary();
  `);

  const at103 = harness.alertCalls.at(-1);
  assert.equal(at103.alertCount, 1);
  assert.equal(at103.currentPct, 103);
  assert.equal(at103.remainPct, 0);
  assert.equal(at103.metricText, "300km");

  const overdueRes = policy.evaluate(at103, harness.clock.now());
  assert.equal(overdueRes.action, "DELIVERED");
  assert.equal(overdueRes.title, "[엔진오일 및 오일필터] 권장 교체 주기를 지났어요");
  assert.equal(
    overdueRes.body,
    "교체 주기가 300km 지났습니다. 차량 컨디션 유지를 위해 점검해 보세요."
  );
  assert.equal(policy.state.delivered.length, 1);

  harness.clock.advanceMs(24 * HOUR_MS);
  assert.equal(policy.evaluate(at103, harness.clock.now()).action, "SKIP");
});

test("1-6) 알림 딥링크 파라미터 전달 — 부트스트랩 전 큐잉 및 후속 즉시 라우팅 검증", () => {
  const harness = createAppHarness("2026-12-16T10:00:00+09:00");

  const deepLinkRes = harness.run(`
    store.myCars = [{
      id: "car-dl",
      presetKey: "GN7_GRANDEUR",
      fuelType: "가솔린",
      name: "현대 그랜저",
      vin: "KMHL341EBRA012345",
      currentKm: 20000,
      maintRecords: {},
      nonPeriodicLogs: {}
    }];
    store.activeCarId = "car-dl";
    persistAllStateToStorage(true);

    window.onNativeOpenMaintDetail("BRAKE_FLUID");
    const beforeBoot = store.activeMaintDetailKey;
    bootstrapPartsNoteApp();
    const afterBoot = store.activeMaintDetailKey;

    window.onNativeOpenMaintDetail("ENGINE_OIL");
    const afterDirectCall = store.activeMaintDetailKey;
    ({ beforeBoot, afterBoot, afterDirectCall });
  `);

  assert.equal(deepLinkRes.beforeBoot, null);
  assert.equal(deepLinkRes.afterBoot, "BRAKE_FLUID");
  assert.equal(deepLinkRes.afterDirectCall, "ENGINE_OIL");
});

test("2) 구매 완료 및 바코드 스캔 검수 카운트 연동 — 증가 · 중복 방지 · 취소 감소 검증", () => {
  const harness = createAppHarness();

  const res = harness.run(`
    bootstrapPartsNoteApp();
    switchTab("counter");
    addOrUpdateCounterCartItem({
      partNo: "2630035505",
      name: "순정 오일필터",
      qty: 2,
      price: 12500
    });
    updateAllViews({ forceAll: true });
    const initialBadge = document.getElementById("cartVerifiedStatusBadge").textContent;

    toggleCounterPurchased(0);
    const afterPurchase = document.getElementById("cartVerifiedStatusBadge").textContent;

    scanOneCountForItem(0);
    scanOneCountForItem(0);
    const afterDoubleVerify = document.getElementById("cartVerifiedStatusBadge").textContent;

    resetAllVerifiedStates();
    const afterReset = document.getElementById("cartVerifiedStatusBadge").textContent;

    toggleCounterPurchased(0);
    const afterRePurchase = document.getElementById("cartVerifiedStatusBadge").textContent;

    toggleCounterPurchased(0);
    const afterUncheck = document.getElementById("cartVerifiedStatusBadge").textContent;

    ({ initialBadge, afterPurchase, afterDoubleVerify, afterReset, afterRePurchase, afterUncheck });
  `);

  assert.equal(res.initialBadge, "검수 0/1 완료");
  assert.equal(res.afterPurchase, "검수 1/1 완료");
  assert.equal(res.afterDoubleVerify, "검수 1/1 완료");
  assert.equal(res.afterReset, "검수 0/1 완료");
  assert.equal(res.afterRePurchase, "검수 1/1 완료");
  assert.equal(res.afterUncheck, "검수 0/1 완료");
});

test("3) 단가 천 단위 콤마 포맷팅 경계값(0, 999, 1000, 1000000) 검증", () => {
  const harness = createAppHarness();

  const res = JSON.parse(harness.run(`
    const cases = [0, 999, 1000, 1000000];
    const commaFormatted = cases.map(v => formatCommaNumber(v));
    const priceFormatted = cases.map(v => formatPrice(v));
    const inputFormatted = cases.map(v => {
      const el = { value: String(v) };
      formatCommaInputElement(el);
      return el.value;
    });
    const parsedBack = inputFormatted.map(s => clampCostValue(s));
    JSON.stringify({ commaFormatted, priceFormatted, inputFormatted, parsedBack });
  `));

  assert.deepEqual(res.commaFormatted, ["", "999", "1,000", "1,000,000"]);
  assert.deepEqual(res.priceFormatted, ["0원", "999원", "1,000원", "1,000,000원"]);
  assert.deepEqual(res.inputFormatted, ["", "999", "1,000", "1,000,000"]);
  assert.deepEqual(res.parsedBack, [0, 999, 1000, 1000000]);
});

test("4) 정비탭 달력 날짜 기준 기간·경과·남음·월말·윤년·당일/초과 계산 검증", () => {
  const harness = createAppHarness("2026-12-14T10:00:00+09:00");

  const runCase = (todayIso, lastDate, intervalMonths) => {
    harness.clock.set(todayIso);
    return harness.run(`(() => {
      const def = MAINT_CATALOG_ITEMS.find(x => x.key === "CABIN_FILTER");
      const car = {
        id: "car-cal",
        presetKey: "AVANTE_CN7",
        fuelType: "가솔린",
        currentKm: 10000,
        maintRecords: {
          CABIN_FILTER: {
            recorded: true,
            lastKm: 10000,
            lastDate: ${JSON.stringify(lastDate)},
            intervalKm: 15000,
            intervalMonths: ${intervalMonths},
            logs: []
          }
        },
        nonPeriodicLogs: {}
      };
      const ev = computeMaintItemEval(car, def);
      return {
        totalDays: ev.totalDays,
        elapsedDays: ev.elapsedDays,
        remainDays: ev.remainDays,
        datePct: ev.datePct,
        tone: ev.tone,
        nextDueIso: ev.nextDueIso,
        nextDateLabel: ev.nextDateLabel,
        elapsedLabel: ev.elapsedLabel,
        remainText: formatRemainPeriodKo(ev.remainDays, ev.remainYmd, ev.overdueYmd)
      };
    })()`);
  };

  const c1 = runCase("2026-12-14T10:00:00+09:00", "2025-12-19", 24);
  assert.equal(c1.elapsedDays, 360);
  assert.equal(c1.totalDays, 730);
  assert.equal(c1.remainDays, 370);
  assert.equal(c1.elapsedLabel, "11개월 25일 경과");
  assert.equal(c1.remainText, "1년 5일 남음");

  const c2 = runCase("2026-12-19T10:00:00+09:00", "2025-12-19", 24);
  assert.equal(c2.elapsedLabel, "1년 경과");
  assert.equal(c2.remainText, "1년 남음");
  assert.equal(c2.datePct, 50);

  const c3 = runCase("2026-02-28T10:00:00+09:00", "2026-01-31", 1);
  assert.equal(c3.totalDays, 28);
  assert.equal(c3.remainDays, 0);
  assert.equal(c3.nextDueIso, "2026-02-28");
  assert.equal(c3.elapsedLabel, "1개월 경과");
  assert.equal(c3.remainText, "오늘 교체 예정");
  assert.equal(c3.datePct, 100);

  const c4 = runCase("2025-02-28T10:00:00+09:00", "2024-02-29", 12);
  assert.equal(c4.totalDays, 365);
  assert.equal(c4.remainDays, 0);
  assert.equal(c4.elapsedLabel, "1년 경과");
  assert.equal(c4.nextDueIso, "2025-02-28");

  const c5 = runCase("2024-03-15T10:00:00+09:00", "2024-01-15", 12);
  assert.equal(c5.totalDays, 366);
  assert.equal(c5.elapsedDays, 60);
  assert.equal(c5.remainDays, 306);
  assert.equal(c5.elapsedLabel, "2개월 경과");
  assert.equal(c5.remainText, "10개월 남음");

  const c6 = runCase("2026-12-21T10:00:00+09:00", "2025-12-01", 12);
  assert.equal(c6.remainDays, -20);
  assert.equal(c6.remainText, "20일 지났어요");
  assert.equal(c6.tone, "urgent");
});
