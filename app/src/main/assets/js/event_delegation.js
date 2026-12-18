/* 파츠노트 - 전역 이벤트 위임 라우터 (CSP script-src 'unsafe-inline' 완전 제거 대응) */
import { updateAllViews } from "./view_sync.js";
import { exportAppDataJson, exportMaintSetShareJson, handleImportAppDataJson, triggerImportAppDataJson, triggerImportMaintSetShareJson } from "./backup_manager.js";
import { clearPartKeywordInput, clearVinInput, ensureInputVisibleOnKeyboard, isKeyboardTextInput, onPartKeywordInput, onVinInputChange, showToast } from "./core_store.js";
import { addFromWpcBridge, closeFactoryResetDoneModal, closeFactoryResetModal, confirmFactoryResetNow, copyOfficialSupportEmail, handleCarCustomPhotoChange, openExternalUrl, openExternalWpcWithVin, openSettingsForHeroStyle, openSettingsForPlate, resetCarCustomPhoto, resetFactoryDefaults, saveActiveCarPlateNumber, setAppFontScale, setAppThemeMode, setHomeHeroStyle, submitUserInquiry, toggleSetting, triggerCarPhotoUpload, triggerTestNotification } from "./drawer_settings.js";
import { changeHistoryNav, clearHistoryDateFilter, closeLedgerAddModal, closeLedgerEntryDetailModal, deleteFromLedgerEntryDetailModal, deletePurchaseHistoryRecord, openHistoryCalendarForDate, openHistoryMonthJumpPicker, openLedgerAddModal, openLedgerEntryDetailModal, openMaintDetailFromCalendar, openMonthFromYearGrid, reloadHistoryRecordToCounter, saveCurrentCartToHistory, saveLedgerAddModal, saveLedgerEntryDetailModal, selectLedgerAddType, selectLedgerDetailType, selectLedgerDetailWashType, setHistoryCalendarViewMode, setHistoryLedgerFilter, toggleHistoryCalendarDay, toggleHistoryCarScope } from "./ledger_calendar.js";
import { closeDeleteConfirmModal, closeMaintLogAddModal, closeMpcDatePicker, executePendingDeleteAction, openCycleSettingFromDetail, openMaintDetailScreen, openMaintLogAddModal, openMpcDatePicker, pickMpcDpDay, pickMpcDpMonth, pickMpcDpYear, requestDeleteMaintDetailLog, saveNewMaintLogEntry, selectMpcDpToday, selectWashTypeChip, shiftMpcDatePickerMonth, toggleMpcDpView } from "./maint_detail.js";
import { addQuickKm, closeMaintEditModal, closeSpecEditModal, fillMaintEditWithToday, openMaintEditModal, openSpecEditModal, quickMarkMaintDoneToday, renderHomeKmDeltaBadge, saveHomeKmValue, saveHomeTireSpec, saveMaintEditModal, saveSpecEditModal, setActiveCarFuelType, setMaintExpensePeriod, setMaintFilterMode, toggleHideMaintItem, toggleMaintGroupAccordion, toggleMaintSortOrder } from "./maint_tab.js";
import { closeFullPageWindow, closeModalOnBg, closeSideMenuDrawer, closeSideMenuOnBg, handleFullPageBack, openFullPageWindow, openSideMenuDrawer, switchTab } from "./navigation.js";
import { closeBarcodeScannerModal, confirmStopCameraScan, dismissStopCameraPrompt, handleBarcodePhotoUploadScan, handleScannerViewfinderClick, openBarcodeScannerModal, processScannedBarcode, resetAllVerifiedStates, scanOneCountForItem, startRealCameraScan } from "./scanner.js";
import { addOrUpdateCounterCartItem, addQuickPartFromCounterTab, cancelCartSelectionMode, CART_LONG_PRESS_MS, changeCartQty, clearAllCartItems, closeMechanicSummaryModal, closePhoneBriefModal, deleteSelectedCartItems, enterCartSelectionWithItem, openDetailModal, openMechanicSummaryModal, openPhoneBriefModal, removeFromCart, shareCartListNative, swapCartEntryToImproved, toggleCartItemSelection, toggleCounterCardExpand, toggleCounterPurchased, togglePhoneBriefCalled, toggleSelectAllCartItems, updateCartItemManualPrice } from "./tab_counter.js";
import { addSingleSetItemToCounter, addWholeMaintSetToCounter, applySupersessionInRegModal, closeConfirmDeleteSetModal, closeCreateMaintSetModal, closePartCaptureOcrModal, confirmCreateMaintSet, confirmExecuteDeleteMaintSet, createInlineSetFromPartModal, deleteItemFromMaintSet, deleteMaintSetGroup, extractCandidatePartNumbersFromText, onRegPartNoLiveCheck, openCreateMaintSetModal, openPartCaptureOcrModal, readClipboardForPartRegistration, saveVerifiedPartToSet, selectClipboardCandidatePn, selectRegPartSourceOption, selectRegTargetSetOption, toggleAllMaintSetsAccordion, toggleInlineQuickSetCreator, toggleMaintSetAccordion, toggleRegPartSourceAccordion, toggleRegTargetSetAccordion } from "./tab_sets.js";
import { copySinglePartNo, copyVinToClipboard, formatCommaInputElement } from "./utils_common.js";
import { filterWizardGlobalModels, filterWizardModels, finishPostAddCarSetup, goAddCarWizardStep, handleVinSearch, onWizardVinInput, quickPickWizardModel, registerNewVehicle, requestDeleteMyCar, selectAllVehiclesMode, selectMyCar, selectWizardBrand, selectWizardFuelType, selectWizardModel, selectWizardSegment, selectWizardYear, toggleVinDecodeAccordion } from "./vin_and_garage.js";

    // =========================================================================
    // 모든 클릭 · 입력 · 변경 · 포커스 · 이미지 폴백 이벤트를 data-* 속성 기반으로 안전하게 위임 처리합니다.
    // =========================================================================

    export function closestElementWithAttr(target, selector) {
      const el = target && target.nodeType === 1 ? target : (target ? target.parentElement : null);
      return el && typeof el.closest === "function" ? el.closest(selector) : null;
    }

    export const MPC_DELEGATED_ACTIONS = {
      // 내비게이션 · 드로어 · 풀페이지 · 모달 공통
      openSideMenuDrawer: () => openSideMenuDrawer(),
      closeSideMenuDrawer: () => closeSideMenuDrawer(),
      closeSideMenuOnBg: (_el, ev) => closeSideMenuOnBg(ev),
      switchTab: (el) => switchTab(el.dataset.tab),
      openFullPage: (el) => openFullPageWindow(el.dataset.screen),
      handleFullPageBack: () => handleFullPageBack(),
      closeFullPageAndOpenOcr: () => { closeFullPageWindow(); openPartCaptureOcrModal(); },
      closeModalBg: (el, ev) => {
        if (el.dataset.modal) {
          closeModalOnBg(ev, el.dataset.modal);
        }
      },

      // 홈 탭 · VIN · 주행거리 · 타이어 · 제원
      clearVinInput: () => clearVinInput(),
      handleVinSearch: () => handleVinSearch(),
      toggleVinDecodeAccordion: () => toggleVinDecodeAccordion(),
      saveHomeKmValue: () => saveHomeKmValue(),
      addQuickKm: (el) => addQuickKm(Number(el.dataset.km)),
      saveHomeTireSpec: () => saveHomeTireSpec(),
      openSpecEditModal: () => openSpecEditModal(),
      closeSpecEditModal: () => closeSpecEditModal(),
      saveSpecEditModal: () => saveSpecEditModal(),

      // 차량 추가 마법사 · 차고 관리
      goAddCarWizardStep: (el) => goAddCarWizardStep(Number(el.dataset.step)),
      selectWizardBrand: (el) => selectWizardBrand(el.dataset.brand),
      quickPickWizardModel: (el) => quickPickWizardModel(el.dataset.brand, Number(el.dataset.idx)),
      selectWizardSegment: (el) => selectWizardSegment(el.dataset.seg),
      selectWizardModel: (el) => selectWizardModel(el.dataset.brand, Number(el.dataset.idx)),
      selectWizardYear: (el) => selectWizardYear(Number(el.dataset.year)),
      selectWizardFuelType: (el) => selectWizardFuelType(el.dataset.fuel),
      registerNewVehicle: () => registerNewVehicle(),
      finishPostAddCarSetup: (el) => finishPostAddCarSetup(el.dataset.allow === "1"),
      selectMyCar: (el) => selectMyCar(el.dataset.carId),
      selectAllVehiclesMode: () => selectAllVehiclesMode(),
      switchSavedCar: (el) => {
        selectMyCar(el.dataset.carId);
        closeFullPageWindow();
        switchTab("home");
        showToast((el.dataset.carName || "선택") + " 차량으로 전환했어요");
      },
      requestDeleteMyCar: (el) => requestDeleteMyCar(el.dataset.carId),

      // 내 정비 세트 탭 · 클립보드 품번 등록
      clearPartKeywordInput: () => clearPartKeywordInput(),
      openPartCaptureOcrModal: (el) => openPartCaptureOcrModal(el.dataset.setId || undefined),
      closePartCaptureOcrModal: () => closePartCaptureOcrModal(),
      openCreateMaintSetModal: () => openCreateMaintSetModal(),
      closeCreateMaintSetModal: () => closeCreateMaintSetModal(),
      confirmCreateMaintSet: () => confirmCreateMaintSet(),
      toggleAllMaintSetsAccordion: () => toggleAllMaintSetsAccordion(),
      toggleMaintSetAccordion: (el) => toggleMaintSetAccordion(el.dataset.setId),
      addWholeMaintSetToCounter: (el) => addWholeMaintSetToCounter(el.dataset.setId),
      addSingleSetItemToCounter: (el) => addSingleSetItemToCounter(el.dataset.setId, Number(el.dataset.idx)),
      deleteItemFromMaintSet: (el) => deleteItemFromMaintSet(el.dataset.setId, Number(el.dataset.idx)),
      deleteMaintSetGroup: (el) => deleteMaintSetGroup(el.dataset.setId),
      exportMaintSetShareJson: (el) => exportMaintSetShareJson(el.dataset.setId),
      triggerImportMaintSetShareJson: () => triggerImportMaintSetShareJson(),
      closeConfirmDeleteSetModal: () => closeConfirmDeleteSetModal(),
      confirmExecuteDeleteMaintSet: () => confirmExecuteDeleteMaintSet(),
      readClipboardForPartRegistration: () => readClipboardForPartRegistration(false),
      toggleInlineQuickSetCreator: () => toggleInlineQuickSetCreator(),
      toggleRegTargetSetAccordion: () => toggleRegTargetSetAccordion(),
      selectRegTargetSetOption: (el) => selectRegTargetSetOption(el.dataset.setId),
      createInlineSetFromPartModal: () => createInlineSetFromPartModal(),
      toggleRegPartSourceAccordion: () => toggleRegPartSourceAccordion(),
      selectRegPartSourceOption: (el) => selectRegPartSourceOption(el.dataset.opt),
      selectClipboardCandidatePn: (el) => selectClipboardCandidatePn(el.dataset.pn),
      applySupersessionInRegModal: (el) => applySupersessionInRegModal(
        el.dataset.oldPn || "",
        el.dataset.newPn || "",
        el.dataset.partName || ""
      ),
      saveVerifiedPartToSet: (el) => saveVerifiedPartToSet(el.dataset.alsoCart === "1"),

      // 대리점 제시 · 장바구니 · 부품 상세 · 통화 브리핑 · 정비사 요약
      openDetailModal: (el) => openDetailModal(el.dataset.partId),
      closeDetailModal: () => document.getElementById("detailModal")?.classList.remove("open"),
      addDetailPartToCounter: (el) => {
        addOrUpdateCounterCartItem({
          partId: el.dataset.partId || "",
          partNo: el.dataset.pn || "",
          name: el.dataset.name || "순정부품",
          qty: 1,
          price: Math.max(0, Number(el.dataset.price) || 0)
        });
        document.getElementById("detailModal")?.classList.remove("open");
        updateAllViews();
        showToast("대리점 제시 목록에 담았어요");
      },
      copyCurrentVin: () => copyVinToClipboard(document.getElementById("vinInput")?.value || ""),
      copySinglePartNo: (el) => copySinglePartNo(el.dataset.pn || ""),
      addQuickPartFromCounterTab: () => addQuickPartFromCounterTab(),
      toggleCounterCardExpand: (el) => toggleCounterCardExpand(el.dataset.partId || ""),
      toggleCartItemSelection: (el) => toggleCartItemSelection(el.dataset.partId || ""),
      toggleSelectAllCartItems: () => toggleSelectAllCartItems(),
      deleteSelectedCartItems: () => deleteSelectedCartItems(),
      cancelCartSelectionMode: () => cancelCartSelectionMode(),
      removeFromCart: (el) => removeFromCart(Number(el.dataset.idx)),
      toggleCounterPurchased: (el) => toggleCounterPurchased(Number(el.dataset.idx)),
      swapCartEntryToImproved: (el) => swapCartEntryToImproved(Number(el.dataset.idx), el.dataset.newPn || ""),
      changeCartQty: (el) => changeCartQty(Number(el.dataset.idx), Number(el.dataset.delta)),
      clearAllCartItems: () => clearAllCartItems(),
      saveCurrentCartToHistory: () => saveCurrentCartToHistory(),
      shareCartListNative: () => shareCartListNative(),
      openMechanicSummaryModal: () => openMechanicSummaryModal(),
      closeMechanicSummaryModal: () => closeMechanicSummaryModal(),
      openPhoneBriefModal: () => openPhoneBriefModal(),
      togglePhoneBriefCalled: (el) => togglePhoneBriefCalled(Number(el.dataset.idx)),
      closePhoneBriefModal: () => closePhoneBriefModal(),

      openBarcodeScannerModal: () => openBarcodeScannerModal(),
      closeBarcodeScannerModal: () => closeBarcodeScannerModal(),
      resetAllVerifiedStates: () => resetAllVerifiedStates(),
      startRealCameraScan: () => startRealCameraScan(),
      handleScannerViewfinderClick: () => handleScannerViewfinderClick(),
      dismissStopCameraPrompt: () => dismissStopCameraPrompt(),
      confirmStopCameraScan: () => confirmStopCameraScan(),
      scanManualBarcodeInput: () => processScannedBarcode(document.getElementById("barcodeManualInput")?.value || ""),
      scanOneCountForItem: (el) => scanOneCountForItem(Number(el.dataset.idx)),

      // 정비 탭 · 정비 상세 · 타임라인 · 주기/기록 모달 · 삭제 확인 모달 · 커스텀 날짜선택기
      setActiveCarFuelType: (el) => setActiveCarFuelType(el.dataset.fuel),
      setMaintExpensePeriod: (el) => setMaintExpensePeriod(el.dataset.period),
      toggleMaintSortOrder: () => toggleMaintSortOrder(),
      setMaintFilterMode: (el) => setMaintFilterMode(el.dataset.mode),
      toggleMaintGroupAccordion: (el) => toggleMaintGroupAccordion(el.dataset.group),
      openMaintDetailScreen: (el) => openMaintDetailScreen(el.dataset.key, el.dataset.np === "1"),
      openCycleSettingFromDetail: () => openCycleSettingFromDetail(),
      openMaintEditModal: (el) => openMaintEditModal(el.dataset.key),
      closeMaintEditModal: () => closeMaintEditModal(),
      fillMaintEditWithToday: () => fillMaintEditWithToday(),
      saveMaintEditModal: () => saveMaintEditModal(),
      toggleHideMaintItem: (el) => toggleHideMaintItem(el.dataset.key),
      quickMarkMaintDoneToday: (el) => quickMarkMaintDoneToday(el.dataset.key),
      openMaintLogAddModal: (el) => openMaintLogAddModal(el.dataset.key, el.dataset.np === "1"),
      closeMaintLogAddModal: () => closeMaintLogAddModal(),
      selectWashTypeChip: (el) => selectWashTypeChip(el.dataset.wash),
      saveNewMaintLogEntry: () => saveNewMaintLogEntry(),
      requestDeleteMaintDetailLog: (el) => requestDeleteMaintDetailLog(
        el.dataset.key || "",
        el.dataset.np === "1",
        Number(el.dataset.idx),
        el.dataset.logId || "",
        el.dataset.source || "",
        el.dataset.rawId || "",
        el.dataset.carId || ""
      ),
      closeDeleteConfirmModal: () => closeDeleteConfirmModal(),
      executePendingDeleteAction: () => executePendingDeleteAction(),
      openMpcDatePicker: (el) => openMpcDatePicker(el.dataset.inputId),
      closeMpcDatePicker: () => closeMpcDatePicker(),
      shiftMpcDatePickerMonth: (el) => shiftMpcDatePickerMonth(Number(el.dataset.delta), el.dataset.dir || ""),
      toggleMpcDpView: (el) => toggleMpcDpView(el.dataset.view),
      selectMpcDpToday: () => selectMpcDpToday(),
      pickMpcDpYear: (el) => pickMpcDpYear(Number(el.dataset.year)),
      pickMpcDpMonth: (el) => pickMpcDpMonth(Number(el.dataset.month)),
      pickMpcDpDay: (el) => pickMpcDpDay(Number(el.dataset.day)),

      // 차계부 통합 달력
      setHistoryCalendarViewMode: (el) => setHistoryCalendarViewMode(el.dataset.mode),
      changeHistoryNav: (el) => changeHistoryNav(Number(el.dataset.delta)),
      openHistoryMonthJumpPicker: () => openHistoryMonthJumpPicker(),
      openMonthFromYearGrid: (el) => openMonthFromYearGrid(Number(el.dataset.month)),
      toggleHistoryCalendarDay: (el) => toggleHistoryCalendarDay(el.dataset.date),
      clearHistoryDateFilter: () => clearHistoryDateFilter(),
      toggleHistoryCarScope: () => toggleHistoryCarScope(),
      setHistoryLedgerFilter: (el) => setHistoryLedgerFilter(el.dataset.cat),
      openLedgerAddModal: () => openLedgerAddModal(),
      closeLedgerAddModal: () => closeLedgerAddModal(),
      selectLedgerAddType: (el) => selectLedgerAddType(el.dataset.ltype),
      saveLedgerAddModal: () => saveLedgerAddModal(),
      openMaintDetailFromCalendar: (el) => openMaintDetailFromCalendar(el.dataset.carId, el.dataset.key, el.dataset.np === "1"),
      openHistoryCalendarForDate: (el) => openHistoryCalendarForDate(el.dataset.date || ""),
      openLedgerEntryDetailModal: (el) => openLedgerEntryDetailModal(
        el.dataset.source || "",
        el.dataset.carId || "",
        el.dataset.key || "",
        Number(el.dataset.idx),
        el.dataset.logId || "",
        el.dataset.rawId || ""
      ),
      closeLedgerEntryDetailModal: () => closeLedgerEntryDetailModal(),
      selectLedgerDetailType: (el) => selectLedgerDetailType(el.dataset.ltype),
      selectLedgerDetailWashType: (el) => selectLedgerDetailWashType(el.dataset.wtype),
      saveLedgerEntryDetailModal: () => saveLedgerEntryDetailModal(),
      deleteFromLedgerEntryDetailModal: () => deleteFromLedgerEntryDetailModal(),
      reloadHistoryRecordToCounter: (el) => reloadHistoryRecordToCounter(el.dataset.rawId),
      deletePurchaseHistoryRecord: (el) => deletePurchaseHistoryRecord(el.dataset.rawId),

      // WPC 허브 · 설정 · 백업 · 초기화 · 약관/문의
      openExternalWpcWithVin: () => openExternalWpcWithVin(),
      openExternalUrl: (el) => openExternalUrl(el.dataset.url),
      addFromWpcBridge: () => addFromWpcBridge(),
      setAppThemeMode: (el) => setAppThemeMode(el.dataset.themeMode),
      setAppFontScale: (el) => setAppFontScale(el.dataset.scale),
      toggleSetting: (el) => toggleSetting(el.dataset.setting),
      triggerTestNotification: (el) => triggerTestNotification(el.dataset.notifType),
      setHomeHeroStyle: (el) => setHomeHeroStyle(el.dataset.heroStyle),
      triggerCarPhotoUpload: () => triggerCarPhotoUpload(),
      resetCarCustomPhoto: () => resetCarCustomPhoto(),
      saveActiveCarPlateNumber: () => saveActiveCarPlateNumber(),
      openSettingsForPlate: () => openSettingsForPlate(),
      openSettingsForHeroStyle: () => openSettingsForHeroStyle(),
      exportAppDataJson: () => exportAppDataJson(),
      triggerImportAppDataJson: () => triggerImportAppDataJson(),
      copyOfficialSupportEmail: () => copyOfficialSupportEmail(),
      resetFactoryDefaults: () => resetFactoryDefaults(),
      closeFactoryResetModal: () => closeFactoryResetModal(),
      confirmFactoryResetNow: () => confirmFactoryResetNow(),
      closeFactoryResetDoneModal: () => closeFactoryResetDoneModal(),
      submitUserInquiry: () => submitUserInquiry()
    };

    let _suppressCartClickUntil = 0;
    let _suppressCartClickPartId = "";

    export function dispatchDelegatedClick(ev) {
      if (_suppressCartClickUntil > Date.now()) {
        const card = closestElementWithAttr(ev.target, ".mpc-cart-dropdown-card");
        if (card && card.getAttribute("data-cart-part-id") === _suppressCartClickPartId) {
          _suppressCartClickUntil = 0;
          _suppressCartClickPartId = "";
          return;
        }
      }
      const el = closestElementWithAttr(ev.target, "[data-action], [data-stop-click]");
      if (!el) return;
      if (el.hasAttribute("data-stop-click") && !el.hasAttribute("data-action")) {
        return;
      }
      if (el.dataset.selfOnly === "1" && ev.target !== el) {
        return;
      }
      const action = el.dataset.action;
      const handler = action ? MPC_DELEGATED_ACTIONS[action] : null;
      if (typeof handler === "function") {
        handler(el, ev);
      }
    }

    let _mpcGlobalEventsBound = false;

    export function bindGlobalDelegatedEvents() {
      if (_mpcGlobalEventsBound) return;
      if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
      _mpcGlobalEventsBound = true;

      // 0) Pretendard 웹폰트 비동기 활성화 (CSP onload 인라인 핸들러 대체)
      const fontLink = document.getElementById("pretendardFontCss");
      if (fontLink) {
        if (fontLink.sheet) {
          fontLink.media = "all";
        } else if (typeof fontLink.addEventListener === "function") {
          fontLink.addEventListener("load", () => { fontLink.media = "all"; });
        }
      }

      // 1) 클릭 이벤트 단일 위임
      document.addEventListener("click", dispatchDelegatedClick);

      document.addEventListener("input", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.dataset && t.dataset.commaInput === "1") {
          formatCommaInputElement(t);
        }
        if (!t.id) return;
        if (t.id === "vinInput") onVinInputChange(t.value);
        else if (t.id === "homeCurrentKmInput") renderHomeKmDeltaBadge();
        else if (t.id === "partKeyword") onPartKeywordInput(t);
        else if (t.id === "ocrPasteTextInput") extractCandidatePartNumbersFromText(t.value);
        else if (t.id === "regPartNoInput") onRegPartNoLiveCheck(t.value);
        else if (t.id === "wizardGlobalSearchInput") filterWizardGlobalModels(t.value);
        else if (t.id === "wizardModelSearchInput") filterWizardModels(t.value);
        else if (t.id === "newCarVinInput") onWizardVinInput(t.value);
      });

      // 3) 변경(change) 이벤트 위임
      document.addEventListener("change", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.id === "homeTireQuickSelect") {
          if (t.value) {
            const inp = document.getElementById("homeTireSizeInput");
            if (inp) inp.value = t.value;
            saveHomeTireSpec();
            t.value = "";
          }
        } else if (t.id === "importBackupJsonFileInput") {
          handleImportAppDataJson(ev);
        } else if (t.id === "barcodePhotoFallbackFile") {
          handleBarcodePhotoUploadScan(ev);
        } else if (t.id === "carCustomPhotoFileInput") {
          handleCarCustomPhotoChange(ev);
        } else if (t.dataset && t.dataset.onchange === "cartManualPrice") {
          updateCartItemManualPrice(Number(t.dataset.idx), t.value);
        }
      });

      // 4) 키보드(Enter · Space) 이벤트 위임
      document.addEventListener("keydown", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.id === "barcodeManualInput" && ev.key === "Enter") {
          processScannedBarcode(t.value);
          return;
        }
        if ((ev.key === "Enter" || ev.key === " ") && t.getAttribute && t.getAttribute("role") === "button" && t.dataset && t.dataset.action) {
          ev.preventDefault();
          dispatchDelegatedClick({ target: t, stopPropagation: () => {} });
        }
      });

      // 5) 포커스(하단 가림 방지 스마트 스크롤 & 날짜 읽기전용 블러) 위임
      document.addEventListener("focusin", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.dataset && t.dataset.noFocus === "1") {
          if (typeof t.blur === "function") t.blur();
        } else if (((t.dataset && t.dataset.kbScroll === "1") || isKeyboardTextInput(t)) && typeof ensureInputVisibleOnKeyboard === "function") {
          ensureInputVisibleOnKeyboard(t);
        }
      });

      // 6) 이미지 로드 실패 폴백 처리 (error 이벤트는 버블링되지 않으므로 캡처 단계에서 위임)
      document.addEventListener("error", (ev) => {
        const img = ev.target;
        if (!img || img.tagName !== "IMG" || !img.dataset) return;
        const fallbackDisplay = img.dataset.imgFallback;
        if (!fallbackDisplay) return;
        img.style.display = "none";
        if (img.nextElementSibling) {
          img.nextElementSibling.style.display = fallbackDisplay;
        }
      }, true);

      // 7) Apple Fluid 0ms 즉시 눌림 반응(pointerdown 즉시 .mpc-pressed 부여, 스크롤/해제 시 즉시 복원)
      const pressTargetSel = [
        "button",
        '[role="button"]',
        ".menu-row-item",
        ".hero-car-tag",
        ".catalog-car-mini-bar",
        ".maint-acc-header",
        ".set-acc-header",
        ".maint-subitem-row",
        ".mpc-saved-car-card",
        ".brand-mark-wrap",
        ".car-wizard-step-pill",
        ".home-maint-unified-card",
        ".bento-action-tile",
        ".brand-pick-card-lg",
        ".model-pick-btn",
        ".year-pick-btn",
        ".cal-day-cell",
        ".cal-year-cell",
        ".mpc-vin-summary-bar"
      ].join(", ");

      let activePressEl = null;
      let pressStartX = 0;
      let pressStartY = 0;
      let cartLongPressTimer = null;
      let cartLongPressStartX = 0;
      let cartLongPressStartY = 0;

      const clearCartLongPress = () => {
        if (cartLongPressTimer) {
          clearTimeout(cartLongPressTimer);
          cartLongPressTimer = null;
        }
      };

      const releaseActivePress = () => {
        clearCartLongPress();
        if (activePressEl) {
          activePressEl.classList.remove("mpc-pressed");
          activePressEl = null;
        }
      };

      document.addEventListener("pointerdown", (ev) => {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        clearCartLongPress();
        const cartCard = closestElementWithAttr(ev.target, ".mpc-cart-dropdown-card");
        const isInputTarget = Boolean(closestElementWithAttr(ev.target, "input, textarea, select"));
        if (cartCard && !isInputTarget) {
          const partId = cartCard.getAttribute("data-cart-part-id") || "";
          if (partId) {
            cartLongPressStartX = ev.clientX || 0;
            cartLongPressStartY = ev.clientY || 0;
            cartLongPressTimer = setTimeout(() => {
              cartLongPressTimer = null;
              _suppressCartClickUntil = Date.now() + 500;
              _suppressCartClickPartId = partId;
              enterCartSelectionWithItem(partId);
            }, CART_LONG_PRESS_MS);
          }
        }
        const el = closestElementWithAttr(ev.target, pressTargetSel);
        if (!el || el.disabled || el.classList.contains("is-disabled")) return;
        if (activePressEl) activePressEl.classList.remove("mpc-pressed");
        activePressEl = el;
        pressStartX = ev.clientX || 0;
        pressStartY = ev.clientY || 0;
        el.classList.add("mpc-pressed");
      }, { passive: true });

      document.addEventListener("pointermove", (ev) => {
        if (cartLongPressTimer) {
          const cdx = (ev.clientX || 0) - cartLongPressStartX;
          const cdy = (ev.clientY || 0) - cartLongPressStartY;
          if (Math.hypot(cdx, cdy) > 10) {
            clearCartLongPress();
          }
        }
        if (!activePressEl) return;
        const dx = (ev.clientX || 0) - pressStartX;
        const dy = (ev.clientY || 0) - pressStartY;
        if (Math.hypot(dx, dy) > 8) {
          activePressEl.classList.remove("mpc-pressed");
          activePressEl = null;
        }
      }, { passive: true });

      document.addEventListener("pointerup", releaseActivePress, { passive: true });
      document.addEventListener("pointercancel", releaseActivePress, { passive: true });
      document.addEventListener("scroll", releaseActivePress, true);
      document.addEventListener("contextmenu", (ev) => {
        if (closestElementWithAttr(ev.target, ".mpc-cart-dropdown-card")) {
          ev.preventDefault();
        }
      });
    }
