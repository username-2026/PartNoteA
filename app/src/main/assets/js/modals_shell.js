/* 파츠노트 - 공통 바텀시트/다이얼로그 셸 빌더 및 모달 마운트 모듈 */
import { mpcIcon, svgSpriteIcon } from "./icons.js";

/**
 * 공통 바텀시트 모달 껍데기 생성기 (그랩바 · 고정 헤더 · 스크롤 본문 공통화)
 */
export function buildBottomSheetModal({
  id,
  tall = false,
  customHeaderId = "",
  badgeClass = "mp-badge-blue",
  badgeId = "",
  badgeText = "",
  titleId = "",
  titleStyle = "font-size:1.06rem; font-weight:800; margin-top:3px;",
  titleHtml = "",
  closeAction = "",
  extraRightHtml = "",
  bodyId = "",
  bodyHtml = "",
  footerHtml = ""
}) {
  const sheetStyle = tall ? ' style="max-height:92vh;"' : "";
  const headerInner = customHeaderId
    ? `<div class="sheet-header-row" id="${customHeaderId}"></div>`
    : `<div class="sheet-header-row">
          <div style="min-width:0; flex:1;">
            <span class="${badgeClass}"${badgeId ? ` id="${badgeId}"` : ""}>${badgeText}</span>
            <h3${titleId ? ` id="${titleId}"` : ""} style="${titleStyle}">${titleHtml}</h3>
          </div>
          ${extraRightHtml
            ? `<div style="display:flex; align-items:center; gap:8px;">${extraRightHtml}<button type="button" class="btn-mp-light" style="min-width:36px; min-height:36px; padding:6px 10px; border-radius:999px;" data-action="${closeAction}" aria-label="닫기">✕</button></div>`
            : `<button type="button" class="btn-mp-light" style="min-width:36px; min-height:36px; padding:6px 10px; border-radius:999px; flex-shrink:0;" data-action="${closeAction}" aria-label="닫기">✕</button>`}
        </div>`;
  const bodyAttr = bodyId ? ` id="${bodyId}"` : "";
  const footerBlock = footerHtml ? `\n      <div class="sheet-fixed-footer">${footerHtml}</div>` : "";
  return `
  <div class="modal-backdrop" id="${id}" data-action="closeModalBg" data-modal="${id}">
    <div class="mp-sheet" role="dialog" aria-modal="true"${sheetStyle}>
      <div class="sheet-fixed-top">
        <div class="sheet-grabber"></div>
        ${headerInner}
      </div>
      <div class="sheet-scroll-body"${bodyAttr}>${bodyHtml}</div>${footerBlock}
    </div>
  </div>`;
}

/**
 * 공통 중앙 확인 다이얼로그 생성기
 */
export function buildCenterDialogModal({ id, closeAction, title, sub, actionsHtml, singleCol = false }) {
  const actStyle = singleCol ? ' style="grid-template-columns:1fr;"' : "";
  return `
  <div class="mpc-center-dialog-backdrop" id="${id}" data-action="${closeAction}" data-self-only="1">
    <div class="mpc-center-dialog-card" role="dialog" aria-modal="true">
      <div class="mpc-center-dialog-title">${title}</div>
      <div class="mpc-center-dialog-sub">${sub}</div>
      <div class="mpc-center-dialog-actions"${actStyle}>${actionsHtml}</div>
    </div>
  </div>`;
}

let _modalsMounted = false;

export function mountAppModalsShell() {
  if (_modalsMounted) return;
  const root = document.getElementById("appModalsRoot");
  if (!root) return;
  _modalsMounted = true;

  const sheetsHtml = [
    // 1. 바코드 스캔 검수 모달
    buildBottomSheetModal({
      id: "barcodeModal",
      badgeClass: "mp-badge-green",
      badgeText: "구매 수량별 바코드 검수",
      titleStyle: "font-size:1.08rem; font-weight:800; margin-top:3px;",
      titleHtml: "부품 박스·포장지 바코드 스캔",
      closeAction: "closeBarcodeScannerModal",
      extraRightHtml: `<button class="btn-mp-light" style="padding:5px 10px; font-size:var(--text-footnote); line-height:1.22; text-align:center; color:var(--mp-blue-dark); background:var(--mp-blue-light); flex-shrink:0;" data-action="resetAllVerifiedStates">검수<br/>초기화</button>`,
      bodyHtml: `
        <div class="scanner-viewfinder" data-action="handleScannerViewfinderClick">
          <video id="scannerVideo" class="scanner-video" playsinline muted autoplay disablepictureinpicture></video>
          <div id="scannerOverlayGuide" style="position:relative; z-index:4; text-align:center; display:flex; gap:8px; flex-wrap:wrap; justify-content:center; padding:0 12px;">
            <button type="button" class="mp-pill-scan" style="padding:10px 16px; font-size:var(--text-footnote);" data-action="startRealCameraScan">
              ${mpcIcon("camera", 15)}<span>실시간 카메라 켜기</span>
            </button>
            <label class="mp-pill-scan scanner-photo-btn" style="padding:10px 16px; font-size:var(--text-footnote); cursor:pointer;" data-stop-click="1">
              ${mpcIcon("image", 15)}<span>라벨 사진 스캔</span>
              <input type="file" id="barcodePhotoFallbackFile" accept="image/*" style="display:none;" />
            </label>
          </div>
          <div id="scannerStopConfirmBox" class="scanner-stop-prompt" style="display:none;" data-stop-click="1">
            <div class="scanner-stop-prompt-card">
              <div class="scanner-stop-prompt-title">카메라를 끌까요?</div>
              <div class="scanner-stop-prompt-actions">
                <button type="button" class="btn-mp-light scanner-stop-btn" data-action="dismissStopCameraPrompt">계속 스캔</button>
                <button type="button" class="mpc-danger-solid-btn scanner-stop-btn" data-action="confirmStopCameraScan">끄기</button>
              </div>
            </div>
          </div>
        </div>
        <div style="display:flex; gap:8px; margin-bottom:10px;">
          <input id="barcodeManualInput" data-kb-scroll="1" inputmode="url" autocapitalize="characters" autocorrect="off" spellcheck="false" class="mp-search-input" style="background:var(--mp-grey-100); font-family:monospace; text-transform:uppercase;" placeholder="바코드 품번 입력 (하이픈 없이 입력)" />
          <div id="barcodeManualInputError" class="field-inline-error" role="alert" style="display:none; grid-column:1 / -1;"></div>
          <button class="btn-mp-blue" data-action="scanManualBarcodeInput">스캔 인식</button>
        </div>
        <div id="barcodeMismatchAlertBox" role="status" aria-live="polite" style="display:none; margin-bottom:12px;"></div>
        <div style="background:var(--mp-grey-50); border-radius:16px; padding:13px;">
          <div style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-700); margin-bottom:8px;">수량별 바코드 스캔 테스트 (설정한 구매 수량만큼 모두 스캔해야 완료됩니다)</div>
          <div id="barcodeQuickTestList" style="display:flex; flex-direction:column; gap:7px;"></div>
        </div>`
    }),

    // 2. 부품 상세설명 바텀시트
    buildBottomSheetModal({
      id: "detailModal",
      customHeaderId: "detailModalFixedHeader",
      bodyId: "detailModalScrollBody"
    }),

    // 3. 통화 중 차대번호·품번 브리핑 모달
    buildBottomSheetModal({
      id: "phoneBriefModal",
      tall: true,
      badgeClass: "mp-badge-blue",
      badgeText: "통화 중 한눈에 읽기 모드",
      titleStyle: "font-size:1.08rem; font-weight:800; margin-top:3px; display:flex; align-items:center; gap:6px;",
      titleHtml: `${mpcIcon("phone", 16, "color:var(--mpc-cobalt-600);")}<span>전화 중 차대번호 · 품번 브리핑</span>`,
      closeAction: "closePhoneBriefModal",
      bodyId: "phoneBriefModalBody"
    }),

    // 4. 차계부 지출 직접 추가 모달
    buildBottomSheetModal({
      id: "ledgerAddModal",
      badgeClass: "mp-badge-blue",
      badgeText: "차계부 지출 기록",
      titleStyle: "font-size:1.06rem; font-weight:900; margin-top:3px;",
      titleHtml: "정비 · 차계부 지출 추가",
      closeAction: "closeLedgerAddModal",
      bodyHtml: `
        <div class="form-field-group">
          <label class="form-field-label">지출 분류 선택</label>
          <div class="ledger-type-grid" id="ledgerTypeChipsRow">
            <button type="button" class="fuel-chip-btn active" data-ltype="MAINT" data-action="selectLedgerAddType">${mpcIcon("wrench", 13)} 정비·수리</button>
            <button type="button" class="fuel-chip-btn" data-ltype="WASH" data-action="selectLedgerAddType">${mpcIcon("droplet", 13)} 세차·외장</button>
            <button type="button" class="fuel-chip-btn" data-ltype="FUEL" data-action="selectLedgerAddType">${mpcIcon("fuel", 13)} 주유·충전</button>
            <button type="button" class="fuel-chip-btn" data-ltype="PARTS" data-action="selectLedgerAddType">${mpcIcon("box", 13)} 부품 단품</button>
            <button type="button" class="fuel-chip-btn" data-ltype="ETC" data-action="selectLedgerAddType">${mpcIcon("shield", 13)} 보험·세금</button>
            <button type="button" class="fuel-chip-btn" data-ltype="PARK" data-action="selectLedgerAddType">${mpcIcon("parking", 13)} 주차·통행</button>
          </div>
        </div>
        <div class="ledger-form-row-2col" style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerAddDateInput">날짜</label>
            <input type="text" id="ledgerAddDateInput" class="form-field-input mpc-date-trigger-input" readonly inputmode="none" data-no-focus="1" placeholder="YYYY-MM-DD" data-action="openMpcDatePicker" data-input-id="ledgerAddDateInput" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerAddCostInput">지출 금액 (원)</label>
            <input type="text" inputmode="numeric" id="ledgerAddCostInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 55000" />
            <div id="ledgerAddCostInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="ledgerAddTitleInput">항목 · 지출 내용</label>
          <input type="text" id="ledgerAddTitleInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 엔진오일 교환 공임 / 휘발유 주유 / 셀프세차" />
        </div>
        <div class="ledger-form-row-2col" style="display:grid; grid-template-columns:1.25fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerAddPlaceInput">장소 (정비소·주유소·세차장)</label>
            <input type="text" id="ledgerAddPlaceInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 공임나라 / GS칼텍스" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerAddKmInput">주행거리 (km · 선택)</label>
            <input type="text" inputmode="numeric" id="ledgerAddKmInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 125000" />
            <div id="ledgerAddKmInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="ledgerAddMemoInput">메모 (선택)</label>
          <input type="text" id="ledgerAddMemoInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 카드 결제 / 공임비 포함 / 리터당 1,680원" />
        </div>`,
      footerHtml: `<button type="button" class="mpc-cta-btn" style="margin-top:0;" data-action="saveLedgerAddModal">차계부 달력에 저장하기</button>`
    }),

    // 5. 정비 항목 기록·주기 설정 모달
    buildBottomSheetModal({
      id: "maintEditModal",
      badgeClass: "mp-badge-green",
      badgeText: "교체 이력 · 주기 설정",
      titleId: "maintEditModalTitle",
      titleHtml: "정비 항목 기록 수정",
      closeAction: "closeMaintEditModal",
      bodyHtml: `
        <input type="hidden" id="maintEditKeyInput" />
        <div class="form-field-group">
          <label class="form-field-label" for="maintEditLastKm">마지막 교체 당시 차량 키로수 (km)</label>
          <input type="text" inputmode="numeric" id="maintEditLastKm" class="form-field-input" data-kb-scroll="1" placeholder="예: 118000" />
          <div id="maintEditLastKmError" class="field-inline-error" role="alert" style="display:none;"></div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="maintEditLastDate">마지막 교체 날짜</label>
          <input type="text" id="maintEditLastDate" class="form-field-input mpc-date-trigger-input" readonly inputmode="none" data-no-focus="1" placeholder="YYYY-MM-DD" data-action="openMpcDatePicker" data-input-id="maintEditLastDate" />
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="maintEditIntervalKm">교환주기 주행거리 (km)</label>
            <input type="text" inputmode="numeric" id="maintEditIntervalKm" class="form-field-input" data-kb-scroll="1" placeholder="예: 10000" />
            <div id="maintEditIntervalKmError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="maintEditIntervalMonths">교환주기 기간 (개월)</label>
            <input type="text" inputmode="numeric" id="maintEditIntervalMonths" class="form-field-input" data-kb-scroll="1" placeholder="예: 12" />
            <div id="maintEditIntervalMonthsError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="maintEditPlaceInput">정비소 · 장소 (선택)</label>
            <input type="text" id="maintEditPlaceInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 공임나라 / 블루핸즈 / 자가" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="maintEditCostInput">지출 금액 (원)</label>
            <input type="text" inputmode="numeric" id="maintEditCostInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 55000" />
            <div id="maintEditCostInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="maintEditMemoInput">정비 메모 (선택)</label>
          <input type="text" id="maintEditMemoInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 순정 오일필터 지참 · 공임 포함" />
        </div>`,
      footerHtml: `
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-mp-secondary-lg" data-action="fillMaintEditWithToday">오늘·현재 키로수로 채우기</button>
          <button type="button" class="btn-mp-primary-lg" data-action="saveMaintEditModal">기록 저장</button>
        </div>`
    }),

    // 6. 차량 제원값 수정 모달
    buildBottomSheetModal({
      id: "specEditModal",
      badgeClass: "mp-badge-blue",
      badgeText: "내 차 맞춤 제원값",
      titleStyle: "font-size:1.06rem; font-weight:800; margin-top:3px; display:flex; align-items:center; gap:6px;",
      titleHtml: `${mpcIcon("clipboard-list", 16, "color:var(--mpc-cobalt-600);")}<span>차량 제원값 · 오일 용량 수정</span>`,
      closeAction: "closeSpecEditModal",
      bodyHtml: `
        <div class="form-field-group"><label class="form-field-label">엔진 형식 · 배기량</label><input type="text" id="specInputEngine" class="form-field-input" data-kb-scroll="1" placeholder="예: 누우 2.0 CVVL (1,999cc)" /></div>
        <div class="form-field-group"><label class="form-field-label">엔진오일 정량 · 권장 점도</label><input type="text" id="specInputOil" class="form-field-input" data-kb-scroll="1" placeholder="예: 4.0 L (5W-20 / 5W-30)" /></div>
        <div class="form-field-group"><label class="form-field-label">변속기(미션) 오일 정량 · 규격</label><input type="text" id="specInputTrans" class="form-field-input" data-kb-scroll="1" placeholder="예: 자동 6단 7.3 L (SP-4)" /></div>
        <div class="form-field-group"><label class="form-field-label">냉각수(부동액) 정량</label><input type="text" id="specInputCoolant" class="form-field-input" data-kb-scroll="1" placeholder="예: 6.8 L (인산염계 부동액)" /></div>
        <div class="form-field-group"><label class="form-field-label">브레이크액 규격</label><input type="text" id="specInputBrake" class="form-field-input" data-kb-scroll="1" placeholder="예: DOT-4 (약 0.8 L)" /></div>
        <div class="form-field-group"><label class="form-field-label">순정 배터리 규격</label><input type="text" id="specInputBattery" class="form-field-input" data-kb-scroll="1" placeholder="예: 80L (DIN 80Ah / AGM 80L)" /></div>
        <button type="button" class="btn-mp-primary-lg" style="width:100%;" data-action="saveSpecEditModal">제원값 저장하기</button>`
    }),

    // 7. 클립보드 품번 인식 및 정비 세트 등록 모달
    buildBottomSheetModal({
      id: "partCaptureOcrModal",
      tall: true,
      badgeClass: "mp-badge-blue",
      badgeText: "STEP 2 · 클립보드 품번 인식 · 직접 등록",
      titleStyle: "font-size:1.04rem; font-weight:800; margin-top:3px;",
      titleHtml: `${mpcIcon("clipboard", 15)} 클립보드 품번 인식 및 내 정비 세트 저장`,
      closeAction: "closePartCaptureOcrModal",
      bodyHtml: `
        <div style="background:var(--mpc-tile-bg); border:1.5px solid var(--mpc-border); border-radius:16px; padding:13px; margin-bottom:14px; max-width:100%; overflow:hidden; box-sizing:border-box;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:8px; flex-wrap:wrap;">
            <span style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-blue-dark); display:inline-flex; align-items:center; gap:5px;">
              ${mpcIcon("clipboard", 14)}<span>클립보드 복사 텍스트에서 품번 자동 인식</span>
            </span>
            <button type="button" class="mp-pill-action" style="padding:6px 11px; font-size:var(--text-footnote); cursor:pointer; white-space:nowrap; display:inline-flex; align-items:center; gap:4px;" data-action="readClipboardForPartRegistration">
              ${mpcIcon("copy", 13)}<span>클립보드 붙여넣기·인식</span>
            </button>
          </div>
          <textarea id="ocrPasteTextInput" class="form-field-input" rows="2" style="padding:9px 11px; font-size:var(--text-footnote); background:var(--mp-surface); width:100%; max-width:100%; min-width:0; box-sizing:border-box; resize:vertical; overflow-x:hidden;" placeholder="외부 브라우저나 카탈로그에서 복사한 품번·텍스트를 붙여넣거나 위 [클립보드 붙여넣기·인식] 버튼을 누르면 10~11자리 순정 품번을 자동 추출합니다"></textarea>
          <div id="ocrExtractedCandidatesBox" style="margin-top:8px; display:none; max-width:100%; overflow:hidden;"></div>
        </div>
        <div class="legal-notice-box mpc-warn-surface" style="margin-top:0; margin-bottom:12px;">
          ${mpcIcon("info", 14)} <strong>안내:</strong> 클립보드에서 추출된 품번과 수량이 맞는지 확인한 뒤 저장해 주세요.
        </div>
        <div class="form-field-group">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <label class="form-field-label" for="regTargetSetSelect" style="margin-bottom:0;">저장할 내 정비 세트 선택 (세트 탭과 자동 연동)</label>
            <button type="button" class="mall-link-chip" style="padding:6px 10px; min-height:38px; font-size:var(--text-footnote); font-weight:600; background:var(--mp-blue-light); border-color:var(--mp-blue); color:var(--mp-blue-dark);" data-action="toggleInlineQuickSetCreator">+ 새 세트 바로 추가</button>
          </div>
          <input type="hidden" id="regTargetSetSelect" value="" />
          <div class="mpc-acc-select" id="regTargetSetAccordion">
            <button type="button" class="mpc-acc-select-head" data-action="toggleRegTargetSetAccordion">
              <div style="min-width:0; flex:1;">
                <div id="regTargetSetAccTitle" style="font-size:var(--text-subhead); font-weight:700; color:var(--mp-grey-900); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">세트를 선택해 주세요</div>
                <div id="regTargetSetAccSub" style="font-size:var(--text-footnote); font-weight:600; color:var(--mp-grey-500); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></div>
              </div>
              <span class="mpc-acc-select-chevron" aria-hidden="true">${svgSpriteIcon("chev-down", 14)}</span>
            </button>
            <div class="mpc-acc-select-collapse"><div class="mpc-acc-select-inner"><div class="mpc-acc-select-list" id="regTargetSetAccList"></div></div></div>
          </div>
          <div id="inlineQuickSetCreatorBox" style="display:none; margin-top:8px; padding:10px; background:var(--mpc-tile-bg); border:1.5px solid var(--mpc-border); border-radius:12px;">
            <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-800); margin-bottom:6px;">새 정비 세트 이름 입력 후 바로 선택</div>
            <div style="display:flex; gap:6px;">
              <input type="text" id="inlineNewSetNameInput" class="form-field-input" style="padding:8px 10px; font-size:var(--text-footnote);" placeholder="예: 엔진오일 세트 / 하체 세트" data-kb-scroll="1" />
              <button type="button" class="btn-mp-blue" style="padding:8px 12px; font-size:var(--text-footnote); white-space:nowrap;" data-action="createInlineSetFromPartModal">추가</button>
            </div>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1.3fr 0.7fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="regPartNoInput">확인한 품번 (필수 · 구매할 품번)</label>
            <input type="text" id="regPartNoInput" inputmode="url" autocapitalize="characters" autocorrect="off" spellcheck="false" class="form-field-input" style="padding:11px 13px; font-family:monospace; font-size:var(--text-body); text-transform:uppercase;" placeholder="확인한 품번 입력 (5자리 이상)" data-kb-scroll="1" />
            <div id="regPartNoInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="regPartQtyInput">수량</label>
            <input type="number" id="regPartQtyInput" class="form-field-input" style="padding:11px 13px; font-size:var(--text-subhead);" value="1" min="1" data-kb-scroll="1" />
          </div>
        </div>
        <div class="form-field-group" style="margin-top:-4px;">
          <label class="form-field-label" for="regOrigPartNoInput" style="display:flex; justify-content:space-between; align-items:center;">
            <span>기존 구형 원품번 (개선품 등록 시 선택 입력)</span>
            <span style="font-size:var(--text-footnote); color:var(--accent-primary-dark); font-weight:600;">바코드 구형 오수령 감지에 활용</span>
          </label>
          <input type="text" id="regOrigPartNoInput" inputmode="url" autocapitalize="characters" autocorrect="off" spellcheck="false" class="form-field-input" style="padding:9px 12px; font-family:monospace; font-size:var(--text-footnote); text-transform:uppercase; background:var(--mpc-tile-bg);" placeholder="개선품인 경우 변경 전 구형 품번 입력 (선택)" data-kb-scroll="1" />
          <div id="regOrigPartNoInputError" class="field-inline-error" role="alert" style="display:none;"></div>
        </div>
        <div id="regPartSupersessionCheckBox" style="margin-bottom:12px;"></div>
        <div class="form-field-group">
          <label class="form-field-label" for="regPartNameInput">부품명 (직접 입력 또는 메모)</label>
          <input type="text" id="regPartNameInput" class="form-field-input" style="padding:11px 13px; font-size:var(--text-subhead);" placeholder="예: 엔진오일 필터 / 에어크리너" data-kb-scroll="1" />
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="regPartSourceSelect">품번 확인 출처</label>
            <input type="hidden" id="regPartSourceSelect" value="사용자 직접입력" />
            <div class="mpc-acc-select" id="regPartSourceAccordion">
              <button type="button" class="mpc-acc-select-head" style="padding:10px 11px;" data-action="toggleRegPartSourceAccordion">
                <span id="regPartSourceAccTitle" style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-900); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">사용자 직접입력</span>
                <span class="mpc-acc-select-chevron" style="width:20px; height:20px;" aria-hidden="true">${svgSpriteIcon("chev-down", 12)}</span>
              </button>
              <div class="mpc-acc-select-collapse"><div class="mpc-acc-select-inner"><div class="mpc-acc-select-list" id="regPartSourceAccList"></div></div></div>
            </div>
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="regPartPriceInput">참고 단가 (선택, 원)</label>
            <input type="text" inputmode="numeric" id="regPartPriceInput" class="form-field-input" style="padding:11px 11px; font-size:var(--text-footnote);" value="" placeholder="예: 12,500" data-comma-input="1" data-kb-scroll="1" />
            <div id="regPartPriceInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="regPartMemoInput">사용자 정비 메모 (규정 토크 · 위치 · 주의사항)</label>
          <input type="text" id="regPartMemoInput" class="form-field-input" style="padding:11px 13px; font-size:var(--text-footnote);" placeholder="예: 오일교환 시 드레인 와셔 함께 준비" data-kb-scroll="1" />
        </div>
        <label class="mpc-verify-check-box">
          <input type="checkbox" id="regUserVerifiedCheckbox" style="margin-top:2px; width:17px; height:17px;" />
          <span>위 품번과 수량을 사용자가 직접 확인하였으며, 내 정비 세트에 저장합니다. (체크 해제 시 '최신 여부 미확인' 상태로 저장됩니다)</span>
        </label>`,
      footerHtml: `
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-mp-secondary-lg" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="saveVerifiedPartToSet" data-also-cart="1">
            ${mpcIcon("cart", 15)}<span>세트 저장 + 제시 담기</span>
          </button>
          <button type="button" class="btn-mp-primary-lg" style="display:inline-flex; align-items:center; justify-content:center; gap:6px;" data-action="saveVerifiedPartToSet" data-also-cart="0">
            ${mpcIcon("save", 15)}<span>내 정비 세트에 저장</span>
          </button>
        </div>`
    }),

    // 8. 새 정비 세트 그룹 만들기 모달
    buildBottomSheetModal({
      id: "createMaintSetModal",
      badgeClass: "mp-badge-blue",
      badgeText: "STEP 4 · 나만의 정비 세트 분류",
      titleStyle: "font-size:1.06rem; font-weight:800; margin-top:3px; display:flex; align-items:center; gap:6px;",
      titleHtml: `${mpcIcon("folder-plus", 16, "color:var(--mpc-cobalt-600);")}<span>새 정비 세트 그룹 만들기</span>`,
      closeAction: "closeCreateMaintSetModal",
      bodyHtml: `
        <div class="form-field-group"><label class="form-field-label" for="newSetTitleInput">세트 이름 (작업명)</label><input type="text" id="newSetTitleInput" class="form-field-input" placeholder="예: 내 LF 쏘나타 엔진오일 교환 세트" data-kb-scroll="1" /></div>
        <div class="form-field-group"><label class="form-field-label" for="newSetCategorySelect">세트 분류 태그 (선택 또는 직접 입력)</label><input type="text" id="newSetCategorySelect" class="form-field-input" placeholder="예: 정기점검 세트 / 오일류 / 소모품 (자유 입력)" data-kb-scroll="1" /></div>
        <div class="form-field-group"><label class="form-field-label" for="newSetMemoInput">세트 설명 / 작업 주기 메모</label><input type="text" id="newSetMemoInput" class="form-field-input" placeholder="예: 매 10,000km마다 공임나라 방문 시 지참 목록" data-kb-scroll="1" /></div>
        <button type="button" class="btn-mp-primary-lg" style="width:100%;" data-action="confirmCreateMaintSet">세트 생성하기</button>`
    }),

    // 9. 정비사 전달 요약 뷰 모달
    buildBottomSheetModal({
      id: "mechanicSummaryModal",
      tall: true,
      badgeClass: "mp-badge-green",
      badgeText: "정비소 · 공임나라 현장 소통용",
      titleStyle: "font-size:1.06rem; font-weight:800; margin-top:3px; display:flex; align-items:center; gap:6px;",
      titleHtml: `${mpcIcon("wrench", 16, "color:var(--mp-green);")}<span>정비사 제시용 작업 · 부품 요약표</span>`,
      closeAction: "closeMechanicSummaryModal",
      bodyId: "mechanicSummaryModalBody"
    }),

    // 10. 새로운 정비·세차 기록 추가 바텀시트 모달
    buildBottomSheetModal({
      id: "maintLogAddModal",
      badgeClass: "mp-badge-blue",
      badgeId: "maintLogModalBadge",
      badgeText: "정비 이력 기록",
      titleId: "maintLogModalTitle",
      titleStyle: "font-size:1.05rem; font-weight:800; margin-top:3px;",
      titleHtml: "새로운 정비 기록하기",
      closeAction: "closeMaintLogAddModal",
      bodyHtml: `
        <input type="hidden" id="maintLogKeyInput" />
        <input type="hidden" id="maintLogIsNonPeriodicInput" value="0" />
        <div class="form-field-group" id="maintLogWashTypeGroup" style="display:none;">
          <label class="form-field-label">세차 · 이용 방식</label>
          <div class="wash-type-grid" id="washTypeChipsRow">
            <button type="button" class="fuel-chip-btn active" data-wtype="셀프세차" data-wash="셀프세차" data-action="selectWashTypeChip">셀프세차</button>
            <button type="button" class="fuel-chip-btn" data-wtype="자동세차" data-wash="자동세차" data-action="selectWashTypeChip">자동세차</button>
            <button type="button" class="fuel-chip-btn" data-wtype="손세차" data-wash="손세차" data-action="selectWashTypeChip">손세차</button>
            <button type="button" class="fuel-chip-btn" data-wtype="디테일링" data-wash="디테일링" data-action="selectWashTypeChip">디테일링</button>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="maintLogDateInput">이용 · 정비 날짜</label>
            <input type="text" id="maintLogDateInput" class="form-field-input mpc-date-trigger-input" readonly inputmode="none" data-no-focus="1" placeholder="YYYY-MM-DD" data-action="openMpcDatePicker" data-input-id="maintLogDateInput" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="maintLogKmInput">당시 주행거리 (km)</label>
            <input type="text" inputmode="numeric" id="maintLogKmInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 124500" />
            <div id="maintLogKmInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="maintLogPlaceInput" id="maintLogPlaceLabel">정비소 · 장소명</label>
          <input type="text" id="maintLogPlaceInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 공임나라 대전용운점 / 블루핸즈" />
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="maintLogCostInput">결제 비용 (원)</label>
          <input type="text" inputmode="numeric" id="maintLogCostInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 85000" />
          <div id="maintLogCostInputError" class="field-inline-error" role="alert" style="display:none;"></div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="maintLogMemoInput">상세 메모 (선택)</label>
          <input type="text" id="maintLogMemoInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 모비스 순정부품 지참 / 하부세차 포함" />
        </div>`,
      footerHtml: `<button type="button" class="btn-mp-primary-lg" style="width:100%; padding:14px; font-size:var(--text-body);" data-action="saveNewMaintLogEntry">기록 저장하기</button>`
    }),

    // 10-2. 차계부 기록 상세보기 및 수정 모달
    buildBottomSheetModal({
      id: "ledgerEntryDetailModal",
      tall: true,
      badgeClass: "mp-badge-blue",
      badgeId: "ledgerDetailBadge",
      badgeText: "차계부 상세 정보",
      titleId: "ledgerDetailTitle",
      titleStyle: "font-size:1.06rem; font-weight:800; margin-top:4px;",
      titleHtml: "차계부 기록 상세",
      closeAction: "closeLedgerEntryDetailModal",
      bodyHtml: `
        <div id="ledgerDetailSummaryBox" style="background:var(--mpc-tile-bg); border-radius:var(--radius-md); padding:10px 12px; margin-bottom:12px; font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.5;"></div>
        <div class="form-field-group" id="ledgerDetailTypeGroup" style="display:none;">
          <label class="form-field-label">지출 분류 선택</label>
          <div class="ledger-type-grid" id="ledgerDetailTypeChipsRow">
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="MAINT" data-action="selectLedgerDetailType">${mpcIcon("wrench", 13)} 정비·수리</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="WASH" data-action="selectLedgerDetailType">${mpcIcon("droplet", 13)} 세차·외장</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="FUEL" data-action="selectLedgerDetailType">${mpcIcon("fuel", 13)} 주유·충전</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="PARTS" data-action="selectLedgerDetailType">${mpcIcon("box", 13)} 부품 단품</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="ETC" data-action="selectLedgerDetailType">${mpcIcon("shield", 13)} 보험·세금</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-ltype="PARK" data-action="selectLedgerDetailType">${mpcIcon("parking", 13)} 주차·통행</button>
          </div>
        </div>
        <div class="form-field-group" id="ledgerDetailWashTypeGroup" style="display:none;">
          <label class="form-field-label">세차 방식 선택</label>
          <div class="wash-type-grid" id="ledgerDetailWashTypeRow">
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-wtype="셀프세차" data-action="selectLedgerDetailWashType">셀프세차</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-wtype="자동세차" data-action="selectLedgerDetailWashType">자동세차</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-wtype="손세차" data-action="selectLedgerDetailWashType">손세차</button>
            <button type="button" class="fuel-chip-btn" style="min-height:38px; font-size:var(--text-footnote);" data-wtype="디테일링" data-action="selectLedgerDetailWashType">디테일링</button>
          </div>
        </div>
        <div class="form-field-group" id="ledgerDetailTitleGroup" style="display:none;">
          <label class="form-field-label" for="ledgerDetailTitleInput">항목 · 지출 내용</label>
          <input type="text" id="ledgerDetailTitleInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 엔진오일 교환 공임 / 휘발유 주유" />
        </div>
        <div id="ledgerDetailPartsBox" style="display:none; margin-bottom:12px;"></div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerDetailDateInput">날짜</label>
            <input type="text" id="ledgerDetailDateInput" class="form-field-input mpc-date-trigger-input" readonly inputmode="none" data-no-focus="1" placeholder="YYYY-MM-DD" data-action="openMpcDatePicker" data-input-id="ledgerDetailDateInput" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerDetailCostInput">지출 금액 (원)</label>
            <input type="text" inputmode="numeric" id="ledgerDetailCostInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 55000" />
            <div id="ledgerDetailCostInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div style="display:grid; grid-template-columns:1.25fr 1fr; gap:8px;">
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerDetailPlaceInput">장소 (정비소·주유소·세차장)</label>
            <input type="text" id="ledgerDetailPlaceInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 공임나라 / GS칼텍스" />
          </div>
          <div class="form-field-group">
            <label class="form-field-label" for="ledgerDetailKmInput">주행거리 (km · 선택)</label>
            <input type="text" inputmode="numeric" id="ledgerDetailKmInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 125000" />
            <div id="ledgerDetailKmInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
        </div>
        <div class="form-field-group">
          <label class="form-field-label" for="ledgerDetailMemoInput">상세 메모 (선택)</label>
          <input type="text" id="ledgerDetailMemoInput" class="form-field-input" data-kb-scroll="1" placeholder="예: 모비스 순정부품 지참 / 카드 결제" />
        </div>`,
      footerHtml: `
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:8px;">
          <button type="button" class="btn-mp-light" style="min-height:44px; font-size:var(--text-subhead); color:var(--mp-red);" data-action="deleteFromLedgerEntryDetailModal">삭제</button>
          <button type="button" class="mpc-cta-btn" style="min-height:44px; font-size:var(--text-subhead); margin-top:0;" data-action="saveLedgerEntryDetailModal">수정 내용 저장</button>
        </div>`
    }),

    // 11. 정비 세트 삭제 확인 모달
    `<div class="modal-backdrop confirm-dialog-backdrop" id="confirmDeleteSetModal" data-action="closeModalBg" data-modal="confirmDeleteSetModal">
      <div class="confirm-dialog-card" role="dialog" aria-modal="true" data-stop-click="1">
        <div style="width:48px; height:48px; border-radius:16px; background:var(--mp-red-bg); color:var(--mp-red); display:inline-flex; align-items:center; justify-content:center; margin-bottom:10px;">
          ${svgSpriteIcon("warn", 22)}
        </div>
        <h3 style="font-size:1.05rem; font-weight:900; color:var(--mp-grey-900); margin-bottom:6px;">정비 세트를 정말 삭제할까요?</h3>
        <p id="confirmDeleteSetDesc" style="font-size:var(--text-footnote); color:var(--mp-grey-600); line-height:1.48; margin-bottom:18px; word-break:keep-all;">삭제된 정비 세트와 안에 저장된 품번 목록은 되돌릴 수 없습니다.</p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
          <button type="button" class="btn-mp-light" style="padding:12px; font-size:var(--text-subhead); font-weight:800; border-radius:13px;" data-action="closeConfirmDeleteSetModal">취소</button>
          <button type="button" class="btn-mp-light" style="padding:12px; font-size:var(--text-subhead); font-weight:800; border-radius:13px; background:var(--mp-red) !important; color:#FFFFFF !important;" data-action="confirmExecuteDeleteMaintSet">삭제하기</button>
        </div>
      </div>
    </div>`,

    // 12 & 13. 데이터 전체 초기화 확인 · 완료 다이얼로그
    buildCenterDialogModal({
      id: "factoryResetConfirmModal",
      closeAction: "closeFactoryResetModal",
      title: "데이터를 초기화하시겠습니까?",
      sub: "등록한 차량, 정비 세트, 정비·세차 기록이 모두 삭제돼요.",
      actionsHtml: `<button type="button" class="mpc-dialog-btn-cancel" data-action="closeFactoryResetModal">아니요</button><button type="button" class="mpc-dialog-btn-confirm" data-action="confirmFactoryResetNow">네, 초기화할게요</button>`
    }),
    buildCenterDialogModal({
      id: "factoryResetDoneModal",
      closeAction: "closeFactoryResetDoneModal",
      title: "초기화 완료!",
      sub: "모든 데이터가 깨끗하게 초기화되었어요.",
      singleCol: true,
      actionsHtml: `<button type="button" class="mpc-dialog-btn-confirm" style="background:var(--mp-blue);" data-action="closeFactoryResetDoneModal">확인</button>`
    }),

    // 14. 커스텀 연·월·일 1탭 날짜 선택기 모달
    `<div class="mpc-center-dialog-backdrop" id="mpcDatePickerModal" data-action="closeMpcDatePicker" data-self-only="1">
      <div class="mpc-dp-card" role="dialog" aria-modal="true" aria-label="날짜 선택" data-stop-click="1">
        <div class="mpc-dp-head">
          <button type="button" id="mpcDpPrevBtn" class="mpc-dp-nav-btn" data-action="shiftMpcDatePickerMonth" data-delta="-1" data-dir="prev" aria-label="이전 달">‹</button>
          <div class="mpc-dp-ym-group">
            <button type="button" id="mpcDpYearBtn" class="mpc-dp-ym-btn" data-action="toggleMpcDpView" data-view="YEAR">2026년 ▾</button>
            <button type="button" id="mpcDpMonthBtn" class="mpc-dp-ym-btn" data-action="toggleMpcDpView" data-view="MONTH">11월 ▾</button>
          </div>
          <button type="button" id="mpcDpNextBtn" class="mpc-dp-nav-btn" data-action="shiftMpcDatePickerMonth" data-delta="1" data-dir="next" aria-label="다음 달">›</button>
        </div>
        <div id="mpcDpBody"></div>
        <div class="mpc-dp-footer">
          <button type="button" class="btn-mp-light" style="padding:8px 12px; font-size:var(--text-footnote); color:var(--mp-blue);" data-action="selectMpcDpToday">오늘</button>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn-mp-light" style="padding:8px 14px; font-size:var(--text-footnote);" data-action="closeMpcDatePicker">취소</button>
          </div>
        </div>
      </div>
    </div>`,

    // 15. 차량 등록 직후 주행거리·알림 초기 설정 모달
    `<div class="modal-backdrop mpc-center-popup-backdrop" id="postAddCarSetupModal" data-action="finishPostAddCarSetup" data-allow="0" data-skip="1" data-self-only="1">
      <div class="mpc-center-popup-card" role="dialog" aria-modal="true">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-shrink:0;">
          <span class="mp-badge-blue">차량 등록 완료 · 초기 설정</span>
          <button type="button" class="btn-mp-light" style="padding:5px 9px; font-size:var(--text-footnote);" data-action="finishPostAddCarSetup" data-allow="0" data-skip="1">건너뛰기</button>
        </div>
        <div class="mpc-center-popup-body">
          <h3 id="postAddCarModalTitle" style="font-size:1.05rem; font-weight:900; color:var(--mp-grey-900); margin-bottom:4px; line-height:1.3; word-break:keep-all; overflow-wrap:anywhere; max-width:100%;">내 차량이 등록되었어요!</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-500); line-height:1.45; margin-bottom:10px; word-break:keep-all;">주행거리와 알림을 설정하면 소모품 교체 시기를 챙겨드려요.</p>
          <div class="form-field-group" style="margin-bottom:10px;">
            <label class="form-field-label" for="postAddCarKmInput">현재 주행거리 (km · 선택)</label>
            <div style="display:flex; align-items:center; gap:8px;">
              <input type="text" inputmode="numeric" id="postAddCarKmInput" class="form-field-input" placeholder="예: 85000" style="font-size:1rem; font-weight:800; font-variant-numeric:tabular-nums;" />
              <span style="font-size:var(--text-subhead); font-weight:800; color:var(--mp-grey-600); flex-shrink:0;">km</span>
            </div>
            <div id="postAddCarKmInputError" class="field-inline-error" role="alert" style="display:none;"></div>
          </div>
          <div class="post-addcar-notif-box">
            <div style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-900); margin-bottom:3px; display:flex; align-items:center; gap:5px;">${mpcIcon("bell", 14, "color:var(--mpc-cobalt-600);")}<span>소모품 90% 임박 · 주간 주행거리 알림</span></div>
            <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); line-height:1.42; word-break:keep-all;">소모율 90% 도달 시기와 주간 주행거리 입력 시점을 푸시 알림으로 알려드려요.</div>
          </div>
          <div class="mpc-center-popup-footer">
            <button type="button" class="mpc-cta-btn" style="margin-top:0;" data-action="finishPostAddCarSetup" data-allow="1">알림 허용하고 시작하기</button>
            <button type="button" class="btn-mp-light" style="width:100%; padding:12px; font-size:var(--text-footnote); font-weight:800;" data-action="finishPostAddCarSetup" data-allow="0">알림 없이 주행거리만 저장</button>
          </div>
        </div>
        <div id="postAddCarScrollCue" class="mpc-popup-scroll-cue" style="display:none;">아래로 스크롤해 버튼·알림 확인 ↓</div>
      </div>
    </div>`,

    // 16. 범용 삭제 확인 모달 (정비/차계부/차량/장바구니 공용)
    `<div class="modal-backdrop" id="mpcDeleteConfirmModal" style="align-items:center; justify-content:center; padding:18px;" data-action="closeDeleteConfirmModal" data-self-only="1">
      <div class="mpc-confirm-box" role="dialog" aria-modal="true" data-stop-click="1">
        <div style="display:flex; align-items:center; gap:9px; margin-bottom:10px;">
          <span class="mpc-danger-icon-badge" aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
          </span>
          <div id="mpcDeleteConfirmTitle" style="font-size:1rem; font-weight:900; color:var(--mp-grey-900);">내역을 삭제할까요?</div>
        </div>
        <div id="mpcDeleteConfirmBody" style="font-size:var(--text-footnote); color:var(--mp-grey-600); line-height:1.55; margin-bottom:16px; word-break:keep-all;">삭제한 내역은 복구할 수 없어요.</div>
        <div style="display:flex; gap:8px;">
          <button type="button" class="btn-mp-light" style="flex:1; padding:12px; font-size:var(--text-subhead); font-weight:800; border-radius:12px;" data-action="closeDeleteConfirmModal">취소</button>
          <button type="button" id="mpcDeleteConfirmOkBtn" class="mpc-danger-solid-btn" data-action="executePendingDeleteAction">삭제하기</button>
        </div>
      </div>
    </div>`,

    // 17. 차량 현재 주행거리 상향 확인 모달 (정비·차계부 입력 시)
    `<div class="modal-backdrop" id="mpcOdometerConfirmModal" style="align-items:center; justify-content:center; padding:18px; z-index:270;" data-action="cancelOdometerConfirmModal" data-self-only="1">
      <div class="mpc-confirm-box" role="dialog" aria-modal="true" data-stop-click="1">
        <div style="display:flex; align-items:center; gap:9px; margin-bottom:10px;">
          <span id="mpcOdometerConfirmBadge" class="bento-chip">주행거리 확인</span>
          <div id="mpcOdometerConfirmTitle" style="font-size:1rem; font-weight:900; color:var(--mp-grey-900);">차량 주행거리도 함께 바꿀까요?</div>
        </div>
        <div id="mpcOdometerConfirmBody" style="font-size:var(--text-footnote); color:var(--mp-grey-600); line-height:1.55; margin-bottom:16px; word-break:keep-all;">현재 주행거리보다 큰 값이에요.</div>
        <div style="display:flex; gap:8px;">
          <button type="button" id="mpcOdometerConfirmCancelBtn" class="btn-mp-light" style="flex:1; padding:12px; font-size:var(--text-subhead); font-weight:800;" data-action="cancelOdometerConfirmModal">다시 입력</button>
          <button type="button" id="mpcOdometerConfirmOkBtn" class="btn-mp-primary-lg" style="flex:1.25; padding:12px; font-size:var(--text-subhead); font-weight:800;" data-action="confirmOdometerUpdateAndSave">바꾸고 저장</button>
        </div>
      </div>
    </div>`
  ].join("\n");

  root.innerHTML = sheetsHtml;
}
