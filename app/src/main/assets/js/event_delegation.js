/* 파츠노트 - 전역 이벤트 위임 라우터 (CSP script-src 'unsafe-inline' 완전 제거 대응) */
import { updateAllViews } from "./view_sync.js";
import { exportAppDataJson, exportMaintSetShareJson, handleImportAppDataJson, triggerImportAppDataJson, triggerImportMaintSetShareJson } from "./backup_manager.js";
import { clearPartKeywordInput, clearVinInput, ensureInputVisibleOnKeyboard, isKeyboardTextInput, onPartKeywordInput, onVinInputChange, showToast } from "./core_store.js";
import { addFromWpcBridge, closeFactoryResetDoneModal, closeFactoryResetModal, confirmFactoryResetNow, copyOfficialSupportEmail, handleCarCustomPhotoChange, openExternalUrl, openExternalWpcWithVin, openSettingsForHeroStyle, openSettingsForPlate, resetCarCustomPhoto, resetFactoryDefaults, saveActiveCarPlateNumber, setAppFontScale, setAppThemeMode, setHomeHeroStyle, submitUserInquiry, toggleSetting, triggerCarPhotoUpload, triggerTestNotification } from "./drawer_settings.js";
import { changeHistoryNav, clearHistoryDateFilter, closeLedgerAddModal, closeLedgerEntryDetailModal, deleteFromLedgerEntryDetailModal, deletePurchaseHistoryRecord, openHistoryCalendarForDate, openHistoryMonthJumpPicker, openLedgerAddModal, openLedgerEntryDetailModal, openMaintDetailFromCalendar, openMonthFromYearGrid, reloadHistoryRecordToCounter, saveCurrentCartToHistory, saveLedgerAddModal, saveLedgerEntryDetailModal, selectLedgerAddType, selectLedgerDetailType, selectLedgerDetailWashType, setHistoryCalendarViewMode, setHistoryLedgerFilter, toggleHistoryCalendarDay, toggleHistoryCarScope } from "./ledger_calendar.js";
import { closeDeleteConfirmModal, closeMaintLogAddModal, closeMpcDatePicker, executePendingDeleteAction, openCycleSettingFromDetail, openMaintDetailScreen, openMaintLogAddModal, openMpcDatePicker, pickMpcDpDay, pickMpcDpMonth, pickMpcDpYear, requestDeleteMaintDetailLog, saveNewMaintLogEntry, selectMpcDpToday, selectWashTypeChip, shiftMpcDatePickerMonth, toggleMpcDpView } from "./maint_detail.js";
import { addQuickKm, cancelOdometerConfirmModal, closeMaintEditModal, closeSpecEditModal, confirmOdometerUpdateAndSave, fillMaintEditWithToday, openMaintEditModal, openSpecEditModal, quickMarkMaintDoneToday, renderHomeKmDeltaBadge, saveHomeKmValue, saveHomeTireSpec, saveMaintEditModal, saveSpecEditModal, setActiveCarFuelType, setMaintExpensePeriod, setMaintFilterMode, toggleHideMaintItem, toggleMaintGroupAccordion, toggleMaintSortOrder } from "./maint_tab.js";
import { closeFullPageWindow, closeModalOnBg, closeSideMenuDrawer, closeSideMenuOnBg, handleFullPageBack, openFullPageWindow, openSideMenuDrawer, switchTab } from "./navigation.js";
import { closeBarcodeScannerModal, confirmStopCameraScan, dismissStopCameraPrompt, handleBarcodePhotoUploadScan, handleScannerViewfinderClick, openBarcodeScannerModal, processScannedBarcode, resetAllVerifiedStates, scanOneCountForItem, startRealCameraScan } from "./scanner.js";
import { addOrUpdateCounterCartItem, addQuickPartFromCounterTab, cancelCartSelectionMode, enterCartSelectionMode, CART_LONG_PRESS_MS, changeCartQty, clearAllCartItems, closeMechanicSummaryModal, closePhoneBriefModal, deleteSelectedCartItems, enterCartSelectionWithItem, openDetailModal, openMechanicSummaryModal, openPhoneBriefModal, removeFromCart, shareCartListNative, swapCartEntryToImproved, toggleCartItemSelection, toggleCounterCardExpand, toggleCounterPurchased, togglePhoneBriefCalled, toggleSelectAllCartItems, updateCartItemManualPrice } from "./tab_counter.js";
import { addSingleSetItemToCounter, addWholeMaintSetToCounter, applySupersessionInRegModal, closeConfirmDeleteSetModal, closeCreateMaintSetModal, closePartCaptureOcrModal, confirmCreateMaintSet, confirmExecuteDeleteMaintSet, createInlineSetFromPartModal, deleteItemFromMaintSet, deleteMaintSetGroup, extractCandidatePartNumbersFromText, onRegPartNoLiveCheck, openCreateMaintSetModal, openPartCaptureOcrModal, readClipboardForPartRegistration, renderMyMaintSetsView, requestDeleteSetItem, saveVerifiedPartToSet, selectClipboardCandidatePn, selectRegPartSourceOption, selectRegTargetSetOption, toggleAllMaintSetsAccordion, toggleInlineQuickSetCreator, toggleMaintSetAccordion, toggleRegPartSourceAccordion, toggleRegTargetSetAccordion } from "./tab_sets.js";
import { clearFieldInlineError, copySinglePartNo, copyVinToClipboard, formatCommaInputElement } from "./utils_common.js";
import { filterWizardGlobalModels, filterWizardModels, finishPostAddCarSetup, goAddCarWizardStep, handleVinSearch, onWizardCarNameInput, onWizardVinInput, quickPickWizardModel, registerNewVehicle, requestDeleteMyCar, selectAllVehiclesMode, selectMyCar, selectWizardBrand, selectWizardFuelType, selectWizardModel, selectWizardSegment, selectWizardYear, toggleVinDecodeAccordion } from "./vin_and_garage.js";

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
      finishPostAddCarSetup: (el) => finishPostAddCarSetup(el.dataset.allow === "1", el.dataset.skip === "1"),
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
      clearPartKeywordInput: () => { clearPartKeywordInput(); renderMyMaintSetsView(); },
      openPartCaptureOcrModal: (el) => openPartCaptureOcrModal(el.dataset.setId || undefined, el.dataset.sourceHint || ""),
      closePartCaptureOcrModal: () => closePartCaptureOcrModal(),
      openCreateMaintSetModal: () => openCreateMaintSetModal(),
      closeCreateMaintSetModal: () => closeCreateMaintSetModal(),
      confirmCreateMaintSet: () => confirmCreateMaintSet(),
      toggleAllMaintSetsAccordion: () => toggleAllMaintSetsAccordion(),
      toggleMaintSetAccordion: (el) => toggleMaintSetAccordion(el.dataset.setId),
      addWholeMaintSetToCounter: (el) => addWholeMaintSetToCounter(el.dataset.setId),
      addSingleSetItemToCounter: (el) => addSingleSetItemToCounter(el.dataset.setId, Number(el.dataset.idx)),
      requestDeleteSetItem: (el) => requestDeleteSetItem(el.dataset.setId, Number(el.dataset.idx)),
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
      closeDetailModal: () => { const m = document.getElementById("detailModal"); if (m) m.classList.remove("open"); },
      addDetailPartToCounter: (el) => {
        addOrUpdateCounterCartItem({
          partId: el.dataset.partId || "",
          partNo: el.dataset.pn || "",
          name: el.dataset.name || "순정부품",
          qty: 1,
          price: Math.max(0, Number(el.dataset.price) || 0)
        });
        { const m = document.getElementById("detailModal"); if (m) m.classList.remove("open"); }
        updateAllViews();
        showToast("대리점 제시 목록에 담았어요");
      },
      copyCurrentVin: () => { const inp = document.getElementById("vinInput"); copyVinToClipboard(inp ? inp.value : ""); },
      copySinglePartNo: (el) => copySinglePartNo(el.dataset.pn || ""),
      addQuickPartFromCounterTab: () => addQuickPartFromCounterTab(),
      toggleCounterCardExpand: (el) => toggleCounterCardExpand(el.dataset.partId || ""),
      toggleCartItemSelection: (el) => toggleCartItemSelection(el.dataset.partId || ""),
      toggleSelectAllCartItems: () => toggleSelectAllCartItems(),
      deleteSelectedCartItems: () => deleteSelectedCartItems(),
      cancelCartSelectionMode: () => cancelCartSelectionMode(),
      enterCartSelectionMode: () => enterCartSelectionMode(),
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
      scanManualBarcodeInput: () => { const inp = document.getElementById("barcodeManualInput"); processScannedBarcode(inp ? inp.value : "", { fromManual: true }); },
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
      confirmOdometerUpdateAndSave: () => confirmOdometerUpdateAndSave(),
      cancelOdometerConfirmModal: () => cancelOdometerConfirmModal(),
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

    // 장바구니 롱프레스로 선택 모드가 켜진 직후, 손가락을 뗄 때 발생하는 클릭을 대상과 무관하게 1회 차단합니다.
    // (선택 바가 카드 위에 삽입되며 레이아웃이 밀려, 뗀 위치의 '취소'·'선택 삭제' 버튼이 눌리던 문제 방지)
    let _cartLongPressFired = false;
    let _suppressCartClickUntil = 0;

    export function markCartLongPressFired() {
      _cartLongPressFired = true;
      _suppressCartClickUntil = Date.now() + 10000;
    }

    export function releaseCartLongPressClickGuard() {
      if (!_cartLongPressFired) return;
      _cartLongPressFired = false;
      // 손을 뗀 직후 이어지는 click 이벤트까지만 차단
      _suppressCartClickUntil = Date.now() + 450;
    }

    // 새 터치/클릭 제스처가 시작되면(손을 이미 뗀 뒤) 이전 롱프레스의 클릭 차단을 해제해, 사용자의 다음 탭이 먹히지 않도록 합니다.
    export function clearCartClickGuardOnNewGesture() {
      if (_cartLongPressFired) return;
      _suppressCartClickUntil = 0;
    }

    export function dispatchDelegatedClick(ev) {
      if (_suppressCartClickUntil > Date.now()) {
        _suppressCartClickUntil = 0;
        _cartLongPressFired = false;
        if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
        if (ev && typeof ev.stopPropagation === "function") ev.stopPropagation();
        return;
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
        try {
          handler(el, ev);
        } catch (err) {
          console.error("Action error:", action, err);
        } finally {
          if (!_cartLongPressFired && _suppressCartClickUntil > 0 && _suppressCartClickUntil <= Date.now()) {
            _suppressCartClickUntil = 0;
          }
        }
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

      document.addEventListener("compositionstart", (ev) => {
        const t = ev.target;
        if (!t || !t.id) return;
        if ((t.id === "vinInput" || t.id === "newCarVinInput") && t.dataset) {
          t.dataset.composing = "1";
        }
      });

      document.addEventListener("compositionend", (ev) => {
        const t = ev.target;
        if (!t || !t.id) return;
        if (t.id === "vinInput" || t.id === "newCarVinInput") {
          if (t.dataset) t.dataset.composing = "0";
          if (t.id === "vinInput") onVinInputChange(t.value, { isComposing: false });
          else onWizardVinInput(t.value, { isComposing: false });
        }
      });

      document.addEventListener("input", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.dataset && t.dataset.commaInput === "1") {
          formatCommaInputElement(t);
        }
        if (t.classList && t.classList.contains("is-invalid") && t.id !== "vinInput" && t.id !== "newCarVinInput") {
          if (t.id === "homeCurrentKmInput") clearFieldInlineError(t, "homeKmErrorWrap");
          else if (t.id === "homeTireSizeInput" || t.id === "homeTirePsiInput") clearFieldInlineError(t, "homeTireErrorWrap");
          else clearFieldInlineError(t);
        }
        if (!t.id) return;
        const isComp = Boolean(ev.isComposing || (t.dataset && t.dataset.composing === "1"));
        if (t.id === "vinInput") onVinInputChange(t.value, { isComposing: isComp });
        else if (t.id === "homeCurrentKmInput") renderHomeKmDeltaBadge();
        else if (t.id === "partKeyword") { onPartKeywordInput(t); renderMyMaintSetsView(); }
        else if (t.id === "ocrPasteTextInput") extractCandidatePartNumbersFromText(t.value);
        else if (t.id === "regPartNoInput") onRegPartNoLiveCheck(t.value);
        else if (t.id === "wizardGlobalSearchInput") filterWizardGlobalModels(t.value);
        else if (t.id === "wizardModelSearchInput") filterWizardModels(t.value);
        else if (t.id === "newCarNameInput") onWizardCarNameInput(t.value);
        else if (t.id === "newCarVinInput") onWizardVinInput(t.value, { isComposing: isComp });
      });

      // 3) 변경(change) 이벤트 위임
      document.addEventListener("change", (ev) => {
        const t = ev.target;
        if (!t) return;
        if (t.id === "homeTireQuickSelect") {
          if (t.value) {
            clearFieldInlineError("homeTireSizeInput", "homeTireErrorWrap");
            clearFieldInlineError("homeTirePsiInput", "homeTireErrorWrap");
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
          processScannedBarcode(t.value, { fromManual: true });
          return;
        }
        if ((ev.key === "Enter" || ev.key === " ") && t.getAttribute && t.getAttribute("role") === "button" && t.dataset && t.dataset.action) {
          ev.preventDefault();
          dispatchDelegatedClick({ target: t, stopPropagation: () => {} });
        }
      });

      const notifyNativeAsciiIme = (prefer) => {
        try {
          if (typeof window !== "undefined" && window.AndroidBridge && typeof window.AndroidBridge.setPreferAsciiIme === "function") {
            window.AndroidBridge.setPreferAsciiIme(Boolean(prefer));
          }
        } catch (_e) {}
      };

      const ASCII_IME_FIELD_IDS = new Set([
        "vinInput",
        "newCarVinInput",
        "regPartNoInput",
        "regOrigPartNoInput",
        "wpcBridgePartNo",
        "counterQuickPartNo",
        "barcodeManualInput"
      ]);

      // 5) 포커스(하단 가림 방지 스마트 스크롤 & VIN/품번 영문 자판 힌트 & 날짜 읽기전용 블러) 위임
      document.addEventListener("focusin", (ev) => {
        const t = ev.target;
        if (!t) return;
        const isAsciiField = ASCII_IME_FIELD_IDS.has(t.id);
        if (isAsciiField) notifyNativeAsciiIme(true);
        else if (isKeyboardTextInput(t)) notifyNativeAsciiIme(false);
        if (t.dataset && t.dataset.noFocus === "1") {
          if (typeof t.blur === "function") t.blur();
        } else if (((t.dataset && t.dataset.kbScroll === "1") || isKeyboardTextInput(t)) && typeof ensureInputVisibleOnKeyboard === "function") {
          ensureInputVisibleOnKeyboard(t);
        }
      });

      document.addEventListener("focusout", (ev) => {
        const t = ev.target;
        if (!t || !ASCII_IME_FIELD_IDS.has(t.id)) return;
        setTimeout(() => {
          const ae = (typeof document !== "undefined") ? document.activeElement : null;
          if (!ae || !ASCII_IME_FIELD_IDS.has(ae.id)) {
            notifyNativeAsciiIme(false);
          }
        }, 0);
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
      let cartLongPressCard = null;
      let cartLongPressScrollEl = null;
      let cartLongPressScrollTop = 0;
      let cartLongPressTouchCancelled = false;
      const CART_LONG_PRESS_MOVE_TOLERANCE = 12;

      const clearCartLongPress = () => {
        if (cartLongPressTimer) {
          clearTimeout(cartLongPressTimer);
          cartLongPressTimer = null;
        }
        if (cartLongPressCard) {
          cartLongPressCard.classList.remove("is-long-pressing");
          cartLongPressCard = null;
        }
        cartLongPressScrollEl = null;
        cartLongPressTouchCancelled = false;
      };

      const startCartLongPress = (target, x, y) => {
        clearCartLongPress();
        const cartCard = closestElementWithAttr(target, ".mpc-cart-dropdown-card");
        if (!cartCard) return;
        if (closestElementWithAttr(target, "input, textarea, select")) return;
        const partId = cartCard.getAttribute("data-cart-part-id") || "";
        if (!partId) return;
        cartLongPressStartX = x || 0;
        cartLongPressStartY = y || 0;
        cartLongPressCard = cartCard;
        cartLongPressScrollEl = closestElementWithAttr(cartCard, ".tab-view");
        cartLongPressScrollTop = cartLongPressScrollEl ? cartLongPressScrollEl.scrollTop : 0;
        cartCard.classList.add("is-long-pressing");
        cartLongPressTimer = setTimeout(() => {
          cartLongPressTimer = null;
          if (cartLongPressCard) cartLongPressCard.classList.remove("is-long-pressing");
          cartLongPressCard = null;
          cartLongPressScrollEl = null;
          markCartLongPressFired();
          // 시스템 touchcancel 이후에는 touchend가 오지 않으므로 클릭 차단을 손 뗌 대기 없이 짧게 마무리합니다.
          if (cartLongPressTouchCancelled) releaseCartLongPressClickGuard();
          cartLongPressTouchCancelled = false;
          if (activePressEl) {
            activePressEl.classList.remove("mpc-pressed");
            activePressEl = null;
          }
          enterCartSelectionWithItem(partId);
        }, CART_LONG_PRESS_MS);
      };

      const moveCartLongPress = (x, y) => {
        if (!cartLongPressTimer) return;
        const cdx = (x || 0) - cartLongPressStartX;
        const cdy = (y || 0) - cartLongPressStartY;
        if (Math.hypot(cdx, cdy) > CART_LONG_PRESS_MOVE_TOLERANCE) {
          clearCartLongPress();
        }
      };

      const releaseActivePress = () => {
        if (activePressEl) {
          activePressEl.classList.remove("mpc-pressed");
          activePressEl = null;
        }
      };

      const endPointerPress = () => {
        clearCartLongPress();
        releaseCartLongPressClickGuard();
        releaseActivePress();
      };

      // 터치: touch* 이벤트로 롱프레스를 추적합니다.
      // Android WebView는 길게 누르기 제스처 인식 시 pointercancel을 보낼 수 있어, pointer 이벤트만으로는 타이머가 끊깁니다.
      document.addEventListener("touchstart", (ev) => {
        clearCartClickGuardOnNewGesture();
        if (!ev.touches || ev.touches.length !== 1) {
          clearCartLongPress();
          return;
        }
        const t = ev.touches[0];
        startCartLongPress(ev.target, t.clientX, t.clientY);
      }, { passive: true });

      document.addEventListener("touchmove", (ev) => {
        if (!cartLongPressTimer || !ev.touches || ev.touches.length === 0) return;
        moveCartLongPress(ev.touches[0].clientX, ev.touches[0].clientY);
      }, { passive: true });

      document.addEventListener("touchend", endPointerPress, { passive: true });
      // Android WebView는 길게 누르기 제스처(약 0.5초)를 인식하면 손가락을 떼지 않았어도 touchcancel을 보냅니다.
      // 이때 롱프레스 타이머를 끊으면 선택 모드가 절대 발동하지 않으므로, 손가락이 거의 움직이지 않은 상태라면 타이머를 유지합니다.
      // (실제 이동은 touchmove, 스크롤은 scroll 리스너, 다음 터치는 touchstart에서 각각 취소됩니다)
      document.addEventListener("touchcancel", () => {
        if (!cartLongPressTimer) {
          endPointerPress();
        } else {
          cartLongPressTouchCancelled = true;
          releaseActivePress();
        }
      }, { passive: true });

      document.addEventListener("pointerdown", (ev) => {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        clearCartClickGuardOnNewGesture();
        if (ev.pointerType !== "touch") {
          startCartLongPress(ev.target, ev.clientX, ev.clientY);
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
        if (ev.pointerType !== "touch") moveCartLongPress(ev.clientX, ev.clientY);
        if (!activePressEl) return;
        const dx = (ev.clientX || 0) - pressStartX;
        const dy = (ev.clientY || 0) - pressStartY;
        if (Math.hypot(dx, dy) > 8) {
          activePressEl.classList.remove("mpc-pressed");
          activePressEl = null;
        }
      }, { passive: true });

      document.addEventListener("pointerup", (ev) => {
        if (ev.pointerType !== "touch") {
          clearCartLongPress();
          releaseCartLongPressClickGuard();
        }
        releaseActivePress();
      }, { passive: true });

      // 터치의 pointercancel은 롱프레스를 끊지 않습니다(실제 이동·스크롤·손 뗌은 touch*/scroll에서 판단).
      document.addEventListener("pointercancel", (ev) => {
        if (ev.pointerType !== "touch") {
          clearCartLongPress();
          releaseCartLongPressClickGuard();
        }
        releaseActivePress();
      }, { passive: true });

      document.addEventListener("scroll", () => {
        releaseActivePress();
        // 카드가 들어 있는 탭이 실제로 스크롤된 경우에만 롱프레스 취소
        if (cartLongPressTimer) {
          const curTop = cartLongPressScrollEl ? cartLongPressScrollEl.scrollTop : 0;
          if (!cartLongPressScrollEl || Math.abs(curTop - cartLongPressScrollTop) > 4) {
            clearCartLongPress();
          }
        }
      }, true);
      document.addEventListener("contextmenu", (ev) => {
        if (closestElementWithAttr(ev.target, ".mpc-cart-dropdown-card")) {
          ev.preventDefault();
        }
      });
    }
