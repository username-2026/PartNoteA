/* 파츠노트 - 사이드 드로어 · 풀페이지 창 · 120Hz ViewPager 스와이프 · 화면 켜짐 브리지 · 뒤로가기 */
import { flushDirtyTabIfNeeded } from "./view_sync.js";
import { APP_VERSION_FULL, APP_VERSION_SHORT } from "./core_store.js";
import { mountStaticScreenIfNeeded } from "./data_static_docs.js";
import { applyAppThemeMode, refreshInquiryScreenInfo, renderOssLicensesList, syncOfficialSupportEmailBindings, syncSettingsSwitches } from "./drawer_settings.js";
import { renderHistoryCalendarAndList } from "./ledger_calendar.js";
import { cancelOdometerConfirmModal, requestCloseModalWithDirtyCheck } from "./maint_tab.js";
import { stopRealCameraScan } from "./scanner.js";
import { store } from "./store.js";
import { getAddCarWizardStep, goAddCarWizardStep, isAddCarWizardPristine, renderSavedCarsList, resetAddCarWizard } from "./vin_and_garage.js";

    let _drawerCloseTimer = null;
    let _fullPageCloseTimer = null;
    let _addCarReturnScreen = "";
    const DIRTY_GUARD_MODAL_IDS = new Set(["maintEditModal", "maintLogAddModal", "ledgerAddModal", "partCaptureOcrModal"]);

    export function readLiveTranslate(el) {
      if (!el || typeof window === "undefined" || typeof window.getComputedStyle !== "function") {
        return { x: 0, y: 0 };
      }
      const tr = window.getComputedStyle(el).transform;
      if (!tr || tr === "none") return { x: 0, y: 0 };
      if (typeof DOMMatrix === "function") {
        try {
          const m = new DOMMatrix(tr);
          return { x: m.m41 || 0, y: m.m42 || 0 };
        } catch (e) {}
      }
      const m2 = tr.match(/matrix\(([^)]+)\)/);
      if (m2) {
        const parts = m2[1].split(",").map(v => parseFloat(v.trim()));
        return { x: parts[4] || 0, y: parts[5] || 0 };
      }
      const m3 = tr.match(/matrix3d\(([^)]+)\)/);
      if (m3) {
        const parts = m3[1].split(",").map(v => parseFloat(v.trim()));
        return { x: parts[12] || 0, y: parts[13] || 0 };
      }
      return { x: 0, y: 0 };
    }

    export function openSideMenuDrawer() {
      if (_drawerCloseTimer) {
        clearTimeout(_drawerCloseTimer);
        _drawerCloseTimer = null;
      }
      const bd = document.getElementById("sideMenuBackdrop");
      const panel = document.getElementById("sideDrawerPanel");
      if (panel) {
        panel.classList.remove("is-dragging");
        panel.style.transform = "";
      }
      if (bd) {
        bd.classList.remove("is-closing", "is-dragging");
        bd.style.opacity = "";
        bd.classList.add("open");
      }
    }

    export function closeSideMenuDrawer() {
      const bd = document.getElementById("sideMenuBackdrop");
      const panel = document.getElementById("sideDrawerPanel");
      if (!bd) return;
      if (_drawerCloseTimer) clearTimeout(_drawerCloseTimer);
      bd.classList.remove("is-dragging");
      bd.style.opacity = "";
      if (panel) {
        panel.classList.remove("is-dragging");
        panel.style.transform = "";
      }
      bd.classList.add("is-closing");
      bd.classList.remove("open");
      _drawerCloseTimer = setTimeout(() => {
        bd.classList.remove("is-closing");
        _drawerCloseTimer = null;
      }, 300);
    }

    export function closeSideMenuOnBg(e) {
      if (e && e.target && e.target.id === "sideMenuBackdrop") {
        closeSideMenuDrawer();
      }
    }

    export function closeFullPageWindow() {
      store.currentFullPageKey = null;
      const bd = document.getElementById("fullPageBackdrop");
      const win = document.getElementById("fullPageWindow");
      if (_fullPageCloseTimer) clearTimeout(_fullPageCloseTimer);
      if (bd) {
        bd.classList.remove("is-dragging");
        bd.style.opacity = "";
        bd.classList.remove("open");
      }
      if (win) {
        win.classList.remove("is-dragging", "fp-screen-addcar");
        win.style.transform = "";
        win.classList.add("is-closing");
        win.classList.remove("open");
        _fullPageCloseTimer = setTimeout(() => {
          win.classList.remove("is-closing");
          _fullPageCloseTimer = null;
        }, 300);
      }
    }


    // 2. 탭 전환 (장바구니 'cart' 호출 시 자동으로 'counter' 대리점 제시 탭으로 통합 이동!)
    export function switchTab(tabName) {
      const allTabs = ["home", "catalog", "counter", "maint", "wpc"];
      const resolvedTab = (tabName === "cart") ? "counter" : tabName;
      const nextIdx = Math.max(0, allTabs.indexOf(resolvedTab));

      store.currentTabName = resolvedTab;

      const track = document.getElementById("tabPagerTrack");
      if (track) {
        track.classList.remove("is-dragging");
        track.style.transform = `translate3d(-${nextIdx * 100}%, 0, 0)`;
      }

      allTabs.forEach(t => {
        const viewEl = document.getElementById("tab-" + t);
        const navEl = document.getElementById("nav-" + t);
        if (viewEl) viewEl.classList.toggle("active", t === resolvedTab);
        if (navEl) navEl.classList.toggle("active", t === resolvedTab);
      });

      // v2.3.8: 탭 전환 시 화면 켜짐 유지 상태를 켜기/끄기 양방향 동기화
      try {
        syncKeepScreenAwake();
      } catch (err) {
        console.error("switchTab error:", resolvedTab, err);
      }
      // v2.6.0: 활성 탭 우선 부분 렌더링 — 더티 상태인 경우에만 해당 탭 1개를 즉시 렌더링 (불필요한 전체 5개 탭 재렌더링 제거)
      try {
        flushDirtyTabIfNeeded(resolvedTab);
      } catch (err) {
        console.error("switchTab error:", resolvedTab, err);
      }
    }

    // v2.3.8: 화면 켜짐 유지 대상 상태 판정
    // (설정 ON) && (대리점 제시 탭 활성 || 통화 브리핑 모달 열림) && 앱이 전면 표시 중
    export function shouldKeepScreenAwakeNow() {
      if (!store.appSettings || store.appSettings.keepScreenOn === false) return false;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
      const briefEl = document.getElementById("phoneBriefModal"); const briefOpen = Boolean(briefEl && briefEl.classList.contains("open"));
      return store.currentTabName === "counter" || briefOpen;
    }

    let lastNativeKeepScreenState = null;
    export function syncKeepScreenAwake() {
      const want = shouldKeepScreenAwakeNow();
      // 1) 네이티브 FLAG_KEEP_SCREEN_ON (Android WebView에서 가장 확실한 경로)
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.setKeepScreenOn === "function") {
          if (lastNativeKeepScreenState !== want) {
            window.AndroidBridge.setKeepScreenOn(want);
            lastNativeKeepScreenState = want;
          }
        }
      } catch (e) {}
      // 2) 웹 표준 Screen Wake Lock (브라우저 미리보기·지원 WebView 보조 경로)
      requestKeepScreenAwake(want);
    }

    export async function requestKeepScreenAwake(enable) {
      try {
        // 백그라운드 전환 시 OS가 자동 해제한 센티널은 재요청할 수 있도록 초기화
        if (store.wakeLockSentinel && store.wakeLockSentinel.released) store.wakeLockSentinel = null;
        if (enable && "wakeLock" in navigator && !store.wakeLockSentinel) {
          store.wakeLockSentinel = await navigator.wakeLock.request("screen");
          if (typeof store.wakeLockSentinel.addEventListener === "function") store.wakeLockSentinel.addEventListener("release", () => { store.wakeLockSentinel = null; });
        } else if (!enable && store.wakeLockSentinel) {
          const s = store.wakeLockSentinel;
          store.wakeLockSentinel = null;
          await s.release();
        }
      } catch (e) {}
    }

    // 앱 복귀·백그라운드 전환 및 통화 브리핑 모달의 모든 닫기 경로(✕·배경 터치·뒤로가기)에 자동 동기화
    let _keepScreenWatchersBound = false;
    export function initKeepScreenAwakeWatchers() {
      if (_keepScreenWatchersBound) return;
      if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
      _keepScreenWatchersBound = true;
      try {
        document.addEventListener("visibilitychange", () => {
          lastNativeKeepScreenState = null;
          syncKeepScreenAwake();
        });
        const briefEl = document.getElementById("phoneBriefModal");
        if (briefEl && typeof MutationObserver === "function") {
          new MutationObserver(() => syncKeepScreenAwake())
            .observe(briefEl, { attributes: true, attributeFilter: ["class"] });
        }
      } catch (e) {}
    }

    // 3. 전체화면 창 열기/닫기 (정적 문서 온디맨드 지연 마운트 연동)
    export function openFullPageWindow(screenKey) {
      closeSideMenuDrawer();
      const prevFullPageKey = store.currentFullPageKey;
      store.currentFullPageKey = screenKey;
      mountStaticScreenIfNeeded(screenKey);

      const map = {
        mycars: "fpScreenMyCars",
        addcar: "fpScreenAddCar",
        history: "fpScreenHistory",
        notice: "fpScreenNotice",
        tips: "fpScreenTips",
        settings: "fpScreenSettings",
        oss: "fpScreenOss",
        legal: "fpScreenLegal",
        maintdetail: "fpScreenMaintDetail",
        inquiry: "fpScreenInquiry"
      };
      const titleMap = {
        mycars: "내차관리 (차량 목록)",
        addcar: "차량추가",
        history: "차계부 · 구매/정비 달력",
        notice: "공지사항",
        tips: "앱 사용법",
        settings: "설정",
        oss: "오픈소스 라이선스",
        legal: "개인정보 처리방침 · 이용약관",
        maintdetail: "정비 세부 정보",
        inquiry: "문의보내기"
      };

      Object.keys(map).forEach(k => {
        const el = document.getElementById(map[k]);
        if (el) el.style.display = (k === screenKey) ? (k === "addcar" ? "flex" : "block") : "none";
      });

      const titleEl = document.getElementById("fullPageTitle");
      if (titleEl) titleEl.textContent = titleMap[screenKey] || "메뉴";

      const plusBtn = document.getElementById("fullPagePlusBtn");
      if (plusBtn) plusBtn.style.display = (screenKey === "mycars") ? "inline-flex" : "none";
      const cycleBtn = document.getElementById("fullPageCycleSetBtn");
      if (cycleBtn) cycleBtn.style.display = (screenKey === "maintdetail" && !store.activeMaintDetailIsNonPeriodic) ? "inline-flex" : "none";

      if (screenKey === "addcar" && prevFullPageKey !== "addcar") {
        _addCarReturnScreen = (prevFullPageKey === "mycars") ? "mycars" : "";
      }
      if (screenKey === "mycars") {
        renderSavedCarsList();
      } else if (screenKey === "addcar") {
        if (!isAddCarWizardPristine()) resetAddCarWizard();
      } else if (screenKey === "history") {
        renderHistoryCalendarAndList();
      } else if (screenKey === "settings") {
        syncSettingsSwitches();
        const sVer = document.getElementById("settingsVersionLabel");
        if (sVer) sVer.textContent = "v" + APP_VERSION_FULL;
        if (typeof applyAppThemeMode === "function") applyAppThemeMode();
      } else if (screenKey === "oss") {
        document.title = "파츠노트 v" + APP_VERSION_SHORT;
        const sVer = document.getElementById("settingsVersionLabel");
        if (sVer) sVer.textContent = "v" + APP_VERSION_FULL;
        renderOssLicensesList();
      } else if (screenKey === "legal") {
        if (typeof syncOfficialSupportEmailBindings === "function") syncOfficialSupportEmailBindings();
      } else if (screenKey === "inquiry") {
        refreshInquiryScreenInfo();
      }

      if (_fullPageCloseTimer) {
        clearTimeout(_fullPageCloseTimer);
        _fullPageCloseTimer = null;
      }
      const bd = document.getElementById("fullPageBackdrop");
      if (bd) {
        bd.classList.remove("is-dragging");
        bd.style.opacity = "";
        bd.classList.add("open");
      }
      const win = document.getElementById("fullPageWindow");
      if (win) {
        win.classList.remove("is-closing", "is-dragging");
        win.classList.toggle("fp-screen-addcar", screenKey === "addcar");
        win.style.transform = "";
        win.classList.add("open");
        const scrollBody = win.querySelector(".fullpage-window-body");
        if (scrollBody) {
          scrollBody.scrollTop = 0;
          requestAnimationFrame(() => {
            scrollBody.scrollTop = 0;
          });
        }
      }
    };

    export function handleFullPageBack() {
      if (store.currentFullPageKey === "addcar") {
        const curStep = getAddCarWizardStep();
        if (curStep > 1) {
          goAddCarWizardStep(curStep - 1);
          return;
        }
        const retScreen = _addCarReturnScreen;
        _addCarReturnScreen = "";
        resetAddCarWizard();
        if (retScreen === "mycars") {
          openFullPageWindow("mycars");
        } else {
          closeFullPageWindow();
        }
      } else if (store.currentFullPageKey === "oss" || store.currentFullPageKey === "legal") {
        openFullPageWindow("settings");
      } else {
        closeFullPageWindow();
      }
    };

    // 4. 뒤로가기 제스처: 무조건 왼쪽 → 오른쪽(Left-to-Right, dx > 0) 슬라이드 시에만 뒤로가기!
    // 오른쪽 → 왼쪽(Right-to-Left, dx < 0) 슬라이드는 절대 뒤로가기가 동작하지 않도록 제한.
    export function closeTopmostModalIfOpen() {
      const modalIds = [
        "mpcOdometerConfirmModal",
        "postAddCarSetupModal",
        "factoryResetDoneModal",
        "factoryResetConfirmModal",
        "mpcDatePickerModal",
        "ledgerAddModal",
        "ledgerEntryDetailModal",
        "mpcDeleteConfirmModal",
        "maintLogAddModal",
        "confirmDeleteSetModal",
        "barcodeModal",
        "detailModal",
        "phoneBriefModal",
        "maintEditModal",
        "specEditModal",
        "partCaptureOcrModal",
        "createMaintSetModal",
        "mechanicSummaryModal"
      ];
      for (const id of modalIds) {
        const el = document.getElementById(id);
        if (el && el.classList.contains("open")) {
          if (id === "mpcOdometerConfirmModal") {
            cancelOdometerConfirmModal();
            return true;
          }
          if (DIRTY_GUARD_MODAL_IDS.has(id)) {
            requestCloseModalWithDirtyCheck(id, () => {
              el.classList.remove("open");
            });
            return true;
          }
          if (id === "barcodeModal") stopRealCameraScan();
          el.classList.remove("open");
          if (id === "postAddCarSetupModal") {
            store.pendingPostAddCarId = null;
            resetAddCarWizard();
          }
          return true;
        }
      }
      return false;
    }

    export function handleLeftToRightBackGesture() {
      if (closeTopmostModalIfOpen()) {
        return true;
      }
      const fpWin = document.getElementById("fullPageWindow");
      if (fpWin && fpWin.classList.contains("open")) {
        handleFullPageBack();
        return true;
      }
      const drawer = document.getElementById("sideMenuBackdrop");
      if (drawer && drawer.classList.contains("open")) {
        closeSideMenuDrawer();
        return true;
      }
      // 각 탭의 메인 화면에서는 이전 탭으로 돌아가지 않고 앱 종료(2회 뒤로가기)로 위임
      return false;
    }

    export function handleAndroidHardwareBack() {
      return handleLeftToRightBackGesture();
    }

    let _swipeGesturesBound = false;
    let _modalPointerDownOnCard = false;

    export function setupLeftToRightSwipeBackGesture() {
      if (_swipeGesturesBound) return;
      _swipeGesturesBound = true;
      const tabOrder = ["home", "catalog", "counter", "maint", "wpc"];
      const H_SCROLL_SEL = "input, textarea, select, .history-calendar-card, .cal-days-grid, #mpcDpBody, .mpc-dp-card";

      let mode = null; // null | "sheet" | "drawer" | "fullpage" | "tabs"
      let activeTouchId = null;
      let activePointerId = null;
      let startX = 0;
      let startY = 0;
      let startTime = 0;
      let lastX = 0;
      let lastY = 0;
      let axisLock = null; // null | "h" | "v"

      // 각 제스처 대상 상태
      let sheetBackdrop = null;
      let sheetCard = null;
      let sheetBaseY = 0;
      let sheetCanDrag = false;
      let sheetCaughtMidClose = false;

      let drawerBaseX = 0;
      let drawerCaughtMidClose = false;
      let drawerOpeningFromHome = false;

      let fullPageBaseX = 0;
      let fullPageCaughtMidClose = false;

      let tabBaseX = 0;
      let tabCaughtMidFlight = false;
      let startHScroller = null;
      let lastDragCompletedAt = 0;

      function findHorizontalScroller(target) {
        if (target && target.closest(H_SCROLL_SEL)) return target.closest(H_SCROLL_SEL);
        let scanEl = target;
        while (scanEl && scanEl !== document.body && scanEl.id !== "tabPagerTrack") {
          if (scanEl.scrollWidth > scanEl.clientWidth + 4) {
            const ovx = window.getComputedStyle(scanEl).overflowX;
            if (ovx === "auto" || ovx === "scroll") return scanEl;
          }
          scanEl = scanEl.parentElement;
        }
        return null;
      }

      function isInsideHorizontalScroller(target) {
        return Boolean(findHorizontalScroller(target));
      }

      function findCatchableModalSheet(target) {
        const directSheet = target && target.closest ? target.closest(".modal-backdrop .mp-sheet") : null;
        if (directSheet) {
          const bd = directSheet.closest(".modal-backdrop");
          if (bd && bd.id === "detailModal") {
            return null;
          }
          if (bd && bd.classList.contains("open")) {
            return { bd, sheet: directSheet, caughtMidClose: false, liveY: readLiveTranslate(directSheet).y };
          }
        }
        const allSheets = document.querySelectorAll(".modal-backdrop .mp-sheet");
        for (const sh of allSheets) {
          const bd = sh.closest(".modal-backdrop");
          if (!bd || bd.id === "detailModal") continue;
          const st = window.getComputedStyle(bd);
          if (st.visibility === "hidden") continue;
          const h = sh.offsetHeight || 400;
          const ly = readLiveTranslate(sh).y;
          if (bd.classList.contains("open") || (ly > 2 && ly < h - 4)) {
            if (target && sh.contains(target)) {
              return { bd, sheet: sh, caughtMidClose: !bd.classList.contains("open"), liveY: ly };
            }
          }
        }
        return null;
      }

      function resetSession() {
        mode = null;
        activeTouchId = null;
        activePointerId = null;
        axisLock = null;
        sheetBackdrop = null;
        sheetCard = null;
        sheetBaseY = 0;
        sheetCanDrag = false;
        sheetCaughtMidClose = false;
        drawerBaseX = 0;
        drawerCaughtMidClose = false;
        drawerOpeningFromHome = false;
        fullPageBaseX = 0;
        fullPageCaughtMidClose = false;
        tabBaseX = 0;
        tabCaughtMidFlight = false;
        startHScroller = null;
      }

      function handleGestureStart(x, y, target) {
        if (target && typeof target.closest === "function" && target.closest(".mp-bottom-bar, .mp-navbar")) {
          return;
        }
        resetSession();
        startX = x;
        startY = y;
        lastX = x;
        lastY = y;
        startTime = Date.now();

        // 1순위: 바텀시트 (.mp-sheet) 열림 또는 닫히는 중 잡기
        const foundSheet = findCatchableModalSheet(target);
        if (foundSheet) {
          const { bd, sheet, caughtMidClose, liveY } = foundSheet;
          const scrollBody = target && target.closest ? target.closest(".sheet-scroll-body") : null;
          const canPullFromTop = !scrollBody || (scrollBody.scrollTop <= 2) || Boolean(target.closest(".sheet-fixed-top, .sheet-grabber"));
          if (caughtMidClose || canPullFromTop) {
            mode = "sheet";
            sheetBackdrop = bd;
            sheetCard = sheet;
            sheetBaseY = Math.max(0, liveY);
            sheetCaughtMidClose = caughtMidClose;
            sheetCanDrag = true;
            if (caughtMidClose || Math.abs(liveY) > 2) {
              // 움직이는 중 잡았다면 즉시 손가락 아래 정지
              bd.classList.add("open", "is-dragging");
              sheet.classList.add("is-dragging");
              sheet.style.transform = `translate3d(0, ${sheetBaseY}px, 0)`;
              const h = Math.max(240, sheet.offsetHeight || 400);
              bd.style.opacity = String(Math.max(0.08, 1 - sheetBaseY / h));
            }
          }
          return;
        }

        // 중앙 다이얼로그 등이 열려 있으면 배경 탭 스와이프 비활성
        if (
          document.querySelector(".modal-backdrop.open") ||
          document.querySelector(".mpc-center-dialog-backdrop.open")
        ) {
          return;
        }

        // 2순위: 풀페이지 오버레이 (#fullPageWindow) 스와이프 백 또는 중도 잡기
        const fpWin = document.getElementById("fullPageWindow");
        const fpBd = document.getElementById("fullPageBackdrop");
        if (fpWin) {
          const fpStyle = window.getComputedStyle(fpWin);
          const fpW = fpWin.offsetWidth || window.innerWidth || 400;
          const liveFpX = readLiveTranslate(fpWin).x;
          const isOpenOrMoving = fpWin.classList.contains("open") || (fpStyle.visibility !== "hidden" && liveFpX > 0 && liveFpX < fpW - 4);
          if (isOpenOrMoving) {
            if (isInsideHorizontalScroller(target) && !fpWin.classList.contains("is-closing")) return;
            mode = "fullpage";
            fullPageCaughtMidClose = !fpWin.classList.contains("open");
            fullPageBaseX = Math.max(0, liveFpX);
            if (fullPageCaughtMidClose || liveFpX > 2) {
              if (_fullPageCloseTimer) { clearTimeout(_fullPageCloseTimer); _fullPageCloseTimer = null; }
              fpWin.classList.remove("is-closing");
              fpWin.classList.add("open", "is-dragging");
              if (fpBd) fpBd.classList.add("open", "is-dragging");
              fpWin.style.transform = `translate3d(${fullPageBaseX}px, 0, 0)`;
              if (fpBd) fpBd.style.opacity = String(Math.max(0.05, 1 - fullPageBaseX / fpW));
            }
            return;
          }
        }

        // 3순위: 사이드 드로어 (#sideMenuBackdrop) 스와이프 닫기 또는 중도 잡기
        const drBd = document.getElementById("sideMenuBackdrop");
        const drPanel = document.getElementById("sideDrawerPanel");
        if (drBd && drPanel) {
          const drStyle = window.getComputedStyle(drBd);
          const drW = drPanel.offsetWidth || 320;
          const liveDrX = readLiveTranslate(drPanel).x;
          const isOpenOrMoving = drBd.classList.contains("open") || (drStyle.visibility !== "hidden" && liveDrX > -drW + 4);
          if (isOpenOrMoving) {
            mode = "drawer";
            drawerCaughtMidClose = !drBd.classList.contains("open");
            drawerBaseX = Math.min(0, liveDrX);
            if (drawerCaughtMidClose || liveDrX < -2) {
              if (_drawerCloseTimer) { clearTimeout(_drawerCloseTimer); _drawerCloseTimer = null; }
              drBd.classList.remove("is-closing");
              drBd.classList.add("open", "is-dragging");
              drPanel.classList.add("is-dragging");
              drPanel.style.transform = `translate3d(${drawerBaseX}px, 0, 0)`;
              drBd.style.opacity = String(Math.max(0.05, 1 + drawerBaseX / drW));
            }
            return;
          }
        }

        // 4순위: 5개 메인 탭 ViewPager (#tabPagerTrack) 실시간 피킹 & 중도 잡기
        if (target && target.closest && target.closest(H_SCROLL_SEL)) return;
        const track = document.getElementById("tabPagerTrack");
        if (!track) return;
        const curIdx = Math.max(0, tabOrder.indexOf(store.currentTabName));
        const vw = track.clientWidth || window.innerWidth || 390;
        const liveTrackX = readLiveTranslate(track).x;
        const expectedX = -curIdx * vw;
        tabCaughtMidFlight = Math.abs(liveTrackX - expectedX) > 2;
        tabBaseX = tabCaughtMidFlight ? liveTrackX : expectedX;
        startHScroller = tabCaughtMidFlight ? null : findHorizontalScroller(target);
        mode = "tabs";
        if (tabCaughtMidFlight) {
          track.classList.add("is-dragging");
          track.style.transform = `translate3d(${tabBaseX}px, 0, 0)`;
        }
      }

      function handleGestureMove(x, y, ev) {
        if (!mode) return;
        lastX = x;
        lastY = y;
        const dx = x - startX;
        const dy = y - startY;

        if (mode === "sheet" && sheetCard && sheetBackdrop && sheetCanDrag) {
          if (!axisLock) {
            if (sheetCaughtMidClose || Math.abs(dy) > 6) {
              if (!sheetCaughtMidClose && Math.abs(dx) > Math.abs(dy) * 1.15) {
                axisLock = "h";
                mode = null;
                return;
              }
              if (!sheetCaughtMidClose && dy < 0 && sheetBaseY <= 1) {
                // 열려있는 상단에서 위로 스크롤하려는 의도면 내부 스크롤 양보 (단, grabber/fixed-top 제외)
                const onHeader = Boolean(ev.target && ev.target.closest && ev.target.closest(".sheet-fixed-top, .sheet-grabber"));
                if (!onHeader) {
                  mode = null;
                  return;
                }
              }
              axisLock = "v";
              sheetBackdrop.classList.add("is-dragging");
              sheetCard.classList.add("is-dragging");
            } else if (Math.abs(dx) > 10) {
              axisLock = "h";
              mode = null;
              return;
            } else {
              return;
            }
          }
          if (axisLock !== "v") return;

          const rawY = sheetBaseY + dy;
          const yPos = rawY < 0 ? rawY * 0.16 : rawY;
          const h = Math.max(240, sheetCard.offsetHeight || 400);
          sheetCard.style.transform = `translate3d(0, ${yPos}px, 0)`;
          sheetBackdrop.style.opacity = String(Math.max(0.08, 1 - Math.max(0, yPos) / h));
          if (ev.cancelable) ev.preventDefault();
          return;
        }

        // 수평 인터랙티브 제스처 (fullpage / drawer / tabs)
        if (!axisLock) {
          const movingMid = (mode === "fullpage" && (fullPageCaughtMidClose || fullPageBaseX > 2))
            || (mode === "drawer" && (drawerCaughtMidClose || drawerBaseX < -2))
            || (mode === "tabs" && tabCaughtMidFlight);
          if (movingMid || (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.1)) {
            if (mode === "fullpage" && !fullPageCaughtMidClose && fullPageBaseX <= 1 && dx < 0) {
              mode = null;
              return;
            }
            if (mode === "tabs" && startHScroller) {
              const canScrollInDir = (dx > 0 && startHScroller.scrollLeft > 2)
                || (dx < 0 && (startHScroller.scrollLeft + startHScroller.clientWidth) < (startHScroller.scrollWidth - 2));
              if (canScrollInDir) {
                mode = null;
                return;
              }
            }
            axisLock = "h";
            if (mode === "tabs") {
              const cIdx = Math.max(0, tabOrder.indexOf(store.currentTabName));
              if (cIdx === 0 && !tabCaughtMidFlight && dx > 0) {
                const drBd = document.getElementById("sideMenuBackdrop");
                const drPanel = document.getElementById("sideDrawerPanel");
                const track = document.getElementById("tabPagerTrack");
                if (drBd && drPanel) {
                  if (_drawerCloseTimer) { clearTimeout(_drawerCloseTimer); _drawerCloseTimer = null; }
                  const drW = drPanel.offsetWidth || 320;
                  mode = "drawer";
                  drawerOpeningFromHome = true;
                  drawerCaughtMidClose = false;
                  drawerBaseX = -drW;
                  drBd.classList.remove("is-closing");
                  drBd.classList.add("open", "is-dragging");
                  drPanel.classList.add("is-dragging");
                  if (track) {
                    track.classList.remove("is-dragging");
                    track.style.transform = "translate3d(0%, 0, 0)";
                  }
                }
              } else {
                if (cIdx > 0) flushDirtyTabIfNeeded(tabOrder[cIdx - 1]);
                if (cIdx < tabOrder.length - 1) flushDirtyTabIfNeeded(tabOrder[cIdx + 1]);
              }
            }
          } else if (Math.abs(dy) > 10) {
            axisLock = "v";
            mode = null;
            return;
          } else {
            return;
          }
        }
        if (axisLock !== "h") return;

        if (mode === "fullpage") {
          const fpWin = document.getElementById("fullPageWindow");
          const fpBd = document.getElementById("fullPageBackdrop");
          if (!fpWin) return;
          const fpW = fpWin.offsetWidth || window.innerWidth || 400;
          const rawX = fullPageBaseX + dx;
          const nextX = Math.max(0, Math.min(fpW, rawX));
          fpWin.classList.add("is-dragging");
          fpWin.style.transform = `translate3d(${nextX}px, 0, 0)`;
          if (fpBd) {
            fpBd.classList.add("is-dragging");
            fpBd.style.opacity = String(Math.max(0.05, 1 - nextX / fpW));
          }
          if (ev.cancelable) ev.preventDefault();
          return;
        }

        if (mode === "drawer") {
          const drBd = document.getElementById("sideMenuBackdrop");
          const drPanel = document.getElementById("sideDrawerPanel");
          if (!drBd || !drPanel) return;
          const drW = drPanel.offsetWidth || 320;
          const rawX = drawerBaseX + dx;
          const nextX = Math.max(-drW, Math.min(0, rawX));
          drBd.classList.add("is-dragging");
          drPanel.classList.add("is-dragging");
          drPanel.style.transform = `translate3d(${nextX}px, 0, 0)`;
          drBd.style.opacity = String(Math.max(0.05, Math.min(1, 1 + nextX / drW)));
          if (ev.cancelable) ev.preventDefault();
          return;
        }

        if (mode === "tabs") {
          const track = document.getElementById("tabPagerTrack");
          if (!track) return;
          const vw = track.clientWidth || window.innerWidth || 390;
          const minX = -(tabOrder.length - 1) * vw;
          let nextX = tabBaseX + dx;
          if (nextX > 0) nextX = nextX * 0.28;
          else if (nextX < minX) nextX = minX + (nextX - minX) * 0.28;
          track.classList.add("is-dragging");
          track.style.transform = `translate3d(${nextX}px, 0, 0)`;
        }
      }

      function handleGestureEnd(x, y, isCancel = false) {
        if (!mode) {
          resetSession();
          return;
        }
        const dx = x - startX;
        const dy = y - startY;
        if ((axisLock === "v" || axisLock === "h") && Math.hypot(dx, dy) > 8) {
          lastDragCompletedAt = Date.now();
        }
        const elapsed = Math.max(1, Date.now() - startTime);
        const vx = dx / elapsed;
        const vy = dy / elapsed;

        if (mode === "sheet" && sheetCard && sheetBackdrop) {
          const curY = readLiveTranslate(sheetCard).y;
          const h = Math.max(240, sheetCard.offsetHeight || 400);
          sheetBackdrop.classList.remove("is-dragging");
          sheetCard.classList.remove("is-dragging");
          sheetCard.style.transform = "";
          sheetBackdrop.style.opacity = "";

          const pullingBackOpen = (dy < -20 && vy < -0.25);
          const shouldClose = !isCancel && !pullingBackOpen && axisLock === "v" && (curY > Math.min(h * 0.32, 130) || (curY > 24 && vy > 0.45));
          if (shouldClose) {
            if (DIRTY_GUARD_MODAL_IDS.has(sheetBackdrop.id)) {
              const targetBd = sheetBackdrop;
              targetBd.classList.add("open");
              requestCloseModalWithDirtyCheck(targetBd.id, () => {
                targetBd.classList.remove("open");
              });
            } else {
              if (sheetBackdrop.id === "barcodeModal") stopRealCameraScan();
              if (sheetBackdrop.id === "postAddCarSetupModal") store.pendingPostAddCarId = null;
              sheetBackdrop.classList.remove("open");
            }
          } else {
            sheetBackdrop.classList.add("open");
          }
          resetSession();
          return;
        }

        if (mode === "fullpage") {
          const fpWin = document.getElementById("fullPageWindow");
          const fpBd = document.getElementById("fullPageBackdrop");
          if (fpWin) {
            const fpW = fpWin.offsetWidth || window.innerWidth || 400;
            const curX = readLiveTranslate(fpWin).x;
            fpWin.classList.remove("is-dragging");
            fpWin.style.transform = "";
            if (fpBd) {
              fpBd.classList.remove("is-dragging");
              fpBd.style.opacity = "";
            }
            const pullingBackOpen = (dx < -20 && vx < -0.25);
            const shouldClose = !isCancel && !pullingBackOpen && axisLock === "h" && (curX > Math.min(fpW * 0.38, 150) || (dx > 28 && vx > 0.45));
            if (shouldClose) {
              handleFullPageBack();
            } else {
              fpWin.classList.add("open");
              if (fpBd) fpBd.classList.add("open");
            }
          }
          resetSession();
          return;
        }

        if (mode === "drawer") {
          const drBd = document.getElementById("sideMenuBackdrop");
          const drPanel = document.getElementById("sideDrawerPanel");
          if (drBd && drPanel) {
            const drW = drPanel.offsetWidth || 320;
            const curX = readLiveTranslate(drPanel).x;
            drBd.classList.remove("is-dragging");
            drPanel.classList.remove("is-dragging");
            drPanel.style.transform = "";
            drBd.style.opacity = "";
            if (drawerOpeningFromHome) {
              const pulledPx = curX + drW;
              const pullingBackClosed = (dx < -16 && vx < -0.2);
              const shouldOpen = !isCancel && !pullingBackClosed && axisLock === "h" && (pulledPx > Math.min(drW * 0.25, 76) || (pulledPx > 22 && vx > 0.28));
              if (shouldOpen) {
                openSideMenuDrawer();
              } else {
                closeSideMenuDrawer();
              }
            } else {
              const pullingBackOpen = (dx > 20 && vx > 0.25);
              const shouldClose = !isCancel && !pullingBackOpen && axisLock === "h" && (curX < -drW * 0.35 || (dx < -24 && vx < -0.4));
              if (shouldClose) {
                closeSideMenuDrawer();
              } else {
                drBd.classList.add("open");
              }
            }
          }
          resetSession();
          return;
        }

        if (mode === "tabs") {
          const track = document.getElementById("tabPagerTrack");
          const curIdx = Math.max(0, tabOrder.indexOf(store.currentTabName));
          if (track) {
            const vw = track.clientWidth || window.innerWidth || 390;
            const curTx = readLiveTranslate(track).x;
            track.classList.remove("is-dragging");

            if (axisLock === "h" && !isCancel) {
              // 가장 가까운 탭 또는 스와이프 속도에 따른 목표 탭 계산 (중도 잡기 시에도 자연스럽게 스냅)
              const targetFloat = -curTx / vw;
              let nextIdx = Math.round(targetFloat);
              if (Math.abs(vx) > 0.35 && Math.abs(dx) > 36) {
                nextIdx = vx < 0 ? Math.min(tabOrder.length - 1, Math.floor(targetFloat) + 1) : Math.max(0, Math.ceil(targetFloat) - 1);
              }
              nextIdx = Math.max(0, Math.min(tabOrder.length - 1, nextIdx));

              if (curIdx === 0 && curTx > 75 && vx > 0.25 && !tabCaughtMidFlight) {
                track.style.transform = "translate3d(0%, 0, 0)";
                openSideMenuDrawer();
              } else if (nextIdx !== curIdx) {
                switchTab(tabOrder[nextIdx], nextIdx < curIdx);
              } else {
                track.style.transform = `translate3d(-${curIdx * 100}%, 0, 0)`;
              }
            } else {
              track.style.transform = `translate3d(-${curIdx * 100}%, 0, 0)`;
            }
          }
          resetSession();
        }
      }

      // 터치 이벤트 (모바일 WebView 120Hz 1:1 드래그)
      document.addEventListener("touchstart", (ev) => {
        if (!ev.touches || ev.touches.length !== 1) return;
        const t = ev.touches[0];
        activeTouchId = t.identifier;
        handleGestureStart(t.clientX, t.clientY, ev.target);
        activeTouchId = mode ? t.identifier : null;
      }, { passive: true });

      document.addEventListener("touchmove", (ev) => {
        if (!mode || activeTouchId === null || !ev.touches) return;
        let t = null;
        for (const item of ev.touches) {
          if (item.identifier === activeTouchId) { t = item; break; }
        }
        if (!t) return;
        handleGestureMove(t.clientX, t.clientY, ev);
      }, { passive: false });

      document.addEventListener("touchend", (ev) => {
        if (!mode || activeTouchId === null || !ev.changedTouches) return;
        let t = null;
        for (const item of ev.changedTouches) {
          if (item.identifier === activeTouchId) { t = item; break; }
        }
        if (!t) return;
        handleGestureEnd(t.clientX, t.clientY, false);
      }, { passive: true });

      document.addEventListener("touchcancel", () => {
        if (mode) handleGestureEnd(lastX, lastY, true);
      }, { passive: true });

      // 마우스/펜 포인터 이벤트 (데스크톱 · 트랙패드 · 폴더블 마우스 테스트 호환)
      document.addEventListener("pointerdown", (ev) => {
        if (ev.pointerType === "touch") return;
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        handleGestureStart(ev.clientX, ev.clientY, ev.target);
        activePointerId = mode ? ev.pointerId : null;
      }, { passive: true });

      document.addEventListener("pointermove", (ev) => {
        if (!mode || ev.pointerType === "touch" || ev.pointerId !== activePointerId) return;
        handleGestureMove(ev.clientX, ev.clientY, ev);
      }, { passive: false });

      document.addEventListener("pointerup", (ev) => {
        if (!mode || ev.pointerType === "touch" || ev.pointerId !== activePointerId) return;
        handleGestureEnd(ev.clientX, ev.clientY, false);
      }, { passive: true });

      document.addEventListener("pointercancel", (ev) => {
        if (mode && ev.pointerType !== "touch" && ev.pointerId === activePointerId) {
          handleGestureEnd(lastX, lastY, true);
        }
      }, { passive: true });

      document.addEventListener("pointerdown", (ev) => {
        _modalPointerDownOnCard = Boolean(
          ev.target && ev.target.closest && ev.target.closest(".mp-sheet, .confirm-dialog-card, .mpc-center-popup-card, .mpc-confirm-box, .mpc-dp-card")
        );
      }, { passive: true });

      document.addEventListener("click", (ev) => {
        if (Date.now() - lastDragCompletedAt < 120) {
          ev.stopPropagation();
          ev.preventDefault();
        }
      }, true);

      window.addEventListener("resize", () => {
        const track = document.getElementById("tabPagerTrack");
        if (!track) return;
        const curIdx = Math.max(0, tabOrder.indexOf(store.currentTabName));
        track.classList.remove("is-dragging");
        track.style.transform = `translate3d(-${curIdx * 100}%, 0, 0)`;
      }, { passive: true });
    }

    export function closeModalOnBg(event, modalId) {
      if (_modalPointerDownOnCard) {
        _modalPointerDownOnCard = false;
        return;
      }
      if (event && event.target && event.target.id === modalId) {
        if (modalId === "mpcOdometerConfirmModal") {
          cancelOdometerConfirmModal();
          return;
        }
        if (DIRTY_GUARD_MODAL_IDS.has(modalId)) {
          const targetEl = event.target;
          requestCloseModalWithDirtyCheck(modalId, () => {
            targetEl.classList.remove("open");
          });
          return;
        }
        if (modalId === "barcodeModal") stopRealCameraScan();
        event.target.classList.remove("open");
        if (modalId === "postAddCarSetupModal") {
          store.pendingPostAddCarId = null;
          resetAddCarWizard();
        }
      }
    }
