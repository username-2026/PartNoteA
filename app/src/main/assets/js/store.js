/* 파츠노트 v2.6.0 - 단일 중앙 상태 저장소 (AppStore) & Dirty-Tab 상태 관리 */

export const TAB_ORDER = ["home", "catalog", "counter", "maint", "wpc"];
export const DEFAULT_ADMIN_EMAIL = "cosmointhehome@gmail.com";

export const INITIAL_MY_CARS = [];
export const INITIAL_PARTS = [];
export const INITIAL_PURCHASE_HISTORY = [];

export function createDefaultAppSettings() {
  return {
    preferImproved: true,
    autoClipboard: true,
    scanSound: true,
    maintAlertNotify: true,
    themeMode: "system",
    fontScale: "normal",
    keepScreenOn: true,
    homeHeroStyle: "photo",
    adminEmail: DEFAULT_ADMIN_EMAIL
  };
}

const _bootNow = new Date();
const _bootTodayIso = `${_bootNow.getFullYear()}-${String(_bootNow.getMonth() + 1).padStart(2, "0")}-${String(_bootNow.getDate()).padStart(2, "0")}`;

export const store = {
  // 1. 차량 · 카탈로그 상태
  myCars: [...INITIAL_MY_CARS],
  activeCarId: "",
  currentPresetKey: "ALL",
  currentCategory: "ALL",
  partsData: [...INITIAL_PARTS],
  catalogDisplayLimit: 40,
  pendingPostAddCarId: null,
  pendingHomeKm: 0,
  pendingHomeVin: "",

  // 2. 내 정비 세트 · 개선품 사전 · 대리점 장바구니
  IMPROVED_RELATIONS_DB: {},
  myMaintSets: [],
  selectedSetFilterId: "ALL",
  cart: [],

  // 3. 정비 탭 · 정비 상세 상태
  maintFilterMode: "ALL",
  maintSortByUrgent: true,
  expandedMaintGroupMap: { GRP_OIL_FILTER: true },
  maintExpensePeriodMode: "MONTH",
  activeMaintDetailKey: null,
  activeMaintDetailIsNonPeriodic: false,

  // 4. 차계부 통합 달력 상태
  purchaseHistory: [...INITIAL_PURCHASE_HISTORY],
  historyYear: _bootNow.getFullYear(),
  historyMonth: _bootNow.getMonth() + 1,
  selectedHistoryDate: _bootTodayIso,

  // 5. 내비게이션 · 환경설정 · 런타임 핸들
  appSettings: createDefaultAppSettings(),
  currentTabName: "home",
  currentFullPageKey: null,
  wakeLockSentinel: null,
  cameraStream: null,
  lastCameraScanTime: 0,

  // 6. 활성 탭 우선 부분 렌더링(Dirty-Tab Render) 상태 및 계측 카운터
  dirtyTabs: {
    home: false,
    catalog: false,
    counter: false,
    maint: false,
    wpc: false
  },
  renderMetrics: {
    activeTabRenders: 0,
    deferredTabSkips: 0,
    flushedOnSwitch: 0
  }
};

export function markInactiveTabsDirty(activeTab) {
  let skipped = 0;
  for (const t of TAB_ORDER) {
    if (t === activeTab) {
      store.dirtyTabs[t] = false;
    } else {
      store.dirtyTabs[t] = true;
      skipped++;
    }
  }
  store.renderMetrics.deferredTabSkips += skipped;
}

export function clearAllDirtyTabs() {
  for (const t of TAB_ORDER) {
    store.dirtyTabs[t] = false;
  }
}
