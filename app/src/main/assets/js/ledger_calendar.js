/* 파츠노트 - 차계부 통합 달력 (월간/연간) · 지출 기록 · 재호출/삭제 */
import { updateAllViews } from "./view_sync.js";
import { formatPrice, getLocalTodayIso, showToast } from "./core_store.js";
import { mpcIcon } from "./icons.js";
import { MAINT_CATALOG_ITEMS, MAINT_NON_PERIODIC_ITEMS, ensureCarMaintAndSpecs, getActiveCarObj } from "./maint_catalog.js";
import { openMaintDetailScreen, openMpcYearMonthJump, renderMaintDetailScreen, requestDeleteMaintDetailLog } from "./maint_detail.js";
import { requestCloseModalWithDirtyCheck, requestOdometerIncreaseConfirm, updateCarOdometerIfHigher } from "./maint_tab.js";
import { closeFullPageWindow, openFullPageWindow, switchTab } from "./navigation.js";
import { store } from "./store.js";
import { addOrUpdateCounterCartItem, getCartEntryResolvedInfo } from "./tab_counter.js";
import { allocateBarPercents, captureModalFormSnapshot, clearContainerInlineErrors, clearFieldInlineError, clearModalFormSnapshot, compareLogsDesc, createUniqueId, escapeHtmlSafe, isPurchaseRecordForCar, isValidIsoDate, persistAllStateToStorage, setFieldInlineError, validateCostField, validateKmField } from "./utils_common.js";
import { selectMyCar } from "./vin_and_garage.js";

    // 14. 구매기록 달력 및 내역 관리
    export function saveCurrentCartToHistory() {
      if (store.cart.length === 0) {
        showToast("저장할 대리점 제시 품목이 없어요");
        return;
      }
      const car = getActiveCarObj();
      const todayStr = getLocalTodayIso();
      const dt = new Date();
      store.historyYear = dt.getFullYear();
      store.historyMonth = dt.getMonth() + 1;
      store.selectedHistoryDate = todayStr;

      let totalSum = 0;
      const savedItems = store.cart.map(c => {
        const info = getCartEntryResolvedInfo(c);
        const q = Number(c.qty) || 1;
        totalSum += info.price * q;
        return {
          partNo: info.dispPn,
          name: info.name,
          qty: q,
          price: info.price
        };
      });

      store.purchaseHistory.unshift({
        id: createUniqueId("hist"),
        carId: car ? car.id : "",
        date: todayStr,
        carName: car ? car.name : "내 차량",
        vin: car ? (car.vin || "") : "",
        ledgerType: "PARTS",
        totalPrice: totalSum,
        items: savedItems
      });

      persistAllStateToStorage();
      updateAllViews();
      openFullPageWindow("history");
      showToast(`${todayStr} 구매기록(${savedItems.length}종)이 달력에 저장되었어요`);
    }

    let historyCalViewMode = "MONTH"; // "MONTH" | "YEAR"
    let historyYearSwipeBound = false;

    export function setHistoryCalendarViewMode(mode) {
      historyCalViewMode = (mode === "YEAR") ? "YEAR" : "MONTH";
      historyDateFilterActive = false;
      store.selectedHistoryDate = "";
      renderHistoryCalendarAndList();
    }

    export function openMonthFromYearGrid(monthNum) {
      store.historyMonth = monthNum;
      historyCalViewMode = "MONTH";
      historyDateFilterActive = false;
      store.selectedHistoryDate = "";
      renderHistoryCalendarAndList();
    }

    export function changeHistoryNav(delta, dir) {
      if (historyCalViewMode === "YEAR") {
        historyCalSlideDir = dir || (delta > 0 ? "next" : "prev");
        store.historyYear += delta;
        historyDateFilterActive = false;
        store.selectedHistoryDate = "";
        renderHistoryCalendarAndList();
      } else {
        changeHistoryMonth(delta, dir);
      }
    }

    export function bindHistoryYearSwipe() {
      if (historyYearSwipeBound) return;
      const yGrid = document.getElementById("historyCalYearGrid");
      if (!yGrid) return;
      historyYearSwipeBound = true;
      let sx = 0, sy = 0, tr = false, sup = 0;
      yGrid.addEventListener("click", (ev) => {
        if (Date.now() < sup) { ev.preventDefault(); ev.stopPropagation(); }
      }, true);
      yGrid.addEventListener("touchstart", (ev) => {
        if (!ev.touches || ev.touches.length !== 1) return;
        sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; tr = true;
      }, { passive: true });
      yGrid.addEventListener("touchmove", (ev) => {
        if (!tr || !ev.touches || ev.touches.length !== 1) return;
        const dx = ev.touches[0].clientX - sx, dy = ev.touches[0].clientY - sy;
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) ev.stopPropagation();
      }, { passive: true });
      yGrid.addEventListener("touchend", (ev) => {
        if (!tr) return;
        tr = false;
        const t = ev.changedTouches && ev.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          ev.stopPropagation();
          sup = Date.now() + 260;
          changeHistoryNav(dx < 0 ? 1 : -1, dx < 0 ? "next" : "prev");
        }
      }, { passive: true });
    }

    let historyDateFilterActive = false;

    export function openHistoryMonthJumpPicker() {
      if (typeof openMpcYearMonthJump === "function") {
        openMpcYearMonthJump(store.historyYear, store.historyMonth, (pickedY, pickedM) => {
          store.historyYear = pickedY;
          store.historyMonth = pickedM;
          historyDateFilterActive = false;
          store.selectedHistoryDate = "";
          renderHistoryCalendarAndList();
        });
      }
    }

    let historyCalSlideDir = ""; // "" | "next" | "prev"
    let historyCalSwipeBound = false;

    export function bindHistoryCalendarSwipe() {
      if (historyCalSwipeBound) return;
      const grid = document.getElementById("historyCalDaysGrid");
      if (!grid) return;
      historyCalSwipeBound = true;

      let startX = 0, startY = 0, tracking = false, suppressUntil = 0;

      grid.addEventListener("click", (ev) => {
        if (Date.now() < suppressUntil) {
          ev.preventDefault();
          ev.stopPropagation();
        }
      }, true);

      grid.addEventListener("touchstart", (ev) => {
        if (!ev.touches || ev.touches.length !== 1) return;
        startX = ev.touches[0].clientX;
        startY = ev.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      grid.addEventListener("touchmove", (ev) => {
        if (!tracking || !ev.touches || ev.touches.length !== 1) return;
        const dx = ev.touches[0].clientX - startX;
        const dy = ev.touches[0].clientY - startY;
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) {
          ev.stopPropagation();
        }
      }, { passive: true });

      grid.addEventListener("touchend", (ev) => {
        if (!tracking) return;
        tracking = false;
        const t = ev.changedTouches && ev.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          ev.stopPropagation();
          suppressUntil = Date.now() + 260;
          if (dx < 0) changeHistoryMonth(1, "next");
          else changeHistoryMonth(-1, "prev");
        }
      }, { passive: true });

      // 데스크톱(미리보기)에서도 좌우 드래그 월 이동 지원 (window mouseup으로 포인터 이탈 고착 방지)
      let mouseStartX = 0, mouseDown = false;
      grid.addEventListener("mousedown", (ev) => {
        mouseStartX = ev.clientX;
        mouseDown = true;
      });
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        window.addEventListener("mouseup", (ev) => {
          if (!mouseDown) return;
          mouseDown = false;
          const dx = ev.clientX - mouseStartX;
          if (Math.abs(dx) >= 44) {
            suppressUntil = Date.now() + 260;
            if (dx < 0) changeHistoryMonth(1, "next");
            else changeHistoryMonth(-1, "prev");
          }
        });
      }
    }

    export function changeHistoryMonth(delta, dir) {
      historyCalSlideDir = dir || (delta > 0 ? "next" : "prev");
      store.historyMonth += delta;
      if (store.historyMonth < 1) {
        store.historyMonth = 12;
        store.historyYear -= 1;
      } else if (store.historyMonth > 12) {
        store.historyMonth = 1;
        store.historyYear += 1;
      }
      historyDateFilterActive = false;
      store.selectedHistoryDate = "";
      renderHistoryCalendarAndList();
    }

    export function openHistoryCalendarForDate(dateStr) {
      const cleanDate = String(dateStr || "").trim().slice(0, 10);
      const validDate = isValidIsoDate(cleanDate);
      historyCalViewMode = "MONTH";
      historyLedgerFilter = "ALL";
      document.querySelectorAll("#historyLedgerFilterRow .ledger-cat-chip").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-lcat") === "ALL");
      });
      if (validDate) {
        const parts = cleanDate.split("-");
        store.historyYear = parseInt(parts[0], 10);
        store.historyMonth = parseInt(parts[1], 10);
        historyDateFilterActive = true;
        store.selectedHistoryDate = cleanDate;
      } else {
        historyDateFilterActive = false;
        store.selectedHistoryDate = "";
      }
      openFullPageWindow("history");
      if (historyDateFilterActive) {
        const listEl = document.getElementById("historyMonthRecordsContainer");
        if (listEl && typeof listEl.scrollIntoView === "function") {
          setTimeout(() => {
            try { listEl.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
          }, 120);
        }
      }
    }

    export function toggleHistoryCalendarDay(dateStr) {
      if (historyDateFilterActive && store.selectedHistoryDate === dateStr) {
        historyDateFilterActive = false;
        store.selectedHistoryDate = "";
      } else {
        historyDateFilterActive = true;
        store.selectedHistoryDate = dateStr;
      }
      renderHistoryCalendarAndList();
      if (historyDateFilterActive) {
        const listEl = document.getElementById("historyMonthRecordsContainer");
        if (listEl && typeof listEl.scrollIntoView === "function") {
          listEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    }

    export function clearHistoryDateFilter() {
      historyDateFilterActive = false;
      store.selectedHistoryDate = "";
      renderHistoryCalendarAndList();
    }

    let historyLedgerFilter = "ALL"; // ALL | MAINT | PARTS | WASH | ETC
    let historyCarScope = "ALL"; // ALL | ACTIVE
    let selectedLedgerAddType = "MAINT";

    export function toggleHistoryCarScope() {
      historyCarScope = (historyCarScope === "ALL") ? "ACTIVE" : "ALL";
      renderHistoryCalendarAndList();
      const activeCar = getActiveCarObj();
      showToast(historyCarScope === "ACTIVE" && activeCar
        ? `현재 선택 차량(${activeCar.name}) 내역만 표시해요`
        : "등록된 전체 차량 통합 내역을 표시해요");
    }

    export function setHistoryLedgerFilter(cat) {
      historyLedgerFilter = cat || "ALL";
      document.querySelectorAll("#historyLedgerFilterRow .ledger-cat-chip").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-lcat") === historyLedgerFilter);
      });
      renderHistoryCalendarAndList();
    }

    export function selectLedgerAddType(ltype) {
      selectedLedgerAddType = ltype || "MAINT";
      document.querySelectorAll("#ledgerTypeChipsRow .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-ltype") === selectedLedgerAddType);
      });
      const titleInp = document.getElementById("ledgerAddTitleInput");
      const placeInp = document.getElementById("ledgerAddPlaceInput");
      if (titleInp && !titleInp.value.trim()) {
        const phMap = {
          MAINT: "예: 엔진오일 교환 공임 / 브레이크 점검",
          WASH: "예: 셀프세차 / 손세차 / 자동세차",
          FUEL: "예: 휘발유 주유 / 경유 주유 / 급속충전",
          PARTS: "예: 순정 에어컨 필터 / 와이퍼 단품",
          ETC: "예: 자동차보험 갱신 / 자동차세 / 정기검사",
          PARK: "예: 하이패스 통행료 / 공영주차장"
        };
        titleInp.placeholder = phMap[selectedLedgerAddType] || "지출 내용을 입력해 주세요";
      }
      if (placeInp && !placeInp.value.trim()) {
        placeInp.placeholder = selectedLedgerAddType === "WASH" ? "예: 워시존 셀프세차장 / GS자동세차"
          : (selectedLedgerAddType === "FUEL" ? "예: GS칼텍스 / SK에너지 / 대영채비" : "예: 공임나라 / 블루핸즈 / 모비스 대리점");
      }
    }

    export function openLedgerAddModal() {
      const car = getActiveCarObj();
      const dateVal = (historyDateFilterActive && store.selectedHistoryDate) ? store.selectedHistoryDate : getLocalTodayIso();
      document.getElementById("ledgerAddDateInput").value = dateVal;
      document.getElementById("ledgerAddCostInput").value = "";
      document.getElementById("ledgerAddTitleInput").value = "";
      document.getElementById("ledgerAddPlaceInput").value = "";
      document.getElementById("ledgerAddKmInput").value = car ? (car.currentKm || "") : "";
      document.getElementById("ledgerAddMemoInput").value = "";
      selectLedgerAddType("MAINT");
      const modal = document.getElementById("ledgerAddModal");
      if (modal) {
        clearContainerInlineErrors(modal);
        const sb = typeof modal.querySelector === "function" ? modal.querySelector(".sheet-scroll-body") : null;
        if (sb) sb.scrollTop = 0;
        modal.classList.add("open");
        captureModalFormSnapshot("ledgerAddModal");
      }
    }

    export function closeLedgerAddModal(skipDirtyCheck = false) {
      const doClose = () => {
        const el = document.getElementById("ledgerAddModal");
        if (el) el.classList.remove("open");
      };
      if (skipDirtyCheck) {
        clearModalFormSnapshot("ledgerAddModal");
        doClose();
        return;
      }
      requestCloseModalWithDirtyCheck("ledgerAddModal", doClose);
    }

    function inferWashTypeFromTitle(titleText) {
      const s = String(titleText || "");
      if (s.includes("자동")) return "자동세차";
      if (s.includes("손")) return "손세차";
      if (s.includes("디테일")) return "디테일링";
      return "셀프세차";
    }

    export function saveLedgerAddModal() {
      const car = getActiveCarObj();
      const dateStr = (document.getElementById("ledgerAddDateInput") ? document.getElementById("ledgerAddDateInput").value : "").trim() || getLocalTodayIso();
      const costInp = document.getElementById("ledgerAddCostInput");
      const kmInp = document.getElementById("ledgerAddKmInput");
      const costCheck = validateCostField(costInp ? costInp.value : "", { allowEmpty: true });
      const kmCheck = validateKmField(kmInp ? kmInp.value : "", { allowEmpty: true });
      const titleVal = (document.getElementById("ledgerAddTitleInput") ? document.getElementById("ledgerAddTitleInput").value : "").trim();
      const placeVal = (document.getElementById("ledgerAddPlaceInput") ? document.getElementById("ledgerAddPlaceInput").value : "").trim();
      const memoVal = (document.getElementById("ledgerAddMemoInput") ? document.getElementById("ledgerAddMemoInput").value : "").trim();

      let hasError = false;
      if (!costCheck.ok) { setFieldInlineError(costInp || "ledgerAddCostInput", costCheck.message); hasError = true; } else { clearFieldInlineError(costInp || "ledgerAddCostInput"); }
      if (!kmCheck.ok) { setFieldInlineError(kmInp || "ledgerAddKmInput", kmCheck.message); hasError = true; } else { clearFieldInlineError(kmInp || "ledgerAddKmInput"); }
      if (hasError) return false;

      if (!titleVal) {
        showToast("항목 또는 지출 내용을 입력해 주세요");
        return false;
      }

      const costNum = costCheck.value;
      const kmNum = kmCheck.value;

      const commitSave = () => {
        // 세차·외장 선택 + 등록된 차량이 있으면 정비탭 세차 기록과 자동 연동!
        if (selectedLedgerAddType === "WASH" && car) {
          ensureCarMaintAndSpecs(car);
          if (!Array.isArray(car.nonPeriodicLogs["NP_CARWASH"])) car.nonPeriodicLogs["NP_CARWASH"] = [];
          car.nonPeriodicLogs["NP_CARWASH"].unshift({
            id: createUniqueId("lg-cw"),
            date: dateStr,
            km: kmNum || (car.currentKm || 0),
            place: placeVal || titleVal,
            washType: inferWashTypeFromTitle(titleVal),
            cost: costNum,
            memo: memoVal || (placeVal ? titleVal : "")
          });
          car.nonPeriodicLogs["NP_CARWASH"].sort(compareLogsDesc);
          updateCarOdometerIfHigher(car, kmNum);
        } else {
          store.purchaseHistory.unshift({
            id: createUniqueId("ledger"),
            carId: car ? car.id : "",
            date: dateStr,
            carName: car ? car.name : "내 차량",
            vin: car ? (car.vin || "") : "",
            ledgerType: selectedLedgerAddType || "MAINT",
            place: placeVal,
            km: kmNum,
            memo: memoVal,
            totalPrice: costNum,
            items: [{ partNo: placeVal || "차계부", name: titleVal, qty: 1, price: costNum }]
          });
          updateCarOdometerIfHigher(car, kmNum);
        }

        // 저장한 날짜의 연·월로 달력 이동
        const ymParts = dateStr.split("-");
        if (ymParts.length === 3) {
          store.historyYear = parseInt(ymParts[0], 10) || store.historyYear;
          store.historyMonth = parseInt(ymParts[1], 10) || store.historyMonth;
        }

        persistAllStateToStorage();
        closeLedgerAddModal(true);
        updateAllViews();
        renderHistoryCalendarAndList();
        showToast(`${dateStr} 차계부 지출이 달력에 저장되었어요`);
      };

      if (car && kmNum > 0 && kmNum > (Number(car.currentKm) || 0)) {
        requestOdometerIncreaseConfirm(car, kmNum, "ledgerAddKmInput", commitSave);
        return true;
      }
      commitSave();
      return true;
    }

    export function getUnifiedCarLedgerEntries(scopeOverride) {
      const entries = [];
      const scope = scopeOverride || historyCarScope || "ALL";
      const activeCar = (typeof getActiveCarObj === "function") ? getActiveCarObj() : null;
      const filterByActiveCar = (scope === "ACTIVE" && activeCar && store.myCars.length > 1);

      // 1) 구매기록 & 차계부 직접 입력 내역
      (store.purchaseHistory || []).forEach(r => {
        if (!r || typeof r !== "object") return;
        if (filterByActiveCar && !isPurchaseRecordForCar(r, activeCar, store.myCars.length)) {
          return;
        }
        const rawLt = r.ledgerType || "PARTS";
        let cat = "PARTS";
        let catLabel = "부품구매";
        if (rawLt === "MAINT") { cat = "MAINT"; catLabel = "정비·수리"; }
        else if (rawLt === "WASH") { cat = "WASH"; catLabel = "세차·외장"; }
        else if (rawLt === "FUEL") { cat = "ETC"; catLabel = "주유·충전"; }
        else if (rawLt === "PARK") { cat = "ETC"; catLabel = "주차·통행"; }
        else if (rawLt === "ETC")  { cat = "ETC"; catLabel = "보험·세금"; }

        entries.push({
          uid: "ph-" + r.id,
          source: "PURCHASE_HISTORY",
          rawId: r.id,
          date: r.date || "",
          cat,
          catLabel,
          carName: r.carName || "내 차량",
          title: (r.items && r.items.length === 1 && rawLt !== "PARTS") ? r.items[0].name : (r.carName || "부품 구매"),
          place: r.place || "",
          km: Number(r.km) || 0,
          cost: Number(r.totalPrice) || 0,
          memo: r.memo || "",
          items: r.items || [],
          isPartsSet: rawLt === "PARTS" && Array.isArray(r.items) && r.items.length > 0
        });
      });

      // 2) 정비탭 주기 소모품 & 비주기 정비/세차 기록 자동 연동
      (store.myCars || []).forEach(car => {
        if (!car) return;
        if (filterByActiveCar && car.id !== activeCar.id) return;
        if (car.maintRecords && typeof car.maintRecords === "object") {
          Object.entries(car.maintRecords).forEach(([mKey, rec]) => {
            if (!rec || !Array.isArray(rec.logs)) return;
            const def = (typeof MAINT_CATALOG_ITEMS !== "undefined")
              ? MAINT_CATALOG_ITEMS.find(d => d.key === mKey)
              : null;
            const itemName = def ? def.name : mKey;
            rec.logs.forEach((lg, idx) => {
              if (!lg || !lg.date) return;
              entries.push({
                uid: `mp-${car.id}-${mKey}-${idx}`,
                source: "MAINT_PERIODIC",
                carId: car.id,
                itemKey: mKey,
                logIdx: idx,
                logId: lg.id || "",
                date: lg.date,
                cat: "MAINT",
                catLabel: "정비탭 연동",
                carName: car.name || "내 차량",
                title: itemName,
                place: lg.place || "",
                km: Number(lg.km) || 0,
                cost: Number(lg.cost) || 0,
                memo: lg.memo || "",
                items: []
              });
            });
          });
        }
        if (car.nonPeriodicLogs && typeof car.nonPeriodicLogs === "object") {
          Object.entries(car.nonPeriodicLogs).forEach(([npKey, logs]) => {
            if (!Array.isArray(logs)) return;
            const npDef = (typeof MAINT_NON_PERIODIC_ITEMS !== "undefined")
              ? MAINT_NON_PERIODIC_ITEMS.find(x => x.key === npKey)
              : null;
            const isWash = npKey === "NP_CARWASH";
            logs.forEach((lg, idx) => {
              if (!lg || !lg.date) return;
              entries.push({
                uid: `mnp-${car.id}-${npKey}-${idx}`,
                source: "MAINT_NP",
                carId: car.id,
                itemKey: npKey,
                logIdx: idx,
                logId: lg.id || "",
                date: lg.date,
                cat: isWash ? "WASH" : "MAINT",
                catLabel: isWash ? (lg.washType ? lg.washType : "세차·외장") : "기타 정비",
                carName: car.name || "내 차량",
                title: npDef ? npDef.name : npKey,
                place: lg.place || "",
                km: Number(lg.km) || 0,
                cost: Number(lg.cost) || 0,
                memo: lg.memo || "",
                items: []
              });
            });
          });
        }
      });

      return entries.sort(compareLogsDesc);
    }

    export function openMaintDetailFromCalendar(carId, itemKey, isNonPeriodic) {
      if (carId && carId !== store.activeCarId && typeof selectMyCar === "function") {
        selectMyCar(carId);
      }
      if (typeof openMaintDetailScreen === "function") {
        openMaintDetailScreen(itemKey, Boolean(isNonPeriodic));
      }
    }



    export function buildHistoryScopeControlHtml(activeCarForScope) {
      if (store.myCars.length >= 2 && activeCarForScope) {
        const isAct = historyCarScope === "ACTIVE";
        const label = isAct ? `선택 차량만 · ${escapeHtmlSafe(activeCarForScope.name)}` : `전체 차량 합산 (${store.myCars.length}대)`;
        return `<div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px; padding-bottom:7px; border-bottom:1px dashed var(--mpc-border);"><span style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-500);">집계 기준: <strong style="color:var(--mp-grey-800);">${label}</strong></span><button type="button" class="mp-badge-blue" style="border:none; cursor:pointer; padding:3px 9px; font-size:var(--text-footnote);" data-action="toggleHistoryCarScope">${isAct ? "전체 차량 보기" : "선택 차량만 보기"}</button></div>`;
      }
      if (activeCarForScope) {
        return `<div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-500); margin-bottom:6px;">집계 기준 · <strong style="color:var(--mp-grey-800);">${escapeHtmlSafe(activeCarForScope.name)}</strong></div>`;
      }
      return "";
    }

    export function buildHistorySummaryCardHtml(titleHtml, totalCost, sums, activeCarForScope, isYear) {
      const [pM, pP, pW, pE] = allocateBarPercents([sums.MAINT, sums.PARTS, sums.WASH, sums.ETC]);
      const amtStyle = isYear
        ? "font-size:1.22rem; font-weight:900; color:var(--mp-blue-dark); font-variant-numeric:tabular-nums;"
        : "font-size:1.18rem; font-weight:900; color:var(--mp-grey-900); font-variant-numeric:tabular-nums;";
      return `
        <div class="mpc-ledger-sum-card">
          ${buildHistoryScopeControlHtml(activeCarForScope)}
          <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:8px;">
            <span style="font-size:var(--text-footnote); font-weight:900; color:var(--mp-grey-800); display:inline-flex; align-items:center;">${titleHtml}</span>
            <span style="${amtStyle}">${formatPrice(totalCost)}</span>
          </div>
          <div class="mpc-exp-stack-bar" style="margin-bottom:0;">
            <div class="mpc-stack-maint" style="width:${pM}%;"></div>
            <div class="mpc-stack-parts" style="width:${pP}%;"></div>
            <div class="mpc-stack-wash" style="width:${pW}%;"></div>
            <div class="mpc-stack-etc" style="width:${pE}%;"></div>
          </div>
          <div class="mpc-ledger-4grid">
            <div class="mpc-ledger-mini-tile"><div class="mpc-ledger-mini-lbl"><span class="cal-cat-dot maint"></span>정비</div><div class="mpc-ledger-mini-val">${sums.MAINT.toLocaleString()}</div></div>
            <div class="mpc-ledger-mini-tile"><div class="mpc-ledger-mini-lbl"><span class="cal-cat-dot parts"></span>부품</div><div class="mpc-ledger-mini-val">${sums.PARTS.toLocaleString()}</div></div>
            <div class="mpc-ledger-mini-tile"><div class="mpc-ledger-mini-lbl"><span class="cal-cat-dot wash"></span>세차</div><div class="mpc-ledger-mini-val">${sums.WASH.toLocaleString()}</div></div>
            <div class="mpc-ledger-mini-tile"><div class="mpc-ledger-mini-lbl"><span class="cal-cat-dot etc"></span>주유·기타</div><div class="mpc-ledger-mini-val">${sums.ETC.toLocaleString()}</div></div>
          </div>
        </div>
      `;
    }

    export function buildHistoryYearGridHtml(yearFiltered, todayYm) {
      const monthBuckets = [];
      let maxMonthSpend = 0;
      for (let m = 1; m <= 12; m++) {
        const ym = `${store.historyYear}-${String(m).padStart(2, "0")}`;
        const mRecs = yearFiltered.filter(e => (e.date || "").startsWith(ym));
        const mCost = mRecs.reduce((acc, e) => acc + (Number(e.cost) || 0), 0);
        if (mCost > maxMonthSpend) maxMonthSpend = mCost;
        const cats = [];
        if (mRecs.some(e => e.cat === "MAINT")) cats.push("maint");
        if (mRecs.some(e => e.cat === "PARTS")) cats.push("parts");
        if (mRecs.some(e => e.cat === "WASH"))  cats.push("wash");
        if (mRecs.some(e => e.cat === "ETC"))   cats.push("etc");
        monthBuckets.push({ m, ym, count: mRecs.length, cost: mCost, cats });
      }
      return monthBuckets.map(b => {
        const barPct = maxMonthSpend > 0 && b.cost > 0 ? Math.max(8, Math.round((b.cost / maxMonthSpend) * 100)) : 0;
        const isCurM = b.ym === todayYm;
        return `
          <div class="cal-year-cell ${b.count > 0 ? 'has-spend' : ''} ${isCurM ? 'is-current' : ''}" data-action="openMonthFromYearGrid" data-month="${b.m}">
            <div class="cal-year-cell-top">
              <span class="cal-year-month-name">${b.m}월</span>
              <span class="cal-year-cnt">${b.count > 0 ? b.count + "건" : "-"}</span>
            </div>
            <div class="cal-year-amt ${b.cost <= 0 ? 'zero' : ''}">${b.cost > 0 ? b.cost.toLocaleString() + "원" : "0원"}</div>
            <div class="cal-dots-row" style="justify-content:flex-start; min-height:6px;">
              ${b.cats.map(c => `<span class="cal-cat-dot ${c}"></span>`).join("")}
            </div>
            <div class="cal-year-mini-bar"><div class="cal-year-mini-fill" style="width:${barPct}%;"></div></div>
          </div>
        `;
      }).join("");
    }

    export function buildHistoryMonthGridHtml(ymPrefix, monthFiltered) {
      const firstDow = new Date(store.historyYear, store.historyMonth - 1, 1).getDay();
      const lastDay = new Date(store.historyYear, store.historyMonth, 0).getDate();
      let daysHtml = "";
      for (let i = 0; i < firstDow; i++) daysHtml += `<div class="cal-day-cell empty"></div>`;
      for (let d = 1; d <= lastDay; d++) {
        const dateStr = `${ymPrefix}-${String(d).padStart(2, "0")}`;
        const dayRecs = monthFiltered.filter(e => e.date === dateStr);
        const cats = [];
        if (dayRecs.some(e => e.cat === "MAINT")) cats.push("maint");
        if (dayRecs.some(e => e.cat === "PARTS")) cats.push("parts");
        if (dayRecs.some(e => e.cat === "WASH"))  cats.push("wash");
        if (dayRecs.some(e => e.cat === "ETC"))   cats.push("etc");
        const isSel = historyDateFilterActive && store.selectedHistoryDate === dateStr;
        daysHtml += `
          <div class="cal-day-cell ${dayRecs.length > 0 ? 'has-buy' : ''} ${isSel ? 'selected' : ''}" data-action="toggleHistoryCalendarDay" data-date="${dateStr}">
            <span>${d}</span>
            <div class="cal-dots-row">${cats.map(c => `<span class="cal-cat-dot ${c}"></span>`).join("")}</div>
          </div>
        `;
      }
      return daysHtml;
    }

    export function getHistoryLedgerCatIconSvg(cat) {
      if (cat === "MAINT") return mpcIcon("wrench", 12, "margin-right:3px;");
      if (cat === "WASH") return mpcIcon("droplet", 12, "margin-right:3px;");
      if (cat === "ETC") return mpcIcon("fuel", 12, "margin-right:3px;");
      return mpcIcon("box", 12, "margin-right:3px;");
    }

    export function buildHistoryLedgerCardHtml(e) {
      const badgeCls = e.cat.toLowerCase();
      const isFromMaint = e.source === "MAINT_PERIODIC" || e.source === "MAINT_NP";
      const detailDataAttrs = `data-source="${escapeHtmlSafe(e.source || '')}" data-car-id="${escapeHtmlSafe(e.carId || '')}" data-key="${escapeHtmlSafe(e.itemKey || '')}" data-idx="${e.logIdx != null ? e.logIdx : -1}" data-log-id="${escapeHtmlSafe(e.logId || '')}" data-raw-id="${escapeHtmlSafe(e.rawId || '')}"`;
      return `
        <div class="mp-part-card" role="button" tabindex="0" data-action="openLedgerEntryDetailModal" ${detailDataAttrs} style="margin-bottom:10px; cursor:pointer;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span class="ledger-type-badge ${badgeCls}" style="display:inline-flex; align-items:center;">${getHistoryLedgerCatIconSvg(e.cat)}${escapeHtmlSafe(e.catLabel)}</span>
              <span style="font-size:var(--text-footnote); font-weight:600; color:var(--mp-grey-500); font-variant-numeric:tabular-nums;">${escapeHtmlSafe(e.date)}</span>
            </div>
            <span style="font-size:var(--text-subhead); font-weight:700; color:var(--mp-grey-900); font-variant-numeric:tabular-nums;">${e.cost > 0 ? formatPrice(e.cost) : "금액 미입력"}</span>
          </div>
          <div style="font-size:var(--text-subhead); font-weight:700; color:var(--mp-grey-900); margin-bottom:3px;">${escapeHtmlSafe(e.title)}</div>
          <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-bottom:6px;">
            ${escapeHtmlSafe(e.carName)}${e.place ? ` · <strong style="color:var(--mp-grey-700);">${escapeHtmlSafe(e.place)}</strong>` : ""}${e.km > 0 ? ` · ${e.km.toLocaleString()}km` : ""}
          </div>
          ${e.isPartsSet ? `
            <div style="display:flex; flex-direction:column; gap:3px; margin-bottom:8px; padding:7px 9px; background:var(--mpc-tile-bg); border-radius:10px;">
              ${e.items.map(it => `
                <div style="font-size:var(--text-footnote); color:var(--mp-grey-700); display:flex; justify-content:space-between; gap:8px;">
                  <span style="min-width:0;">• ${escapeHtmlSafe(it.name)} (<span style="font-family:monospace; color:var(--mp-blue-dark); font-weight:800;">${escapeHtmlSafe(it.partNo)}</span>)</span>
                  <span style="font-weight:800; flex-shrink:0;">×${it.qty || 1}</span>
                </div>
              `).join("")}
            </div>
          ` : ""}
          ${e.memo ? `<div style="font-size:var(--text-footnote); color:var(--mp-grey-600); background:var(--mpc-tile-bg); padding:6px 9px; border-radius:9px; margin-bottom:8px; display:flex; align-items:flex-start; gap:5px;">${mpcIcon("note", 13, "color:var(--mp-grey-500); margin-top:1px;")}<span>${escapeHtmlSafe(e.memo)}</span></div>` : ""}
          <div style="display:flex; justify-content:flex-end; align-items:center; flex-wrap:wrap; gap:8px; padding-top:10px; border-top:1px dashed var(--mp-grey-200);">
            ${isFromMaint ? `
              <button type="button" class="btn-mp-soft-blue" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600;" data-action="openLedgerEntryDetailModal" ${detailDataAttrs}>상세보기</button>
              <button type="button" class="btn-mp-light" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600; color:var(--accent-primary-dark);" data-action="openMaintDetailFromCalendar" data-car-id="${escapeHtmlSafe(e.carId)}" data-key="${escapeHtmlSafe(e.itemKey)}" data-np="${e.source === 'MAINT_NP' ? '1' : '0'}">정비 상세 보기 ›</button>
              <button type="button" class="btn-mp-light" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600; color:var(--mp-red);" data-action="requestDeleteMaintDetailLog" data-key="${escapeHtmlSafe(e.itemKey)}" data-np="${e.source === 'MAINT_NP' ? '1' : '0'}" data-idx="${e.logIdx}" data-log-id="${escapeHtmlSafe(e.logId || '')}" data-source="MAINT_LOG" data-raw-id="" data-car-id="${escapeHtmlSafe(e.carId)}">삭제</button>
            ` : `
              <button type="button" class="btn-mp-soft-blue" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600;" data-action="openLedgerEntryDetailModal" ${detailDataAttrs}>상세보기</button>
              ${e.isPartsSet ? `<button type="button" class="btn-mp-light" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600; color:var(--accent-primary-dark); display:inline-flex; align-items:center; gap:4px;" data-action="reloadHistoryRecordToCounter" data-raw-id="${escapeHtmlSafe(e.rawId)}">${mpcIcon("cart", 13)}<span>다시 담기</span></button>` : ""}
              <button type="button" class="btn-mp-light" style="padding:7px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600; color:var(--mp-red);" data-action="deletePurchaseHistoryRecord" data-raw-id="${escapeHtmlSafe(e.rawId)}">삭제</button>
            `}
          </div>
        </div>
      `;
    }

    let activeLedgerDetailTarget = null;

    function resolveLedgerDetailTarget(source, carId, itemKey, logIdx, logId, rawId) {
      if (source === "MAINT_PERIODIC") {
        const car = (store.myCars || []).find(c => c && c.id === carId);
        const rec = car && car.maintRecords ? car.maintRecords[itemKey] : null;
        const logs = rec && Array.isArray(rec.logs) ? rec.logs : [];
        let idx = logId ? logs.findIndex(l => l && l.id === logId) : -1;
        if (idx < 0 && Number.isInteger(logIdx) && logIdx >= 0 && logIdx < logs.length) idx = logIdx;
        if (idx < 0 || !logs[idx]) return null;
        const def = MAINT_CATALOG_ITEMS.find(d => d.key === itemKey);
        return {
          source,
          car,
          carId: car.id,
          rec,
          logs,
          itemKey,
          logIdx: idx,
          logId: logs[idx].id || "",
          logObj: logs[idx],
          itemName: def ? def.name : itemKey,
          ledgerType: "MAINT",
          washType: "",
          isWash: false,
          isPartsSet: false,
          isMultiParts: false
        };
      }
      if (source === "MAINT_NP") {
        const car = (store.myCars || []).find(c => c && c.id === carId);
        const logs = car && car.nonPeriodicLogs && Array.isArray(car.nonPeriodicLogs[itemKey])
          ? car.nonPeriodicLogs[itemKey]
          : [];
        let idx = logId ? logs.findIndex(l => l && l.id === logId) : -1;
        if (idx < 0 && Number.isInteger(logIdx) && logIdx >= 0 && logIdx < logs.length) idx = logIdx;
        if (idx < 0 || !logs[idx]) return null;
        const npDef = MAINT_NON_PERIODIC_ITEMS.find(x => x.key === itemKey);
        const isWash = itemKey === "NP_CARWASH";
        return {
          source,
          car,
          carId: car.id,
          logs,
          itemKey,
          logIdx: idx,
          logId: logs[idx].id || "",
          logObj: logs[idx],
          itemName: npDef ? npDef.name : itemKey,
          ledgerType: isWash ? "WASH" : "MAINT",
          washType: logs[idx].washType || (isWash ? "셀프세차" : ""),
          isWash,
          isPartsSet: false,
          isMultiParts: false
        };
      }
      if (source === "PURCHASE_HISTORY") {
        const rec = (store.purchaseHistory || []).find(r => r && String(r.id) === String(rawId));
        if (!rec) return null;
        const rawLt = rec.ledgerType || "PARTS";
        const items = Array.isArray(rec.items) ? rec.items : [];
        const isPartsSet = rawLt === "PARTS" && items.length > 0;
        const isMultiParts = rawLt === "PARTS" && items.length > 1;
        return {
          source,
          rec,
          rawId: rec.id,
          ledgerType: rawLt,
          washType: "",
          isWash: false,
          isPartsSet,
          isMultiParts
        };
      }
      return null;
    }

    export function selectLedgerDetailType(ltype) {
      if (!activeLedgerDetailTarget) return;
      activeLedgerDetailTarget.ledgerType = ltype || "MAINT";
      document.querySelectorAll("#ledgerDetailTypeChipsRow .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-ltype") === activeLedgerDetailTarget.ledgerType);
      });
    }

    export function selectLedgerDetailWashType(wtype) {
      if (!activeLedgerDetailTarget) return;
      activeLedgerDetailTarget.washType = wtype || "셀프세차";
      document.querySelectorAll("#ledgerDetailWashTypeRow .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-wtype") === activeLedgerDetailTarget.washType);
      });
    }

    export function openLedgerEntryDetailModal(source, carId, itemKey, logIdx, logId, rawId) {
      const target = resolveLedgerDetailTarget(source, carId, itemKey, Number(logIdx), logId, rawId);
      if (!target) {
        showToast("해당 차계부 기록을 찾을 수 없어요");
        return;
      }
      activeLedgerDetailTarget = target;

      const badgeEl = document.getElementById("ledgerDetailBadge");
      const titleEl = document.getElementById("ledgerDetailTitle");
      const summaryEl = document.getElementById("ledgerDetailSummaryBox");
      const typeGroup = document.getElementById("ledgerDetailTypeGroup");
      const washGroup = document.getElementById("ledgerDetailWashTypeGroup");
      const titleGroup = document.getElementById("ledgerDetailTitleGroup");
      const titleInput = document.getElementById("ledgerDetailTitleInput");
      const partsBox = document.getElementById("ledgerDetailPartsBox");
      const dateInput = document.getElementById("ledgerDetailDateInput");
      const costInput = document.getElementById("ledgerDetailCostInput");
      const placeInput = document.getElementById("ledgerDetailPlaceInput");
      const kmInput = document.getElementById("ledgerDetailKmInput");
      const memoInput = document.getElementById("ledgerDetailMemoInput");

      const ltLabelMap = {
        MAINT: "정비·수리",
        WASH: "세차·외장",
        FUEL: "주유·충전",
        PARTS: "부품구매",
        ETC: "보험·세금",
        PARK: "주차·통행"
      };

      if (target.source === "MAINT_PERIODIC" || target.source === "MAINT_NP") {
        const lg = target.logObj;
        const badgeTxt = target.isWash ? (lg.washType || "세차 기록") : (target.source === "MAINT_PERIODIC" ? "정비탭 연동" : "기타 정비");
        if (badgeEl) badgeEl.textContent = badgeTxt;
        if (titleEl) titleEl.textContent = target.itemName;
        if (summaryEl) {
          summaryEl.innerHTML = `<div><strong>대상 차량:</strong> ${escapeHtmlSafe(target.car.name || "내 차량")}</div><div><strong>연동 위치:</strong> 정비 탭 (${escapeHtmlSafe(target.itemName)}) · 수정 시 타임라인과 달력에 함께 반영됩니다.</div>`;
        }
        if (typeGroup) typeGroup.style.display = "none";
        if (washGroup) washGroup.style.display = target.isWash ? "block" : "none";
        if (target.isWash) selectLedgerDetailWashType(target.washType || "셀프세차");
        if (titleGroup) titleGroup.style.display = "none";
        if (partsBox) { partsBox.style.display = "none"; partsBox.innerHTML = ""; }
        if (dateInput) dateInput.value = lg.date || getLocalTodayIso();
        if (costInput) costInput.value = Number(lg.cost) > 0 ? String(Number(lg.cost)) : "";
        if (placeInput) placeInput.value = lg.place || "";
        if (kmInput) kmInput.value = Number(lg.km) > 0 ? String(Number(lg.km)) : "";
        if (memoInput) memoInput.value = lg.memo || "";
      } else {
        const rec = target.rec;
        const items = Array.isArray(rec.items) ? rec.items : [];
        const dispTitle = (items.length === 1 && target.ledgerType !== "PARTS")
          ? (items[0].name || rec.carName || "지출 기록")
          : (items.length === 1 ? items[0].name : (rec.carName || "부품 구매"));
        if (badgeEl) badgeEl.textContent = ltLabelMap[target.ledgerType] || "차계부 기록";
        if (titleEl) titleEl.textContent = dispTitle;
        if (summaryEl) {
          summaryEl.innerHTML = `<div><strong>대상 차량:</strong> ${escapeHtmlSafe(rec.carName || "내 차량")}${rec.vin ? ` · <span class="mpc-code-num">${escapeHtmlSafe(rec.vin)}</span>` : ""}</div><div><strong>기록 출처:</strong> 차계부 직접 입력 / 대리점 구매 내역</div>`;
        }
        if (typeGroup) typeGroup.style.display = target.isMultiParts ? "none" : "block";
        if (!target.isMultiParts) selectLedgerDetailType(target.ledgerType);
        if (washGroup) washGroup.style.display = "none";
        if (titleGroup) titleGroup.style.display = target.isMultiParts ? "none" : "block";
        if (titleInput) titleInput.value = items.length === 1 ? (items[0].name || "") : (rec.carName || "");
        if (partsBox) {
          if (target.isPartsSet && items.length > 0) {
            partsBox.style.display = "block";
            partsBox.innerHTML = `
              <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-700); margin-bottom:6px;">포함 부품 내역 (${items.length}종)</div>
              <div style="display:flex; flex-direction:column; gap:5px; padding:10px 12px; background:var(--mpc-tile-bg); border-radius:var(--radius-md);">
                ${items.map(it => `
                  <div style="font-size:var(--text-footnote); color:var(--mp-grey-800); display:flex; justify-content:space-between; gap:8px;">
                    <span style="min-width:0;">• ${escapeHtmlSafe(it.name)} (<span class="mpc-code-num" style="color:var(--mp-blue-dark); font-weight:700;">${escapeHtmlSafe(it.partNo || "-")}</span>)</span>
                    <span style="font-weight:700; flex-shrink:0; font-variant-numeric:tabular-nums;">×${Number(it.qty) || 1}${Number(it.price) > 0 ? ` · ${formatPrice(Number(it.price))}` : ""}</span>
                  </div>
                `).join("")}
              </div>`;
          } else {
            partsBox.style.display = "none";
            partsBox.innerHTML = "";
          }
        }
        if (dateInput) dateInput.value = rec.date || getLocalTodayIso();
        if (costInput) costInput.value = Number(rec.totalPrice) > 0 ? String(Number(rec.totalPrice)) : "";
        if (placeInput) placeInput.value = rec.place || "";
        if (kmInput) kmInput.value = Number(rec.km) > 0 ? String(Number(rec.km)) : "";
        if (memoInput) memoInput.value = rec.memo || "";
      }

      const detailModal = document.getElementById("ledgerEntryDetailModal");
      if (detailModal) {
        clearContainerInlineErrors(detailModal);
        const sb = typeof detailModal.querySelector === "function" ? detailModal.querySelector(".sheet-scroll-body") : null;
        if (sb) sb.scrollTop = 0;
        detailModal.classList.add("open");
      }
    }

    export function closeLedgerEntryDetailModal() {
      activeLedgerDetailTarget = null;
      { const _el = document.getElementById("ledgerEntryDetailModal"); if (_el) _el.classList.remove("open"); }
    }

    export function saveLedgerEntryDetailModal() {
      if (!activeLedgerDetailTarget) return false;
      const target = resolveLedgerDetailTarget(
        activeLedgerDetailTarget.source,
        activeLedgerDetailTarget.carId,
        activeLedgerDetailTarget.itemKey,
        activeLedgerDetailTarget.logIdx,
        activeLedgerDetailTarget.logId,
        activeLedgerDetailTarget.rawId
      );
      if (!target) {
        closeLedgerEntryDetailModal();
        showToast("수정할 기록을 찾을 수 없어요");
        return false;
      }

      const costInp = document.getElementById("ledgerDetailCostInput");
      const kmInp = document.getElementById("ledgerDetailKmInput");
      const costCheck = validateCostField(costInp ? costInp.value : "", { allowEmpty: true });
      const kmCheck = validateKmField(kmInp ? kmInp.value : "", { allowEmpty: true });

      let hasError = false;
      if (!costCheck.ok) { setFieldInlineError(costInp || "ledgerDetailCostInput", costCheck.message); hasError = true; } else { clearFieldInlineError(costInp || "ledgerDetailCostInput"); }
      if (!kmCheck.ok) { setFieldInlineError(kmInp || "ledgerDetailKmInput", kmCheck.message); hasError = true; } else { clearFieldInlineError(kmInp || "ledgerDetailKmInput"); }
      if (hasError) return false;

      const rawDate = (document.getElementById("ledgerDetailDateInput") ? document.getElementById("ledgerDetailDateInput").value : "").trim();
      const prevDate = target.logObj ? target.logObj.date : (target.rec ? target.rec.date : "");
      const dateVal = isValidIsoDate(rawDate) ? rawDate : (prevDate || getLocalTodayIso());
      const costNum = costCheck.value;
      const placeVal = (document.getElementById("ledgerDetailPlaceInput") ? document.getElementById("ledgerDetailPlaceInput").value : "").trim();
      const kmNum = kmCheck.value;
      const memoVal = (document.getElementById("ledgerDetailMemoInput") ? document.getElementById("ledgerDetailMemoInput").value : "").trim();
      const titleVal = (document.getElementById("ledgerDetailTitleInput") ? document.getElementById("ledgerDetailTitleInput").value : "").trim();

      if (target.source === "PURCHASE_HISTORY" && !target.isMultiParts && !titleVal) {
        showToast("항목 또는 지출 내용을 입력해 주세요");
        return false;
      }

      const targetCar = (target.source === "MAINT_PERIODIC" || target.source === "MAINT_NP")
        ? target.car
        : ((store.myCars || []).find(c => isPurchaseRecordForCar(target.rec, c, store.myCars.length)) || getActiveCarObj());

      const commitSave = () => {
        let migratedToWash = false;

        if (target.source === "MAINT_PERIODIC") {
          target.logObj.date = dateVal;
          target.logObj.cost = costNum;
          target.logObj.place = placeVal;
          target.logObj.km = kmNum;
          target.logObj.memo = memoVal;
          target.rec.logs.sort(compareLogsDesc);
          target.rec.recorded = target.rec.logs.length > 0;
          target.rec.lastDate = (target.rec.logs[0] && target.rec.logs[0].date) ? target.rec.logs[0].date : "";
          target.rec.lastKm = target.rec.logs[0] && Number.isFinite(Number(target.rec.logs[0].km)) ? Number(target.rec.logs[0].km) : 0;
          updateCarOdometerIfHigher(target.car, kmNum);
        } else if (target.source === "MAINT_NP") {
          target.logObj.date = dateVal;
          target.logObj.cost = costNum;
          target.logObj.place = placeVal;
          target.logObj.km = kmNum;
          target.logObj.memo = memoVal;
          if (target.isWash) {
            target.logObj.washType = activeLedgerDetailTarget.washType || target.logObj.washType || "셀프세차";
          }
          target.logs.sort(compareLogsDesc);
          updateCarOdometerIfHigher(target.car, kmNum);
        } else {
          const rec = target.rec;
          const nextType = !target.isMultiParts ? (activeLedgerDetailTarget.ledgerType || rec.ledgerType || "MAINT") : (rec.ledgerType || "PARTS");

          if (!target.isMultiParts && nextType === "WASH" && targetCar) {
            ensureCarMaintAndSpecs(targetCar);
            if (!Array.isArray(targetCar.nonPeriodicLogs["NP_CARWASH"])) targetCar.nonPeriodicLogs["NP_CARWASH"] = [];
            targetCar.nonPeriodicLogs["NP_CARWASH"].unshift({
              id: createUniqueId("lg-cw"),
              date: dateVal,
              km: kmNum || (targetCar.currentKm || 0),
              place: placeVal || titleVal,
              washType: inferWashTypeFromTitle(titleVal),
              cost: costNum,
              memo: memoVal || (placeVal ? titleVal : "")
            });
            targetCar.nonPeriodicLogs["NP_CARWASH"].sort(compareLogsDesc);
            store.purchaseHistory = (store.purchaseHistory || []).filter(r => r && String(r.id) !== String(rec.id));
            updateCarOdometerIfHigher(targetCar, kmNum);
            migratedToWash = true;
          } else {
            rec.date = dateVal;
            rec.totalPrice = costNum;
            rec.place = placeVal;
            rec.km = kmNum;
            rec.memo = memoVal;
            if (!target.isMultiParts) {
              rec.ledgerType = nextType;
              if (!Array.isArray(rec.items) || rec.items.length === 0) {
                rec.items = [{ partNo: placeVal || "차계부", name: titleVal, qty: 1, price: costNum }];
              } else if (rec.items.length === 1) {
                rec.items[0].name = titleVal;
                if (!target.isPartsSet || !rec.items[0].partNo || rec.items[0].partNo === "차계부") {
                  rec.items[0].partNo = placeVal || rec.items[0].partNo || "차계부";
                }
                const itemQty = Math.max(1, Number(rec.items[0].qty) || 1);
                rec.items[0].price = itemQty > 1 ? Math.round(costNum / itemQty) : costNum;
              }
            }
            updateCarOdometerIfHigher(targetCar, kmNum);
          }
        }

        const ymParts = dateVal.split("-");
        if (ymParts.length === 3) {
          store.historyYear = parseInt(ymParts[0], 10) || store.historyYear;
          store.historyMonth = parseInt(ymParts[1], 10) || store.historyMonth;
        }
        if (historyDateFilterActive) {
          store.selectedHistoryDate = dateVal;
        }

        persistAllStateToStorage();
        closeLedgerEntryDetailModal();
        updateAllViews();
        if (store.currentFullPageKey === "maintdetail" && store.activeMaintDetailKey && typeof renderMaintDetailScreen === "function") {
          renderMaintDetailScreen();
        }
        renderHistoryCalendarAndList();
        if (migratedToWash) {
          showToast("세차 기록으로 전환되어 정비 탭과 달력에 함께 반영되었어요");
        } else {
          showToast("차계부 기록이 수정되었어요");
        }
      };

      if (targetCar && kmNum > 0 && kmNum > (Number(targetCar.currentKm) || 0)) {
        requestOdometerIncreaseConfirm(targetCar, kmNum, "ledgerDetailKmInput", commitSave);
        return true;
      }
      commitSave();
      return true;
    }

    export function deleteFromLedgerEntryDetailModal() {
      if (!activeLedgerDetailTarget) return;
      const snap = { ...activeLedgerDetailTarget };
      closeLedgerEntryDetailModal();
      if (snap.source === "PURCHASE_HISTORY") {
        deletePurchaseHistoryRecord(snap.rawId);
      } else {
        requestDeleteMaintDetailLog(
          snap.itemKey,
          snap.source === "MAINT_NP",
          snap.logIdx,
          snap.logId || "",
          "MAINT_LOG",
          "",
          snap.carId || ""
        );
      }
    }

    export function applyHistorySlideAnimation(targetEl) {
      if (!targetEl || !historyCalSlideDir) return;
      const animCls = historyCalSlideDir === "next" ? "mpc-dp-anim-next" : "mpc-dp-anim-prev";
      targetEl.classList.remove("mpc-dp-anim-next", "mpc-dp-anim-prev");
      void targetEl.offsetWidth;
      targetEl.classList.add(animCls);
      historyCalSlideDir = "";
    }

    let historyLedgerObserver = null;

    function disconnectHistoryLedgerObserver() {
      if (historyLedgerObserver) {
        try { historyLedgerObserver.disconnect(); } catch (e) {}
        historyLedgerObserver = null;
      }
    }

    export function renderHistoryCalendarAndList() {
      // 월/연도/필터 재렌더링 시 이전 IntersectionObserver 누수 즉시 정리
      disconnectHistoryLedgerObserver();

      const labelEl = document.getElementById("historyCalMonthLabel");
      const subEl = document.getElementById("historyCalSummarySub");
      const gridEl = document.getElementById("historyCalDaysGrid");
      const yearGridEl = document.getElementById("historyCalYearGrid");
      const weekdaysEl = document.getElementById("historyCalWeekdaysRow");
      const listEl = document.getElementById("historyMonthRecordsContainer");
      const secTitleEl = document.getElementById("historyListSectionTitle");
      const hintEl = document.getElementById("historyListHintText");
      const sumCardEl = document.getElementById("historyMonthlySummaryCard");
      const btnMonth = document.getElementById("histViewBtnMonth");
      const btnYear = document.getElementById("histViewBtnYear");
      if (!gridEl || !listEl) return;

      const isYearMode = historyCalViewMode === "YEAR";
      if (btnMonth) btnMonth.classList.toggle("active", !isYearMode);
      if (btnYear) btnYear.classList.toggle("active", isYearMode);
      if (weekdaysEl) weekdaysEl.style.display = isYearMode ? "none" : "grid";
      gridEl.style.display = isYearMode ? "none" : "grid";
      if (yearGridEl) yearGridEl.style.display = isYearMode ? "grid" : "none";

      const todayIso = getLocalTodayIso();
      const todayYm = todayIso.slice(0, 7);
      const activeCarForScope = getActiveCarObj();
      if (store.myCars.length <= 1 && historyCarScope !== "ALL") historyCarScope = "ALL";
      const allUnified = getUnifiedCarLedgerEntries(historyCarScope);
      let displayRecs = [];

      if (isYearMode) {
        const yearAll = allUnified.filter(e => (e.date || "").startsWith(`${store.historyYear}-`));
        const ySums = { MAINT: 0, PARTS: 0, WASH: 0, ETC: 0 };
        yearAll.forEach(e => { ySums[e.cat] = (ySums[e.cat] || 0) + (Number(e.cost) || 0); });
        const yearTotal = ySums.MAINT + ySums.PARTS + ySums.WASH + ySums.ETC;
        if (labelEl) labelEl.textContent = `${store.historyYear}년 연간 ▾`;
        if (subEl) subEl.textContent = `${store.historyYear}년 전체 ${yearAll.length}건 · 총 ${formatPrice(yearTotal)}`;
        if (hintEl) hintEl.textContent = "월 터치 시 해당 월 달력으로 이동";
        if (sumCardEl) {
          sumCardEl.innerHTML = buildHistorySummaryCardHtml(
            `${mpcIcon("chart-bar", 15, "margin-right:4px;")}${store.historyYear}년 1년 총 사용금액`,
            yearTotal, ySums, activeCarForScope, true
          );
        }
        const yearFiltered = historyLedgerFilter === "ALL" ? yearAll : yearAll.filter(e => e.cat === historyLedgerFilter);
        if (yearGridEl) {
          yearGridEl.innerHTML = buildHistoryYearGridHtml(yearFiltered, todayYm);
          bindHistoryYearSwipe();
          applyHistorySlideAnimation(yearGridEl);
        }
        displayRecs = yearFiltered;
        if (secTitleEl) secTitleEl.textContent = `${store.historyYear}년 전체 차계부 내역 (${yearFiltered.length}건)`;
        if (displayRecs.length === 0) {
          listEl.innerHTML = `<div class="mp-part-card" style="text-align:center; padding:22px 14px; color:var(--mp-grey-500); font-size:var(--text-footnote);">${store.historyYear}년에는 등록된 차계부·정비 내역이 없어요.</div>`;
          return;
        }
      } else {
        const ymPrefix = `${store.historyYear}-${String(store.historyMonth).padStart(2, "0")}`;
        if (labelEl) labelEl.textContent = `${store.historyYear}년 ${store.historyMonth}월 ▾`;
        if (hintEl) hintEl.textContent = "날짜 터치 시 필터링";
        const monthAll = allUnified.filter(e => (e.date || "").startsWith(ymPrefix));
        const sums = { MAINT: 0, PARTS: 0, WASH: 0, ETC: 0 };
        monthAll.forEach(e => { sums[e.cat] = (sums[e.cat] || 0) + (Number(e.cost) || 0); });
        const monthTotal = sums.MAINT + sums.PARTS + sums.WASH + sums.ETC;
        if (subEl) subEl.textContent = `이달 차계부 ${monthAll.length}건 · 총 ${formatPrice(monthTotal)}`;
        if (sumCardEl) {
          sumCardEl.innerHTML = buildHistorySummaryCardHtml(
            `${mpcIcon("calendar", 15, "margin-right:4px;")}${store.historyYear}년 ${store.historyMonth}월 차계부 총 지출`,
            monthTotal, sums, activeCarForScope, false
          );
        }
        const monthFiltered = historyLedgerFilter === "ALL" ? monthAll : monthAll.filter(e => e.cat === historyLedgerFilter);
        gridEl.innerHTML = buildHistoryMonthGridHtml(ymPrefix, monthFiltered);
        bindHistoryCalendarSwipe();
        applyHistorySlideAnimation(gridEl);

        displayRecs = (historyDateFilterActive && store.selectedHistoryDate)
          ? monthFiltered.filter(e => e.date === store.selectedHistoryDate)
          : monthFiltered;
        if (secTitleEl) {
          secTitleEl.innerHTML = (historyDateFilterActive && store.selectedHistoryDate)
            ? `${escapeHtmlSafe(store.selectedHistoryDate)} 차계부 내역 (${displayRecs.length}건) <button type="button" class="mp-badge-blue" style="border:none; cursor:pointer; margin-left:4px;" data-action="clearHistoryDateFilter">이달 전체 ✕</button>`
            : `${store.historyYear}년 ${store.historyMonth}월 차계부 내역 (${monthFiltered.length}건)`;
        }
        if (displayRecs.length === 0) {
          const emptyMsg = (historyDateFilterActive && store.selectedHistoryDate)
            ? `${store.selectedHistoryDate}에는 등록된 차계부·정비 내역이 없어요.`
            : `${store.historyYear}년 ${store.historyMonth}월에는 등록된 차계부·정비 내역이 없어요.`;
          listEl.innerHTML = `<div class="mp-part-card" style="text-align:center; padding:22px 14px; color:var(--mp-grey-500); font-size:var(--text-footnote);">${escapeHtmlSafe(emptyMsg)}</div>`;
          return;
        }
      }

      const batchSize = 15;
      let shownCount = Math.min(batchSize, displayRecs.length);
      const hasMoreHist = displayRecs.length > shownCount;
      listEl.innerHTML = `<div id="historyLedgerCardsWrap">${displayRecs.slice(0, shownCount).map(buildHistoryLedgerCardHtml).join("")}</div>`
        + (hasMoreHist ? `<div id="historyLedgerSentinel" class="mpc-inf-sentinel" style="cursor:pointer;">스크롤하여 이전 차계부 내역 더 불러오기 (${displayRecs.length - shownCount}건 남음)</div>` : "");

      if (hasMoreHist) {
        const sent = document.getElementById("historyLedgerSentinel");
        const wrap = document.getElementById("historyLedgerCardsWrap");
        if (sent && wrap) {
          const loadMoreHist = () => {
            if (shownCount >= displayRecs.length) { sent.style.display = "none"; return; }
            const next = displayRecs.slice(shownCount, shownCount + batchSize);
            shownCount += next.length;
            wrap.insertAdjacentHTML("beforeend", next.map(buildHistoryLedgerCardHtml).join(""));
            if (shownCount >= displayRecs.length) {
              sent.style.display = "none";
              disconnectHistoryLedgerObserver();
            } else {
              sent.textContent = `스크롤하여 이전 차계부 내역 더 불러오기 (${displayRecs.length - shownCount}건 남음)`;
            }
          };
          if (typeof sent.addEventListener === "function") {
            sent.addEventListener("click", loadMoreHist);
          }
          if ("IntersectionObserver" in window) {
            historyLedgerObserver = new IntersectionObserver((ents) => { if (ents.some(x => x.isIntersecting)) loadMoreHist(); }, { rootMargin: "140px" });
            historyLedgerObserver.observe(sent);
          }
        }
      }
    }

    export function reloadHistoryRecordToCounter(recordId) {
      const rec = (store.purchaseHistory || []).find(r => r && String(r.id) === String(recordId));
      if (!rec || !Array.isArray(rec.items)) return;
      rec.items.forEach(it => {
        addOrUpdateCounterCartItem({
          partNo: it.partNo,
          origPartNo: "",
          name: it.name,
          qty: it.qty || 1,
          price: it.price || 0,
          memo: `${rec.date} 구매기록 재호출`,
          source: "모비스 대리점 거래명세서",
          targetCar: rec.carName || "내 차량"
        });
      });
      persistAllStateToStorage();
      updateAllViews();
      closeFullPageWindow();
      switchTab("counter");
      showToast(`${rec.date} 구매 품목(${rec.items.length}종)을 대리점 제시 목록에 다시 담았어요`);
    }

    export function deletePurchaseHistoryRecord(recordId) {
      requestDeleteMaintDetailLog("", false, -1, "", "PURCHASE_HISTORY", recordId, "");
    }
