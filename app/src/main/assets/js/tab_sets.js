/* 파츠노트 v2.3.7 - 내 정비 세트 탭 */
import { updateAllViews } from "./view_sync.js";
import { clearPartKeywordInput, formatPrice, getLocalTodayIso, normalizePn, showToast } from "./core_store.js";
import { hasOpenedExternalWpcInSession } from "./drawer_settings.js";
import { mpcIcon, svgSpriteIcon } from "./icons.js";
import { getActiveCarObj } from "./maint_catalog.js";
import { openDeleteConfirmModal } from "./maint_detail.js";
import { requestCloseModalWithDirtyCheck } from "./maint_tab.js";
import { switchTab } from "./navigation.js";
import { store } from "./store.js";
import { addOrUpdateCounterCartItem } from "./tab_counter.js";
import { captureModalFormSnapshot, clearContainerInlineErrors, clearFieldInlineError, clearModalFormSnapshot, createUniqueId, escapeHtmlSafe, formatPartNoDisplay, formatTargetCarLabel, persistAllStateToStorage, setFieldInlineError, validateCostField, validatePartNoInput } from "./utils_common.js";

    const DEFAULT_MANUAL_PART_SOURCE = "사용자 직접입력";
    const UNKNOWN_PART_SOURCE = "출처 미확인";
    let _regPartSourceUserPicked = false;

    // 6. 내 정비 세트 탭 (서브뷰 전환, 클립보드 품번 등록, 세트 생성, 개선품 사전, 부수부품 체크리스트)
    let expandedMaintSetMap = {};

    export function toggleMaintSetAccordion(setId) {
      expandedMaintSetMap[setId] = !expandedMaintSetMap[setId];
      const el = document.getElementById("setAccCard_" + setId);
      if (el) el.classList.toggle("expanded", Boolean(expandedMaintSetMap[setId]));
    }

    // 현재 차량의 세트와, 그중 검색어에 맞아 화면에 보이는 세트
    function getVisibleMaintSets() {
      const car = getActiveCarObj();
      const rawKw = (document.getElementById("partKeyword") ? document.getElementById("partKeyword").value : "").trim();
      const kw = rawKw.toLowerCase();
      const carSets = store.myMaintSets.filter(s => store.currentPresetKey === "ALL" || !s.carId || s.carId === "ALL" || (car && s.carId === car.id));
      const filteredSets = carSets.filter(s => {
        if (!kw) return true;
        const matchTitle = (s.title || "").toLowerCase().includes(kw) || (s.memo || "").toLowerCase().includes(kw);
        const matchItems = (s.items || []).some(it =>
          (it.partNo || "").toLowerCase().includes(kw) ||
          (it.name || "").toLowerCase().includes(kw) ||
          (it.memo || "").toLowerCase().includes(kw)
        );
        return matchTitle || matchItems;
      });
      return { car, rawKw, kw, carSets, filteredSets };
    }

    function doesSavedItemMatchKeyword(setObj, item, kw) {
      if (!kw) return true;
      const q = String(kw).toLowerCase();
      return (
        ((setObj && setObj.title) || "").toLowerCase().includes(q) ||
        ((setObj && setObj.memo) || "").toLowerCase().includes(q) ||
        ((item && item.partNo) || "").toLowerCase().includes(q) ||
        ((item && item.name) || "").toLowerCase().includes(q) ||
        ((item && item.memo) || "").toLowerCase().includes(q)
      );
    }

    function areAllMaintSetsOpen(sets) {
      return sets.length > 0 && sets.every(s => Boolean(expandedMaintSetMap[s.id]));
    }

    // [모두 펼치기 / 모두 접기]: 버튼 글자와 같은 기준(화면에 보이는 세트)으로 펼치고 접습니다.
    // 검색 중에는 결과 세트가 모두 펼쳐져 보이므로 버튼을 표시하지 않습니다.
    export function toggleAllMaintSetsAccordion() {
      const { filteredSets } = getVisibleMaintSets();
      const allOpen = areAllMaintSetsOpen(filteredSets);
      filteredSets.forEach(s => { expandedMaintSetMap[s.id] = !allOpen; });
      renderMyMaintSetsView();
    }

    export function renderMyMaintSetsView() {
      const container = document.getElementById("myMaintSetsContainer");
      const headerBar = document.getElementById("maintSetsHeaderBar");
      if (!container) return;
      const { car, rawKw, kw, carSets, filteredSets } = getVisibleMaintSets();

      // 첫 세트가 있고 아무 것도 펼침 상태가 설정되지 않았다면 첫 세트만 기본 펼침
      if (carSets.length > 0 && Object.keys(expandedMaintSetMap).length === 0) {
        expandedMaintSetMap[carSets[0].id] = true;
      }

      if (headerBar) {
        const allOpen = areAllMaintSetsOpen(filteredSets);
        const countBadgeText = kw ? `${carSets.length}개 중 ${filteredSets.length}개` : `${filteredSets.length}개`;
        headerBar.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
            <span style="font-size:var(--text-body); font-weight:900; color:var(--mp-grey-900); white-space:nowrap;">내 정비 세트</span>
            <span class="bento-chip">${countBadgeText}</span>
          </div>
          <div class="set-sec-actions">
            <button type="button" class="btn-mp-light" style="min-height:34px; padding:6px 12px; font-size:var(--text-footnote); font-weight:800; border-radius:var(--radius-pill);" data-action="triggerImportMaintSetShareJson" aria-label="공유받은 정비 세트 파일 불러오기">불러오기</button>
            <button type="button" class="btn-mp-soft-blue" style="min-height:34px; padding:6px 12px; font-size:var(--text-footnote); font-weight:800; border-radius:var(--radius-pill);" data-action="openCreateMaintSetModal">+ 새 세트</button>
            ${!kw && filteredSets.length >= 2 ? `
            <button type="button" class="set-expand-all-btn${allOpen ? " is-open" : ""}" data-action="toggleAllMaintSetsAccordion" aria-expanded="${allOpen ? "true" : "false"}">
              <span>${allOpen ? "모두 접기" : "모두 펼치기"}</span>
              <span class="set-expand-all-chev">${svgSpriteIcon("chev-down", 14)}</span>
            </button>` : ""}
          </div>
        `;
      }

      if (filteredSets.length === 0) {
        if (carSets.length > 0 && kw) {
          container.innerHTML = `
            <div class="mp-part-card empty-state-box" style="text-align:center; padding:28px 16px;">
              <div style="display:flex; justify-content:center; margin-bottom:12px;">
                <span class="mpc-empty-car-hero" aria-hidden="true">
                  ${svgSpriteIcon("briefcase", 26)}
                </span>
              </div>
              <div style="font-size:var(--text-body); font-weight:800; color:var(--mp-grey-900); word-break:break-word; overflow-wrap:anywhere;">'${escapeHtmlSafe(rawKw)}' 검색 결과가 없어요</div>
              <p style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin:6px 0 14px; line-height:1.55; word-break:keep-all;">
                저장된 내 정비 세트 ${carSets.length}개 중 입력한 검색어와 일치하는 항목이 없어요.
              </p>
              <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                <button type="button" class="btn-mp-blue" style="padding:10px 16px; font-size:var(--text-footnote); font-weight:800;" data-action="clearPartKeywordInput">
                  검색어 지우기
                </button>
              </div>
            </div>
          `;
          return;
        }
        container.innerHTML = `
          <div class="mp-part-card empty-state-box" style="text-align:center; padding:28px 16px;">
            <div style="display:flex; justify-content:center; margin-bottom:12px;">
              <span class="mpc-empty-car-hero" aria-hidden="true">
                ${svgSpriteIcon("briefcase", 26)}
                <span class="mpc-empty-car-plus">+</span>
              </span>
            </div>
            <div style="font-size:var(--text-body); font-weight:800; color:var(--mp-grey-900);">저장된 내 정비 세트가 없습니다</div>
            <p style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin:6px 0 14px; line-height:1.55; word-break:keep-all;">
              <strong style="white-space:nowrap;">[+ 새 세트]</strong>로 정비 세트를 만들거나,<br/>
              <strong style="white-space:nowrap;">[클립보드 인식 · 품번 등록]</strong>으로 품번을 저장해 두세요.<br/>
              다른 분이 공유한 세트 파일(JSON)도 불러올 수 있어요.
            </p>
            <div style="display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
              <button type="button" class="btn-mp-light" style="padding:10px 14px; font-size:var(--text-footnote); font-weight:800;" data-action="openCreateMaintSetModal">
                + 새 세트 만들기
              </button>
              <button type="button" class="btn-mp-blue" style="padding:10px 16px; font-size:var(--text-footnote); display:inline-flex; align-items:center; gap:5px;" data-action="openPartCaptureOcrModal">
                ${mpcIcon("clipboard", 14)}
                <span>품번 등록하기</span>
              </button>
              <button type="button" class="btn-mp-light" style="padding:10px 14px; font-size:var(--text-footnote); font-weight:800;" data-action="triggerImportMaintSetShareJson">
                공유 세트 불러오기
              </button>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = filteredSets.map(setObj => {
        const items = Array.isArray(setObj.items) ? setObj.items : [];
        const isExpanded = Boolean(expandedMaintSetMap[setObj.id] || kw);
        const totalEst = items.reduce((acc, it) => acc + ((Number(it.price) || 0) * (Number(it.qty) || 1)), 0);

        const itemsHtml = items.length === 0
          ? `<div style="font-size:var(--text-footnote); color:var(--mp-grey-500); padding:14px 8px; text-align:center;">이 세트에 등록된 품번이 없습니다. 아래 [+ 품번 추가]로 등록해 주세요.</div>`
          : items.map((it, idx) => {
              const norm = normalizePn(it.partNo);
              return `
                <div class="maint-set-item-row">
                  <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div style="min-width:0; flex:1; cursor:pointer;" data-action="openDetailModal" data-part-id="${escapeHtmlSafe(it.partId || norm)}">
                      <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                        <span class="mpc-code-num" style="font-size:var(--text-body); font-weight:900; color:var(--mp-blue-dark); letter-spacing:0.03em;">${escapeHtmlSafe(formatPartNoDisplay(it.partNo))}</span>
                        <span class="mp-badge-grey">×${it.qty || 1}개</span>
                        ${it.origPartNo ? `<span class="mp-badge-green">구형 ${escapeHtmlSafe(formatPartNoDisplay(it.origPartNo))}</span>` : ""}
                      </div>
                      <div style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-900); margin-top:3px;">${escapeHtmlSafe(it.name || "순정부품")}</div>
                      <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:2px;">
                        ${escapeHtmlSafe(it.targetCar || (car ? car.name : '내 차량'))}${it.price > 0 ? ` · 단가 ${formatPrice(it.price)}` : ""}
                      </div>
                      ${it.memo ? `<div style="font-size:var(--text-footnote); color:var(--mp-blue-dark); margin-top:3px; display:flex; align-items:flex-start; gap:4px;">${mpcIcon("note", 12, "color:currentColor; margin-top:1px;")}<span>${escapeHtmlSafe(it.memo)}</span></div>` : ""}
                    </div>
                    <div style="display:flex; flex-direction:column; gap:12px; flex-shrink:0;">
                      <button type="button" class="btn-mp-soft-blue" style="min-height:36px; padding:6px 10px; font-size:var(--text-footnote); white-space:nowrap;" data-action="addSingleSetItemToCounter" data-set-id="${escapeHtmlSafe(setObj.id)}" data-idx="${idx}">+ 담기</button>
                      <button type="button" class="btn-mp-light" style="min-height:36px; padding:6px 10px; font-size:var(--text-footnote); color:var(--mp-red);" data-action="requestDeleteSetItem" data-set-id="${escapeHtmlSafe(setObj.id)}" data-idx="${idx}">삭제</button>
                    </div>
                  </div>
                </div>
              `;
            }).join("");

        return `
          <div class="set-acc-card ${isExpanded ? 'expanded' : ''}" id="setAccCard_${escapeHtmlSafe(setObj.id)}">
            <div class="set-acc-head" data-action="toggleMaintSetAccordion" data-set-id="${escapeHtmlSafe(setObj.id)}">
              <div style="min-width:0; flex:1;">
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span style="font-size:var(--text-body); font-weight:900; color:var(--mp-grey-900);">${escapeHtmlSafe(setObj.title)}</span>
                  <span class="bento-chip">${items.length}종</span>
                </div>
                <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                  ${totalEst > 0 ? `예상 ${formatPrice(totalEst)}` : (items.length > 0 ? escapeHtmlSafe(items.slice(0, 2).map(x => x.name || x.partNo).join(" · ")) : "등록된 품번 없음")}${setObj.memo ? ` · ${escapeHtmlSafe(setObj.memo)}` : ""}
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <button type="button" class="btn-mp-blue" style="padding:6px 10px; font-size:var(--text-footnote); white-space:nowrap; display:inline-flex; align-items:center; gap:4px;" data-action="addWholeMaintSetToCounter" data-set-id="${escapeHtmlSafe(setObj.id)}">${mpcIcon("cart", 13)}<span>담기</span></button>
                <span class="set-acc-chev">${svgSpriteIcon("chev-down", 15)}</span>
              </div>
            </div>

            <div class="set-acc-collapse">
              <div class="set-acc-inner">
                <div class="set-acc-body">
                  ${itemsHtml}
                  <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:11px;">
                    <button type="button" class="btn-mp-light" style="flex:1 1 170px; padding:9px; min-height:40px; font-size:var(--text-footnote); font-weight:600;" data-action="openPartCaptureOcrModal" data-set-id="${escapeHtmlSafe(setObj.id)}">
                      + 이 세트에 품번 추가
                    </button>
                    <button type="button" class="btn-mp-light" style="padding:9px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600;" data-action="exportMaintSetShareJson" data-set-id="${escapeHtmlSafe(setObj.id)}" aria-label="'${escapeHtmlSafe(setObj.title)}' 세트를 JSON 파일로 공유">
                      공유
                    </button>
                    <button type="button" class="btn-mp-light" style="padding:9px 12px; min-height:40px; font-size:var(--text-footnote); font-weight:600; color:var(--mp-red);" data-action="deleteMaintSetGroup" data-set-id="${escapeHtmlSafe(setObj.id)}">
                      세트 삭제
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join("");
    }

    export function openCreateMaintSetModal() {
      const car = getActiveCarObj();
      const inp = document.getElementById("newSetTitleInput");
      if (inp && !inp.value.trim()) {
        inp.value = `${car ? car.name.split(" ")[1] || car.name : "내 차"} 정비 세트`;
      }
      { const _el = document.getElementById("createMaintSetModal"); if (_el) _el.classList.add("open"); }
    }

    export function closeCreateMaintSetModal() {
      { const _el = document.getElementById("createMaintSetModal"); if (_el) _el.classList.remove("open"); }
    }

    export function confirmCreateMaintSet() {
      const titleEl = document.getElementById("newSetTitleInput");
      const catEl = document.getElementById("newSetCategorySelect");
      const memoEl = document.getElementById("newSetMemoInput");
      const title = (titleEl && titleEl.value ? titleEl.value : "").trim();
      const cat = (catEl && catEl.value ? catEl.value : "").trim() || "내 정비 세트";
      const memo = (memoEl && memoEl.value ? memoEl.value : "").trim();
      if (!title) {
        showToast("세트 이름을 입력해 주세요");
        return;
      }
      const car = getActiveCarObj();
      const newSet = {
        id: createUniqueId("set"),
        carId: car ? car.id : "ALL",
        title,
        category: cat,
        memo,
        items: []
      };
      store.myMaintSets.unshift(newSet);
      store.selectedSetFilterId = "ALL";
      if (titleEl) titleEl.value = "";
      if (catEl) catEl.value = "";
      if (memoEl) memoEl.value = "";
      persistAllStateToStorage();
      closeCreateMaintSetModal();
      renderMyMaintSetsView();
      showToast(`'${title}' 세트가 생성되었어요`);
    }

    let pendingDeleteSetId = null;

    export function deleteMaintSetGroup(setId) {
      const target = store.myMaintSets.find(s => s.id === setId);
      if (!target) return;
      pendingDeleteSetId = setId;
      const itemCnt = Array.isArray(target.items) ? target.items.length : 0;
      const descEl = document.getElementById("confirmDeleteSetDesc");
      if (descEl) {
        descEl.innerHTML = `<strong style="color:var(--mp-grey-900);">'${escapeHtmlSafe(target.title)}'</strong> 세트(등록 부품 ${itemCnt}종)를 정말 삭제하시겠습니까?<br/>삭제 후에는 복구할 수 없습니다.`;
      }
      const modal = document.getElementById("confirmDeleteSetModal");
      if (modal) modal.classList.add("open");
    }

    export function closeConfirmDeleteSetModal() {
      pendingDeleteSetId = null;
      const modal = document.getElementById("confirmDeleteSetModal");
      if (modal) modal.classList.remove("open");
    }

    export function confirmExecuteDeleteMaintSet() {
      if (!pendingDeleteSetId) {
        closeConfirmDeleteSetModal();
        return;
      }
      const targetId = pendingDeleteSetId;
      store.myMaintSets = store.myMaintSets.filter(s => s.id !== targetId);
      if (store.selectedSetFilterId === targetId) {
        store.selectedSetFilterId = "ALL";
      }
      closeConfirmDeleteSetModal();
      persistAllStateToStorage();
      renderMyMaintSetsView();
      showToast("정비 세트를 삭제했어요");
    }

    export function requestDeleteSetItem(setId, itemIdx) {
      const s = store.myMaintSets.find(x => x.id === setId);
      if (!s || !Array.isArray(s.items) || !Number.isInteger(itemIdx) || itemIdx < 0 || itemIdx >= s.items.length) return;
      const item = s.items[itemIdx];
      const dispPn = formatPartNoDisplay(item && item.partNo ? item.partNo : "");
      const itemName = (item && item.name) ? item.name : (dispPn || "선택 품번");
      const body = `<strong>${escapeHtmlSafe(itemName)}${dispPn && itemName !== dispPn ? ` (${escapeHtmlSafe(dispPn)})` : ""}</strong> 품번을 <strong>'${escapeHtmlSafe(s.title)}'</strong> 세트에서 삭제할까요?<br/>삭제 후에는 되돌릴 수 없어요.`;
      if (typeof openDeleteConfirmModal === "function") {
        openDeleteConfirmModal("세트에서 품번을 삭제할까요?", body, { type: "SET_ITEM", setId, itemIdx });
      } else {
        deleteItemFromMaintSet(setId, itemIdx);
      }
    }

    export function deleteItemFromMaintSet(setId, itemIdx) {
      const s = store.myMaintSets.find(x => x.id === setId);
      if (!s || !Array.isArray(s.items) || !Number.isInteger(itemIdx) || itemIdx < 0 || itemIdx >= s.items.length) return;
      s.items.splice(itemIdx, 1);
      persistAllStateToStorage();
      renderMyMaintSetsView();
      showToast("세트에서 해당 품번을 삭제했어요");
    }

    export function addSingleSetItemToCounter(setId, itemIdx) {
      const s = store.myMaintSets.find(x => x.id === setId);
      if (!s || !Array.isArray(s.items) || !Number.isInteger(itemIdx) || !s.items[itemIdx]) return;
      const it = s.items[itemIdx];
      const car = getActiveCarObj();
      addOrUpdateCounterCartItem({
        partNo: it.partNo,
        origPartNo: it.origPartNo || "",
        name: it.name,
        qty: it.qty || 1,
        price: it.price || 0,
        memo: it.memo || `${s.title}`,
        source: it.source || UNKNOWN_PART_SOURCE,
        targetCar: it.targetCar || formatTargetCarLabel(car)
      });
      updateAllViews();
      showToast(`'${it.name}' 품목을 대리점 제시 목록에 담았어요`);
    }

    export function addWholeMaintSetToCounter(setId) {
      const s = store.myMaintSets.find(x => x.id === setId);
      if (!s || !Array.isArray(s.items) || s.items.length === 0) {
        showToast("세트에 담긴 품번이 없어요. 먼저 품번을 추가해 주세요.");
        return;
      }
      const car = getActiveCarObj();
      const defaultCarLabel = formatTargetCarLabel(car);
      s.items.forEach(it => {
        if (!it) return;
        addOrUpdateCounterCartItem({
          partNo: it.partNo,
          origPartNo: it.origPartNo || "",
          name: it.name,
          qty: it.qty || 1,
          price: it.price || 0,
          memo: it.memo || `${s.title}`,
          source: it.source || UNKNOWN_PART_SOURCE,
          targetCar: it.targetCar || defaultCarLabel
        });
      });
      updateAllViews();
      switchTab("counter");
      showToast(`'${s.title}' (${s.items.length}종)을 대리점 제시 목록에 담았어요`);
    }

    // 7. 차량별 기본 정비 세트 보장 및 드롭다운(#regTargetSetSelect) ↔ 세트 탭(#categoryRow) 100% 연동
    export const DEFAULT_SET_GROUPS_TEMPLATE = [
      { title: "엔진오일 세트", category: "엔진오일 세트", memo: "오일필터 · 에어크리너 · 드레인와셔 등" },
      { title: "하체 정비 세트", category: "하체 정비 세트", memo: "로어암 · 활대링크 · 부싱 · 쇼바 등" },
      { title: "브레이크 세트", category: "브레이크 정비 세트", memo: "전·후륜 브레이크 패드 · 디스크 로터 등" },
      { title: "냉각·벨트 세트", category: "냉각·벨트 세트", memo: "워터펌프 · 겉벨트 · 텐셔너 · 썸머스타트 등" }
    ];

    export function ensureDefaultSetsForCurrentCar() {
      const car = getActiveCarObj();
      if (!car) return;
      const carSets = store.myMaintSets.filter(s => !s.carId || s.carId === "ALL" || s.carId === car.id);
      if (carSets.length === 0) {
        DEFAULT_SET_GROUPS_TEMPLATE.forEach((tpl, idx) => {
          store.myMaintSets.push({
            id: createUniqueId(`set-${car.id}-${idx}`),
            carId: car.id,
            title: tpl.title,
            category: tpl.category,
            memo: tpl.memo,
            items: []
          });
        });
        persistAllStateToStorage();
      }
    }

    export const REG_PART_SOURCE_OPTIONS = [
      "사용자 직접입력",
      "클립보드 품번 인식",
      "공식 WPC 직접 조회",
      "부품 포장지 홀로그램 라벨",
      "모비스 대리점 거래명세서",
      "WPC 조회 (재확인 필요)"
    ];

    export function toggleRegTargetSetAccordion(forceState) {
      const acc = document.getElementById("regTargetSetAccordion");
      if (!acc) return;
      if (typeof forceState === "boolean") acc.classList.toggle("open", forceState);
      else acc.classList.toggle("open");
    }

    export function selectRegTargetSetOption(setId) {
      const inp = document.getElementById("regTargetSetSelect");
      if (inp) inp.value = setId;
      populateTargetSetSelectDropdown(setId);
      toggleRegTargetSetAccordion(false);
    }

    export function toggleRegPartSourceAccordion(forceState) {
      const acc = document.getElementById("regPartSourceAccordion");
      if (!acc) return;
      if (typeof forceState === "boolean") acc.classList.toggle("open", forceState);
      else acc.classList.toggle("open");
    }

    export function selectRegPartSourceOption(val) {
      _regPartSourceUserPicked = true;
      const inp = document.getElementById("regPartSourceSelect");
      if (inp) inp.value = val;
      renderRegPartSourceAccordion();
      toggleRegPartSourceAccordion(false);
    }

    export function renderRegPartSourceAccordion() {
      const inp = document.getElementById("regPartSourceSelect");
      const titleEl = document.getElementById("regPartSourceAccTitle");
      const listEl = document.getElementById("regPartSourceAccList");
      const curVal = (inp && inp.value) || REG_PART_SOURCE_OPTIONS[0];
      if (inp) inp.value = curVal;
      if (titleEl) titleEl.textContent = curVal;
      if (!listEl) return;
      listEl.innerHTML = REG_PART_SOURCE_OPTIONS.map(opt => {
        const isSel = opt === curVal;
        return `
          <button type="button" class="mpc-acc-select-opt ${isSel ? "selected" : ""}" data-action="selectRegPartSourceOption" data-opt="${escapeHtmlSafe(opt)}">
            <span style="font-size:var(--text-footnote); font-weight:800;">${escapeHtmlSafe(opt)}</span>
            <span class="mpc-acc-opt-check" aria-hidden="true">${isSel ? svgSpriteIcon("check", 11, 3.2) : ""}</span>
          </button>
        `;
      }).join("");
    }

    export function populateTargetSetSelectDropdown(preferredSetId) {
      const inp = document.getElementById("regTargetSetSelect");
      const titleEl = document.getElementById("regTargetSetAccTitle");
      const subEl = document.getElementById("regTargetSetAccSub");
      const listEl = document.getElementById("regTargetSetAccList");
      if (!inp) return;
      ensureDefaultSetsForCurrentCar();
      const car = getActiveCarObj();
      const carLabel = car ? car.name : "공통";
      const carSets = store.myMaintSets.filter(s => store.currentPresetKey === "ALL" || !s.carId || s.carId === "ALL" || (car && s.carId === car.id));
      const targetId = preferredSetId || (inp.value && carSets.some(s => s.id === inp.value) ? inp.value : (store.selectedSetFilterId !== "ALL" && carSets.some(s => s.id === store.selectedSetFilterId) ? store.selectedSetFilterId : ((carSets[0] && carSets[0].id) || "")));

      inp.value = targetId;
      const activeSet = carSets.find(s => s.id === targetId) || carSets[0];
      if (titleEl) {
        if (activeSet) {
          const cnt = Array.isArray(activeSet.items) ? activeSet.items.length : 0;
          titleEl.textContent = `${activeSet.title} (${cnt}종)`;
        } else {
          titleEl.textContent = "등록된 정비 세트 없음";
        }
      }
      if (subEl) {
        subEl.textContent = activeSet ? `${carLabel}${activeSet.memo ? " · " + activeSet.memo : ""}` : "+ 새 세트 바로 추가로 세트를 만들어 주세요";
      }

      if (listEl) {
        listEl.innerHTML = carSets.map(s => {
          const cnt = Array.isArray(s.items) ? s.items.length : 0;
          const isSel = s.id === targetId;
          return `
            <button type="button" class="mpc-acc-select-opt ${isSel ? "selected" : ""}" data-action="selectRegTargetSetOption" data-set-id="${escapeHtmlSafe(s.id)}">
              <div style="min-width:0; flex:1;">
                <div style="font-size:var(--text-footnote); font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtmlSafe(s.title)} <span style="font-size:var(--text-footnote); opacity:0.78;">(${cnt}종)</span></div>
                <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtmlSafe(carLabel)}</div>
              </div>
              <span class="mpc-acc-opt-check" aria-hidden="true">${isSel ? svgSpriteIcon("check", 11, 3.2) : ""}</span>
            </button>
          `;
        }).join("");
      }

      renderRegPartSourceAccordion();
      toggleRegTargetSetAccordion(false);
      toggleRegPartSourceAccordion(false);
    }

    export function toggleInlineQuickSetCreator() {
      const box = document.getElementById("inlineQuickSetCreatorBox");
      if (!box) return;
      box.style.display = (box.style.display === "none") ? "block" : "none";
      if (box.style.display === "block") {
        { const _el = document.getElementById("inlineNewSetNameInput"); if (_el) _el.focus(); }
      }
    }

    export function createInlineSetFromPartModal() {
      const inp = document.getElementById("inlineNewSetNameInput");
      const name = (inp && inp.value ? inp.value : "").trim();
      if (!name) {
        showToast("새 세트 이름을 입력해 주세요");
        return;
      }
      const car = getActiveCarObj();
      const newSet = {
        id: createUniqueId("set"),
        carId: car ? car.id : "ALL",
        title: name,
        category: name,
        memo: "사용자 추가 정비 세트",
        items: []
      };
      store.myMaintSets.unshift(newSet);
      if (inp) inp.value = "";
      const box = document.getElementById("inlineQuickSetCreatorBox");
      if (box) box.style.display = "none";
      persistAllStateToStorage();
      populateTargetSetSelectDropdown(newSet.id);
      renderMyMaintSetsView();
      showToast(`'${name}' 세트가 추가되고 선택되었어요`);
    }

    export function openPartCaptureOcrModal(preferredSetId, sourceHint) {
      _regPartSourceUserPicked = false;
      const initialSource = (sourceHint === "wpc" && typeof hasOpenedExternalWpcInSession === "function" && hasOpenedExternalWpcInSession())
        ? "공식 WPC 직접 조회"
        : DEFAULT_MANUAL_PART_SOURCE;
      const srcSel = document.getElementById("regPartSourceSelect");
      if (srcSel) srcSel.value = initialSource;
      const verifyChk = document.getElementById("regUserVerifiedCheckbox");
      if (verifyChk) verifyChk.checked = false;
      const inlineBox = document.getElementById("inlineQuickSetCreatorBox");
      if (inlineBox) inlineBox.style.display = "none";
      const supBox = document.getElementById("regPartSupersessionCheckBox");
      if (supBox) supBox.innerHTML = "";
      populateTargetSetSelectDropdown(preferredSetId);

      const modal = document.getElementById("partCaptureOcrModal");
      if (modal) {
        clearContainerInlineErrors(modal);
        const sb = typeof modal.querySelector === "function" ? modal.querySelector(".sheet-scroll-body") : null;
        if (sb) sb.scrollTop = 0;
        modal.classList.add("open");
        captureModalFormSnapshot("partCaptureOcrModal");
        if (sb && typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => { sb.scrollTop = 0; });
        }
      }
      // 설정에서 '클립보드 복사 품번 자동 인식'이 켜져 있으면 모달 오픈 시 자동 스캔
      if (store.appSettings.autoClipboard !== false) {
        setTimeout(() => {
          readClipboardForPartRegistration(true);
        }, 120);
      }
    }

    // Android 12+ 클립보드 토스트 UX 보호: 포커스 복귀 시 자동 폴링/읽기 제거 (사용자가 모달 열기/읽기 버튼을 누를 때만 단발성 호출)

    export function closePartCaptureOcrModal(skipDirtyCheck = false) {
      const doClose = () => {
        const _el = document.getElementById("partCaptureOcrModal");
        if (_el) _el.classList.remove("open");
      };
      if (skipDirtyCheck) {
        clearModalFormSnapshot("partCaptureOcrModal");
        doClose();
        return;
      }
      requestCloseModalWithDirtyCheck("partCaptureOcrModal", doClose);
    }

    let _pendingClipboardAsyncSilent = true;

    export function decodeUtf8Base64Safe(b64) {
      if (!b64) return "";
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder("utf-8").decode(bytes);
      } catch (e) {
        return "";
      }
    }

    export function onNativeClipboardText(b64Text) {
      const decoded = decodeUtf8Base64Safe(b64Text);
      if (decoded && decoded.trim()) {
        applyClipboardTextToPartRegistration(decoded, _pendingClipboardAsyncSilent);
      } else if (!_pendingClipboardAsyncSilent) {
        showToast("클립보드에 복사된 텍스트가 없거나 권한 확인이 필요합니다. 입력창에 길게 눌러 붙여넣기 해주세요.");
      }
    }

    export async function readClipboardForPartRegistration(isSilentAuto = false) {
      // 비동기 네이티브 클립보드 콜백(requestClipboardTextAsync) 단일 사용 (메인 스레드 블로킹 원천 제거)
      if (window.AndroidBridge && typeof window.AndroidBridge.requestClipboardTextAsync === "function") {
        _pendingClipboardAsyncSilent = Boolean(isSilentAuto);
        try {
          window.AndroidBridge.requestClipboardTextAsync();
          return;
        } catch (e) {}
      }
      let text = "";
      if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
        try {
          text = await navigator.clipboard.readText();
        } catch (e) {}
      }
      if (!text || !text.trim()) {
        if (!isSilentAuto) {
          showToast("클립보드에 복사된 텍스트가 없거나 권한 확인이 필요합니다. 입력창에 길게 눌러 붙여넣기 해주세요.");
        }
        return;
      }
      applyClipboardTextToPartRegistration(text, isSilentAuto);
    }

    export function applyClipboardTextToPartRegistration(text, isSilentAuto = false) {
      const pasteEl = document.getElementById("ocrPasteTextInput");
      if (pasteEl) pasteEl.value = text;
      extractCandidatePartNumbersFromText(text, isSilentAuto);
    }

    export function extractCandidatePartNumbersFromText(rawText, isSilentAuto = false) {
      const box = document.getElementById("ocrExtractedCandidatesBox");
      if (!box) return;
      const str = String(rawText || "").toUpperCase();
      if (!str.trim()) {
        box.style.display = "none";
        box.innerHTML = "";
        return;
      }

      const candidates = [];
      const hyphenRegex = /([0-9A-Z]{5})\s*-\s*([0-9A-Z]{5,6})/g;
      let m;
      while ((m = hyphenRegex.exec(str)) !== null) {
        const clean = m[1] + m[2];
        if (!candidates.includes(clean)) candidates.push(clean);
      }

      const plainRegex = /\b([0-9]{5}[0-9A-Z]{5,6})\b/g;
      while ((m = plainRegex.exec(str)) !== null) {
        const clean = m[1];
        if (!candidates.includes(clean)) candidates.push(clean);
      }

      if (candidates.length === 0) {
        box.style.display = "block";
        box.innerHTML = `<div style="font-size:var(--text-footnote); color:var(--mp-grey-600);">추출된 10~11자리 모비스 품번이 없습니다. 아래 입력란에 직접 품번을 입력해 주세요.</div>`;
        if (isSilentAuto) captureModalFormSnapshot("partCaptureOcrModal");
        return;
      }

      const firstPn = formatPartNoDisplay(candidates[0]);
      const pnInput = document.getElementById("regPartNoInput");
      if (pnInput && (!pnInput.value.trim() || !isSilentAuto)) {
        pnInput.value = firstPn;
        onRegPartNoLiveCheck(firstPn);
      }
      if (candidates.length >= 2) {
        const origInput = document.getElementById("regOrigPartNoInput");
        if (origInput && !origInput.value.trim()) {
          origInput.value = formatPartNoDisplay(candidates[1]);
        }
      }
      if (!_regPartSourceUserPicked) {
        const srcInp = document.getElementById("regPartSourceSelect");
        if (srcInp) {
          srcInp.value = "클립보드 품번 인식";
          renderRegPartSourceAccordion();
        }
      }
      if (isSilentAuto) captureModalFormSnapshot("partCaptureOcrModal");

      box.style.display = "block";
      box.innerHTML = `
        <div style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-blue-dark); margin-bottom:5px; display:flex; align-items:center; gap:5px;">
          ${mpcIcon("check", 13)}
          <span>클립보드 텍스트에서 품번 ${candidates.length}건 인식됨 (터치 시 자동 입력):</span>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${candidates.map(c => {
            const disp = formatPartNoDisplay(c);
            return `<button type="button" class="mp-pill-action" style="font-family:monospace; font-size:var(--text-footnote); padding:5px 10px;" data-action="selectClipboardCandidatePn" data-pn="${escapeHtmlSafe(disp)}">${escapeHtmlSafe(disp)}</button>`;
          }).join("")}
        </div>
      `;
      if (!isSilentAuto) {
        showToast(`클립보드에서 품번 [${firstPn}]을 인식했어요`);
      }
    }

    export function selectClipboardCandidatePn(formattedPn) {
      const inp = document.getElementById("regPartNoInput");
      if (inp) {
        inp.value = formattedPn;
        onRegPartNoLiveCheck(formattedPn);
      }
      showToast(`품번 ${formattedPn} 선택됨`);
    }

    export function onRegPartNoLiveCheck(val) {
      const box = document.getElementById("regPartSupersessionCheckBox");
      if (!box) return;
      const norm = normalizePn(val);
      if (norm.length < 8) {
        box.innerHTML = "";
        return;
      }
      const rel = store.IMPROVED_RELATIONS_DB[norm];
      if (rel && normalizePn(rel.newPartNo) !== norm) {
        box.innerHTML = `
          <div class="mpc-alert-box mpc-alert-ok" style="border-radius:12px; padding:10px 12px; font-size:var(--text-footnote);">
            <div style="font-weight:800; display:flex; align-items:center; gap:5px;">${mpcIcon("check", 14)}<span>내 개선품 사전에 등록된 구형 품번입니다!</span></div>
            <div style="margin-top:3px;">개선품 품번: <strong style="font-family:monospace;">${escapeHtmlSafe(formatPartNoDisplay(rel.newPartNo))}</strong> (${escapeHtmlSafe(rel.partName || "개선품")})</div>
            <button type="button" class="btn-mp-green-lg" style="margin-top:6px; padding:6px 10px; font-size:var(--text-footnote); width:auto;" data-action="applySupersessionInRegModal" data-old-pn="${escapeHtmlSafe(formatPartNoDisplay(norm))}" data-new-pn="${escapeHtmlSafe(formatPartNoDisplay(rel.newPartNo))}" data-part-name="${escapeHtmlSafe(rel.partName || "")}">
              개선품 품번으로 자동 전환하기
            </button>
          </div>
        `;
      } else {
        box.innerHTML = "";
      }
    }

    export function applySupersessionInRegModal(oldDisp, newDisp, nameStr) {
      document.getElementById("regOrigPartNoInput").value = oldDisp;
      document.getElementById("regPartNoInput").value = newDisp;
      if (nameStr && !document.getElementById("regPartNameInput").value.trim()) {
        document.getElementById("regPartNameInput").value = nameStr;
      }
      onRegPartNoLiveCheck(newDisp);
      showToast(`개선품 품번(${newDisp})으로 전환되었어요`);
    }

    export function registerSupersessionRelation(oldRaw, newRaw, partName, noteText) {
      const oldClean = normalizePn(oldRaw);
      const newClean = normalizePn(newRaw);
      if (oldClean.length >= 8 && newClean.length >= 8 && oldClean !== newClean) {
        store.IMPROVED_RELATIONS_DB[oldClean] = {
          oldPartNo: oldClean,
          newPartNo: newClean,
          partName: partName || "개선품",
          note: noteText || "사용자 등록 구형↔개선품 관계",
          updatedAt: getLocalTodayIso()
        };
      }
    }

    export function saveVerifiedPartToSet(alsoAddToCounter) {
      const setId = (document.getElementById("regTargetSetSelect") ? document.getElementById("regTargetSetSelect").value : "");
      const rawPn = (document.getElementById("regPartNoInput") ? document.getElementById("regPartNoInput").value : "").trim();
      const rawOrigPn = (document.getElementById("regOrigPartNoInput") ? document.getElementById("regOrigPartNoInput").value : "").trim();
      const qty = Math.min(99, Math.max(1, parseInt((document.getElementById("regPartQtyInput") ? document.getElementById("regPartQtyInput").value : "") || "1", 10) || 1));
      const name = (document.getElementById("regPartNameInput") ? document.getElementById("regPartNameInput").value : "").trim() || "사용자 등록 부품";
      const sourceVal = (document.getElementById("regPartSourceSelect") ? document.getElementById("regPartSourceSelect").value : "") || DEFAULT_MANUAL_PART_SOURCE;
      const priceInp = document.getElementById("regPartPriceInput");
      const priceCheck = validateCostField(priceInp ? priceInp.value : "", { allowEmpty: true });
      if (!priceCheck.ok) {
        setFieldInlineError(priceInp || "regPartPriceInput", priceCheck.message);
        return false;
      }
      clearFieldInlineError(priceInp || "regPartPriceInput");
      const price = priceCheck.value;
      const memo = (document.getElementById("regPartMemoInput") ? document.getElementById("regPartMemoInput").value : "").trim();
      const userVerifiedEl = document.getElementById("regUserVerifiedCheckbox"); const userVerified = Boolean(userVerifiedEl && userVerifiedEl.checked);
      const activeCar = getActiveCarObj();
      const targetCarText = formatTargetCarLabel(activeCar);

      const pnInp = document.getElementById("regPartNoInput");
      const origInp = document.getElementById("regOrigPartNoInput");
      const pnCheck = validatePartNoInput(rawPn, { allowEmpty: false });
      const origCheck = validatePartNoInput(rawOrigPn, { allowEmpty: true });
      if (!pnCheck.ok) {
        setFieldInlineError(pnInp || "regPartNoInput", pnCheck.message);
        if (pnInp && typeof pnInp.focus === "function") pnInp.focus();
        return false;
      }
      clearFieldInlineError(pnInp || "regPartNoInput");
      if (!origCheck.ok) {
        setFieldInlineError(origInp || "regOrigPartNoInput", origCheck.message);
        if (origInp && typeof origInp.focus === "function") origInp.focus();
        return false;
      }
      clearFieldInlineError(origInp || "regOrigPartNoInput");
      const cleanPn = pnCheck.clean;
      const cleanOrig = origCheck.clean;

      if (cleanOrig && cleanOrig !== cleanPn) {
        registerSupersessionRelation(cleanOrig, cleanPn, name, memo);
      }

      let targetSet = store.myMaintSets.find(s => s.id === setId) || store.myMaintSets[0];
      if (!targetSet) {
        const car = getActiveCarObj();
        targetSet = {
          id: createUniqueId("set"),
          carId: car ? car.id : "ALL",
          title: `${car ? car.name : "내 차량"} 정비 세트`,
          category: "엔진오일 세트",
          memo: "",
          items: []
        };
        store.myMaintSets.unshift(targetSet);
      }
      if (!Array.isArray(targetSet.items)) targetSet.items = [];

      const partId = "part-" + cleanPn;
      const newItem = {
        partId,
        partNo: formatPartNoDisplay(cleanPn),
        origPartNo: cleanOrig ? formatPartNoDisplay(cleanOrig) : "",
        name,
        qty,
        price,
        memo,
        source: sourceVal,
        targetCar: targetCarText,
        userVerified
      };

      const existingIdx = targetSet.items.findIndex(i => normalizePn(i.partNo) === cleanPn);
      if (existingIdx >= 0) {
        targetSet.items[existingIdx] = newItem;
      } else {
        targetSet.items.push(newItem);
      }

      upsertPartDataCatalogRecord(newItem);

      if (alsoAddToCounter) {
        addOrUpdateCounterCartItem(newItem);
      }

      const pasteEl = document.getElementById("ocrPasteTextInput");
      const pnEl = document.getElementById("regPartNoInput");
      const origEl = document.getElementById("regOrigPartNoInput");
      const nameEl = document.getElementById("regPartNameInput");
      const priceEl = document.getElementById("regPartPriceInput");
      const memoEl = document.getElementById("regPartMemoInput");
      if (pasteEl) pasteEl.value = "";
      if (pnEl) pnEl.value = "";
      if (origEl) origEl.value = "";
      if (nameEl) nameEl.value = "";
      if (priceEl) priceEl.value = "";
      if (memoEl) memoEl.value = "";
      const candBox = document.getElementById("ocrExtractedCandidatesBox");
      if (candBox) candBox.style.display = "none";

      const curKwEl = document.getElementById("partKeyword");
      const curKw = (curKwEl && curKwEl.value ? curKwEl.value : "").trim();
      let clearedKeywordOnSave = false;
      if (!alsoAddToCounter && curKw && !doesSavedItemMatchKeyword(targetSet, newItem, curKw)) {
        clearPartKeywordInput({ skipRender: true });
        expandedMaintSetMap[targetSet.id] = true;
        clearedKeywordOnSave = true;
      }

      persistAllStateToStorage();
      closePartCaptureOcrModal(true);
      updateAllViews();
      if (alsoAddToCounter) {
        switchTab("counter");
        showToast(`'${name}' 세트 저장 및 대리점 제시 목록에 담았어요`);
      } else if (clearedKeywordOnSave) {
        showToast(`'${name}' 품번이 저장되어 검색어를 지우고 전체 목록을 보여드려요`);
      } else {
        showToast(`'${name}' 품번이 내 정비 세트에 저장되었어요`);
      }
    }

    export function upsertPartDataCatalogRecord(item) {
      const cleanNew = normalizePn(item.partNo);
      const cleanOld = normalizePn(item.origPartNo || "");
      const partId = item.partId || ("part-" + cleanNew);
      const existing = store.partsData.find(p => p.id === partId || normalizePn(p.improvedPartNo) === cleanNew);
      if (existing) {
        existing.nameKo = item.name || existing.nameKo;
        existing.improvedPartNo = formatPartNoDisplay(cleanNew);
        if (cleanOld) {
          existing.oldPartNo = formatPartNoDisplay(cleanOld);
          existing.hasImproved = (cleanOld !== cleanNew);
        }
        if (item.price > 0) {
          existing.improvedPrice = item.price;
          existing.oldPrice = item.price;
        }
        if (item.targetCar) existing.targetCarLabel = item.targetCar;
        if (item.source) existing.sourceLabel = item.source;
        if (item.memo) existing.improvedSummary = item.memo;
      } else {
        const activeCar = getActiveCarObj();
        const resolvedCarLabel = item.targetCar || formatTargetCarLabel(activeCar);
        const resolvedSourceLabel = item.source || UNKNOWN_PART_SOURCE;
        store.partsData.unshift({
          id: partId,
          vehicles: ["ALL"],
          category: resolvedSourceLabel,
          iconType: "auto",
          wpcGroupCode: cleanNew.slice(0, 5),
          photoUrl: "",
          nameKo: item.name || "순정부품",
          nameEn: "MOBIS GENUINE PART",
          hasImproved: Boolean(cleanOld && cleanOld !== cleanNew),
          oldPartNo: cleanOld ? formatPartNoDisplay(cleanOld) : formatPartNoDisplay(cleanNew),
          oldPrice: item.price || 0,
          oldStockNote: resolvedSourceLabel,
          improvedPartNo: formatPartNoDisplay(cleanNew),
          improvedPrice: item.price || 0,
          improvedStockNote: resolvedSourceLabel,
          improvedSummary: item.memo || `${resolvedSourceLabel}로 등록된 순정부품 품번입니다.`,
          improvedDetails: [`대상 차량 정보: ${resolvedCarLabel}`, `품번 출처: ${resolvedSourceLabel}`],
          targetCarLabel: resolvedCarLabel,
          sourceLabel: resolvedSourceLabel,
          recommendedQty: item.qty || 1,
          relatedParts: []
        });
      }
    }

