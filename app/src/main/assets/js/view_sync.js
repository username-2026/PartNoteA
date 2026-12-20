/* 파츠노트 - 활성 탭 우선 부분 렌더링(Dirty-Tab Render) · 전역 크롬 동기화 오케스트레이터 */
import { applyAppThemeMode, syncHeroStyleSettingsUi, syncOfficialSupportEmailBindings, syncSettingsSwitches } from "./drawer_settings.js";
import { renderHomeHeroVisualSlot } from "./core_store.js";
import { getActiveCarObj } from "./maint_catalog.js";
import { renderHomeMaintAlertsAndTab, renderHomeSpecsAndKm, syncHomeMaintAlertAndNativeSummary } from "./maint_tab.js";
import { TAB_ORDER, clearAllDirtyTabs, markInactiveTabsDirty, store } from "./store.js";
import { renderCounterView, syncCartNavBadge } from "./tab_counter.js";
import { renderMyMaintSetsView } from "./tab_sets.js";
import { decodeVinLive, renderCatalog, renderHeroVehTitle, renderMyCarsQuickBar } from "./vin_and_garage.js";

export function syncActiveVehicleHeaderAndVin() {
  const curActiveCar = getActiveCarObj();
  const vinInputEl = document.getElementById("vinInput");
  const vehNameEl = document.getElementById("vehName");
  const vehSpecsEl = document.getElementById("vehSpecs");
  if (curActiveCar) {
    if (vehNameEl && store.currentPresetKey !== "ALL") {
      renderHeroVehTitle(curActiveCar.name, curActiveCar.specs);
    }
    if (vehSpecsEl && store.currentPresetKey !== "ALL") {
      vehSpecsEl.textContent = curActiveCar.specs || (curActiveCar.vin ? `차대번호 ${curActiveCar.vin} 전용 맞춤 부품 목록이에요` : "등록된 내 차량");
    }
    if (vinInputEl && curActiveCar.vin && vinInputEl.value !== curActiveCar.vin) {
      vinInputEl.value = curActiveCar.vin;
    }
  } else {
    if (vehNameEl) vehNameEl.textContent = "내 차량을 등록해 주세요";
    if (vehSpecsEl) vehSpecsEl.textContent = "브랜드·차종·연식을 선택하면 정비 주기와 순정 부품 관리가 시작돼요";
  }
  const effectiveVin = curActiveCar
    ? (curActiveCar.vin || (vinInputEl ? vinInputEl.value : ""))
    : (vinInputEl ? vinInputEl.value : "");
  const wpcVinEl = document.getElementById("wpcHubVinDisplay");
  if (wpcVinEl) wpcVinEl.textContent = (effectiveVin || "").trim() || "차대번호 미입력";
  const vinClearBtn = document.getElementById("vinClearBtn");
  if (vinClearBtn) {
    const hasVinVal = Boolean(vinInputEl && String(vinInputEl.value || "").trim().length > 0);
    vinClearBtn.style.display = hasVinVal ? "inline-flex" : "none";
  }
  return { curActiveCar, effectiveVin };
}

export function renderSingleTabView(tabName, options = {}) {
  const skipHeaderSync = Boolean(options && options.skipHeaderSync);
  const fallbackCar = skipHeaderSync ? getActiveCarObj() : null;
  const vinElFallback = skipHeaderSync ? document.getElementById("vinInput") : null;
  const { curActiveCar, effectiveVin } = skipHeaderSync
    ? {
        curActiveCar: fallbackCar,
        effectiveVin: ((fallbackCar && fallbackCar.vin) || (vinElFallback ? vinElFallback.value : "") || "")
      }
    : syncActiveVehicleHeaderAndVin();
  if (tabName === "home") {
    renderHomeHeroVisualSlot(curActiveCar);
    renderMyCarsQuickBar();
    renderHomeSpecsAndKm();
    if (!skipHeaderSync) syncHomeMaintAlertAndNativeSummary();
    decodeVinLive(effectiveVin);
  } else if (tabName === "catalog") {
    renderCatalog();
    renderMyMaintSetsView();
  } else if (tabName === "counter") {
    renderCounterView();
  } else if (tabName === "maint") {
    renderHomeMaintAlertsAndTab();
  }
}

export function syncHomeHeroAndSettingsUi(carObj) {
  renderHomeHeroVisualSlot(carObj);
  syncHeroStyleSettingsUi();
}

export function flushDirtyTabIfNeeded(tabName) {
  const resolved = TAB_ORDER.includes(tabName) ? tabName : "home";
  if (!store.dirtyTabs[resolved]) return false;
  store.dirtyTabs[resolved] = false;
  store.renderMetrics.flushedOnSwitch += 1;
  renderSingleTabView(resolved);
  return true;
}

// 전체 화면 통합 업데이트 (평상시 활성 탭 즉시 렌더링 + 비활성 탭 Dirty 지연 렌더링)
export function updateAllViews(options = {}) {
  const forceAll = Boolean(options && (options === true || options.forceAll));

  // 1) 어느 탭에서든 즉시 반영되어야 하는 O(1) 전역 크롬 동기화
  syncCartNavBadge();
  syncSettingsSwitches();
  syncOfficialSupportEmailBindings();
  applyAppThemeMode();
  syncHomeMaintAlertAndNativeSummary();
  syncActiveVehicleHeaderAndVin();

  // 2) 초기 부팅 · 백업 복원 · 공장 초기화 시에는 5개 탭 전체 동기화
  if (forceAll) {
    TAB_ORDER.forEach(t => renderSingleTabView(t, { skipHeaderSync: true }));
    clearAllDirtyTabs();
    store.renderMetrics.activeTabRenders += TAB_ORDER.length;
    return;
  }

  // 3) 평상시 인터랙션: 현재 보고 있는 활성 탭만 즉시 렌더링하고 나머지 4개 탭은 Dirty 표시
  const activeTab = TAB_ORDER.includes(store.currentTabName) ? store.currentTabName : "home";
  renderSingleTabView(activeTab, { skipHeaderSync: true });
  store.renderMetrics.activeTabRenders += 1;
  markInactiveTabsDirty(activeTab);
}
