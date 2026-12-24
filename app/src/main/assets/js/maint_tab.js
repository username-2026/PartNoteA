/* 파츠노트 - 홈 주행거리/제원 · 유지비 자동합산 · 정비 탭 목록/필터 · 주기 설정 모달 */
import { syncHomeHeroAndSettingsUi, updateAllViews } from "./view_sync.js";
import { getLocalTodayIso, getLocalYmIso, showToast } from "./core_store.js";
import { mpcIcon, svgSpriteIcon } from "./icons.js";
import { renderHistoryCalendarAndList } from "./ledger_calendar.js";
import { MAINT_CATALOG_ITEMS, MAINT_GROUPED_CATALOG, MAINT_NON_PERIODIC_ITEMS, computeMaintItemEval, ensureCarMaintAndSpecs, getActiveCarObj, getMaintSvgPath, renderMaintIconBadge } from "./maint_catalog.js";
import { renderMaintDetailScreen } from "./maint_detail.js";
import { mountAppModalsShell } from "./modals_shell.js";
import { store } from "./store.js";
import { MAX_KM_VALUE, allocateBarPercents, captureModalFormSnapshot, clampKmValue, clearContainerInlineErrors, clearFieldInlineError, clearModalFormSnapshot, compareLogsDesc, createUniqueId, escapeHtmlSafe, isModalFormDirty, isPurchaseRecordForCar, persistAllStateToStorage, setFieldInlineError, validateCostField, validateIntervalKmField, validateIntervalMonthsField, validateKmField, validateTirePsiField, validateTireSizeField } from "./utils_common.js";

    export function setActiveCarFuelType(fuel) {
      const car = getActiveCarObj();
      if (!car) return;
      car.fuelType = fuel;
      persistAllStateToStorage();
      renderHomeMaintAlertsAndTab();
      syncHomeHeroAndSettingsUi(car);
      const josa = fuel === "가솔린" ? "으로" : "로";
      showToast(`연료 타입을 ${fuel}${josa} 변경했어요`);
    }

    export function setMaintFilterMode(mode) {
      store.maintFilterMode = mode;
      renderHomeMaintAlertsAndTab();
    }

    export function toggleMaintSortOrder() {
      store.maintSortByUrgent = !store.maintSortByUrgent;
      renderHomeMaintAlertsAndTab();
    }

    export function toggleMaintGroupAccordion(groupKey) {
      store.expandedMaintGroupMap[groupKey] = !store.expandedMaintGroupMap[groupKey];
      const cardEl = document.getElementById("maintAcc_" + groupKey);
      if (cardEl) {
        cardEl.classList.toggle("expanded", Boolean(store.expandedMaintGroupMap[groupKey]));
      }
    }

    export function toggleHideMaintItem(itemKey) {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      if (!Array.isArray(car.hiddenMaintKeys)) car.hiddenMaintKeys = [];
      const idx = car.hiddenMaintKeys.indexOf(itemKey);
      if (idx >= 0) {
        car.hiddenMaintKeys.splice(idx, 1);
        showToast("숨김을 해제했어요");
      } else {
        car.hiddenMaintKeys.push(itemKey);
        showToast("항목을 숨김 목록으로 이동했어요");
      }
      persistAllStateToStorage();
      renderHomeMaintAlertsAndTab();
    }

    export function quickMarkMaintDoneToday(itemKey) {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      const def = MAINT_CATALOG_ITEMS.find(d => d.key === itemKey);
      if (!def) return;
      const prev = car.maintRecords[itemKey] || {};
      const todayIso = getLocalTodayIso();
      const curKm = Number(car.currentKm) || 0;
      const prevLogs = Array.isArray(prev.logs) ? [...prev.logs] : [];
      if (prev.recorded && prevLogs.length === 0 && prev.lastDate) {
        prevLogs.push({
          id: createUniqueId("lg-legacy"),
          date: prev.lastDate,
          km: Number(prev.lastKm) || 0,
          place: "이전 교체 기록",
          cost: 0,
          memo: ""
        });
      }
      prevLogs.unshift({
        id: createUniqueId("lg"),
        date: todayIso,
        km: curKm,
        place: "오늘 교체 완료",
        cost: 0,
        memo: ""
      });
      prevLogs.sort(compareLogsDesc);
      car.maintRecords[itemKey] = {
        recorded: true,
        lastKm: prevLogs[0].km,
        lastDate: prevLogs[0].date,
        intervalKm: Number(prev.intervalKm) || def.defaultKm,
        intervalMonths: Number(prev.intervalMonths) || def.defaultMonths,
        logs: prevLogs
      };
      persistAllStateToStorage();
      renderHomeMaintAlertsAndTab();
      if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
      showToast(`'${def.name}' 오늘(${curKm.toLocaleString()}km) 교체 완료로 기록했어요`);
    }

    export function getYmKeyFromDate(dt = new Date()) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    }

    export function getPrevYmKeyFromDate(dt = new Date()) {
      const d = new Date(dt.getFullYear(), dt.getMonth() - 1, 1);
      return getYmKeyFromDate(d);
    }

    export function recordMonthlyKmSnapshot(car, newKm) {
      if (!car) return;
      const kmVal = Math.max(0, Number(newKm) || 0);
      if (!car.monthlyKmSnapshots || typeof car.monthlyKmSnapshots !== "object") {
        car.monthlyKmSnapshots = {};
      }
      const curYm = getYmKeyFromDate();
      if (typeof car.monthStartKm !== "number" || car.monthStartYm !== curYm) {
        // 이번 달 첫 입력 시점의 기존 주행거리를 월초 기준값으로 보존
        car.monthStartYm = curYm;
        car.monthStartKm = (typeof car.currentKm === "number" && car.currentKm > 0) ? car.currentKm : kmVal;
      }
      car.monthlyKmSnapshots[curYm] = kmVal;
    }

    export function updateCarOdometerIfHigher(car, rawKm) {
      const safeKm = clampKmValue(rawKm);
      if (!car || safeKm <= 0) return false;
      if (safeKm > (Number(car.currentKm) || 0)) {
        recordMonthlyKmSnapshot(car, safeKm);
        car.currentKm = safeKm;
        return true;
      }
      return false;
    }

    let _pendingOdometerConfirm = null;

    function openOdometerConfirmDialog({ badgeText, title, bodyHtml, cancelLabel, okLabel, focusInputId, onConfirm, onCancel }) {
      _pendingOdometerConfirm = { focusInputId, onConfirm, onCancel };
      const modal = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmModal") : null;
      const badgeEl = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmBadge") : null;
      const titleEl = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmTitle") : null;
      const bodyEl = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmBody") : null;
      const cancelBtn = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmCancelBtn") : null;
      const okBtn = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmOkBtn") : null;
      if (badgeEl) badgeEl.textContent = badgeText || "주행거리 확인";
      if (titleEl && title) titleEl.textContent = title;
      if (bodyEl) bodyEl.innerHTML = bodyHtml;
      if (cancelBtn) cancelBtn.textContent = cancelLabel || "다시 입력";
      if (okBtn && okLabel) okBtn.textContent = okLabel;
      if (modal && modal.classList && typeof modal.classList.add === "function") {
        modal.classList.add("open");
      }
    }

    export function openGenericConfirmModal({ badge, title, bodyHtml, cancelLabel, okLabel, onConfirm, onCancel }) {
      openOdometerConfirmDialog({
        badgeText: badge || "확인",
        title: title || "확인해 주세요",
        bodyHtml: bodyHtml || "",
        cancelLabel: cancelLabel || "취소",
        okLabel: okLabel || "확인",
        focusInputId: null,
        onConfirm,
        onCancel
      });
    }

    export function requestCloseModalWithDirtyCheck(modalId, doClose) {
      if (!modalId || !isModalFormDirty(modalId)) {
        clearModalFormSnapshot(modalId);
        if (typeof doClose === "function") doClose();
        return true;
      }
      openGenericConfirmModal({
        badge: "입력 확인",
        title: "입력한 내용을 버릴까요?",
        bodyHtml: "지금 닫으면 입력하던 내용이 사라져요.",
        cancelLabel: "계속 입력",
        okLabel: "버리기",
        onConfirm: () => {
          clearModalFormSnapshot(modalId);
          if (typeof doClose === "function") doClose();
        }
      });
      return false;
    }

    function hasHigherMaintRecord(car, candidateKm) {
      if (!car) return false;
      const target = Number(candidateKm) || 0;
      const recMap = (car.maintRecords && typeof car.maintRecords === "object") ? car.maintRecords : {};
      for (const k of Object.keys(recMap)) {
        const rec = recMap[k];
        if (!rec) continue;
        if (rec.recorded && (Number(rec.lastKm) || 0) > target) return true;
        if (Array.isArray(rec.logs) && rec.logs.some(l => (Number(l && l.km) || 0) > target)) return true;
      }
      const npMap = (car.nonPeriodicLogs && typeof car.nonPeriodicLogs === "object") ? car.nonPeriodicLogs : {};
      for (const k of Object.keys(npMap)) {
        const logs = npMap[k];
        if (Array.isArray(logs) && logs.some(l => (Number(l && l.km) || 0) > target)) return true;
      }
      return false;
    }

    export function requestOdometerIncreaseConfirm(car, candidateKm, focusInputId, onConfirm) {
      const curKm = Number(car && car.currentKm) || 0;
      if (!car || candidateKm <= curKm) {
        if (typeof onConfirm === "function") onConfirm();
        return false;
      }
      openOdometerConfirmDialog({
        title: "차량 주행거리도 함께 바꿀까요?",
        bodyHtml: `현재 주행거리(<strong>${curKm.toLocaleString()}km</strong>)보다 큰 값이에요.<br/>차량 주행거리도 <strong>${Number(candidateKm).toLocaleString()}km</strong>로 바꿀까요?`,
        okLabel: "바꾸고 저장",
        focusInputId,
        onConfirm
      });
      return true;
    }

    export function requestOdometerDecreaseConfirm(car, candidateKm, focusInputId, onConfirm) {
      const curKm = Number(car && car.currentKm) || 0;
      if (!car || curKm <= 0 || candidateKm >= curKm) {
        if (typeof onConfirm === "function") onConfirm();
        return false;
      }
      const keepRecordNote = hasHigherMaintRecord(car, candidateKm)
        ? `<br/><span style="color:var(--text-muted);">더 큰 주행거리의 정비 기록은 그대로 남아요.</span>`
        : "";
      openOdometerConfirmDialog({
        title: "주행거리를 낮춰서 바꿀까요?",
        bodyHtml: `현재 주행거리(<strong>${curKm.toLocaleString()}km</strong>)보다 작은 값이에요.<br/><strong>${Number(candidateKm).toLocaleString()}km</strong>로 바꿀까요?${keepRecordNote}`,
        okLabel: "바꾸기",
        focusInputId,
        onConfirm
      });
      return true;
    }

    export function confirmOdometerUpdateAndSave() {
      const modal = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmModal") : null;
      if (modal && modal.classList) modal.classList.remove("open");
      const pending = _pendingOdometerConfirm;
      _pendingOdometerConfirm = null;
      if (pending && typeof pending.onConfirm === "function") {
        pending.onConfirm();
      }
    }

    export function cancelOdometerConfirmModal() {
      const modal = (typeof document !== "undefined") ? document.getElementById("mpcOdometerConfirmModal") : null;
      if (modal && modal.classList) modal.classList.remove("open");
      const pending = _pendingOdometerConfirm;
      _pendingOdometerConfirm = null;
      if (pending && typeof pending.onCancel === "function") {
        pending.onCancel();
      } else if (pending && pending.focusInputId && typeof document !== "undefined") {
        const el = document.getElementById(pending.focusInputId);
        if (el && typeof el.focus === "function") el.focus();
      }
    }

    export function computeKmMonthDelta(car, candidateKm) {
      if (!car) return null;
      const val = Number(candidateKm);
      if (isNaN(val) || val <= 0) return null;

      const curYm = getYmKeyFromDate();
      const prevYm = getPrevYmKeyFromDate();
      const snaps = (car.monthlyKmSnapshots && typeof car.monthlyKmSnapshots === "object") ? car.monthlyKmSnapshots : {};

      const curSaved = Number(car.currentKm) || 0;

      // 1) 정확히 직전 달(YYYY-MM) 기록이 있으면 전달 대비로 비교 (하향 정정 후 음수 대비는 숨김)
      if (typeof snaps[prevYm] === "number" && snaps[prevYm] > 0 && snaps[prevYm] <= curSaved) {
        const pm = parseInt(prevYm.split("-")[1], 10);
        return { label: `전달(${pm}월) 대비`, baseKm: snaps[prevYm], delta: val - snaps[prevYm] };
      }

      // 2) 그 이전 달 기록 중 가장 최근 달이 있으면 해당 월 대비로 비교 (하향 정정 후 음수 대비는 숨김)
      const olderKeys = Object.keys(snaps).filter(k => k < curYm && typeof snaps[k] === "number" && snaps[k] > 0).sort();
      if (olderKeys.length > 0) {
        const latestOld = olderKeys[olderKeys.length - 1];
        if (snaps[latestOld] <= curSaved) {
          const om = parseInt(latestOld.split("-")[1], 10);
          return { label: `전달(${om}월) 대비`, baseKm: snaps[latestOld], delta: val - snaps[latestOld] };
        }
      }

      // 3) 앱 사용 첫 달: 현재 저장된 주행거리와 입력 중인 값이 다르면 직전 기록 대비 표시
      if (curSaved > 0 && val !== curSaved) {
        return { label: "직전 기록 대비", baseKm: curSaved, delta: val - curSaved };
      }

      // 4) 이번 달 안에 이미 증가 기록이 있으면 이번 달 누적 증가 표시 (음수 미표시)
      if (car.monthStartYm === curYm && typeof car.monthStartKm === "number" && car.monthStartKm > 0 && val > car.monthStartKm) {
        return { label: "이번 달 누적", baseKm: car.monthStartKm, delta: val - car.monthStartKm };
      }

      return null;
    }

    const HOME_CAR_REQUIRED_BANNER_HTML =
      '<div class="home-car-required-banner" role="status">' +
      '<span class="home-car-required-text">차량을 먼저 등록해 주세요. 등록 후 주행거리 저장과 단축 버튼이 적용돼요.</span>' +
      '<button type="button" class="home-car-required-cta" data-action="openFullPage" data-screen="addcar">차량 등록 ›</button>' +
      '</div>';

    function buildHomeCarRequiredBannerHtml() {
      return HOME_CAR_REQUIRED_BANNER_HTML;
    }

    function syncQuickKmChipsState(isUnreg) {
      if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return;
      document.querySelectorAll(".km-quick-chips .km-chip-btn").forEach(btn => {
        if (btn.classList) btn.classList.toggle("is-unreg-chip", Boolean(isUnreg));
        if (typeof btn.setAttribute === "function") {
          btn.setAttribute("aria-disabled", isUnreg ? "true" : "false");
        }
      });
    }

    function syncMaintKmLabelImmediately(kmVal) {
      const maintKmLabel = document.getElementById("maintCurrentKmLabel");
      if (maintKmLabel) maintKmLabel.textContent = Number(kmVal || 0).toLocaleString() + " km";
    }

    function blurActiveHomeInput(ids) {
      if (typeof document !== "undefined") {
        const active = document.activeElement;
        if (active && (!ids || ids.includes(active.id)) && typeof active.blur === "function") {
          active.blur();
        }
      }
      try {
        if (typeof window !== "undefined" && window.AndroidBridge && typeof window.AndroidBridge.hideSoftKeyboard === "function") {
          window.AndroidBridge.hideSoftKeyboard();
        }
      } catch (_e) {}
    }

    export function renderHomeKmDeltaBadge() {
      const wrap = document.getElementById("homeKmDeltaBadgeWrap");
      if (!wrap) return;
      const car = getActiveCarObj();
      if (!car) {
        const bannerHtml = buildHomeCarRequiredBannerHtml();
        if (wrap.innerHTML.trim() !== bannerHtml) {
          wrap.innerHTML = bannerHtml;
        }
        return;
      }
      const inp = document.getElementById("homeCurrentKmInput");
      const rawVal = inp && inp.value !== "" ? parseInt(inp.value, 10) : Number(car.currentKm || 0);
      const info = computeKmMonthDelta(car, rawVal);
      if (!info) {
        wrap.innerHTML = "";
        return;
      }

      const d = info.delta;
      let cls = "flat";
      let iconSvg = "";
      let text = `${info.label} 변동 없음 (0 km)`;
      if (d > 0) {
        cls = "up";
        iconSvg = mpcIcon("trend-up", 12);
        text = `${info.label} +${d.toLocaleString()} km`;
      } else if (d < 0) {
        cls = "down";
        iconSvg = mpcIcon("warn", 12);
        text = `${info.label} ${d.toLocaleString()} km`;
      }
      wrap.innerHTML = `
        <div class="mpc-km-delta-row">
          <span class="mpc-km-delta-pill ${cls}" style="display:inline-flex; align-items:center; gap:4px;">${iconSvg}<span>${escapeHtmlSafe(text)}</span></span>
          <span style="font-size:var(--text-footnote); color:var(--text-muted); font-variant-numeric:tabular-nums;">기준 ${info.baseKm.toLocaleString()} km</span>
        </div>
      `;
    }

    const NO_CAR_TOAST = "먼저 차량을 등록해 주세요";

    export function saveHomeKmValue() {
      const car = getActiveCarObj();
      const inp = document.getElementById("homeCurrentKmInput");
      const rawStr = inp ? String(inp.value || "").trim() : "";
      if (!car) {
        const tmpCheck = validateKmField(rawStr, { allowEmpty: true });
        store.pendingHomeKm = (tmpCheck.ok && tmpCheck.value > 0) ? tmpCheck.value : 0;
        clearFieldInlineError(inp || "homeCurrentKmInput", "homeKmErrorWrap");
        blurActiveHomeInput(["homeCurrentKmInput", "homeTireSizeInput", "homeTirePsiInput"]);
        renderHomeKmDeltaBadge();
        showToast(NO_CAR_TOAST);
        return false;
      }
      const kmCheck = validateKmField(rawStr, { allowEmpty: false });
      if (!kmCheck.ok) {
        setFieldInlineError(inp || "homeCurrentKmInput", kmCheck.message, "homeKmErrorWrap");
        return false;
      }
      clearFieldInlineError(inp || "homeCurrentKmInput", "homeKmErrorWrap");
      const val = kmCheck.value;
      const curKm = Number(car.currentKm) || 0;

      const commitHomeKmSave = (isCorrection) => {
        const deltaBeforeSave = isCorrection ? null : computeKmMonthDelta(car, val);
        if (isCorrection) {
          const curYm = getYmKeyFromDate();
          if (!car.monthlyKmSnapshots || typeof car.monthlyKmSnapshots !== "object") {
            car.monthlyKmSnapshots = {};
          }
          car.monthStartYm = curYm;
          car.monthStartKm = val;
          car.monthlyKmSnapshots[curYm] = val;
        } else {
          recordMonthlyKmSnapshot(car, val);
        }
        car.currentKm = val;
        store.pendingHomeKm = 0;
        persistAllStateToStorage(true);
        updateAllViews();
        syncMaintKmLabelImmediately(val);
        blurActiveHomeInput(["homeCurrentKmInput"]);
        if (isCorrection) {
          showToast(`${val.toLocaleString()} km로 변경했어요`);
        } else {
          const deltaSuffix = (deltaBeforeSave && deltaBeforeSave.delta !== 0)
            ? ` (${deltaBeforeSave.label} ${deltaBeforeSave.delta > 0 ? "+" : ""}${deltaBeforeSave.delta.toLocaleString()} km)`
            : "";
          showToast(`${val.toLocaleString()} km 저장 완료${deltaSuffix}`);
        }
      };

      if (curKm > 0 && val < curKm) {
        requestOdometerDecreaseConfirm(car, val, "homeCurrentKmInput", () => commitHomeKmSave(true));
        return true;
      }
      commitHomeKmSave(false);
      return true;
    }

    export function addQuickKm(deltaKm) {
      const car = getActiveCarObj();
      const inp = document.getElementById("homeCurrentKmInput");
      if (!car) {
        blurActiveHomeInput(["homeCurrentKmInput", "homeTireSizeInput", "homeTirePsiInput"]);
        renderHomeKmDeltaBadge();
        showToast(NO_CAR_TOAST);
        return false;
      }
      ensureCarMaintAndSpecs(car);
      const nextKm = (Number(car.currentKm) || 0) + Number(deltaKm || 0);
      if (nextKm > MAX_KM_VALUE) {
        setFieldInlineError(inp || "homeCurrentKmInput", "최대 주행거리(2,000,000 km)를 초과해 더할 수 없어요", "homeKmErrorWrap");
        return false;
      }
      clearFieldInlineError(inp || "homeCurrentKmInput", "homeKmErrorWrap");
      const deltaBeforeSave = computeKmMonthDelta(car, nextKm);
      recordMonthlyKmSnapshot(car, nextKm);
      car.currentKm = nextKm;
      if (inp) inp.value = String(car.currentKm);
      persistAllStateToStorage();
      updateAllViews();
      syncMaintKmLabelImmediately(car.currentKm);
      blurActiveHomeInput(["homeCurrentKmInput"]);
      const deltaSuffix = (deltaBeforeSave && deltaBeforeSave.delta !== 0)
        ? ` · ${deltaBeforeSave.label} ${deltaBeforeSave.delta > 0 ? "+" : ""}${deltaBeforeSave.delta.toLocaleString()} km`
        : "";
      showToast(`+${Number(deltaKm).toLocaleString()} km 반영 → ${car.currentKm.toLocaleString()} km${deltaSuffix}`);
      return true;
    }

    export function saveHomeTireSpec() {
      const car = getActiveCarObj();
      if (!car) {
        blurActiveHomeInput(["homeCurrentKmInput", "homeTireSizeInput", "homeTirePsiInput"]);
        showToast(NO_CAR_TOAST);
        return false;
      }
      const sizeInp = document.getElementById("homeTireSizeInput");
      const psiInp = document.getElementById("homeTirePsiInput");
      const sizeCheck = validateTireSizeField(sizeInp ? sizeInp.value : "");
      const psiCheck = validateTirePsiField(psiInp ? psiInp.value : "");
      if (!sizeCheck.ok) {
        if (psiInp && psiInp.classList) psiInp.classList.remove("is-invalid");
        setFieldInlineError(sizeInp || "homeTireSizeInput", sizeCheck.message, "homeTireErrorWrap");
        return false;
      }
      if (!psiCheck.ok) {
        if (sizeInp && sizeInp.classList) sizeInp.classList.remove("is-invalid");
        setFieldInlineError(psiInp || "homeTirePsiInput", psiCheck.message, "homeTireErrorWrap");
        return false;
      }
      clearFieldInlineError(sizeInp || "homeTireSizeInput", "homeTireErrorWrap");
      clearFieldInlineError(psiInp || "homeTirePsiInput", "homeTireErrorWrap");
      if (sizeInp) sizeInp.value = sizeCheck.value;
      if (psiInp) psiInp.value = psiCheck.value;
      car.tireSize = sizeCheck.value;
      car.tirePsi = psiCheck.value;
      persistAllStateToStorage();
      updateAllViews();
      blurActiveHomeInput(["homeTireSizeInput", "homeTirePsiInput"]);
      const parts = [car.tireSize, car.tirePsi].filter(Boolean).join(" · ");
      showToast(parts ? `타이어 규격(${parts})이 저장되었어요` : "타이어 규격·공기압을 비웠어요");
      return true;
    }

    export function renderHomeSpecsAndKm() {
      const car = getActiveCarObj();
      syncQuickKmChipsState(!car);
      clearFieldInlineError("homeCurrentKmInput", "homeKmErrorWrap");
      clearFieldInlineError("homeTireSizeInput", "homeTireErrorWrap");
      clearFieldInlineError("homeTirePsiInput", "homeTireErrorWrap");
      if (!car) {
        const kmInp = document.getElementById("homeCurrentKmInput");
        const tireInp = document.getElementById("homeTireSizeInput");
        const psiInp = document.getElementById("homeTirePsiInput");
        if (kmInp) kmInp.value = store.pendingHomeKm > 0 ? String(store.pendingHomeKm) : "";
        renderHomeKmDeltaBadge();
        if (tireInp) tireInp.value = "";
        if (psiInp) psiInp.value = "";
        const grid = document.getElementById("homeSpecsGridBox");
        if (grid) {
          grid.innerHTML = `
            <div style="grid-column:1 / -1; text-align:center; padding:16px 10px; border-radius:var(--radius-md); background:var(--mpc-tile-bg); border:1px dashed var(--border-strong); font-size:var(--text-footnote); color:var(--mp-grey-500); line-height:1.5;">
              차량을 등록하면 내 차의 주행거리, 타이어 규격·공기압, 엔진·오일 제원을 기록하고 관리할 수 있어요.
            </div>
          `;
        }
        return;
      }
      ensureCarMaintAndSpecs(car);

      const kmInp = document.getElementById("homeCurrentKmInput");
      if (kmInp) kmInp.value = String(car.currentKm);
      renderHomeKmDeltaBadge();
      const tireInp = document.getElementById("homeTireSizeInput");
      if (tireInp) tireInp.value = car.tireSize;
      const psiInp = document.getElementById("homeTirePsiInput");
      if (psiInp) psiInp.value = car.tirePsi;

      const grid = document.getElementById("homeSpecsGridBox");
      if (!grid) return;
      const s = car.detailSpecs;
      const specSvg = (k) => `<span class="mpc-ic" style="color:var(--mpc-cobalt-600);"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">${getMaintSvgPath(k)}</svg></span>`;
      const normSpec = (v) => {
        const t = String(v || "").trim();
        return (!t || t === "-") ? "" : t;
      };
      const rows = [
        { icon: specSvg("TRANS_OIL"), label: "엔진 형식 · 배기량", val: normSpec(s.engine) },
        { icon: specSvg("ENGINE_OIL"), label: "엔진오일 정량 · 점도", val: normSpec(s.oil) },
        { icon: specSvg("DRIVE_BELT"), label: "변속기 오일 규격", val: normSpec(s.trans) },
        { icon: specSvg("COOLANT"), label: "냉각수(부동액) 정량", val: normSpec(s.coolant) },
        { icon: specSvg("BRAKE_FLUID"), label: "브레이크액 규격", val: normSpec(s.brake) },
        { icon: specSvg("BATTERY_12V"), label: "순정 배터리 규격", val: normSpec(s.battery) }
      ];
      grid.innerHTML = rows.map(r => `
        <div class="spec-item-box" data-action="openSpecEditModal">
          <div class="spec-item-head">
            <span class="spec-item-icon">${r.icon}</span>
            <span class="spec-item-label">${escapeHtmlSafe(r.label)}</span>
          </div>
          <div class="spec-item-value${r.val ? "" : " is-empty"}">${escapeHtmlSafe(r.val || "미입력")}</div>
        </div>
      `).join("");
    }

    export function openSpecEditModal() {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      const s = car.detailSpecs;
      const cleanVal = v => (!v || v === "-") ? "" : v;
      document.getElementById("specInputEngine").value = cleanVal(s.engine);
      document.getElementById("specInputOil").value = cleanVal(s.oil);
      document.getElementById("specInputTrans").value = cleanVal(s.trans);
      document.getElementById("specInputCoolant").value = cleanVal(s.coolant);
      document.getElementById("specInputBrake").value = cleanVal(s.brake);
      document.getElementById("specInputBattery").value = cleanVal(s.battery);
      document.getElementById("specEditModal").classList.add("open");
    }

    export function closeSpecEditModal() {
      document.getElementById("specEditModal").classList.remove("open");
    }

    export function saveSpecEditModal() {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      car.detailSpecs = {
        engine: document.getElementById("specInputEngine").value.trim(),
        oil: document.getElementById("specInputOil").value.trim(),
        trans: document.getElementById("specInputTrans").value.trim(),
        coolant: document.getElementById("specInputCoolant").value.trim(),
        brake: document.getElementById("specInputBrake").value.trim(),
        battery: document.getElementById("specInputBattery").value.trim()
      };
      persistAllStateToStorage();
      closeSpecEditModal();
      renderHomeSpecsAndKm();
      showToast("내 차량 제원값이 저장되었어요");
    }


    // =========================================================================
    // v2.1.3 차량 유지비 자동 합산 (정비 + 세차 + 부품 구매) & 알림 연동
    // =========================================================================

    export function setMaintExpensePeriod(mode) {
      store.maintExpensePeriodMode = mode;
      renderMaintExpenseSummaryCard();
    }

    export function computeCarExpenseBreakdown(car, periodMode) {
      if (!car) return { maint: 0, wash: 0, parts: 0, total: 0, count: 0 };
      const now = new Date();
      const curYm = getLocalYmIso(now);
      const curY = String(now.getFullYear());

      const inRange = (dateStr) => {
        const d = String(dateStr || "");
        if (periodMode === "MONTH") return d.startsWith(curYm);
        if (periodMode === "YEAR") return d.startsWith(curY);
        return true;
      };

      let maint = 0, wash = 0, parts = 0, count = 0;

      // 1) 주기 정비 로그
      if (car.maintRecords && typeof car.maintRecords === "object") {
        Object.values(car.maintRecords).forEach(rec => {
          if (rec && Array.isArray(rec.logs)) {
            rec.logs.forEach(lg => {
              const c = Number(lg.cost) || 0;
              if (c > 0 && inRange(lg.date)) {
                maint += c;
                count += 1;
              }
            });
          }
        });
      }

      // 2) 비주기 로그 (세차 vs 기타 수리)
      if (car.nonPeriodicLogs && typeof car.nonPeriodicLogs === "object") {
        Object.entries(car.nonPeriodicLogs).forEach(([npKey, logs]) => {
          if (!Array.isArray(logs)) return;
          logs.forEach(lg => {
            const c = Number(lg.cost) || 0;
            if (c > 0 && inRange(lg.date)) {
              if (npKey === "NP_CARWASH") wash += c;
              else maint += c;
              count += 1;
            }
          });
        });
      }

      // 3) 부품 구매기록 및 차계부 직접 기록 (주유·주차·기타 지출은 유지비 3종 합산에서 제외)
      if (Array.isArray(store.purchaseHistory)) {
        store.purchaseHistory.forEach(ph => {
          if (!ph || typeof ph !== "object") return;
          if (isPurchaseRecordForCar(ph, car, store.myCars.length) && inRange(ph.date)) {
            const c = Number(ph.totalPrice) || 0;
            if (c > 0) {
              const lt = ph.ledgerType || "PARTS";
              if (lt === "MAINT") maint += c;
              else if (lt === "WASH") wash += c;
              else if (lt === "PARTS") parts += c;
              else return;
              count += 1;
            }
          }
        });
      }

      return { maint, wash, parts, total: maint + wash + parts, count };
    }

    export function renderMaintExpenseSummaryCard() {
      const box = document.getElementById("maintExpenseSummaryCard");
      if (!box) return;
      const car = getActiveCarObj();
      if (!car) {
        box.innerHTML = "";
        return;
      }
      const ex = computeCarExpenseBreakdown(car, store.maintExpensePeriodMode);
      const [maintPct, washPct, partsPct] = allocateBarPercents([ex.maint, ex.wash, ex.parts]);

      const periodLabel = store.maintExpensePeriodMode === "MONTH" ? "이번 달" : (store.maintExpensePeriodMode === "YEAR" ? "올해" : "전체 누적");

      box.innerHTML = `
        <div class="mpc-expense-card">
          <div class="mpc-exp-top bento-head" style="margin-bottom:8px;">
            <div class="bento-head-left">
              <span class="bento-chip">차량 유지비</span>
              <span class="bento-chip is-soft">${ex.count}건</span>
            </div>
            <div class="mpc-exp-period-pills">
              <button type="button" class="mpc-exp-pill ${store.maintExpensePeriodMode === 'MONTH' ? 'active' : ''}" data-action="setMaintExpensePeriod" data-period="MONTH">이번 달</button>
              <button type="button" class="mpc-exp-pill ${store.maintExpensePeriodMode === 'YEAR' ? 'active' : ''}" data-action="setMaintExpensePeriod" data-period="YEAR">올해</button>
              <button type="button" class="mpc-exp-pill ${store.maintExpensePeriodMode === 'ALL' ? 'active' : ''}" data-action="setMaintExpensePeriod" data-period="ALL">전체</button>
            </div>
          </div>

          <div class="mpc-exp-total-row">
            <span class="mpc-exp-total-val">${ex.total.toLocaleString()}원</span>
            <span style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-500);">${periodLabel} 합계</span>
          </div>

          <div class="mpc-exp-stack-bar">
            <div class="mpc-exp-seg-maint" style="width:${ex.total > 0 ? maintPct : 0}%;"></div>
            <div class="mpc-exp-seg-wash"  style="width:${ex.total > 0 ? washPct  : 0}%;"></div>
            <div class="mpc-exp-seg-parts" style="width:${ex.total > 0 ? partsPct : 0}%;"></div>
          </div>

          <div class="mpc-exp-grid">
            <div class="mpc-exp-tile">
              <div class="mpc-exp-tile-lbl"><span class="mpc-exp-dot mpc-stack-maint"></span>정비</div>
              <div class="mpc-exp-tile-val">${ex.maint.toLocaleString()}원</div>
            </div>
            <div class="mpc-exp-tile">
              <div class="mpc-exp-tile-lbl"><span class="mpc-exp-dot mpc-stack-wash"></span>세차·외장</div>
              <div class="mpc-exp-tile-val">${ex.wash.toLocaleString()}원</div>
            </div>
            <div class="mpc-exp-tile">
              <div class="mpc-exp-tile-lbl"><span class="mpc-exp-dot mpc-stack-parts"></span>부품 구매</div>
              <div class="mpc-exp-tile-val">${ex.parts.toLocaleString()}원</div>
            </div>
          </div>
        </div>
      `;
    }

    export function formatMaintAlertMetricText(evalItem) {
      if (!evalItem) return "";
      const byDate = Boolean(evalItem.byDate);
      const isOverdue = Number(evalItem.rawPct || 0) >= 100;
      if (byDate) {
        const days = isOverdue
          ? Math.max(1, Math.abs(Math.round(Number(evalItem.remainDays) || 0)))
          : Math.max(1, Math.round(Number(evalItem.remainDays) || 1));
        return `${days.toLocaleString("ko-KR")}일`;
      }
      const km = isOverdue
        ? Math.max(1, Math.abs(Math.round(Number(evalItem.remainKm) || 0)))
        : Math.max(1, Math.round(Number(evalItem.remainKm) || 1));
      return `${km.toLocaleString("ko-KR")}km`;
    }

    export function syncMaintAlertsToAndroidNative(car, alerts) {
      try {
        const enabled = store.appSettings.maintAlertNotify !== false;
        const thresholdAlerts = (Array.isArray(alerts) ? alerts : [])
          .filter(item => item && Number(item.rawPct || 0) >= 90)
          .sort((a, b) => (Number(b.effectiveRatio) || 0) - (Number(a.effectiveRatio) || 0));
        const count = thresholdAlerts.length;
        const top = count > 0 ? thresholdAlerts[0] : null;
        const topPct = top ? Number(top.rawPct || 0) : 0;
        const remainPct = top ? Math.max(0, 100 - topPct) : 0;
        const metricText = top ? formatMaintAlertMetricText(top) : "";
        if (window.AndroidBridge && typeof window.AndroidBridge.syncMaintAlertSummary === "function") {
          window.AndroidBridge.syncMaintAlertSummary(
            car ? String(car.name || "내 차량") : "내 차량",
            count,
            top ? String(top.def.name || "") : "",
            topPct,
            Boolean(enabled)
          );
        }
        if (window.AndroidBridge && typeof window.AndroidBridge.syncMaintAlertDetail === "function") {
          window.AndroidBridge.syncMaintAlertDetail(
            top ? String(top.def.key || "") : "",
            top ? String(top.def.name || "") : "",
            topPct,
            remainPct,
            metricText,
            count,
            Boolean(enabled)
          );
        }
      } catch (e) {}
    }



    // 홈 상단 교체 임박 알림 배너 렌더링
    export function renderHomeMaintAlertBanner(car, alerts, activeFuel, totalManagedCount, totalNeededCount = 0) {
      const homeAlertBox = document.getElementById("homeMaintAlertContainer");
      if (!homeAlertBox) return;
      if (!car) {
        homeAlertBox.innerHTML = "";
        return;
      }
      if (alerts.length === 0) {
        const fuelText = escapeHtmlSafe(activeFuel);
        let badgeHtml = `<div class="home-maint-icon-badge good">${svgSpriteIcon("check", 18)}</div>`;
        let titleText = `모든 정비 주기 항목 양호 (${fuelText})`;
        let subText = `관리 중 ${totalManagedCount}건 · 교체 임박 품목 없음`;
        if (totalManagedCount === 0) {
          badgeHtml = `<div class="home-maint-icon-badge neutral">${mpcIcon("clipboard-list", 18)}</div>`;
          titleText = "정비 기록을 등록해 주세요";
          subText = `${fuelText} · 기록 필요 ${totalNeededCount}건`;
        } else if (totalNeededCount > 0) {
          titleText = `관리 중 ${totalManagedCount}건 모두 양호 (${fuelText})`;
          subText = `기록 필요 ${totalNeededCount}건 · 교체 임박 품목 없음`;
        }
        homeAlertBox.innerHTML = `
          <div class="home-maint-unified-card" data-action="switchTab" data-tab="maint">
            <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
              ${badgeHtml}
              <div style="min-width:0;">
                <div style="font-size:var(--text-subhead); font-weight:800; color:var(--mp-grey-900);">${titleText}</div>
                <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:1px;">${subText}</div>
              </div>
            </div>
            <span style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-blue); white-space:nowrap; flex-shrink:0;">정비 탭 ›</span>
          </div>
        `;
        return;
      }
      const topItem = alerts[0];
      homeAlertBox.innerHTML = `
        <div class="home-maint-unified-card" data-action="switchTab" data-tab="maint">
          <div style="display:flex; align-items:center; gap:12px; min-width:0; flex:1;">
            ${renderMaintIconBadge(topItem.def.key, "md", false)}
            <div style="min-width:0;">
              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span style="font-size:var(--text-subhead); font-weight:800; color:var(--mp-grey-900);">${escapeHtmlSafe(topItem.def.name)}</span>
                <span class="maint-pct-pill ${topItem.tone}" style="font-size:var(--text-caption);">${topItem.rawPct}%</span>
              </div>
              <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:2px;">
                ${topItem.elapsedLabel} / ${topItem.cycleLabel}${alerts.length > 1 ? ` · 외 ${alerts.length - 1}건` : ''}
              </div>
            </div>
          </div>
          <span style="font-size:var(--text-footnote); font-weight:800; color:var(--accent-primary-dark); white-space:nowrap; flex-shrink:0;">확인 ›</span>
        </div>
      `;
    }

    // 정비 탭 필터 · 정렬 바 HTML 생성
    export function renderMaintFilterBarHtml(counts) {
      return `
        <div class="maint-filter-bar">
          <button type="button" class="maint-filter-pill" data-action="toggleMaintSortOrder">
            ${store.maintSortByUrgent ? "⇅ 임박순" : "⇅ 기본순"}
          </button>
          <button type="button" class="maint-filter-pill ${store.maintFilterMode === 'ALL' ? 'active' : ''}" data-action="setMaintFilterMode" data-mode="ALL">전체</button>
          <button type="button" class="maint-filter-pill ${store.maintFilterMode === 'MANAGED' ? 'active' : ''}" data-action="setMaintFilterMode" data-mode="MANAGED">관리 중 (${counts.managed})</button>
          <button type="button" class="maint-filter-pill ${store.maintFilterMode === 'NEEDED' ? 'active' : ''}" data-action="setMaintFilterMode" data-mode="NEEDED">기록필요 (${counts.needed})</button>
          <button type="button" class="maint-filter-pill ${store.maintFilterMode === 'OTHER' ? 'active' : ''}" data-action="setMaintFilterMode" data-mode="OTHER">기타 정비</button>
          <button type="button" class="maint-filter-pill ${store.maintFilterMode === 'HIDDEN' ? 'active' : ''}" data-action="setMaintFilterMode" data-mode="HIDDEN">숨김 (${counts.hidden})</button>
        </div>
      `;
    }

    // 주기 정비 개별 아코디언 그룹 카드 HTML 생성
    export function renderMaintPeriodicGroupHtml(bundle) {
      const { group, evals, recordedCount, worst } = bundle;
      const isExpanded = Boolean(store.expandedMaintGroupMap[group.groupKey]);
      const previewNames = evals.map(e => e.def.name).join(" · ");
      const headerStatusHtml = worst
        ? `<span class="maint-next-tag ${worst.tone}" style="font-size:var(--text-caption);">${escapeHtmlSafe(worst.nextDueLabel)}</span><span class="maint-pct-pill ${worst.tone}">${worst.rawPct}%</span>`
        : `<span class="maint-need-record-btn" style="pointer-events:none;">기록필요</span>`;
      const headerBarHtml = worst
        ? `<div class="maint-slim-track" style="margin:10px 0 0;"><div class="maint-slim-fill ${worst.tone}" style="width:${worst.barWidth}%;"></div></div>`
        : `<div class="maint-slim-track" style="margin:10px 0 0;"><div class="maint-slim-fill normal" style="width:0%;"></div></div>`;

      const subRowsHtml = evals.map(ev => {
        if (!ev.recorded) {
          return `
            <div class="maint-subitem-row" style="cursor:pointer;" data-action="openMaintDetailScreen" data-key="${escapeHtmlSafe(ev.def.key)}" data-np="0">
              <div class="maint-subitem-line">
                <div class="maint-subitem-main">
                  ${renderMaintIconBadge(ev.def.key, "sm", false)}
                  <div style="min-width:0;">
                    <div class="maint-item-name" style="font-size:var(--text-subhead);">${escapeHtmlSafe(ev.def.name)}</div>
                    <div class="maint-item-sub" style="font-size:var(--text-footnote); color:var(--text-muted); margin-top:1px;">${ev.def.defaultMonths}개월 · ${ev.def.defaultKm.toLocaleString()}km마다</div>
                  </div>
                </div>
                <div class="maint-subitem-actions">
                  <button type="button" class="maint-need-record-btn" data-action="openMaintEditModal" data-key="${escapeHtmlSafe(ev.def.key)}">기록필요</button>
                  <button type="button" class="btn-mp-light" style="padding:6px 9px; min-height:36px; font-size:var(--text-footnote); color:var(--text-muted);" data-action="toggleHideMaintItem" data-key="${escapeHtmlSafe(ev.def.key)}">숨김</button>
                </div>
              </div>
            </div>
          `;
        }
        return `
          <div class="maint-subitem-row" style="cursor:pointer;" data-action="openMaintDetailScreen" data-key="${escapeHtmlSafe(ev.def.key)}" data-np="0">
            <div class="maint-row-top" style="margin-bottom:6px;">
              <div style="display:flex; align-items:center; gap:8px;" class="maint-row-left">
                ${renderMaintIconBadge(ev.def.key, "sm", false)}
                <span class="maint-item-name" style="font-size:var(--text-footnote);">${escapeHtmlSafe(ev.def.name)}</span>
              </div>
              <div class="maint-row-right">
                <span class="maint-next-tag ${ev.tone}" style="font-size:var(--text-caption);">${escapeHtmlSafe(ev.nextDueLabel)}</span>
                <span class="maint-pct-pill ${ev.tone}" style="font-size:var(--text-caption);">${ev.rawPct}%</span>
              </div>
            </div>
            <div class="maint-slim-track" style="margin-bottom:5px;">
              <div class="maint-slim-fill ${ev.tone}" style="width:${ev.barWidth}%;"></div>
            </div>
            <div class="maint-row-meta" style="margin-bottom:8px;">
              <span class="maint-meta-elapsed ${ev.tone}">${escapeHtmlSafe(ev.elapsedLabel)}</span>
              <span class="maint-meta-cycle">최근 ${escapeHtmlSafe(ev.rec.lastDate || "-")} · 주기 ${escapeHtmlSafe(ev.cycleLabel)}</span>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px;">
              <button type="button" class="btn-mp-blue" style="padding:7px 11px; min-height:36px; font-size:var(--text-footnote);" data-action="quickMarkMaintDoneToday" data-key="${escapeHtmlSafe(ev.def.key)}">오늘 완료</button>
              <button type="button" class="btn-mp-light" style="padding:7px 11px; min-height:36px; font-size:var(--text-footnote);" data-action="openMaintEditModal" data-key="${escapeHtmlSafe(ev.def.key)}">주기·수정</button>
              <button type="button" class="btn-mp-light" style="padding:7px 10px; min-height:36px; font-size:var(--text-footnote); color:var(--text-muted);" data-action="toggleHideMaintItem" data-key="${escapeHtmlSafe(ev.def.key)}">숨김</button>
            </div>
          </div>
        `;
      }).join("");

      const spineTone = worst ? worst.tone : "empty";
      return `
        <div class="maint-acc-card tone-${spineTone} ${isExpanded ? 'expanded' : ''}" id="maintAcc_${escapeHtmlSafe(group.groupKey)}">
          <div class="maint-acc-header" data-action="toggleMaintGroupAccordion" data-group="${escapeHtmlSafe(group.groupKey)}">
            <div class="maint-acc-head-top">
              ${renderMaintIconBadge(group.groupKey, "sm", false)}
              <span class="maint-acc-title-text">${escapeHtmlSafe(group.title)}</span>
              <span class="maint-acc-chevron">
                ${svgSpriteIcon("chev-down", 15, 2.5)}
              </span>
            </div>
            <div class="maint-acc-head-row">
              <span class="maint-acc-head-meta">관리 ${recordedCount}/${evals.length}</span>
              <span class="maint-acc-head-status">${headerStatusHtml}</span>
            </div>
            <div class="maint-acc-head-desc">${escapeHtmlSafe(previewNames)}</div>
            ${headerBarHtml}
          </div>
          <div class="maint-acc-collapse">
            <div class="maint-acc-inner">
              <div class="maint-subitems-wrap">${subRowsHtml}</div>
            </div>
          </div>
        </div>
      `;
    }

    // 비주기 6종 기타 정비 아코디언 카드 HTML 생성
    export function renderMaintNonPeriodicGroupHtml(car) {
      const otherExp = Boolean(store.expandedMaintGroupMap["GRP_NON_PERIODIC"] || store.maintFilterMode === "OTHER");
      const totalOtherCount = MAINT_NON_PERIODIC_ITEMS.reduce((sum, np) => sum + ((car.nonPeriodicLogs && car.nonPeriodicLogs[np.key] ? car.nonPeriodicLogs[np.key].length : 0)), 0);
      return `
        <div class="maint-acc-card tone-empty ${otherExp ? 'expanded' : ''}" id="maintAcc_GRP_NON_PERIODIC">
          <div class="maint-acc-header" data-action="toggleMaintGroupAccordion" data-group="GRP_NON_PERIODIC">
            <div class="maint-acc-head-top">
              ${renderMaintIconBadge("GRP_NON_PERIODIC", "sm", false)}
              <span class="maint-acc-title-text">교체 주기가 없는 항목 · 기타 정비</span>
              <span class="maint-acc-chevron">
                ${svgSpriteIcon("chev-down", 15, 2.5)}
              </span>
            </div>
            <div class="maint-acc-head-row">
              <span class="maint-acc-head-meta">항목 ${MAINT_NON_PERIODIC_ITEMS.length}종</span>
              <span class="maint-acc-head-status"><span class="maint-count-pill">총 ${totalOtherCount}회</span></span>
            </div>
            <div class="maint-acc-head-desc">세차 · 광택/코팅 · 타이어 펑크 · 보증/외장/사고/일반수리</div>
          </div>
          <div class="maint-acc-collapse">
            <div class="maint-acc-inner">
              <div class="maint-subitems-wrap">
                ${MAINT_NON_PERIODIC_ITEMS.map(np => {
                  const logs = (car.nonPeriodicLogs && car.nonPeriodicLogs[np.key]) || [];
                  const lastLog = logs[0];
                  return `
                    <div class="maint-subitem-row" style="cursor:pointer;" data-action="openMaintDetailScreen" data-key="${escapeHtmlSafe(np.key)}" data-np="1">
                      <div class="maint-subitem-line">
                        <div class="maint-subitem-main">
                          ${renderMaintIconBadge(np.key, "sm", false)}
                          <div style="min-width:0;">
                            <div class="maint-item-name" style="font-size:var(--text-subhead);">${escapeHtmlSafe(np.name)}</div>
                            <div class="maint-item-sub" style="font-size:var(--text-footnote); color:var(--text-muted); margin-top:1px;">
                              ${lastLog ? `최근 ${escapeHtmlSafe(lastLog.date)} (${Number(lastLog.km || 0).toLocaleString()}km)` : "아직 기록 없음"}
                            </div>
                          </div>
                        </div>
                        <div class="maint-subitem-actions">
                          <span class="maint-count-pill">${logs.length}회</span>
                          <button type="button" class="btn-mp-blue" style="padding:7px 11px; min-height:36px; font-size:var(--text-footnote);" data-action="openMaintLogAddModal" data-key="${escapeHtmlSafe(np.key)}" data-np="1">+ 기록</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 숨겨진 정비 항목 아코디언/전체 목록 HTML 생성
    export function renderMaintHiddenRestoreHtml(hiddenItems, asStandaloneSection) {
      if (asStandaloneSection) {
        return `
          <div class="maint-section-block">
            <div class="maint-section-head">
              <div class="maint-section-title">숨겨진 정비 항목 (${hiddenItems.length})</div>
            </div>
            ${hiddenItems.length === 0 ? `
              <div style="text-align:center; padding:18px 8px 20px; font-size:var(--text-footnote); color:var(--mp-grey-500);">숨긴 항목이 없습니다.</div>
            ` : hiddenItems.map(def => `
              <div class="maint-list-row" style="padding:11px 0;">
                <div class="maint-row-top" style="margin-bottom:0;">
                  <div class="maint-row-left">
                    ${renderMaintIconBadge(def.key, "sm", false)}
                    <span class="maint-item-name">${escapeHtmlSafe(def.name)}</span>
                  </div>
                  <button type="button" class="maint-need-record-btn" data-action="toggleHideMaintItem" data-key="${escapeHtmlSafe(def.key)}">다시 표시</button>
                </div>
              </div>
            `).join("")}
          </div>
        `;
      }
      const hiddenExp = Boolean(store.expandedMaintGroupMap["GRP_HIDDEN_BOTTOM"]);
      return `
        <div class="maint-acc-card tone-empty ${hiddenExp ? 'expanded' : ''}" id="maintAcc_GRP_HIDDEN_BOTTOM">
          <div class="maint-acc-header" data-action="toggleMaintGroupAccordion" data-group="GRP_HIDDEN_BOTTOM">
            <div class="maint-acc-head-top">
              ${renderMaintIconBadge("GRP_NON_PERIODIC", "sm", false)}
              <span class="maint-acc-title-text">숨겨진 정비 항목</span>
              <span class="maint-acc-chevron">
                ${svgSpriteIcon("chev-down", 15, 2.5)}
              </span>
            </div>
            <div class="maint-acc-head-row">
              <span class="maint-acc-head-meta">숨긴 항목</span>
              <span class="maint-acc-head-status"><span class="maint-count-pill">${hiddenItems.length}건</span></span>
            </div>
            <div class="maint-acc-head-desc">숨겨둔 소모품을 펼쳐서 언제든 다시 표시할 수 있어요</div>
          </div>
          <div class="maint-acc-collapse">
            <div class="maint-acc-inner">
              <div class="maint-subitems-wrap">
                ${hiddenItems.map(def => `
                  <div class="maint-subitem-row">
                    <div class="maint-subitem-line">
                      <div class="maint-subitem-main">
                        ${renderMaintIconBadge(def.key, "sm", false)}
                        <span class="maint-item-name" style="font-size:var(--text-footnote);">${escapeHtmlSafe(def.name)}</span>
                      </div>
                      <div class="maint-subitem-actions">
                        <button type="button" class="maint-need-record-btn" data-action="toggleHideMaintItem" data-key="${escapeHtmlSafe(def.key)}">다시 표시</button>
                      </div>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // 홈 배너 + Android 네이티브 알림 요약 경량 동기화 (정비 탭 비활성 상태에서도 즉시 반영)
    export function syncHomeMaintAlertAndNativeSummary() {
      const car = getActiveCarObj();
      if (!car) {
        renderHomeMaintAlertBanner(null, [], "", 0);
        syncMaintAlertsToAndroidNative(null, []);
        return;
      }
      ensureCarMaintAndSpecs(car);
      const activeFuel = car.fuelType || "가솔린";
      const hiddenSet = new Set(car.hiddenMaintKeys || []);
      const allVisibleEvals = MAINT_GROUPED_CATALOG
        .filter(g => g.fuels.includes(activeFuel))
        .flatMap(g => g.items.filter(it => it.fuels.includes(activeFuel) && !hiddenSet.has(it.key)).map(it => computeMaintItemEval(car, it)));
      const totalManaged = allVisibleEvals.filter(e => e.recorded);
      const alerts = totalManaged.filter(x => x.tone === "urgent" || x.tone === "soon").sort((a, b) => b.effectiveRatio - a.effectiveRatio);
      renderHomeMaintAlertBanner(car, alerts, activeFuel, totalManaged.length, allVisibleEvals.length - totalManaged.length);
      syncMaintAlertsToAndroidNative(car, alerts);
    }

    // 홈 알림 배너 및 정비 탭 통합 오케스트레이터
    export function renderHomeMaintAlertsAndTab() {
      const car = getActiveCarObj();
      if (!car) {
        renderHomeMaintAlertBanner(null, [], "", 0);
        const maintCarBadge = document.getElementById("maintCarNameBadge");
        if (maintCarBadge) maintCarBadge.textContent = "차량 미등록";
        const maintKmLabel = document.getElementById("maintCurrentKmLabel");
        if (maintKmLabel) maintKmLabel.textContent = "0 km";
        syncMaintAlertsToAndroidNative(null, []);
        renderMaintExpenseSummaryCard();
        const maintContainer = document.getElementById("maintItemsContainer");
        if (maintContainer) {
          maintContainer.innerHTML = `
            <div class="mpc-timeline-card" style="text-align:center; padding:32px 20px;">
              <div style="display:flex; justify-content:center; margin-bottom:14px;">
                <div class="mpc-empty-car-hero" aria-hidden="true">
                  ${svgSpriteIcon("car-glyph", 30)}
                  <span class="mpc-empty-car-plus">+</span>
                </div>
              </div>
              <div style="font-size:1.02rem; font-weight:900; color:var(--mp-grey-900); margin-bottom:6px;">아직 등록된 차량이 없어요</div>
              <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); line-height:1.55; margin-bottom:18px;">
                내 차량을 등록하면 연료 타입에 맞는 25종 소모품 주기와<br/>세차·정비 타임라인을 바로 기록하고 관리할 수 있어요.
              </div>
              <button type="button" class="mpc-cta-btn" data-action="openFullPage" data-screen="addcar">+ 내 차량 등록하기</button>
            </div>
          `;
        }
        return;
      }

      ensureCarMaintAndSpecs(car);
      const activeFuel = car.fuelType || "가솔린";
      const hiddenSet = new Set(car.hiddenMaintKeys || []);
      document.querySelectorAll("#maintFuelTypeBar .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-fuel") === activeFuel);
      });

      const hiddenItems = MAINT_CATALOG_ITEMS.filter(d => d.fuels.includes(activeFuel) && hiddenSet.has(d.key));
      const evalByKey = new Map();
      const visibleGroups = MAINT_GROUPED_CATALOG.filter(g => g.fuels.includes(activeFuel));
      visibleGroups.forEach(g => {
        g.items
          .filter(it => it.fuels.includes(activeFuel) && !hiddenSet.has(it.key))
          .forEach(it => evalByKey.set(it.key, computeMaintItemEval(car, it)));
      });

      const groupBundles = visibleGroups
        .map(g => {
          let evals = g.items
            .filter(it => it.fuels.includes(activeFuel) && !hiddenSet.has(it.key))
            .map(it => evalByKey.get(it.key));
          if (store.maintFilterMode === "MANAGED") evals = evals.filter(e => e.recorded);
          else if (store.maintFilterMode === "NEEDED") evals = evals.filter(e => !e.recorded);
          if (store.maintSortByUrgent) evals.sort((a, b) => b.effectiveRatio - a.effectiveRatio);
          const recordedEvals = evals.filter(e => e.recorded);
          const worst = recordedEvals.length > 0
            ? recordedEvals.reduce((a, b) => (b.effectiveRatio > a.effectiveRatio ? b : a), recordedEvals[0])
            : null;
          return { group: g, evals, recordedCount: recordedEvals.length, worst };
        })
        .filter(b => b.evals.length > 0);
      if (store.maintSortByUrgent) {
        groupBundles.sort((a, b) => (b.worst ? b.worst.effectiveRatio : -1) - (a.worst ? a.worst.effectiveRatio : -1));
      }

      const allVisibleEvals = Array.from(evalByKey.values());
      const totalManaged = allVisibleEvals.filter(e => e.recorded);
      const totalNeeded = allVisibleEvals.filter(e => !e.recorded);
      const alerts = totalManaged.filter(x => x.tone === "urgent" || x.tone === "soon").sort((a, b) => b.effectiveRatio - a.effectiveRatio);

      renderHomeMaintAlertBanner(car, alerts, activeFuel, totalManaged.length, totalNeeded.length);
      const maintCarBadge = document.getElementById("maintCarNameBadge");
      if (maintCarBadge) maintCarBadge.textContent = `${car.name} · ${activeFuel}`;
      const maintKmLabel = document.getElementById("maintCurrentKmLabel");
      if (maintKmLabel) maintKmLabel.textContent = Number(car.currentKm || 0).toLocaleString() + " km";

      syncMaintAlertsToAndroidNative(car, alerts);
      renderMaintExpenseSummaryCard();

      const maintContainer = document.getElementById("maintItemsContainer");
      if (!maintContainer) return;

      let outHtml = renderMaintFilterBarHtml({ managed: totalManaged.length, needed: totalNeeded.length, hidden: hiddenItems.length });
      const accCards = [];
      if (store.maintFilterMode === "ALL" || store.maintFilterMode === "MANAGED" || store.maintFilterMode === "NEEDED") {
        if (groupBundles.length === 0) {
          outHtml += `<div class="maint-section-block" style="text-align:center; padding:24px 14px; font-size:var(--text-footnote); color:var(--mp-grey-500);">해당 조건에 맞는 정비 항목이 없습니다.</div>`;
        } else {
          groupBundles.forEach(b => accCards.push(renderMaintPeriodicGroupHtml(b)));
        }
      }
      if (store.maintFilterMode === "ALL" || store.maintFilterMode === "OTHER") {
        accCards.push(renderMaintNonPeriodicGroupHtml(car));
      }
      if (store.maintFilterMode === "ALL" && hiddenItems.length > 0) {
        accCards.push(renderMaintHiddenRestoreHtml(hiddenItems, false));
      }
      if (accCards.length === 1) {
        const singleCard = String(accCards[0]).replace(/class="maint-acc-card\b/, `style="--m-ord:0;" class="maint-acc-card`);
        outHtml += `<div class="maint-acc-masonry is-single">${singleCard}</div>`;
      } else if (accCards.length > 1) {
        const leftCol = [];
        const rightCol = [];
        accCards.forEach((cardHtml, idx) => {
          const orderedCard = String(cardHtml).replace(/class="maint-acc-card\b/, `style="--m-ord:${idx};" class="maint-acc-card`);
          if (idx % 2 === 0) leftCol.push(orderedCard);
          else rightCol.push(orderedCard);
        });
        outHtml += `
          <div class="maint-acc-masonry">
            <div class="maint-acc-col">${leftCol.join("")}</div>
            <div class="maint-acc-col">${rightCol.join("")}</div>
          </div>
        `;
      }
      if (store.maintFilterMode === "HIDDEN") {
        outHtml += renderMaintHiddenRestoreHtml(hiddenItems, true);
      }
      maintContainer.innerHTML = outHtml;
    }

    export function openMaintEditModal(maintKey) {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      const def = MAINT_CATALOG_ITEMS.find(d => d.key === maintKey);
      if (!def) return;
      const rec = car.maintRecords[maintKey] || {
        lastKm: car.currentKm || 0,
        lastDate: getLocalTodayIso(),
        intervalKm: def.defaultKm,
        intervalMonths: def.defaultMonths
      };

      if (!document.getElementById("maintEditModal")) mountAppModalsShell();
      document.getElementById("maintEditKeyInput").value = maintKey;
      document.getElementById("maintEditModalTitle").textContent = def.name;
      const latestLog = (rec && Array.isArray(rec.logs) && rec.logs.length > 0) ? rec.logs[0] : null;
      document.getElementById("maintEditLastKm").value = rec.lastKm || 0;
      document.getElementById("maintEditLastDate").value = rec.lastDate || getLocalTodayIso();
      document.getElementById("maintEditIntervalKm").value = rec.intervalKm || def.defaultKm;
      document.getElementById("maintEditIntervalMonths").value = rec.intervalMonths || def.defaultMonths;
      const plEl = document.getElementById("maintEditPlaceInput");
      const coEl = document.getElementById("maintEditCostInput");
      const mmEl = document.getElementById("maintEditMemoInput");
      if (plEl) plEl.value = latestLog && latestLog.place && latestLog.place !== "직접 입력 기록" ? latestLog.place : "";
      if (coEl) coEl.value = latestLog && Number(latestLog.cost) > 0 ? latestLog.cost : "";
      if (mmEl) mmEl.value = latestLog && latestLog.memo ? latestLog.memo : "";
      const editModal = document.getElementById("maintEditModal");
      if (editModal) {
        clearContainerInlineErrors(editModal);
        const sb = typeof editModal.querySelector === "function" ? editModal.querySelector(".sheet-scroll-body") : null;
        if (sb) sb.scrollTop = 0;
        editModal.classList.add("open");
        captureModalFormSnapshot("maintEditModal");
      }
    }

    export function closeMaintEditModal(skipDirtyCheck = false) {
      const doClose = () => {
        const el = document.getElementById("maintEditModal");
        if (el) el.classList.remove("open");
      };
      if (skipDirtyCheck) {
        clearModalFormSnapshot("maintEditModal");
        doClose();
        return;
      }
      requestCloseModalWithDirtyCheck("maintEditModal", doClose);
    }

    export function fillMaintEditWithToday() {
      const car = getActiveCarObj();
      if (!car) return;
      document.getElementById("maintEditLastKm").value = car.currentKm || 0;
      document.getElementById("maintEditLastDate").value = getLocalTodayIso();
      clearFieldInlineError("maintEditLastKm");
      showToast("오늘 날짜와 현재 키로수로 입력되었어요");
    }

    export function saveMaintEditModal() {
      const car = getActiveCarObj();
      if (!car) return false;
      ensureCarMaintAndSpecs(car);
      const key = document.getElementById("maintEditKeyInput").value;
      const def = MAINT_CATALOG_ITEMS.find(d => d.key === key);
      if (!key || !def) return false;

      const kmInp = document.getElementById("maintEditLastKm");
      const ivKmInp = document.getElementById("maintEditIntervalKm");
      const ivMoInp = document.getElementById("maintEditIntervalMonths");
      const costInp = document.getElementById("maintEditCostInput");

      const kmCheck = validateKmField(kmInp ? kmInp.value : "", { allowEmpty: false });
      const ivKmCheck = validateIntervalKmField(ivKmInp ? ivKmInp.value : "");
      const ivMoCheck = validateIntervalMonthsField(ivMoInp ? ivMoInp.value : "");
      const costCheck = validateCostField(costInp ? costInp.value : "", { allowEmpty: true });

      let hasError = false;
      if (!kmCheck.ok) { setFieldInlineError(kmInp || "maintEditLastKm", kmCheck.message); hasError = true; } else { clearFieldInlineError(kmInp || "maintEditLastKm"); }
      if (!ivKmCheck.ok) { setFieldInlineError(ivKmInp || "maintEditIntervalKm", ivKmCheck.message); hasError = true; } else { clearFieldInlineError(ivKmInp || "maintEditIntervalKm"); }
      if (!ivMoCheck.ok) { setFieldInlineError(ivMoInp || "maintEditIntervalMonths", ivMoCheck.message); hasError = true; } else { clearFieldInlineError(ivMoInp || "maintEditIntervalMonths"); }
      if (!costCheck.ok) { setFieldInlineError(costInp || "maintEditCostInput", costCheck.message); hasError = true; } else { clearFieldInlineError(costInp || "maintEditCostInput"); }
      if (hasError) return false;

      const newLastKm = kmCheck.value;
      const newIntervalKm = ivKmCheck.value;
      const newIntervalMonths = ivMoCheck.value;
      const newCost = costCheck.value;
      const newLastDate = document.getElementById("maintEditLastDate").value || getLocalTodayIso();
      const newPlace = (document.getElementById("maintEditPlaceInput") ? document.getElementById("maintEditPlaceInput").value : "").trim() || "정비 기록";
      const newMemo = (document.getElementById("maintEditMemoInput") ? document.getElementById("maintEditMemoInput").value : "").trim();

      const commitSave = () => {
        const prevLogs = (car.maintRecords[key] && Array.isArray(car.maintRecords[key].logs))
          ? [...car.maintRecords[key].logs]
          : [];
        if (prevLogs.length > 0 && prevLogs[0].date === newLastDate) {
          prevLogs[0] = {
            ...prevLogs[0],
            date: newLastDate,
            km: newLastKm,
            place: newPlace,
            cost: newCost,
            memo: newMemo
          };
        } else {
          prevLogs.unshift({
            id: createUniqueId("lg-edit"),
            date: newLastDate,
            km: newLastKm,
            place: newPlace,
            cost: newCost,
            memo: newMemo
          });
        }
        prevLogs.sort(compareLogsDesc);

        const latest = prevLogs[0];
        car.maintRecords[key] = {
          recorded: true,
          logs: prevLogs,
          lastKm: latest && Number.isFinite(Number(latest.km)) ? Number(latest.km) : newLastKm,
          lastDate: (latest && latest.date) ? latest.date : newLastDate,
          intervalKm: newIntervalKm,
          intervalMonths: newIntervalMonths
        };
        updateCarOdometerIfHigher(car, newLastKm);
        persistAllStateToStorage();
        closeMaintEditModal(true);
        updateAllViews();
        if (store.currentTabName !== "maint") {
          renderHomeMaintAlertsAndTab();
        }
        if (store.currentFullPageKey === "maintdetail" && store.activeMaintDetailKey === key) {
          renderMaintDetailScreen();
        }
        if (store.currentFullPageKey === "history" && typeof renderHistoryCalendarAndList === "function") {
          renderHistoryCalendarAndList();
        }
        showToast(`'${def.name}' 기록과 주기가 저장되었어요`);
      };

      if (newLastKm > (Number(car.currentKm) || 0)) {
        requestOdometerIncreaseConfirm(car, newLastKm, "maintEditLastKm", commitSave);
        return true;
      }
      commitSave();
      return true;
    }
