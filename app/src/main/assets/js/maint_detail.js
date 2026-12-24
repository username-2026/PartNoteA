/* 파츠노트 - 정비 상세 계기판 · 타임라인 · 삭제 확인 모달 · 커스텀 날짜 선택기 */
import { updateAllViews } from "./view_sync.js";
import { getLocalTodayIso, showToast } from "./core_store.js";
import { renderHistoryCalendarAndList } from "./ledger_calendar.js";
import { MAINT_CATALOG_ITEMS, MAINT_NON_PERIODIC_ITEMS, computeMaintItemEval, ensureCarMaintAndSpecs, formatElapsedPeriodKo, formatPeriodKo, getActiveCarObj, renderMaintIconBadge } from "./maint_catalog.js";
import { openMaintEditModal, renderHomeMaintAlertsAndTab, renderMaintExpenseSummaryCard, requestCloseModalWithDirtyCheck, requestOdometerIncreaseConfirm, updateCarOdometerIfHigher } from "./maint_tab.js";
import { mountAppModalsShell } from "./modals_shell.js";
import { openFullPageWindow } from "./navigation.js";
import { store } from "./store.js";
import { executeClearAllCartItemsNow } from "./tab_counter.js";
import { deleteItemFromMaintSet } from "./tab_sets.js";
import { captureModalFormSnapshot, clearContainerInlineErrors, clearFieldInlineError, clearModalFormSnapshot, compareLogsDesc, createUniqueId, escapeHtmlSafe, isPurchaseRecordForCar, isValidIsoDate, persistAllStateToStorage, setFieldInlineError, validateCostField, validateKmField } from "./utils_common.js";
import { deleteMyCar } from "./vin_and_garage.js";

    // =========================================================================
    // v2.1.3 세부 정보 풀페이지(#fpScreenMaintDetail) 및 정비/세차 기록 연동
    // =========================================================================
    let selectedWashTypeValue = "셀프세차";

    export function formatRemainPeriodKo(remainDays, remainPeriod) {
      if (remainDays === 0) return "오늘까지";
      const period = remainPeriod || { years: 0, months: 0, days: Math.abs(remainDays) };
      return remainDays < 0 ? `${formatPeriodKo(period)} 지났어요` : `${formatPeriodKo(period)} 남음`;
    }

    export function openMaintDetailScreen(itemKey, isNonPeriodic) {
      store.activeMaintDetailKey = itemKey;
      store.activeMaintDetailIsNonPeriodic = Boolean(isNonPeriodic);
      openFullPageWindow("maintdetail");
      renderMaintDetailScreen();
    }

    export function openCycleSettingFromDetail() {
      if (!store.activeMaintDetailKey || store.activeMaintDetailIsNonPeriodic) return;
      openMaintEditModal(store.activeMaintDetailKey);
    }

    export function renderMaintDetailNonPeriodicHeroHtml(npDef, logs) {
      const totalCost = logs.reduce((s, l) => s + (Number(l.cost) || 0), 0);
      const avgCost = logs.length > 0 && totalCost > 0 ? Math.round(totalCost / logs.length) : 0;
      const lastLog = logs[0];
      const isCarWash = npDef.key === "NP_CARWASH";
      return `
        <div class="mpc-cockpit-hero">
          <div class="mpc-cockpit-top">
            <div class="mpc-cockpit-ident">
              ${renderMaintIconBadge(npDef.key, "lg", false)}
              <div style="min-width:0;">
                <div class="mpc-cockpit-cat-label">${isCarWash ? "세차 · 외장 관리" : "비정기 정비 · 수리"}</div>
                <div class="mpc-cockpit-title">${escapeHtmlSafe(npDef.name)}</div>
              </div>
            </div>
            <span class="mpc-status-chip normal">${isCarWash ? "상시 관리" : "이력 기록"}</span>
          </div>
          <div class="mpc-kpi-strip">
            <div class="mpc-kpi-cell">
              <div class="mpc-kpi-label">누적 횟수</div>
              <div class="mpc-kpi-val">${logs.length}회</div>
            </div>
            <div class="mpc-kpi-cell">
              <div class="mpc-kpi-label">누적 비용</div>
              <div class="mpc-kpi-val">${totalCost > 0 ? totalCost.toLocaleString() + "원" : "-"}</div>
            </div>
            <div class="mpc-kpi-cell">
              <div class="mpc-kpi-label">1회 평균</div>
              <div class="mpc-kpi-val">${avgCost > 0 ? avgCost.toLocaleString() + "원" : "-"}</div>
            </div>
          </div>
          <div class="mpc-last-visit-strip">
            <span>${lastLog ? `최근 방문 · <strong style="color:var(--mp-grey-900);">${escapeHtmlSafe(lastLog.place || "장소 미입력")}</strong>` : "아직 등록된 방문 기록이 없습니다"}</span>
            <span style="font-variant-numeric:tabular-nums; color:var(--mpc-cobalt-600); font-weight:800; white-space:nowrap;">${lastLog ? escapeHtmlSafe((lastLog.date || "").replace(/-/g, ".")) : "-"}</span>
          </div>
        </div>
      `;
    }

    export function renderMaintDetailPeriodicHeroHtml(def, rec, ev) {
      if (!ev.recorded) {
        return `
          <div class="mpc-cockpit-hero">
            <div class="mpc-cockpit-top">
              <div class="mpc-cockpit-ident">
                ${renderMaintIconBadge(def.key, "lg", false)}
                <div style="min-width:0;">
                  <div class="mpc-cockpit-cat-label">정비 주기 모니터링</div>
                  <div class="mpc-cockpit-title">${escapeHtmlSafe(def.name)}</div>
                </div>
              </div>
              <span class="mpc-status-chip empty">기록 필요</span>
            </div>
            <div class="mpc-cockpit-headline" style="font-size:1.08rem; margin-bottom:6px;">
              첫 정비 기록을 남겨주세요
            </div>
            <div class="mpc-cockpit-sub" style="line-height:1.5;">
              권장 참고 주기: <strong style="color:var(--mp-grey-800);">${def.defaultMonths}개월 · ${def.defaultKm.toLocaleString()}km</strong><br/>
              아래에서 교체 이력을 등록하면 기간·주행거리 소모율과 다음 예정일이 자동 계산됩니다.
            </div>
          </div>
        `;
      }

      const intervalMonths = ev.intervalMonths || Math.max(1, Number(rec.intervalMonths) || def.defaultMonths);
      const intervalKm = ev.intervalKm || Math.max(1000, Number(rec.intervalKm) || def.defaultKm);
      const remainDays = Number(ev.remainDays) || 0;
      const datePct = ev.datePct || 1;
      const dateTone = ev.dateTone || "normal";

      const drivenKm = ev.drivenKm;
      const remainKm = ev.remainKm;
      const kmPct = ev.kmPct || 1;
      const kmTone = ev.kmTone || "normal";

      const overallPct = Math.max(datePct, kmPct);
      const overallTone = ev.tone || "normal";
      const statusText = overallTone === "urgent" ? "교체 필요" : (overallTone === "soon" ? "교체 임박" : "상태 양호");

      const ringColor = overallTone === "urgent" ? "#E11D48" : (overallTone === "soon" ? "#D97706" : "var(--accent-primary, #1E5EFF)");
      const r = 28;
      const circ = 2 * Math.PI * r;
      const clampedPct = Math.min(100, Math.max(0, overallPct));
      const dashOffset = (circ * (1 - clampedPct / 100)).toFixed(1);

      const headlineStatus = (remainDays <= 0 || remainKm <= 0)
        ? `<span class="mpc-text-urgent">교체 시기가 지났어요</span>`
        : (datePct >= kmPct
            ? `${escapeHtmlSafe(formatRemainPeriodKo(remainDays, ev.remainPeriod))}`
            : `${remainKm.toLocaleString()}km 남음`);
      const nextTargetKm = (Number(rec.lastKm) || 0) + intervalKm;

      return `
        <div class="mpc-cockpit-hero tone-${overallTone}">
          <div class="mpc-cockpit-top">
            <div class="mpc-cockpit-ident">
              ${renderMaintIconBadge(def.key, "lg", false)}
              <div style="min-width:0;">
                <div class="mpc-cockpit-cat-label">정비 주기 모니터링</div>
                <div class="mpc-cockpit-title">${escapeHtmlSafe(def.name)}</div>
              </div>
            </div>
            <span class="mpc-status-chip ${overallTone}">${statusText}</span>
          </div>
          <div class="mpc-cockpit-cluster">
            <div style="min-width:0; flex:1;">
              <div class="mpc-cockpit-headline">${headlineStatus}</div>
              <div class="mpc-cockpit-sub">
                다음 예정 · ${escapeHtmlSafe(ev.nextDueLabel || "-")}${nextTargetKm > 0 && !String(ev.nextDueLabel || "").includes("km") ? ` · ${nextTargetKm.toLocaleString()}km` : ""}
              </div>
            </div>
            <div class="mpc-ring-wrap">
              <svg width="72" height="72" viewBox="0 0 72 72" style="transform:rotate(-90deg);">
                <circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--mpc-ring-track, #E2E8F0)" stroke-width="6.5"/>
                <circle cx="36" cy="36" r="${r}" fill="none" stroke="${ringColor}" stroke-width="6.5" stroke-linecap="round"
                  stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${dashOffset}"/>
              </svg>
              <div class="mpc-ring-center">
                <span class="mpc-ring-pct">${ev.rawPct}%</span>
                <span class="mpc-ring-lbl">소모율</span>
              </div>
            </div>
          </div>
          <div class="mpc-telemetry-grid">
            <div class="mpc-telemetry-tile">
              <div class="mpc-tele-head"><span>기간 기준</span><span>${intervalMonths}개월 주기</span></div>
              <div class="mpc-tele-val">${escapeHtmlSafe(formatElapsedPeriodKo(ev.elapsedPeriod))}</div>
              <div class="mpc-tele-track"><div class="mpc-tele-fill ${dateTone}" style="width:${datePct}%;"></div></div>
              <div class="mpc-tele-foot"><span>${escapeHtmlSafe(formatRemainPeriodKo(remainDays, ev.remainPeriod))}</span><span>${datePct}%</span></div>
            </div>
            <div class="mpc-telemetry-tile">
              <div class="mpc-tele-head"><span>주행거리 기준</span><span>${(intervalKm / 1000).toFixed(0)}k km</span></div>
              <div class="mpc-tele-val">${drivenKm.toLocaleString()}km 주행</div>
              <div class="mpc-tele-track"><div class="mpc-tele-fill ${kmTone}" style="width:${kmPct}%;"></div></div>
              <div class="mpc-tele-foot"><span>${remainKm <= 0 ? Math.abs(remainKm).toLocaleString() + "km 초과" : remainKm.toLocaleString() + "km 남음"}</span><span>${kmPct}%</span></div>
            </div>
          </div>
        </div>
      `;
    }

    export function renderMaintDetailScreen() {
      const car = getActiveCarObj();
      if (!car || !store.activeMaintDetailKey) return;
      ensureCarMaintAndSpecs(car);

      const heroBox = document.getElementById("maintDetailHeroContainer");
      const histBox = document.getElementById("maintDetailHistoryContainer");
      const titleEl = document.getElementById("fullPageTitle");
      if (!heroBox || !histBox) return;

      if (store.activeMaintDetailIsNonPeriodic) {
        const npDef = MAINT_NON_PERIODIC_ITEMS.find(x => x.key === store.activeMaintDetailKey);
        if (!npDef) return;
        if (titleEl) titleEl.textContent = npDef.name;
        const logs = Array.isArray(car.nonPeriodicLogs[npDef.key]) ? car.nonPeriodicLogs[npDef.key] : [];
        const unifiedEntries = buildUnifiedTimelineEntriesForItem(car, npDef.key, true, logs);
        heroBox.innerHTML = renderMaintDetailNonPeriodicHeroHtml(npDef, unifiedEntries);
        histBox.innerHTML = renderMaintDetailLogsCard(npDef.key, true, logs, npDef.key === "NP_CARWASH" ? "+ 새 세차 기록 남기기" : "+ 새 정비 기록 남기기", unifiedEntries);
        return;
      }

      const def = MAINT_CATALOG_ITEMS.find(d => d.key === store.activeMaintDetailKey);
      if (!def) return;
      if (titleEl) titleEl.textContent = def.name;
      const ev = computeMaintItemEval(car, def);
      const rec = car.maintRecords[def.key] || {};
      const logs = Array.isArray(rec.logs) ? rec.logs : (ev.recorded ? [{
        id: "legacy-sync",
        date: rec.lastDate || "-",
        km: rec.lastKm || 0,
        place: "최근 교체 기록",
        cost: 0,
        memo: ""
      }] : []);

      heroBox.innerHTML = renderMaintDetailPeriodicHeroHtml(def, rec, ev);
      histBox.innerHTML = renderMaintDetailLogsCard(def.key, false, logs, "+ 새 정비 기록 남기기");
    }

    let maintTimelineAllEntries = [];
    let maintTimelineVisibleCount = 12;
    let maintTimelineObserver = null;
    let _maintTimelineScrollTimer = null;
    let pendingDeletePayload = null;

    export function openDeleteConfirmModal(title, bodyHtml, payload) {
      pendingDeletePayload = payload;
      const tEl = document.getElementById("mpcDeleteConfirmTitle");
      const bEl = document.getElementById("mpcDeleteConfirmBody");
      const mEl = document.getElementById("mpcDeleteConfirmModal");
      if (tEl) tEl.textContent = title || "내역을 삭제할까요?";
      if (bEl) bEl.innerHTML = bodyHtml || "삭제한 내역은 복구할 수 없어요.";
      if (mEl) mEl.classList.add("open");
    }

    export function closeDeleteConfirmModal() {
      pendingDeletePayload = null;
      const mEl = document.getElementById("mpcDeleteConfirmModal");
      if (mEl) mEl.classList.remove("open");
    }

    export function executePendingDeleteAction() {
      const p = pendingDeletePayload;
      closeDeleteConfirmModal();
      if (!p) return;

      if (p.type === "MAINT_LOG") {
        const targetCar = (p.carId ? store.myCars.find(c => c.id === p.carId) : null) || getActiveCarObj();
        if (targetCar) {
          ensureCarMaintAndSpecs(targetCar);
          if (p.isNonPeriodic) {
            const logs = targetCar.nonPeriodicLogs[p.itemKey];
            if (Array.isArray(logs)) {
              const idx = p.logId ? logs.findIndex(x => x && x.id === p.logId) : p.logIdx;
              if (idx >= 0 && idx < logs.length) logs.splice(idx, 1);
            }
          } else {
            const rec = targetCar.maintRecords[p.itemKey];
            if (rec) {
              if (Array.isArray(rec.logs) && rec.logs.length > 0) {
                const idx = p.logId ? rec.logs.findIndex(x => x && x.id === p.logId) : p.logIdx;
                if (idx >= 0 && idx < rec.logs.length) rec.logs.splice(idx, 1);
                if (rec.logs.length > 0) {
                  rec.logs.sort(compareLogsDesc);
                  rec.lastDate = rec.logs[0].date;
                  rec.lastKm = rec.logs[0].km;
                  rec.recorded = true;
                } else {
                  rec.recorded = false;
                  rec.lastDate = "";
                  rec.lastKm = 0;
                }
              } else {
                rec.recorded = false;
                rec.lastDate = "";
                rec.lastKm = 0;
                rec.logs = [];
              }
            }
          }
        }
        persistAllStateToStorage();
        renderHomeMaintAlertsAndTab();
        if (typeof renderMaintExpenseSummaryCard === "function") renderMaintExpenseSummaryCard();
        if (store.currentFullPageKey === "maintdetail") renderMaintDetailScreen();
        if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
        showToast("정비 내역을 삭제했어요");
        return;
      }

      if (p.type === "PURCHASE_HISTORY") {
        store.purchaseHistory = (store.purchaseHistory || []).filter(r => String(r.id) !== String(p.rawId));
        persistAllStateToStorage();
        renderHomeMaintAlertsAndTab();
        if (typeof renderMaintExpenseSummaryCard === "function") renderMaintExpenseSummaryCard();
        if (store.currentFullPageKey === "maintdetail") renderMaintDetailScreen();
        if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
        showToast("내역을 삭제했어요");
        return;
      }

      if (p.type === "MY_CAR") {
        if (typeof deleteMyCar === "function") deleteMyCar(p.carId);
        return;
      }

      if (p.type === "CLEAR_CART") {
        if (typeof executeClearAllCartItemsNow === "function") executeClearAllCartItemsNow();
        return;
      }

      if (p.type === "SET_ITEM") {
        if (typeof deleteItemFromMaintSet === "function") deleteItemFromMaintSet(p.setId, p.itemIdx);
        return;
      }
    }

    export function requestDeleteMaintDetailLog(itemKey, isNonPeriodic, logIdx, logId, source, rawId, carId) {
      const car = (carId ? store.myCars.find(c => c.id === carId) : null) || getActiveCarObj();
      let summary = "선택한 기록을 영구적으로 삭제합니다.";
      if (source === "PURCHASE_HISTORY") {
        const rec = (store.purchaseHistory || []).find(r => String(r.id) === String(rawId));
        if (rec) {
          summary = `<strong>${escapeHtmlSafe(rec.place || rec.carName || "차계부 기록")}</strong> (${escapeHtmlSafe(rec.date || "-")}) 내역을 삭제할까요?<br/>정비달력과 타임라인에서 함께 삭제됩니다.`;
        }
        openDeleteConfirmModal("정비 내역을 삭제할까요?", summary, { type: "PURCHASE_HISTORY", rawId });
        return;
      }
      if (car) {
        ensureCarMaintAndSpecs(car);
        const list = isNonPeriodic
          ? (car.nonPeriodicLogs[itemKey] || [])
          : ((car.maintRecords[itemKey] && car.maintRecords[itemKey].logs) || []);
        const target = (logId ? list.find(x => x && x.id === logId) : null) || list[logIdx];
        if (target) {
          const costTxt = Number(target.cost || 0) > 0 ? ` · ${Number(target.cost).toLocaleString()}원` : "";
          summary = `<strong>${escapeHtmlSafe(target.place || "정비 기록")}</strong> (${escapeHtmlSafe(target.date || "-")}${costTxt}) 내역을 삭제할까요?<br/>정비달력과 타임라인에서 함께 삭제됩니다.`;
        }
      }
      openDeleteConfirmModal("정비 내역을 삭제할까요?", summary, {
        type: "MAINT_LOG",
        carId: car ? car.id : "",
        itemKey,
        isNonPeriodic: Boolean(isNonPeriodic),
        logIdx: Number(logIdx) || 0,
        logId: logId || ""
      });
    }

    export function buildUnifiedTimelineEntriesForItem(car, itemKey, isNonPeriodic, baseLogs) {
      const list = [];
      const arr = Array.isArray(baseLogs) ? baseLogs : [];
      arr.forEach((lg, idx) => {
        if (!lg) return;
        list.push({
          source: "MAINT_LOG",
          carId: car ? car.id : "",
          itemKey,
          isNonPeriodic: Boolean(isNonPeriodic),
          logIdx: idx,
          logId: lg.id || "",
          rawId: "",
          date: lg.date || "",
          km: Number(lg.km) || 0,
          place: lg.place || "",
          washType: lg.washType || "",
          cost: Number(lg.cost) || 0,
          memo: lg.memo || ""
        });
      });

      // 정비달력(차계부)에 직접 입력된 동일 항목/세차 내역도 타임라인에 완전 연동
      const def = isNonPeriodic
        ? MAINT_NON_PERIODIC_ITEMS.find(x => x.key === itemKey)
        : MAINT_CATALOG_ITEMS.find(x => x.key === itemKey);

      const matchesCatalogTitle = (candDef, phTitle) => {
        if (!candDef || !phTitle) return false;
        const baseName = candDef.name.split("(")[0].trim();
        if (!baseName || !phTitle.includes(baseName)) return false;
        const parenMatch = candDef.name.match(/\(([^)]+)\)/);
        if (parenMatch && (candDef.key === "BRAKE_PAD_FR" || candDef.key === "BRAKE_PAD_RR")) {
          const sideTag = parenMatch[1].trim();
          const otherTag = candDef.key === "BRAKE_PAD_FR" ? "뒤" : "앞";
          if (phTitle.includes(otherTag) && !phTitle.includes(sideTag)) return false;
          if (phTitle.includes(sideTag)) return true;
          return candDef.key === "BRAKE_PAD_FR";
        }
        return true;
      };

      if (car && Array.isArray(store.purchaseHistory)) {
        store.purchaseHistory.forEach(ph => {
          if (!ph) return;
          const lt = ph.ledgerType || "PARTS";
          const sameCar = isPurchaseRecordForCar(ph, car, store.myCars.length);
          if (!sameCar) return;
          const phTitle = (ph.items && ph.items[0] && ph.items[0].name) ? ph.items[0].name : (ph.memo || "");
          let matched = false;
          if (itemKey === "NP_CARWASH" && lt === "WASH") matched = true;
          else if (!isNonPeriodic && lt === "MAINT" && matchesCatalogTitle(def, phTitle)) matched = true;
          else if (itemKey === "NP_GENERAL" && lt === "MAINT" && !MAINT_CATALOG_ITEMS.some(d => matchesCatalogTitle(d, phTitle))) matched = true;

          if (matched) {
            list.push({
              source: "PURCHASE_HISTORY",
              carId: car.id,
              itemKey,
              isNonPeriodic: Boolean(isNonPeriodic),
              logIdx: -1,
              logId: "",
              rawId: ph.id,
              date: ph.date || "",
              km: Number(ph.km) || 0,
              place: ph.place || phTitle || (lt === "WASH" ? "차계부 세차 기록" : "차계부 정비 기록"),
              washType: lt === "WASH" ? "달력 연동" : "",
              cost: Number(ph.totalPrice) || 0,
              memo: ph.memo || (phTitle && ph.place ? phTitle : "")
            });
          }
        });
      }

      return list.sort(compareLogsDesc);
    }

    export function renderMaintTimelineBatchItems(entries, isCarWash) {
      return entries.map(lg => `
        <div class="mpc-tl-item" role="button" tabindex="0" data-action="openHistoryCalendarForDate" data-date="${escapeHtmlSafe(lg.date || '')}" style="cursor:pointer;">
          <span class="mpc-tl-dot"></span>
          <div class="mpc-tl-meta-top">
            <span class="mpc-tl-date-km">${escapeHtmlSafe((lg.date || "-").replace(/-/g, "."))} · 누적 ${Number(lg.km || 0).toLocaleString()}km</span>
            <button type="button" class="btn-mp-light" style="padding:4px 10px; min-height:38px; font-size:var(--text-footnote); color:var(--mp-red);" data-action="requestDeleteMaintDetailLog" data-key="${escapeHtmlSafe(lg.itemKey)}" data-np="${lg.isNonPeriodic ? '1' : '0'}" data-idx="${lg.logIdx}" data-log-id="${escapeHtmlSafe(lg.logId || '')}" data-source="${escapeHtmlSafe(lg.source || '')}" data-raw-id="${escapeHtmlSafe(lg.rawId || '')}" data-car-id="${escapeHtmlSafe(lg.carId || '')}">삭제</button>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; min-width:0;">
              <span class="mpc-tl-place">${escapeHtmlSafe(lg.place || (isCarWash ? "세차장 미입력" : "정비소 미입력"))}</span>
              ${lg.washType ? `<span class="mp-badge-blue" style="font-size:var(--text-caption);">${escapeHtmlSafe(lg.washType)}</span>` : ""}
              ${lg.source === "PURCHASE_HISTORY" && !lg.washType ? `<span class="mp-badge-grey" style="font-size:var(--text-caption);">달력 연동</span>` : ""}
            </div>
            ${Number(lg.cost || 0) > 0 ? `<span class="mpc-tl-cost">${Number(lg.cost).toLocaleString()}원</span>` : ""}
          </div>
          ${lg.memo ? `<div class="mpc-tl-memo">${escapeHtmlSafe(lg.memo)}</div>` : ""}
          <div style="margin-top:6px; display:flex; justify-content:flex-end;">
            <span style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-blue-dark);">달력에서 보기 ›</span>
          </div>
        </div>
      `).join("");
    }

    export function setupMaintTimelineInfiniteScroll(isCarWash) {
      if (maintTimelineObserver) {
        try { maintTimelineObserver.disconnect(); } catch (e) {}
        maintTimelineObserver = null;
      }
      const sentinel = document.getElementById("maintTimelineSentinel");
      const listEl = document.getElementById("maintTimelineListEl");
      if (!sentinel || !listEl) return;

      const loadMore = () => {
        if (maintTimelineVisibleCount >= maintTimelineAllEntries.length) {
          sentinel.style.display = "none";
          if (maintTimelineObserver) {
            try { maintTimelineObserver.disconnect(); } catch (e) {}
            maintTimelineObserver = null;
          }
          return;
        }
        const nextSlice = maintTimelineAllEntries.slice(maintTimelineVisibleCount, maintTimelineVisibleCount + 12);
        maintTimelineVisibleCount += nextSlice.length;
        listEl.insertAdjacentHTML("beforeend", renderMaintTimelineBatchItems(nextSlice, isCarWash));
        const remainCnt = Math.max(0, maintTimelineAllEntries.length - maintTimelineVisibleCount);
        if (remainCnt <= 0) {
          sentinel.style.display = "none";
          if (maintTimelineObserver) {
            try { maintTimelineObserver.disconnect(); } catch (e) {}
            maintTimelineObserver = null;
          }
        } else {
          sentinel.textContent = `스크롤하여 이전 정비 내역 더 불러오기 (${remainCnt}건 남음)`;
        }
      };

      if ("IntersectionObserver" in window) {
        maintTimelineObserver = new IntersectionObserver((entries) => {
          if (entries.some(en => en.isIntersecting)) loadMore();
        }, { rootMargin: "120px" });
        maintTimelineObserver.observe(sentinel);
      }
      if (!sentinel.dataset.tlClickBound && typeof sentinel.addEventListener === "function") {
        sentinel.dataset.tlClickBound = "1";
        sentinel.addEventListener("click", loadMore);
      }
    }

    export function renderMaintDetailLogsCard(itemKey, isNonPeriodic, logs, btnLabel, precomputedEntries = null) {
      const car = getActiveCarObj();
      const sorted = Array.isArray(precomputedEntries)
        ? precomputedEntries
        : buildUnifiedTimelineEntriesForItem(car, itemKey, isNonPeriodic, logs);
      maintTimelineAllEntries = sorted;
      maintTimelineVisibleCount = Math.min(12, sorted.length);
      const isCarWash = itemKey === "NP_CARWASH";
      const totalCost = sorted.reduce((s, l) => s + (Number(l.cost) || 0), 0);
      const initialSlice = sorted.slice(0, maintTimelineVisibleCount);
      const hasMore = sorted.length > maintTimelineVisibleCount;

      if (_maintTimelineScrollTimer) clearTimeout(_maintTimelineScrollTimer);
      _maintTimelineScrollTimer = setTimeout(() => {
        _maintTimelineScrollTimer = null;
        setupMaintTimelineInfiniteScroll(isCarWash);
      }, 30);

      return `
        <div class="mpc-timeline-card">
          <div class="mpc-tl-header">
            <div style="display:flex; align-items:center; gap:7px;">
              <span style="font-size:var(--text-body); font-weight:900; color:var(--mp-grey-900);">${isCarWash ? "세차 · 외장 타임라인" : "정비 타임라인"}</span>
              <span class="mp-badge-blue" style="font-size:var(--text-caption);">${sorted.length}건</span>
            </div>
            ${totalCost > 0 ? `<span style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-600); font-variant-numeric:tabular-nums;">누적 ${totalCost.toLocaleString()}원</span>` : ""}
          </div>

          <div class="mpc-tl-body">
            ${sorted.length === 0 ? `
              <div style="text-align:center; padding:26px 12px; margin:auto 0 14px; border-radius:14px; background:var(--mpc-tile-bg); border:1px dashed var(--mpc-border); font-size:var(--text-footnote); color:var(--mp-grey-500); line-height:1.5;">
                아직 등록된 기록이 없습니다.<br/>아래 버튼으로 첫 기록을 남겨보세요.
              </div>
            ` : `
              <div class="mpc-tl-list" id="maintTimelineListEl">
                ${renderMaintTimelineBatchItems(initialSlice, isCarWash)}
              </div>
              <div id="maintTimelineSentinel" class="mpc-inf-sentinel" style="display:${hasMore ? 'block' : 'none'}; cursor:pointer;">
                스크롤하여 이전 정비 내역 더 불러오기 (${sorted.length - maintTimelineVisibleCount}건 남음)
              </div>
            `}
          </div>

          <button type="button" class="mpc-cta-btn" data-action="openMaintLogAddModal" data-key="${escapeHtmlSafe(itemKey)}" data-np="${isNonPeriodic ? '1' : '0'}">
            ${escapeHtmlSafe(btnLabel)}
          </button>
        </div>
      `;
    }

    export function selectWashTypeChip(wtype) {
      selectedWashTypeValue = wtype;
      document.querySelectorAll("#washTypeChipsRow .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-wtype") === wtype);
      });
    }


    // =========================================================================
    // v2.3.4 커스텀 연·월·일 1탭 날짜 선택기 (정비 입력 + 구매기록 달력 공용)
    // =========================================================================
    let mpcDpTargetInputId = null;
    let mpcDpMonthJumpCallback = null;
    let mpcDpViewYear = new Date().getFullYear();
    let mpcDpViewMonth = new Date().getMonth() + 1; // 1..12
    let mpcDpSelectedStr = "";
    let mpcDpMode = "DAY"; // DAY | YEAR | MONTH
    let mpcDpSlideDir = ""; // "" | "next" | "prev"
    let mpcDpSwipeBound = false;

    export function bindMpcDatePickerSwipe() {
      if (mpcDpSwipeBound) return;
      const body = document.getElementById("mpcDpBody");
      if (!body) return;
      mpcDpSwipeBound = true;

      let startX = 0, startY = 0, tracking = false;

      body.addEventListener("touchstart", (ev) => {
        if (mpcDpMode !== "DAY" || !ev.touches || ev.touches.length !== 1) return;
        startX = ev.touches[0].clientX;
        startY = ev.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      body.addEventListener("touchmove", (ev) => {
        if (!tracking || mpcDpMode !== "DAY" || !ev.touches || ev.touches.length !== 1) return;
        const dx = ev.touches[0].clientX - startX;
        const dy = ev.touches[0].clientY - startY;
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
          ev.stopPropagation();
        }
      }, { passive: true });

      body.addEventListener("touchend", (ev) => {
        if (!tracking || mpcDpMode !== "DAY") { tracking = false; return; }
        tracking = false;
        const t = ev.changedTouches && ev.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          ev.stopPropagation();
          if (dx < 0) shiftMpcDatePickerMonth(1, "next");
          else shiftMpcDatePickerMonth(-1, "prev");
        }
      }, { passive: true });

      // 데스크톱(미리보기)에서도 좌우 드래그 테스트 지원
      let mouseStartX = 0, mouseDown = false;
      body.addEventListener("mousedown", (ev) => {
        if (mpcDpMode !== "DAY") return;
        mouseStartX = ev.clientX;
        mouseDown = true;
      });
      let suppressUntil = 0;
      body.addEventListener("click", (ev) => {
        if (Date.now() < suppressUntil) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      }, true);

      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("mouseup", (ev) => {
          if (!mouseDown || mpcDpMode !== "DAY") { mouseDown = false; return; }
          mouseDown = false;
          const dx = ev.clientX - mouseStartX;
          if (Math.abs(dx) >= 44) {
            suppressUntil = Date.now() + 260;
            if (dx < 0) shiftMpcDatePickerMonth(1, "next");
            else shiftMpcDatePickerMonth(-1, "prev");
          }
        });
      }
    }

    export function openMpcDatePicker(inputId) {
      mpcDpTargetInputId = inputId;
      mpcDpMonthJumpCallback = null;
      const inp = document.getElementById(inputId);
      const val = (inp && inp.value || "").trim();
      const now = new Date();
      let y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
      if (isValidIsoDate(val)) {
        const parts = val.split("-");
        y = parseInt(parts[0], 10);
        m = parseInt(parts[1], 10);
        d = parseInt(parts[2], 10);
      }
      mpcDpViewYear = y;
      mpcDpViewMonth = m;
      mpcDpSelectedStr = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      mpcDpMode = "DAY";
      mpcDpSlideDir = "";
      bindMpcDatePickerSwipe();
      renderMpcDatePicker();
      { const _el = document.getElementById("mpcDatePickerModal"); if (_el) _el.classList.add("open"); }
    }

    export function openMpcYearMonthJump(curYear, curMonth, onPicked) {
      mpcDpTargetInputId = null;
      mpcDpMonthJumpCallback = typeof onPicked === "function" ? onPicked : null;
      mpcDpViewYear = Number(curYear) || new Date().getFullYear();
      mpcDpViewMonth = Number(curMonth) || (new Date().getMonth() + 1);
      mpcDpSelectedStr = "";
      mpcDpMode = "YEAR";
      mpcDpSlideDir = "";
      bindMpcDatePickerSwipe();
      renderMpcDatePicker();
      { const _el = document.getElementById("mpcDatePickerModal"); if (_el) _el.classList.add("open"); }
    }

    export function closeMpcDatePicker() {
      mpcDpMonthJumpCallback = null;
      { const _el = document.getElementById("mpcDatePickerModal"); if (_el) _el.classList.remove("open"); }
    }

    export function toggleMpcDpView(targetMode) {
      if (mpcDpMonthJumpCallback && targetMode === "DAY") return;
      mpcDpSlideDir = "";
      mpcDpMode = (mpcDpMode === targetMode) ? (mpcDpMonthJumpCallback ? "MONTH" : "DAY") : targetMode;
      renderMpcDatePicker();
    }

    export function shiftMpcDatePickerMonth(delta, dir) {
      if (mpcDpMode !== "DAY") return;
      const now = new Date();
      const curY = now.getFullYear();
      const curM = now.getMonth() + 1;
      let nextY = mpcDpViewYear;
      let nextM = mpcDpViewMonth + delta;
      if (nextM < 1) { nextM = 12; nextY -= 1; }
      if (nextM > 12) { nextM = 1; nextY += 1; }
      // 현재 월 이후(미래 월)로는 이동 차단
      if (delta > 0 && (nextY > curY || (nextY === curY && nextM > curM))) {
        return;
      }
      mpcDpSlideDir = dir || (delta > 0 ? "next" : "prev");
      mpcDpViewYear = nextY;
      mpcDpViewMonth = nextM;
      renderMpcDatePicker();
    }

    export function pickMpcDpYear(yearVal) {
      const curY = new Date().getFullYear();
      const curM = new Date().getMonth() + 1;
      if (yearVal > curY) return;
      mpcDpViewYear = yearVal;
      if (mpcDpViewYear === curY && mpcDpViewMonth > curM) {
        mpcDpViewMonth = curM;
      }
      mpcDpMode = "MONTH";
      mpcDpSlideDir = "";
      renderMpcDatePicker();
    }

    export function pickMpcDpMonth(monthVal) {
      const now = new Date();
      const curY = now.getFullYear();
      const curM = now.getMonth() + 1;
      if (mpcDpViewYear > curY || (mpcDpViewYear === curY && monthVal > curM)) return;
      mpcDpViewMonth = monthVal;
      if (mpcDpMonthJumpCallback) {
        const cb = mpcDpMonthJumpCallback;
        closeMpcDatePicker();
        cb(mpcDpViewYear, monthVal);
        return;
      }
      mpcDpMode = "DAY";
      mpcDpSlideDir = "";
      renderMpcDatePicker();
    }

    export function pickMpcDpDay(dayVal) {
      const iso = `${mpcDpViewYear}-${String(mpcDpViewMonth).padStart(2, "0")}-${String(dayVal).padStart(2, "0")}`;
      if (iso > getLocalTodayIso()) return;
      mpcDpSelectedStr = iso;
      const inp = mpcDpTargetInputId ? document.getElementById(mpcDpTargetInputId) : null;
      if (inp) inp.value = iso;
      closeMpcDatePicker();
    }

    export function selectMpcDpToday() {
      const now = new Date();
      if (mpcDpMonthJumpCallback) {
        const cb = mpcDpMonthJumpCallback;
        closeMpcDatePicker();
        cb(now.getFullYear(), now.getMonth() + 1);
        return;
      }
      const iso = getLocalTodayIso(now);
      mpcDpSelectedStr = iso;
      const inp = mpcDpTargetInputId ? document.getElementById(mpcDpTargetInputId) : null;
      if (inp) inp.value = iso;
      closeMpcDatePicker();
    }

    export function renderMpcDatePicker() {
      const yBtn = document.getElementById("mpcDpYearBtn");
      const mBtn = document.getElementById("mpcDpMonthBtn");
      const prevBtn = document.getElementById("mpcDpPrevBtn");
      const nextBtn = document.getElementById("mpcDpNextBtn");
      const body = document.getElementById("mpcDpBody");
      if (!body) return;

      const now = new Date();
      const curY = now.getFullYear();
      const curM = now.getMonth() + 1;
      const todayIso = getLocalTodayIso(now);

      // 현재 월 이후(미래)가 뷰로 열려 있으면 현재 월로 자동 보정
      if (mpcDpViewYear > curY) {
        mpcDpViewYear = curY;
        mpcDpViewMonth = curM;
      } else if (mpcDpViewYear === curY && mpcDpViewMonth > curM) {
        mpcDpViewMonth = curM;
      }

      // ‹ › 화살표 버튼은 일(DAY) 선택 화면에서만 표시, 현재 월에서는 › 비활성화
      const showNav = (mpcDpMode === "DAY");
      const atCurrentMonth = (mpcDpViewYear > curY) || (mpcDpViewYear === curY && mpcDpViewMonth >= curM);
      if (prevBtn) {
        prevBtn.style.visibility = showNav ? "visible" : "hidden";
        prevBtn.style.pointerEvents = showNav ? "auto" : "none";
      }
      if (nextBtn) {
        nextBtn.style.visibility = showNav ? "visible" : "hidden";
        nextBtn.classList.toggle("is-disabled", atCurrentMonth);
        nextBtn.disabled = atCurrentMonth;
        nextBtn.style.pointerEvents = (showNav && !atCurrentMonth) ? "auto" : "none";
      }

      if (yBtn) {
        yBtn.textContent = `${mpcDpViewYear}년 ▾`;
        yBtn.classList.toggle("active", mpcDpMode === "YEAR");
      }
      if (mBtn) {
        mBtn.textContent = `${mpcDpViewMonth}월 ▾`;
        mBtn.classList.toggle("active", mpcDpMode === "MONTH");
      }

      if (mpcDpMode === "YEAR") {
        // 기기 현재 연도(curY)까지 선택 가능, 미래 연도는 흐리게 비활성화 (해가 바뀌면 자동 활성화)
        const maxDisplayY = curY + 3;
        const minY = 1950;
        const years = [];
        for (let y = maxDisplayY; y >= minY; y--) years.push(y);
        body.innerHTML = `
          <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-500); margin-bottom:8px; text-align:center;">연도를 위아래로 스크롤해 선택해 주세요 (${curY}년까지)</div>
          <div class="mpc-dp-picker-grid years-scroll" id="mpcDpYearScrollGrid">
            ${years.map(y => {
              const isFutureY = y > curY;
              if (isFutureY) {
                return `<button type="button" class="mpc-dp-pick-item is-future" disabled aria-disabled="true">${y}년</button>`;
              }
              return `<button type="button" class="mpc-dp-pick-item ${y === mpcDpViewYear ? 'selected' : ''}" data-action="pickMpcDpYear" data-year="${y}">${y}년</button>`;
            }).join("")}
          </div>
        `;
        requestAnimationFrame(() => {
          const sel = body.querySelector("#mpcDpYearScrollGrid .mpc-dp-pick-item.selected");
          if (sel && typeof sel.scrollIntoView === "function") {
            sel.scrollIntoView({ block: "center", behavior: "auto" });
          }
        });
        return;
      }

      if (mpcDpMode === "MONTH") {
        const months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
        body.innerHTML = `
          <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-500); margin-bottom:8px; text-align:center;">${mpcDpViewYear}년 · 이동할 월을 선택해 주세요</div>
          <div class="mpc-dp-picker-grid months">
            ${months.map(m => {
              const isFutureM = (mpcDpViewYear > curY) || (mpcDpViewYear === curY && m > curM);
              if (isFutureM) {
                return `<button type="button" class="mpc-dp-pick-item is-future" disabled aria-disabled="true">${m}월</button>`;
              }
              return `<button type="button" class="mpc-dp-pick-item ${m === mpcDpViewMonth ? 'selected' : ''}" data-action="pickMpcDpMonth" data-month="${m}">${m}월</button>`;
            }).join("")}
          </div>
        `;
        return;
      }

      const firstDow = new Date(mpcDpViewYear, mpcDpViewMonth - 1, 1).getDay();
      const daysInMonth = new Date(mpcDpViewYear, mpcDpViewMonth, 0).getDate();

      let cells = "";
      for (let i = 0; i < firstDow; i++) cells += `<span></span>`;
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${mpcDpViewYear}-${String(mpcDpViewMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const dow = (firstDow + d - 1) % 7;
        const isFutureD = iso > todayIso;
        const cls = [
          "mpc-dp-day-btn",
          dow === 0 ? "sun" : (dow === 6 ? "sat" : ""),
          iso === todayIso ? "today" : "",
          iso === mpcDpSelectedStr ? "selected" : "",
          isFutureD ? "is-future" : ""
        ].filter(Boolean).join(" ");
        if (isFutureD) {
          cells += `<button type="button" class="${cls}" disabled aria-disabled="true">${d}</button>`;
        } else {
          cells += `<button type="button" class="${cls}" data-action="pickMpcDpDay" data-day="${d}">${d}</button>`;
        }
      }

      const animClass = mpcDpSlideDir === "next" ? "mpc-dp-anim-next" : (mpcDpSlideDir === "prev" ? "mpc-dp-anim-prev" : "");
      mpcDpSlideDir = "";

      body.innerHTML = `
        <div class="mpc-dp-day-stage ${animClass}">
          <div class="mpc-dp-weekdays">
            <span class="mpc-dp-sun">일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span class="mpc-dp-sat">토</span>
          </div>
          <div class="mpc-dp-days-grid">${cells}</div>
        </div>
      `;
    }

    export function openMaintLogAddModal(itemKey, isNonPeriodic) {
      const car = getActiveCarObj();
      if (!car) return;
      ensureCarMaintAndSpecs(car);
      const isNP = Boolean(isNonPeriodic);
      const isCarWash = itemKey === "NP_CARWASH";
      const def = isNP
        ? MAINT_NON_PERIODIC_ITEMS.find(x => x.key === itemKey)
        : MAINT_CATALOG_ITEMS.find(x => x.key === itemKey);

      if (!document.getElementById("maintLogAddModal")) mountAppModalsShell();
      document.getElementById("maintLogKeyInput").value = itemKey;
      document.getElementById("maintLogIsNonPeriodicInput").value = isNP ? "1" : "0";
      document.getElementById("maintLogModalBadge").textContent = isCarWash ? "세차 이력 추가" : (isNP ? "기타 정비 기록" : "정비 이력 추가");
      document.getElementById("maintLogModalTitle").textContent = `${def ? def.name : "정비 기록"} 추가`;
      document.getElementById("maintLogWashTypeGroup").style.display = isCarWash ? "block" : "none";
      document.getElementById("maintLogPlaceLabel").textContent = isCarWash ? "세차장 이름 (셀프/자동세차장 등)" : "정비소 · 장소명";
      document.getElementById("maintLogPlaceInput").placeholder = isCarWash ? "예: 워시존 셀프세차장 / GS칼텍스 자동세차" : "예: 공임나라 대전용운점 / 블루핸즈";

      document.getElementById("maintLogDateInput").value = getLocalTodayIso();
      document.getElementById("maintLogKmInput").value = car.currentKm || 0;
      document.getElementById("maintLogPlaceInput").value = "";
      document.getElementById("maintLogCostInput").value = "";
      document.getElementById("maintLogMemoInput").value = "";
      if (isCarWash) selectWashTypeChip("셀프세차");

      const addModal = document.getElementById("maintLogAddModal");
      if (addModal) {
        clearContainerInlineErrors(addModal);
        const sb = typeof addModal.querySelector === "function" ? addModal.querySelector(".sheet-scroll-body") : null;
        if (sb) sb.scrollTop = 0;
        addModal.classList.add("open");
        captureModalFormSnapshot("maintLogAddModal");
      }
    }

    export function closeMaintLogAddModal(skipDirtyCheck = false) {
      const doClose = () => {
        const el = document.getElementById("maintLogAddModal");
        if (el) el.classList.remove("open");
      };
      if (skipDirtyCheck) {
        clearModalFormSnapshot("maintLogAddModal");
        doClose();
        return;
      }
      requestCloseModalWithDirtyCheck("maintLogAddModal", doClose);
    }

    export function saveNewMaintLogEntry() {
      const car = getActiveCarObj();
      if (!car) return false;
      ensureCarMaintAndSpecs(car);

      const kmInp = document.getElementById("maintLogKmInput");
      const costInp = document.getElementById("maintLogCostInput");
      const kmCheck = validateKmField(kmInp ? kmInp.value : "", { allowEmpty: false });
      const costCheck = validateCostField(costInp ? costInp.value : "", { allowEmpty: true });

      let hasError = false;
      if (!kmCheck.ok) { setFieldInlineError(kmInp || "maintLogKmInput", kmCheck.message); hasError = true; } else { clearFieldInlineError(kmInp || "maintLogKmInput"); }
      if (!costCheck.ok) { setFieldInlineError(costInp || "maintLogCostInput", costCheck.message); hasError = true; } else { clearFieldInlineError(costInp || "maintLogCostInput"); }
      if (hasError) return false;

      const key = document.getElementById("maintLogKeyInput").value;
      const isNP = document.getElementById("maintLogIsNonPeriodicInput").value === "1";
      const dateVal = document.getElementById("maintLogDateInput").value || getLocalTodayIso();
      const kmVal = kmCheck.value;
      const placeVal = (document.getElementById("maintLogPlaceInput").value || "").trim() || (key === "NP_CARWASH" ? "세차장" : "정비소 / 자가정비");
      const costVal = costCheck.value;
      const memoVal = (document.getElementById("maintLogMemoInput").value || "").trim();

      const commitSave = () => {
        const newEntry = {
          id: createUniqueId("lg"),
          date: dateVal,
          km: kmVal,
          place: placeVal,
          cost: costVal,
          memo: memoVal,
          washType: (key === "NP_CARWASH") ? selectedWashTypeValue : ""
        };

        if (isNP) {
          if (!Array.isArray(car.nonPeriodicLogs[key])) car.nonPeriodicLogs[key] = [];
          car.nonPeriodicLogs[key].unshift(newEntry);
          car.nonPeriodicLogs[key].sort(compareLogsDesc);
        } else {
          const def = MAINT_CATALOG_ITEMS.find(d => d.key === key);
          const prev = car.maintRecords[key] || {
            intervalKm: def ? def.defaultKm : 10000,
            intervalMonths: def ? def.defaultMonths : 12,
            logs: []
          };
          const logs = Array.isArray(prev.logs) ? prev.logs : [];
          logs.unshift(newEntry);
          logs.sort(compareLogsDesc);
          const latest = logs[0];
          car.maintRecords[key] = {
            recorded: true,
            lastKm: latest && Number.isFinite(Number(latest.km)) ? Number(latest.km) : kmVal,
            lastDate: latest.date || dateVal,
            intervalKm: Number(prev.intervalKm) || (def ? def.defaultKm : 10000),
            intervalMonths: Number(prev.intervalMonths) || (def ? def.defaultMonths : 12),
            logs
          };
        }

        updateCarOdometerIfHigher(car, kmVal);

        persistAllStateToStorage();
        closeMaintLogAddModal(true);
        updateAllViews();
        if (store.currentTabName !== "maint") {
          renderHomeMaintAlertsAndTab();
        }
        if (store.currentFullPageKey === "maintdetail" && store.activeMaintDetailKey === key) {
          renderMaintDetailScreen();
        }
        if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
        showToast(`'${placeVal}' 기록이 저장되고 정비달력·타임라인에 연동되었어요`);
      };

      if (kmVal > (Number(car.currentKm) || 0)) {
        requestOdometerIncreaseConfirm(car, kmVal, "maintLogKmInput", commitSave);
        return true;
      }
      commitSave();
      return true;
    }
