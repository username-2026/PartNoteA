/* 파츠노트 v2.6.1 - 순수 ES Module 엔트리포인트 · 부트스트랩 · 네이티브 공식 브리지 바인딩 */
import { onNativeJsonExportResult, onNativeJsonImportBase64 } from "./backup_manager.js";
import { APP_VERSION_SHORT, onNativeKeyboardInset } from "./core_store.js";
import { mountTireQuickSelectOptions } from "./data_static_docs.js";
import { applyAppThemeMode, onNativeNotificationPermissionResult, renderOssLicensesList } from "./drawer_settings.js";
import { bindGlobalDelegatedEvents } from "./event_delegation.js";
import { getActiveCarObj, MAINT_CATALOG_ITEMS } from "./maint_catalog.js";
import { openMaintDetailScreen } from "./maint_detail.js";
import { mountAppModalsShell } from "./modals_shell.js";
import { handleLeftToRightBackGesture, initKeepScreenAwakeWatchers, setupLeftToRightSwipeBackGesture } from "./navigation.js";
import { store } from "./store.js";
import { onNativeClipboardText } from "./tab_sets.js";
import { flushPersistAllState, loadPersistedStateFromStorage, safeLoadJson } from "./utils_common.js";
import { updateAllViews } from "./view_sync.js";
import { selectMyCar } from "./vin_and_garage.js";

try {
  const preSettings = safeLoadJson("mp_prod_v2_appSettings", null);
  if (preSettings && typeof preSettings === "object" && preSettings.themeMode) {
    store.appSettings.themeMode = preSettings.themeMode;
  }
  applyAppThemeMode();
} catch (_e) {}

function dismissSplashOverlaySafely() {
  const splash = document.getElementById("splashDoorOverlay");
  if (splash && splash.style.display !== "none") {
    splash.classList.add("open");
    setTimeout(() => {
      splash.style.display = "none";
    }, 550);
  }
}

// 모듈 로드 즉시 공용 모달 셸 · 타이어 규격 옵션 · 이벤트 위임 · 화면켜짐 감시기 초기화
mountAppModalsShell();
mountTireQuickSelectOptions();
bindGlobalDelegatedEvents();
initKeepScreenAwakeWatchers();

let _appBootstrapped = false;
let _pendingNativeMaintKey = "";

export function onNativeOpenMaintDetail(itemKey) {
  const safeKey = String(itemKey || "").trim();
  if (!safeKey) return;
  if (!_appBootstrapped) {
    _pendingNativeMaintKey = safeKey;
    return;
  }
  const activeCar = getActiveCarObj();
  if (!activeCar) return;
  const isKnownPeriodic = MAINT_CATALOG_ITEMS.some(item => item.key === safeKey);
  if (isKnownPeriodic) {
    openMaintDetailScreen(safeKey, false);
  }
}

window.flushPersistAllState = flushPersistAllState;
window.handleAndroidHardwareBack = () => handleLeftToRightBackGesture();
window.onNativeClipboardText = onNativeClipboardText;
window.applyAppThemeMode = applyAppThemeMode;
window.onNativeNotificationPermissionResult = onNativeNotificationPermissionResult;
window.onNativeKeyboardInset = onNativeKeyboardInset;
window.onNativeJsonExportResult = onNativeJsonExportResult;
window.onNativeJsonImportBase64 = onNativeJsonImportBase64;
window.onNativeOpenMaintDetail = onNativeOpenMaintDetail;

let _webErrorLoggerBound = false;
if (!_webErrorLoggerBound && typeof window !== "undefined" && typeof window.addEventListener === "function") {
  _webErrorLoggerBound = true;
  const sendErrLog = (src, msg) => {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.logWebError === "function") {
        window.AndroidBridge.logWebError(src, msg);
      }
    } catch (_e) {}
  };
  window.addEventListener("error", (ev) => {
    const loc = ev && ev.filename ? `${ev.filename}:${ev.lineno || 0}` : "window";
    sendErrLog(loc, String((ev && ev.message) || "Unknown script error"));
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const r = ev && ev.reason ? (ev.reason.stack || ev.reason.message || String(ev.reason)) : "Unhandled rejection";
    sendErrLog("promise", String(r));
  });
}

// 최후의 안전장치: 어떤 상황에서도 초기 스플래시 오버레이가 영구 고정되지 않도록 보장
setTimeout(dismissSplashOverlaySafely, 1800);

export function bootstrapPartsNoteApp() {
  setTimeout(dismissSplashOverlaySafely, 900);
  try {
    mountAppModalsShell();
    mountTireQuickSelectOptions();
    document.title = "파츠노트 v" + APP_VERSION_SHORT;
    loadPersistedStateFromStorage();
    setupLeftToRightSwipeBackGesture();

    const activeCar = getActiveCarObj();
    if (activeCar) {
      selectMyCar(activeCar.id);
    }
    updateAllViews({ forceAll: true });
    renderOssLicensesList();
    _appBootstrapped = true;
    if (_pendingNativeMaintKey) {
      const targetKey = _pendingNativeMaintKey;
      _pendingNativeMaintKey = "";
      onNativeOpenMaintDetail(targetKey);
    }
  } catch (err) {
    console.error("App init error:", err);
  } finally {
    setTimeout(dismissSplashOverlaySafely, 380);
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading" && typeof window.addEventListener === "function") {
    window.addEventListener("DOMContentLoaded", bootstrapPartsNoteApp);
  } else if (document.readyState === "interactive" || document.readyState === "complete") {
    bootstrapPartsNoteApp();
  }
}
