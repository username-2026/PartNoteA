/* 파츠노트 v2.3.7 - 대리점 제시 통합 탭 */
import { updateAllViews } from "./view_sync.js";
import { formatPrice, getLocalTodayIso, normalizePn, showToast } from "./core_store.js";
import { mpcIcon, svgSpriteIcon } from "./icons.js";
import { getActiveCarObj } from "./maint_catalog.js";
import { openDeleteConfirmModal } from "./maint_detail.js";
import { syncKeepScreenAwake } from "./navigation.js";
import { renderBarcodeQuickTestList } from "./scanner.js";
import { store } from "./store.js";
import { upsertPartDataCatalogRecord } from "./tab_sets.js";
import { clampCostValue, clearFieldInlineError, copyTextReliable, escapeHtmlSafe, formatCommaNumber, formatPartNoDisplay, formatTargetCarLabel, persistAllStateToStorage, setFieldInlineError, validatePartNoInput } from "./utils_common.js";

    // 9. 대리점 제시 · 장바구니 완전 통합 관리 (tab-counter)
    // 요청사항: 대리점 제시 탭에서 품목 입력하면 상세 페이지의 대상 차량 정보, 품번 출처 항목들을 '사용자 직접입력'으로 표기!
    export function addOrUpdateCounterCartItem(itemObj) {
      const cleanPn = normalizePn(itemObj.partNo);
      if (!cleanPn) return;
      const formattedPn = formatPartNoDisplay(cleanPn);
      const partId = itemObj.partId || ("part-" + cleanPn);

      const activeCar = getActiveCarObj();
      const resolvedCar = itemObj.targetCar || formatTargetCarLabel(activeCar);
      const resolvedSrc = itemObj.source || "출처 미확인";

      upsertPartDataCatalogRecord({
        partId,
        partNo: formattedPn,
        origPartNo: itemObj.origPartNo || "",
        name: itemObj.name || "순정부품",
        qty: itemObj.qty || 1,
        price: itemObj.price || 0,
        memo: itemObj.memo || "",
        source: resolvedSrc,
        targetCar: resolvedCar
      });

      const existing = store.cart.find(c => normalizePn(c.partNo || c.partId) === cleanPn || c.partId === partId);
      if (existing) {
        existing.qty = Math.min(99, (Number(existing.qty) || 1) + Math.max(1, Number(itemObj.qty) || 1));
        existing.barcodeVerified = (Number(existing.scannedQty) || 0) >= existing.qty;
        if (itemObj.price && itemObj.price > 0) existing.manualPrice = clampCostValue(itemObj.price);
        if (itemObj.name) existing.customName = itemObj.name;
        if (itemObj.source) existing.sourceLabel = itemObj.source;
        if (itemObj.targetCar) existing.targetCarLabel = itemObj.targetCar;
      } else {
        store.cart.push({
          partId,
          partNo: formattedPn,
          origPartNo: itemObj.origPartNo ? formatPartNoDisplay(itemObj.origPartNo) : "",
          customName: itemObj.name || "순정부품",
          useImproved: true,
          qty: Math.min(99, Math.max(1, Number(itemObj.qty) || 1)),
          scannedQty: 0,
          manualPrice: clampCostValue(itemObj.price),
          memo: itemObj.memo || "",
          sourceLabel: resolvedSrc,
          targetCarLabel: resolvedCar,
          barcodeVerified: false,
          purchasedChecked: false
        });
      }
      persistAllStateToStorage();
    }

    export function addQuickPartFromCounterTab() {
      const pnInp = document.getElementById("counterQuickPartNo");
      const nameInp = document.getElementById("counterQuickPartName");
      const rawPn = (pnInp && pnInp.value ? pnInp.value : "").trim();
      const rawName = (nameInp && nameInp.value ? nameInp.value : "").trim();
      const pnCheck = validatePartNoInput(rawPn, { allowEmpty: false });
      if (!pnCheck.ok) {
        setFieldInlineError(pnInp || "counterQuickPartNo", pnCheck.message);
        if (pnInp && typeof pnInp.focus === "function") pnInp.focus();
        return false;
      }
      clearFieldInlineError(pnInp || "counterQuickPartNo");
      const cleanPn = pnCheck.clean;
      const rel = store.IMPROVED_RELATIONS_DB[cleanPn];
      const finalName = rawName || (rel ? rel.partName : `순정부품 (${formatPartNoDisplay(cleanPn)})`);

      addOrUpdateCounterCartItem({
        partNo: cleanPn,
        origPartNo: "",
        name: finalName,
        qty: 1,
        price: 0,
        memo: "대리점 제시 탭 직접 추가",
        source: "사용자 직접입력",
        targetCar: "사용자 직접입력"
      });

      if (pnInp) pnInp.value = "";
      if (nameInp) nameInp.value = "";
      updateAllViews();
      showToast(`[${formatPartNoDisplay(cleanPn)}] 품목이 대리점 제시 목록에 추가되었어요`);
    }

    export function getCartEntryResolvedInfo(entry) {
      const partObj = store.partsData.find(p => p.id === entry.partId || normalizePn(p.improvedPartNo) === normalizePn(entry.partNo));
      const rawPn = entry.partNo || (partObj ? (entry.useImproved ? partObj.improvedPartNo : partObj.oldPartNo) : "");
      const cleanPn = normalizePn(rawPn);
      const dispPn = formatPartNoDisplay(rawPn);
      const name = entry.customName || (partObj ? partObj.nameKo : `순정부품 (${dispPn})`);
      const price = (typeof entry.manualPrice === "number" && entry.manualPrice >= 0)
        ? entry.manualPrice
        : (partObj ? Number(partObj.improvedPrice || 0) : 0);
      const rel = store.IMPROVED_RELATIONS_DB[cleanPn];
      return {
        partObj,
        cleanPn,
        dispPn,
        name,
        price,
        rel,
        partId: partObj ? partObj.id : (entry.partId || ("part-" + cleanPn))
      };
    }

    export function changeCartQty(idx, delta) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      const item = store.cart[idx];
      const nextQty = (Number(item.qty) || 1) + (Number(delta) || 0);
      if (nextQty <= 0) {
        store.cart.splice(idx, 1);
      } else {
        item.qty = Math.min(99, nextQty);
        item.scannedQty = Math.min(Number(item.scannedQty) || 0, item.qty);
        item.barcodeVerified = item.scannedQty >= item.qty;
      }
      persistAllStateToStorage();
      updateAllViews();
      if (typeof renderBarcodeQuickTestList === "function") {
        renderBarcodeQuickTestList();
      }
    }

    export function updateCartItemManualPrice(idx, valStr) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      const num = parseInt(String(valStr || "").replace(/[^0-9]/g, ""), 10) || 0;
      store.cart[idx].manualPrice = clampCostValue(num);
      persistAllStateToStorage();
      updateAllViews();
    }

    export const CART_LONG_PRESS_MS = 500;
    const _expandedCounterPartIds = new Set();
    const _selectedCartPartIds = new Set();
    // [선택] 버튼으로 진입한 경우 선택 항목이 0개여도 선택 모드를 유지합니다.
    let _cartSelectionModeOn = false;

    export function isCartSelectionMode() {
      return _cartSelectionModeOn || _selectedCartPartIds.size > 0;
    }

    export function enterCartSelectionMode() {
      if (store.cart.length === 0) return;
      _cartSelectionModeOn = true;
      renderCounterView();
      showToast("삭제할 품목을 눌러 선택해 주세요");
    }

    export function toggleCartItemSelection(partId) {
      if (!partId) return;
      if (_selectedCartPartIds.has(partId)) {
        _selectedCartPartIds.delete(partId);
      } else {
        _selectedCartPartIds.add(partId);
      }
      renderCounterView();
    }

    export function enterCartSelectionWithItem(partId) {
      if (!partId) return;
      const wasSelecting = isCartSelectionMode();
      _cartSelectionModeOn = true;
      _selectedCartPartIds.add(partId);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(35); } catch (e) {}
      }
      renderCounterView();
      if (!wasSelecting) {
        showToast("선택 모드가 켜졌어요. 삭제할 항목을 선택해 주세요");
      }
    }

    export function toggleSelectAllCartItems() {
      if (store.cart.length === 0) return;
      const allIds = store.cart.map(c => getCartEntryResolvedInfo(c).partId);
      const allSelected = allIds.length > 0 && allIds.every(id => _selectedCartPartIds.has(id));
      _selectedCartPartIds.clear();
      if (!allSelected) {
        allIds.forEach(id => _selectedCartPartIds.add(id));
      }
      renderCounterView();
    }

    export function cancelCartSelectionMode() {
      if (!isCartSelectionMode()) return;
      _cartSelectionModeOn = false;
      _selectedCartPartIds.clear();
      renderCounterView();
    }

    export function deleteSelectedCartItems() {
      if (_selectedCartPartIds.size === 0) return;
      const beforeLen = store.cart.length;
      store.cart = store.cart.filter(c => {
        const pid = getCartEntryResolvedInfo(c).partId;
        if (_selectedCartPartIds.has(pid)) {
          _expandedCounterPartIds.delete(pid);
          return false;
        }
        return true;
      });
      const deletedCount = beforeLen - store.cart.length;
      _selectedCartPartIds.clear();
      _cartSelectionModeOn = false;
      persistAllStateToStorage();
      updateAllViews();
      if (typeof renderBarcodeQuickTestList === "function") {
        renderBarcodeQuickTestList();
      }
      if (deletedCount > 0) {
        showToast(`선택한 ${deletedCount}개 품목을 삭제했어요`);
      }
    }

    export function toggleCounterCardExpand(partId) {
      if (!partId) return;
      if (isCartSelectionMode()) {
        toggleCartItemSelection(partId);
        return;
      }
      const nextExpanded = !_expandedCounterPartIds.has(partId);
      if (nextExpanded) {
        _expandedCounterPartIds.add(partId);
      } else {
        _expandedCounterPartIds.delete(partId);
      }
      const container = document.getElementById("counterItemsContainer");
      const cards = container && typeof container.querySelectorAll === "function"
        ? Array.from(container.querySelectorAll(".mpc-cart-dropdown-card"))
        : [];
      const targetCard = cards.find(el => el.getAttribute("data-cart-part-id") === partId);
      if (targetCard) {
        targetCard.classList.toggle("is-expanded", nextExpanded);
        const bodyEl = targetCard.querySelector(".mpc-cart-card-body");
        if (bodyEl) bodyEl.classList.toggle("expanded", nextExpanded);
        const toggleBtn = targetCard.querySelector(".mpc-cart-toggle-btn");
        if (toggleBtn) {
          toggleBtn.classList.toggle("expanded", nextExpanded);
          toggleBtn.setAttribute("aria-expanded", nextExpanded ? "true" : "false");
          toggleBtn.setAttribute("aria-label", nextExpanded ? "부품 상세 접기" : "부품 상세 펼치기");
        }
        return;
      }
      renderCounterView();
    }

    export function removeFromCart(idx) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      const removed = store.cart[idx];
      if (removed) {
        const pid = getCartEntryResolvedInfo(removed).partId;
        _expandedCounterPartIds.delete(pid);
        _selectedCartPartIds.delete(pid);
      }
      store.cart.splice(idx, 1);
      persistAllStateToStorage();
      updateAllViews();
      showToast("목록에서 품목을 삭제했어요");
    }

    export function executeClearAllCartItemsNow() {
      _expandedCounterPartIds.clear();
      _selectedCartPartIds.clear();
      store.cart = [];
      persistAllStateToStorage();
      updateAllViews();
      if (typeof renderBarcodeQuickTestList === "function") renderBarcodeQuickTestList();
      showToast("대리점 제시 · 장바구니 목록을 모두 비웠어요");
    }

    export function clearAllCartItems() {
      if (store.cart.length === 0) {
        showToast("이미 목록이 비어 있어요");
        return;
      }
      if (typeof openDeleteConfirmModal === "function") {
        openDeleteConfirmModal(
          "목록을 모두 비울까요?",
          `현재 대리점 제시 목록에 담긴 부품 <strong>${store.cart.length}종</strong>을 모두 삭제합니다.`,
          { type: "CLEAR_CART" }
        );
        return;
      }
      executeClearAllCartItemsNow();
    }

    export function isCartItemVerified(entry) {
      if (!entry) return false;
      const q = Number(entry.qty) || 1;
      return (Number(entry.scannedQty) || 0) >= q || Boolean(entry.barcodeVerified) || Boolean(entry.purchasedChecked);
    }

    export function toggleCounterPurchased(idx) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      store.cart[idx].purchasedChecked = !store.cart[idx].purchasedChecked;
      persistAllStateToStorage();
      updateAllViews();
      if (typeof renderBarcodeQuickTestList === "function") {
        renderBarcodeQuickTestList();
      }
    }

    export function togglePhoneBriefCalled(idx) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      store.cart[idx].briefCalled = !store.cart[idx].briefCalled;
      persistAllStateToStorage();
      openPhoneBriefModal();
    }

    export function swapCartEntryToImproved(idx, newCleanPn) {
      if (!Number.isInteger(idx) || idx < 0 || idx >= store.cart.length) return;
      const entry = store.cart[idx];
      const curClean = normalizePn(entry.partNo);
      const rel = store.IMPROVED_RELATIONS_DB[curClean];
      entry.origPartNo = formatPartNoDisplay(curClean);
      entry.partNo = formatPartNoDisplay(newCleanPn);
      if (rel && rel.partName) entry.customName = rel.partName;
      entry.partId = "part-" + normalizePn(newCleanPn);
      entry.scannedQty = 0;
      entry.barcodeVerified = false;
      upsertPartDataCatalogRecord({
        partId: entry.partId,
        partNo: entry.partNo,
        origPartNo: entry.origPartNo,
        name: entry.customName,
        qty: entry.qty,
        price: entry.manualPrice || 0,
        memo: entry.memo,
        source: "사용자 직접입력",
        targetCar: "사용자 직접입력"
      });
      persistAllStateToStorage();
      updateAllViews();
      showToast(`개선품 품번(${formatPartNoDisplay(newCleanPn)})으로 교체되었어요`);
    }

    // 전체 복사 + 안드로이드 공유 통합 함수
    export function buildCartShareText() {
      const vin = (document.getElementById("vinInput") ? document.getElementById("vinInput").value : "").trim();
      const carName = (document.getElementById("vehName") ? document.getElementById("vehName").textContent : "") || "내 차량";
      const lines = [
        `[파츠노트 · 순정부품 구매 제시 리스트]`,
        `• 차량: ${carName}`,
        `• 차대번호(VIN): ${vin || "미입력"}`,
        `• 작성일: ${getLocalTodayIso()}`,
        `--------------------------------`
      ];
      let sum = 0;
      let totalQty = 0;
      store.cart.forEach((c, i) => {
        const info = getCartEntryResolvedInfo(c);
        const q = Number(c.qty) || 1;
        const sub = info.price * q;
        totalQty += q;
        sum += sub;
        lines.push(`${i + 1}. ${info.dispPn} | ${info.name} | ${q}개${sub > 0 ? " | " + formatPrice(sub) : ""}`);
      });
      lines.push(`--------------------------------`);
      lines.push(`총 ${store.cart.length}품목 (${totalQty}개)${sum > 0 ? " / 예상 합계: " + formatPrice(sum) : ""}`);
      return lines.join("\n");
    };

    export function copyCartListToClipboard(silentToast = false) {
      if (store.cart.length === 0) {
        if (!silentToast) showToast("복사할 부품이 없어요");
        return "";
      }
      const txt = buildCartShareText();
      copyTextReliable(txt);
      if (!silentToast) {
        showToast("전체 품번·수량 텍스트가 클립보드에 복사되었어요");
      }
      return txt;
    }

    export async function shareCartListNative() {
      if (store.cart.length === 0) {
        showToast("공유할 부품이 없어요. 먼저 품번을 담아주세요.");
        return;
      }
      const carName = (document.getElementById("vehName") ? document.getElementById("vehName").textContent : "") || "내 차량";
      const title = `[파츠노트] ${carName} 부품 리스트`;
      // 1) 항상 전체 텍스트를 먼저 클립보드에 자동 복사
      const text = copyCartListToClipboard(true);

      // 2) 안드로이드 네이티브 공유 시트 호출 (거기서 복사·카카오톡·메시지 공유 가능)
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === "function") {
        try {
          showToast("전체 복사 완료 · 안드로이드 공유 창을 엽니다.");
          window.AndroidBridge.shareText(title, text);
          return;
        } catch (e) {}
      }
      // 3) 웹 표준 Web Share API 호출
      if (navigator.share) {
        try {
          await navigator.share({ title, text });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") {
            showToast("전체 품번 텍스트가 클립보드에 복사되었어요");
            return;
          }
        }
      }
      showToast("전체 품번·수량 리스트가 클립보드에 복사되었어요");
    };

    export function syncCartNavBadge() {
      const totalQty = store.cart.reduce((sum, c) => sum + (Number(c.qty) || 1), 0);
      const badgeEl = document.getElementById("cartBadge");
      if (badgeEl) {
        const prevTxt = badgeEl.textContent;
        badgeEl.textContent = totalQty;
        badgeEl.style.display = totalQty > 0 ? "inline-flex" : "none";
        if (totalQty > 0 && prevTxt !== String(totalQty)) {
          badgeEl.classList.remove("pop");
          void badgeEl.offsetWidth;
          badgeEl.classList.add("pop");
        }
      }
      return totalQty;
    }

    export function renderCounterView() {
      const car = getActiveCarObj();
      const vin = (document.getElementById("vinInput") ? document.getElementById("vinInput").value : "").trim() || (car ? car.vin : "");
      const vinEl = document.getElementById("counterVinText");
      const carEl = document.getElementById("counterCarText");
      if (vinEl) vinEl.textContent = vin || "차대번호 미입력";
      if (carEl) carEl.textContent = car ? car.name : "등록된 차량 없음";

      let totalAmount = 0;
      let totalQty = 0;
      let verifiedItems = 0;

      store.cart.forEach(c => {
        const info = getCartEntryResolvedInfo(c);
        const q = Number(c.qty) || 1;
        totalQty += q;
        totalAmount += info.price * q;
        if (isCartItemVerified(c)) {
          verifiedItems++;
        }
      });

      syncCartNavBadge();

      const priceEl = document.getElementById("cartTotalPrice");
      if (priceEl) {
        const hasTotal = totalAmount > 0;
        priceEl.textContent = hasTotal ? formatPrice(totalAmount) : "단가 입력 시 자동 합산";
        priceEl.classList.toggle("is-placeholder", !hasTotal);
      }

      const verBadge = document.getElementById("cartVerifiedStatusBadge");
      if (verBadge) verBadge.textContent = `검수 ${verifiedItems}/${store.cart.length} 완료`;

      const descEl = document.getElementById("cartImprovedCountText");
      if (descEl) {
        descEl.textContent = store.cart.length > 0
          ? `총 ${store.cart.length}품목 (${totalQty}개) · 카운터 제시, 수량·단가 조절, 공유·복사를 한곳에서 관리하세요`
          : `아직 담긴 부품이 없습니다. 위 입력창이나 [내 정비 세트]에서 품번을 담아주세요.`;
      }

      const container = document.getElementById("counterItemsContainer");
      if (!container) return;

      if (store.cart.length === 0) {
        _selectedCartPartIds.clear();
        _cartSelectionModeOn = false;
        container.innerHTML = `
          <div class="mp-part-card empty-state-box" style="text-align:center; padding:28px 16px;">
            <div style="display:flex; justify-content:center; margin-bottom:12px;">
              <span class="mpc-empty-car-hero" aria-hidden="true">
                ${svgSpriteIcon("barcode", 26)}
                <span class="mpc-empty-car-plus">+</span>
              </span>
            </div>
            <div style="font-size:var(--text-body); font-weight:800; color:var(--mp-grey-900);">대리점 제시 · 장바구니 목록이 비어 있습니다</div>
            <p style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin:6px 0 14px; line-height:1.55; word-break:keep-all;">
              위 입력란에 품번을 바로 추가하거나,<br/>
              <strong style="white-space:nowrap;">[내 정비 세트]</strong>에서 필요한 부품을 담아보세요.
            </p>
            <button type="button" class="btn-mp-blue" style="padding:10px 16px; font-size:var(--text-footnote); display:inline-flex; align-items:center; gap:5px;" data-action="openPartCaptureOcrModal">
              ${mpcIcon("clipboard", 14)}
              <span>클립보드 인식 · 품번 등록하기</span>
            </button>
          </div>
        `;
        return;
      }

      const validPartIds = new Set(store.cart.map(c => getCartEntryResolvedInfo(c).partId));
      Array.from(_selectedCartPartIds).forEach(pid => {
        if (!validPartIds.has(pid)) _selectedCartPartIds.delete(pid);
      });
      const inSelectMode = isCartSelectionMode();
      const allSelected = inSelectMode && store.cart.every(c => _selectedCartPartIds.has(getCartEntryResolvedInfo(c).partId));

      const selectBarHtml = inSelectMode ? `
        <div id="cartSelectionActionBar" class="mpc-cart-select-bar">
          <span class="mpc-cart-select-count">${_selectedCartPartIds.size}개 선택됨</span>
          <div class="mpc-cart-select-bar-actions">
            <button type="button" class="btn-mp-light mpc-cart-select-bar-btn" data-action="toggleSelectAllCartItems">${allSelected ? "전체 해제" : "전체 선택"}</button>
            <button type="button" class="mpc-danger-solid-btn mpc-cart-select-bar-btn" data-action="deleteSelectedCartItems" ${_selectedCartPartIds.size === 0 ? "disabled" : ""}>선택 삭제</button>
            <button type="button" class="btn-mp-light mpc-cart-select-bar-btn" data-action="cancelCartSelectionMode">취소</button>
          </div>
        </div>
      ` : `
        <div class="mpc-cart-list-head">
          <span class="mpc-cart-list-hint">품목을 길게 누르거나 [선택]을 눌러 여러 개를 삭제할 수 있어요</span>
          <button type="button" class="btn-mp-light mpc-cart-select-bar-btn" data-action="enterCartSelectionMode">선택</button>
        </div>
      `;

      const cardsHtml = store.cart.map((c, idx) => {
        const info = getCartEntryResolvedInfo(c);
        const q = Number(c.qty) || 1;
        const scanned = Number(c.scannedQty) || 0;
        const isScanned = scanned >= q || Boolean(c.barcodeVerified);
        const isPurchased = Boolean(c.purchasedChecked);
        const isVer = isCartItemVerified(c);
        const isExpanded = _expandedCounterPartIds.has(info.partId);
        const isSelected = _selectedCartPartIds.has(info.partId);
        const hasRel = info.rel && normalizePn(info.rel.newPartNo) !== info.cleanPn;
        const verLabel = isScanned
          ? `✓ 검수완료 (${scanned}/${q})`
          : (isPurchased ? "✓ 검수완료 (구매완료)" : `검수 ${scanned}/${q}`);

        return `
          <div class="mp-part-card mpc-cart-dropdown-card ${isVer ? 'mpc-part-card-ver' : 'mpc-part-card-unver'} ${isExpanded ? 'is-expanded' : ''} ${isSelected ? 'is-selected' : ''}" data-cart-part-id="${escapeHtmlSafe(info.partId)}">
            <div class="mpc-cart-card-head">
              ${inSelectMode ? `
                <button type="button" class="mpc-cart-select-check ${isSelected ? 'checked' : ''}" data-action="toggleCartItemSelection" data-part-id="${escapeHtmlSafe(info.partId)}" aria-pressed="${isSelected ? 'true' : 'false'}" aria-label="품목 선택">
                  ${isSelected ? mpcIcon("check", 14) : ""}
                </button>
              ` : ""}
              <div class="mpc-cart-head-summary" data-action="toggleCounterCardExpand" data-part-id="${escapeHtmlSafe(info.partId)}">
                <div class="mpc-cart-head-chips">
                  <span class="bento-chip${isVer ? ' is-success' : ''}">품목 ${idx + 1}</span>
                  ${c.origPartNo ? `<span class="mp-badge-green">개선품</span>` : ""}
                  ${isVer ? `<span class="mp-badge-green">${verLabel}</span>` : `<span class="mp-badge-grey">${verLabel}</span>`}
                </div>
                <div class="mpc-cart-head-pn-row">
                  <span class="mpc-detail-pn-label">품번</span>
                  <span class="pn-code-lg">${escapeHtmlSafe(info.dispPn)}</span>
                </div>
                <div class="mpc-cart-card-name">${escapeHtmlSafe(info.name)}</div>
              </div>
              <button type="button" class="btn-mp-light mpc-cart-toggle-btn ${isExpanded ? 'expanded' : ''}" data-action="toggleCounterCardExpand" data-part-id="${escapeHtmlSafe(info.partId)}" aria-expanded="${isExpanded ? 'true' : 'false'}" aria-label="${isExpanded ? '부품 상세 접기' : '부품 상세 펼치기'}">
                ${svgSpriteIcon("chev-down", 16, 2.4)}
              </button>
            </div>

            <div class="mpc-cart-card-body ${isExpanded ? 'expanded' : ''}">
              <div class="mpc-cart-card-body-inner">
                <div class="part-tile-sep"></div>

                <div class="mpc-cart-detail-box">
                  <div style="min-width:0; flex:1;">
                    <div class="mpc-cart-detail-lbl">부품명 상세</div>
                    <div class="mpc-cart-detail-name">${escapeHtmlSafe(info.name)}</div>
                    ${c.origPartNo ? `<div class="mpc-cart-detail-sub">구형 품번: <span class="mpc-code-num">${escapeHtmlSafe(c.origPartNo)}</span></div>` : ""}
                    <div class="mpc-cart-detail-sub">대상 차량: ${escapeHtmlSafe(c.targetCarLabel || (car ? car.name : '내 차량'))} · 출처: ${escapeHtmlSafe(c.sourceLabel || (info.partObj && info.partObj.sourceLabel) || '출처 미확인')}</div>
                  </div>
                  <button type="button" class="btn-mp-soft-blue" style="padding:7px 10px; min-height:36px; font-size:var(--text-footnote); flex-shrink:0;" data-action="copySinglePartNo" data-pn="${escapeHtmlSafe(info.dispPn)}">${mpcIcon("copy", 12)}<span>복사</span></button>
                </div>

                ${hasRel ? `
                  <div class="mpc-supersession-hint-row">
                    <span style="font-size:var(--text-footnote); font-weight:800; display:inline-flex; align-items:center; gap:4px;">${mpcIcon("bolt", 13)}<span>개선품 사전 매칭: <strong class="mpc-code-num">${escapeHtmlSafe(formatPartNoDisplay(info.rel.newPartNo))}</strong></span></span>
                    <button type="button" class="btn-mp-blue" style="padding:5px 10px; font-size:var(--text-footnote);" data-action="swapCartEntryToImproved" data-idx="${idx}" data-new-pn="${escapeHtmlSafe(info.rel.newPartNo)}">개선품으로 변경</button>
                  </div>
                ` : ""}

                <div class="mpc-cart-controls-row">
                  <div class="mpc-cart-price-group">
                    <span class="mpc-cart-field-lbl">단가</span>
                    <input
                      type="text"
                      inputmode="numeric"
                      value="${info.price > 0 ? formatCommaNumber(info.price) : ''}"
                      placeholder="단가 입력"
                      aria-label="품목 단가 입력"
                      data-comma-input="1"
                      data-onchange="cartManualPrice"
                      data-idx="${idx}"
                      class="mpc-cart-price-input"
                    />
                  </div>

                  <div class="mpc-cart-qty-group">
                    <span class="mpc-cart-field-lbl">수량</span>
                    <button type="button" class="btn-mp-light mpc-cart-qty-btn" data-action="changeCartQty" data-idx="${idx}" data-delta="-1" aria-label="수량 감소">−</button>
                    <span class="mpc-cart-qty-val">${q}개</span>
                    <button type="button" class="btn-mp-light mpc-cart-qty-btn" data-action="changeCartQty" data-idx="${idx}" data-delta="1" aria-label="수량 증가">+</button>
                  </div>
                </div>

                <div class="mpc-cart-bottom-actions">
                  <button type="button" class="purchase-check-btn ${isPurchased ? 'checked' : ''}" style="flex:1; justify-content:center;" data-action="toggleCounterPurchased" data-idx="${idx}" aria-pressed="${isPurchased ? 'true' : 'false'}">
                    ${isPurchased ? `${mpcIcon("check", 14)}<span>구매완료</span>` : "구매 체크"}
                  </button>
                  <button type="button" class="btn-mp-light mpc-cart-remove-btn" data-action="removeFromCart" data-idx="${idx}" aria-label="품목 삭제">삭제</button>
                  <button type="button" class="btn-mp-light mpc-cart-detail-btn" data-action="openDetailModal" data-part-id="${escapeHtmlSafe(info.partId)}" aria-label="상세">상세</button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join("");

      container.innerHTML = selectBarHtml + cardsHtml;
    };

    export function openDetailModal(partIdOrPn) {
      const cleanKey = normalizePn(String(partIdOrPn || "").replace(/^part-/, ""));
      const cartMatch = store.cart.find(c => c.partId === partIdOrPn || normalizePn(c.partNo) === cleanKey);
      let part = store.partsData.find(p => p.id === partIdOrPn || normalizePn(p.improvedPartNo) === cleanKey || normalizePn(p.oldPartNo) === cleanKey);

      if (!part) {
        const dispPn = cartMatch ? formatPartNoDisplay(cartMatch.partNo) : formatPartNoDisplay(cleanKey);
        part = {
          id: "part-" + cleanKey,
          nameKo: cartMatch ? cartMatch.customName : `순정부품 (${dispPn})`,
          improvedPartNo: dispPn,
          oldPartNo: cartMatch && cartMatch.origPartNo ? cartMatch.origPartNo : dispPn,
          hasImproved: Boolean(cartMatch && cartMatch.origPartNo),
          improvedPrice: cartMatch ? (cartMatch.manualPrice || 0) : 0,
          wpcGroupCode: cleanKey.slice(0, 5),
          iconType: "auto",
          improvedSummary: cartMatch && cartMatch.memo ? cartMatch.memo : "사용자가 직접 입력한 부품입니다.",
          targetCarLabel: "사용자 직접입력",
          sourceLabel: "사용자 직접입력",
          recommendedQty: cartMatch ? (Number(cartMatch.qty) || 1) : 1
        };
      }

      const dispPn = formatPartNoDisplay(part.improvedPartNo);
      const resolvedPrice = cartMatch && typeof cartMatch.manualPrice === "number" && cartMatch.manualPrice > 0
        ? cartMatch.manualPrice
        : Math.max(0, Number(part.improvedPrice) || 0);
      const resolvedQty = cartMatch
        ? Math.max(1, Number(cartMatch.qty) || 1)
        : Math.max(1, Number(part.recommendedQty) || 1);

      const headerEl = document.getElementById("detailModalFixedHeader");
      const bodyEl = document.getElementById("detailModalScrollBody");
      if (!headerEl || !bodyEl) return;

      headerEl.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div class="mpc-detail-pn-line">
            <span class="mpc-detail-pn-label">품번</span>
            <span class="pn-code-lg">${escapeHtmlSafe(dispPn)}</span>
          </div>
          <h3 class="mpc-detail-name-title">${escapeHtmlSafe(part.nameKo)}</h3>
        </div>
        <button type="button" class="btn-mp-soft-blue" style="padding:7px 11px; min-height:36px; font-size:var(--text-footnote); flex-shrink:0;" data-action="copySinglePartNo" data-pn="${escapeHtmlSafe(dispPn)}">${mpcIcon("copy", 13)}<span>품번 복사</span></button>
      `;

      bodyEl.innerHTML = `
        <div class="mpc-detail-immediate-body">
          <div class="pn-plate" style="margin-bottom:10px;">
            <div style="min-width:0; flex:1;">
              <div style="font-size:var(--text-footnote); font-weight:700; color:var(--text-muted); margin-bottom:2px;">부품명 상세</div>
              <div style="font-size:var(--text-subhead); font-weight:700; color:var(--mp-grey-900); word-break:keep-all;">${escapeHtmlSafe(part.nameKo)}</div>
              ${part.hasImproved && part.oldPartNo && normalizePn(part.oldPartNo) !== normalizePn(part.improvedPartNo) ? `
                <div style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin-top:4px;">
                  구형 품번: <span class="mpc-code-num" style="text-decoration:line-through;">${escapeHtmlSafe(formatPartNoDisplay(part.oldPartNo))}</span>
                </div>
              ` : ""}
            </div>
          </div>

          <div class="schema-meta-grid" style="margin-bottom:12px;">
            <div>
              <div class="schema-meta-cell-label">단가</div>
              <div class="schema-meta-cell-val" style="font-variant-numeric:tabular-nums;">${resolvedPrice > 0 ? formatPrice(resolvedPrice) : "미입력"}</div>
            </div>
            <div>
              <div class="schema-meta-cell-label">수량</div>
              <div class="schema-meta-cell-val" style="font-variant-numeric:tabular-nums;">${resolvedQty}개</div>
            </div>
            <div>
              <div class="schema-meta-cell-label">대상 차량 정보</div>
              <div class="schema-meta-cell-val">${escapeHtmlSafe(part.targetCarLabel || (getActiveCarObj() ? getActiveCarObj().name : "내 차량"))}</div>
            </div>
            <div>
              <div class="schema-meta-cell-label">품번 출처</div>
              <div class="schema-meta-cell-val">${escapeHtmlSafe(part.sourceLabel || "출처 미확인")}</div>
            </div>
            <div>
              <div class="schema-meta-cell-label">WPC 그룹번호</div>
              <div class="schema-meta-cell-val mpc-code-num">${escapeHtmlSafe(part.wpcGroupCode || normalizePn(part.improvedPartNo).slice(0, 5))}</div>
            </div>
            <div>
              <div class="schema-meta-cell-label">정비 메모</div>
              <div class="schema-meta-cell-val">${escapeHtmlSafe(part.improvedSummary || "-")}</div>
            </div>
          </div>
        </div>

        <div class="mpc-detail-bottom-actions">
          <button type="button" class="btn-mp-primary-lg" style="flex:1; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="addDetailPartToCounter" data-part-id="${escapeHtmlSafe(part.id)}" data-pn="${escapeHtmlSafe(part.improvedPartNo)}" data-name="${escapeHtmlSafe(part.nameKo)}" data-price="${resolvedPrice}">
            ${mpcIcon("cart", 15)}
            <span>대리점 제시 목록에 추가</span>
          </button>
          <button type="button" class="btn-mp-light mpc-detail-close-btn" data-action="closeDetailModal" aria-label="닫기">
            닫기
          </button>
        </div>
      `;

      { const _el = document.getElementById("detailModal"); if (_el) _el.classList.add("open"); }
    }

    export function openMechanicSummaryModal() {
      const body = document.getElementById("mechanicSummaryModalBody");
      if (!body) return;
      const car = getActiveCarObj();
      const vin = (document.getElementById("vinInput") ? document.getElementById("vinInput").value : "").trim() || (car ? car.vin : "");

      if (store.cart.length === 0) {
        body.innerHTML = `<div style="padding:22px; text-align:center; color:var(--mp-grey-600); font-size:var(--text-footnote);">대리점 제시 목록에 담긴 부품이 없습니다.</div>`;
      } else {
        body.innerHTML = `
          <div style="background:var(--mpc-tile-bg); border:1.5px solid var(--mpc-border); border-radius:14px; padding:12px 14px; margin-bottom:12px;">
            <div style="font-size:var(--text-subhead); font-weight:900; color:var(--mp-grey-900);">${escapeHtmlSafe(car ? car.name : "내 차량")} (${Number(car ? car.currentKm : 0).toLocaleString()} km)</div>
            <div style="font-family:monospace; font-size:var(--text-footnote); color:var(--mp-blue-dark); margin-top:2px;">VIN: ${escapeHtmlSafe(vin || "미입력")}</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
            ${store.cart.map((c, idx) => {
              const info = getCartEntryResolvedInfo(c);
              return `
                <div style="border:1px solid var(--mpc-border); border-radius:12px; padding:10px 12px; background:var(--mpc-tile-bg);">
                  <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-size:var(--text-subhead); font-weight:800; color:var(--mp-grey-900);">${idx + 1}. ${escapeHtmlSafe(info.name)}</span>
                    <span class="mp-badge-blue">수량 ${c.qty || 1}개</span>
                  </div>
                  <div style="font-family:monospace; font-size:var(--text-subhead); font-weight:900; color:var(--mp-blue-dark); margin-top:3px;">품번: ${escapeHtmlSafe(info.dispPn)}</div>
                  ${c.memo ? `<div style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin-top:3px;">메모: ${escapeHtmlSafe(c.memo)}</div>` : ""}
                </div>
              `;
            }).join("")}
          </div>
          <button type="button" class="btn-mp-primary-lg" style="width:100%; display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="shareCartListNative">
            ${mpcIcon("share", 15)}
            <span>정비사 요약 텍스트 복사 · 공유하기</span>
          </button>
        `;
      }
      { const _el = document.getElementById("mechanicSummaryModal"); if (_el) _el.classList.add("open"); }
    }

    export function closeMechanicSummaryModal() {
      { const _el = document.getElementById("mechanicSummaryModal"); if (_el) _el.classList.remove("open"); }
    }

    export function openPhoneBriefModal() {
      const body = document.getElementById("phoneBriefModalBody");
      if (!body) return;
      const car = getActiveCarObj();
      const vin = (document.getElementById("vinInput") ? document.getElementById("vinInput").value : "").trim() || (car ? car.vin : "");

      body.innerHTML = `
        <div class="mpc-brief-vin-card">
          <div class="mpc-brief-vin-label">차대번호 (대리점 상담원 불러주기용)</div>
          <div class="mpc-brief-vin-val">${escapeHtmlSafe(vin || "차대번호 미입력")}</div>
          <div class="mpc-brief-car-name">${escapeHtmlSafe(car ? car.name : "등록된 차량 없음")}</div>
        </div>
        ${store.cart.length === 0 ? `<div style="text-align:center; padding:18px; color:var(--mp-grey-500);">목록에 담긴 품번이 없습니다.</div>` : store.cart.map((c, i) => {
          const info = getCartEntryResolvedInfo(c);
          const called = Boolean(c.briefCalled);
          return `
            <div class="mpc-brief-item-card ${called ? 'called' : ''}" role="button" tabindex="0" data-action="togglePhoneBriefCalled" data-idx="${i}" aria-pressed="${called ? 'true' : 'false'}">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span class="mpc-brief-item-name">#${i + 1}. ${escapeHtmlSafe(info.name)}</span>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                  ${called ? `<span class="mpc-brief-called-badge">${mpcIcon("check", 12)}<span>연락 완료</span></span>` : ""}
                  <span class="mp-badge-blue" style="font-variant-numeric:tabular-nums;">수량 ${c.qty || 1}개</span>
                </div>
              </div>
              <div class="mpc-brief-item-pn mpc-code-num">
                ${escapeHtmlSafe(info.dispPn)}
              </div>
            </div>
          `;
        }).join("")}
      `;
      { const _el = document.getElementById("phoneBriefModal"); if (_el) _el.classList.add("open"); }
      if (typeof syncKeepScreenAwake === "function") syncKeepScreenAwake();
    }

    export function closePhoneBriefModal() {
      { const _el = document.getElementById("phoneBriefModal"); if (_el) _el.classList.remove("open"); }
      if (typeof syncKeepScreenAwake === "function") syncKeepScreenAwake();
    }


    // =========================================================================
