/* 파츠노트 - WPC 외부 열기 · 설정/테마/초기화 · 오픈소스 라이선스 · 메일 문의 */
import { updateAllViews } from "./view_sync.js";
import { APP_VERSION_SHORT, normalizePn, renderHomeHeroVisualSlot, showToast } from "./core_store.js";
import { renderHistoryCalendarAndList } from "./ledger_calendar.js";
import { getActiveCarObj } from "./maint_catalog.js";
import { renderHomeMaintAlertsAndTab } from "./maint_tab.js";
import { closeFullPageWindow, openFullPageWindow, switchTab, syncKeepScreenAwake } from "./navigation.js";
import { DEFAULT_ADMIN_EMAIL, INITIAL_MY_CARS, createDefaultAppSettings, store } from "./store.js";
import { addOrUpdateCounterCartItem } from "./tab_counter.js";
import { ensureDefaultSetsForCurrentCar } from "./tab_sets.js";
import { clearFieldInlineError, copyTextReliable, escapeHtmlSafe, formatPartNoDisplay, formatTargetCarLabel, persistAllStateToStorage, sanitizeImageSrc, setFieldInlineError, validatePartNoInput } from "./utils_common.js";
import { renderSavedCarsList } from "./vin_and_garage.js";

/* 파츠노트 v2.3.7 - WPC 허브 · 정비달력 · 백업 · 설정 · 개인정보·약관 */
    // 13. 외부 WPC 및 부품몰 브라우저 열기
    export function openExternalUrl(url) {
      const cleanUrl = String(url || "").trim();
      if (!/^https:\/\//i.test(cleanUrl)) {
        showToast("보안 정책상 안전한 HTTPS 링크만 열 수 있습니다.");
        return;
      }
      if (window.AndroidBridge && typeof window.AndroidBridge.openExternalBrowser === "function") {
        try {
          window.AndroidBridge.openExternalBrowser(cleanUrl);
          return;
        } catch (e) {}
      }
      window.open(cleanUrl, "_blank", "noopener,noreferrer");
    }

    let _wpcExternalOpenedInSession = false;

    export function hasOpenedExternalWpcInSession() {
      return _wpcExternalOpenedInSession;
    }

    export function openExternalWpcWithVin() {
      _wpcExternalOpenedInSession = true;
      const vinEl = document.getElementById("vinInput"); const vin = (vinEl && vinEl.value ? vinEl.value : "").trim().toUpperCase();
      if (vin) {
        copyTextReliable(vin);
        showToast(`차대번호(${vin}) 복사 완료 · 공식 WPC를 외부 브라우저로 엽니다.`);
      }
      openExternalUrl("https://www.mobis-as.com/wpc_login_new.do");
    }


    export function bridgeAddWpcPart(wpcPartNo, wpcPartName) {
      const cleanPn = normalizePn(wpcPartNo);
      if (cleanPn.length < 5) {
        showToast("유효한 품번(5자리 이상)을 입력해 주세요");
        return;
      }
      const dispPn = formatPartNoDisplay(cleanPn);
      const car = getActiveCarObj();
      const targetCarText = formatTargetCarLabel(car);
      const resolvedName = (wpcPartName || "").trim() || `순정부품 (${dispPn})`;

      ensureDefaultSetsForCurrentCar();
      const carSets = store.myMaintSets.filter(s => !s.carId || s.carId === "ALL" || (car && s.carId === car.id));
      const targetSet = carSets.find(s => s.id === store.selectedSetFilterId) || carSets[0];

      const resolvedSource = _wpcExternalOpenedInSession ? "공식 WPC 직접 조회" : "사용자 직접입력";
      const newItem = {
        partId: "part-" + cleanPn,
        partNo: dispPn,
        origPartNo: "",
        name: resolvedName,
        qty: 1,
        price: 0,
        memo: "WPC 탭 빠른 메모 등록",
        source: resolvedSource,
        targetCar: targetCarText,
        userVerified: false
      };

      if (targetSet) {
        const idx = targetSet.items.findIndex(i => normalizePn(i.partNo) === cleanPn);
        if (idx >= 0) {
          targetSet.items[idx].qty = (Number(targetSet.items[idx].qty) || 1) + 1;
        } else {
          targetSet.items.push(newItem);
        }
      }

      addOrUpdateCounterCartItem(newItem);
      persistAllStateToStorage();
      updateAllViews();
      showToast(`[${dispPn}] '${resolvedName}' 세트 및 대리점 제시 목록에 등록 완료`);
    }

    export function addFromWpcBridge() {
      const pnInput = document.getElementById("wpcBridgePartNo");
      const nameInput = document.getElementById("wpcBridgePartName");
      const pn = (pnInput && pnInput.value ? pnInput.value : "").trim();
      const name = (nameInput && nameInput.value ? nameInput.value : "").trim();
      const pnCheck = validatePartNoInput(pn, { allowEmpty: false });
      if (!pnCheck.ok) {
        setFieldInlineError(pnInput || "wpcBridgePartNo", pnCheck.message);
        if (pnInput && typeof pnInput.focus === "function") pnInput.focus();
        return false;
      }
      clearFieldInlineError(pnInput || "wpcBridgePartNo");
      bridgeAddWpcPart(pnCheck.clean, name);
      if (pnInput) pnInput.value = "";
      if (nameInput) nameInput.value = "";
      return true;
    }


    let _nativeSystemFontScale = 1.0;

    function syncCombinedFontRootSize() {
      if (typeof document === "undefined" || !document.documentElement) return;
      const root = document.documentElement;
      const scale = (store.appSettings && store.appSettings.fontScale) ? store.appSettings.fontScale : "normal";
      const s = _nativeSystemFontScale;
      if (root.style) {
        if (s >= 1.5 && (scale === "large" || scale === "xlarge")) {
          const mult = scale === "xlarge" ? 1.15 : 1.08;
          const cappedVisualPx = 17 * Math.min(2.2, s * mult);
          root.style.fontSize = Math.round((cappedVisualPx / s) * 10) / 10 + "px";
        } else {
          root.style.fontSize = "";
        }
      }
      const targetBottomVisualPx = s <= 1.05 ? 12 : Math.min(14, Math.round(12 * s * 10) / 10);
      const bottomCssPx = (targetBottomVisualPx / s).toFixed(2) + "px";
      if (root.style && typeof root.style.setProperty === "function") {
        root.style.setProperty("--bottom-tab-font-size", bottomCssPx);
      }
    }

    export function applySystemFontScale(scale) {
      const s = Math.max(0.85, Math.min(2.5, Number(scale) || 1));
      _nativeSystemFontScale = s;
      if (typeof document !== "undefined" && document.documentElement) {
        const root = document.documentElement;
        if (root.classList) {
          root.classList.toggle("sys-font-large", s >= 1.25);
          root.classList.toggle("sys-font-xlarge", s >= 1.6);
        }
      }
      syncCombinedFontRootSize();
    }

    // 16. 설정 화면 스위치 동기화 (Google 로그인 시에만 로그아웃 버튼 표시!) & JSON 내보내기/가져오기
    export function applyAppFontScale() {
      const scale = (store.appSettings && store.appSettings.fontScale) ? store.appSettings.fontScale : "normal";
      const root = document.documentElement;
      root.classList.remove("font-scale-small", "font-scale-normal", "font-scale-large", "font-scale-xlarge");
      if (scale === "small") root.classList.add("font-scale-small");
      else if (scale === "large") root.classList.add("font-scale-large");
      else if (scale === "xlarge") root.classList.add("font-scale-xlarge");
      else root.classList.add("font-scale-normal");

      syncCombinedFontRootSize();

      document.querySelectorAll("#fontScaleSegBar .mpc-font-seg-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-scale") === scale);
      });
      const badge = document.getElementById("fontScaleCurrentBadge");
      if (badge) {
        badge.textContent = scale === "small"
          ? "작게"
          : (scale === "large" ? "크게" : (scale === "xlarge" ? "매우 크게" : "보통 (기본)"));
      }
    }

    export function setAppFontScale(scale) {
      if (!["small", "normal", "large", "xlarge"].includes(scale)) return;
      store.appSettings.fontScale = scale;
      applyAppFontScale();
      persistAllStateToStorage();
      const msg = scale === "small"
        ? "글씨크기를 작게 변경했어요"
        : (scale === "large"
          ? "글씨크기를 크게 변경했어요"
          : (scale === "xlarge" ? "글씨크기를 매우 크게 변경했어요" : "글씨크기를 보통으로 변경했어요"));
      showToast(msg);
    }


    // =========================================================================
    // v2.3.4 다크모드 컨트롤러 (설정 내 3단계 전환 + 안드로이드 시스템바 연동)
    // =========================================================================
    export function resolveEffectiveDarkTheme(mode) {
      if (mode === "dark") return true;
      if (mode === "light") return false;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.isSystemDarkMode === "function") {
          return Boolean(window.AndroidBridge.isSystemDarkMode());
        }
      } catch (e) {}
      return Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    }

    let _lastAppliedNativeDarkMode = null;
    let _nativeBarsSyncTimer = null;

    // 라이트↔다크 전환 시 화면 전체가 겹치며 바뀌는 시간(styles: ::view-transition-*(root))
    const THEME_FADE_MS = 360;

    function syncNativeSystemBars(isDark) {
      // 상태가 실제로 바뀐 경우에만 네이티브 시스템바(enableEdgeToEdge) 브리지 호출
      if (_lastAppliedNativeDarkMode === isDark) return;
      _lastAppliedNativeDarkMode = isDark;
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.setSystemBarsDarkMode === "function") {
          window.AndroidBridge.setSystemBarsDarkMode(isDark);
        }
      } catch (e) {}
    }

    // 겹침 전환이 화면을 찍고 있는 동안 적용할 테마(전환 콜백이 실행되면 null)
    let _themeFadeTarget = null;
    // 앱 시작 때 처음 적용하는 테마는 겹침 전환 없이 바로 적용
    let _themeAppliedOnce = false;

    function currentThemeIsDark() {
      return document.documentElement.getAttribute("data-theme") === "dark";
    }

    // 테마가 실제로 바뀌면(설정 변경 · 앱을 보는 중 시스템 다크모드 변경 · 백업 복원) 화면을 겹치며 바꿉니다.
    // 앱 시작 때의 첫 적용과 options.animate === false 는 바로 적용합니다.
    export function applyAppThemeMode(options = {}) {
      const wantFade = _themeAppliedOnce && !(options && options.animate === false);
      _themeAppliedOnce = true;
      const mode = (store.appSettings && store.appSettings.themeMode) || "system";
      const isDark = resolveEffectiveDarkTheme(mode);
      const root = document.documentElement;
      const nextTheme = isDark ? "dark" : "light";

      document.querySelectorAll("#settingsThemeSeg .mpc-theme-seg-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-theme-mode") === mode);
      });

      if (_themeFadeTarget) {
        // 이미 겹침 전환이 시작됐으면 적용할 테마만 최신 값으로 바꿉니다(전환 콜백이 적용).
        _themeFadeTarget = nextTheme;
        return;
      }

      const changed = root.getAttribute("data-theme") !== nextTheme;
      const canFade = wantFade && changed &&
        typeof document.startViewTransition === "function" &&
        document.visibilityState !== "hidden";

      // 테마가 그대로면(화면 갱신 등) 진행 중인 시스템바 예약을 건드리지 않습니다.
      if (!changed && _nativeBarsSyncTimer) return;
      if (_nativeBarsSyncTimer) {
        clearTimeout(_nativeBarsSyncTimer);
        _nativeBarsSyncTimer = null;
      }

      if (!canFade) {
        root.setAttribute("data-theme", nextTheme);
        syncNativeSystemBars(isDark);
        return;
      }

      _themeFadeTarget = nextTheme;
      const applyPendingTheme = () => {
        if (!_themeFadeTarget) return;
        root.setAttribute("data-theme", _themeFadeTarget);
        _themeFadeTarget = null;
      };
      let vt = null;
      try {
        vt = document.startViewTransition(applyPendingTheme);
      } catch (e) {
        applyPendingTheme();
        syncNativeSystemBars(currentThemeIsDark());
        return;
      }
      // 콜백이 실패해도 테마가 멈추지 않도록 한 번 더 확인합니다.
      Promise.resolve(vt.updateCallbackDone).catch(() => {}).then(applyPendingTheme);
      // 안드로이드 상단·하단 시스템바는 겹침 전환의 중간에 바꿔 화면과 어긋나 보이는 시간을 줄입니다.
      Promise.resolve(vt.ready).then(() => {
        _nativeBarsSyncTimer = setTimeout(() => {
          _nativeBarsSyncTimer = null;
          syncNativeSystemBars(currentThemeIsDark());
        }, THEME_FADE_MS / 2);
      }, () => syncNativeSystemBars(currentThemeIsDark()));
    }

    export function setAppThemeMode(mode) {
      if (!["system", "light", "dark"].includes(mode)) return;
      store.appSettings.themeMode = mode;
      persistAllStateToStorage(true);
      applyAppThemeMode();
      const labels = { system: "시스템 자동 테마", light: "라이트 모드", dark: "다크 모드" };
      showToast(`${labels[mode]}로 전환했어요`);
    }

    if (window.matchMedia) {
      const darkMq = window.matchMedia("(prefers-color-scheme: dark)");
      if (darkMq.addEventListener) {
        darkMq.addEventListener("change", () => {
          if (!store.appSettings || store.appSettings.themeMode === "system") applyAppThemeMode();
        });
      }
    }

    export function syncSettingsSwitches() {
      applyAppFontScale();
      const map = {
        preferImproved: "sw-preferImproved",
        autoClipboard: "sw-autoClipboard",
        scanSound: "sw-scanSound",
        keepScreenOn: "sw-keepScreenOn",
        maintAlertNotify: "sw-maintAlertNotify"
      };
      Object.keys(map).forEach(k => {
        const btn = document.getElementById(map[k]);
        if (btn) {
          const isOn = store.appSettings[k] !== false;
          btn.classList.toggle("on", isOn);
          btn.setAttribute("aria-checked", String(isOn));
        }
      });
      syncHeroStyleSettingsUi();
    }

    // 홈 상단 차량 표시 스타일 설정 UI 동기화
    export function syncHeroStyleSettingsUi() {
      const style = (store.appSettings && store.appSettings.homeHeroStyle === "plate") ? "plate" : "photo";
      const btnPhoto = document.getElementById("heroStyleBtnPhoto");
      const btnPlate = document.getElementById("heroStyleBtnPlate");
      if (btnPhoto) btnPhoto.classList.toggle("on", style === "photo");
      if (btnPlate) btnPlate.classList.toggle("on", style === "plate");

      const photoSub = document.getElementById("settingsHeroPhotoSub");
      const plateSub = document.getElementById("settingsHeroPlateSub");
      if (photoSub) photoSub.style.display = style === "photo" ? "" : "none";
      if (plateSub) plateSub.style.display = style === "plate" ? "" : "none";

      const car = getActiveCarObj();
      const previewEl = document.getElementById("settingsHeroPhotoPreview");
      const resetBtn = document.getElementById("settingsHeroPhotoResetBtn");
      const uploadBtn = document.getElementById("settingsHeroPhotoUploadBtn");
      const safePhoto = car ? sanitizeImageSrc(car.customPhotoDataUrl || "") : "";

      if (previewEl) {
        if (!car) {
          previewEl.innerHTML = `<span class="mpc-hero-photo-empty">차량을 먼저 등록해 주세요</span>`;
        } else if (safePhoto) {
          previewEl.innerHTML = `<img src="${escapeHtmlSafe(safePhoto)}" alt="등록된 내 차 사진" /><span class="mpc-hero-photo-cap">등록된 내 차 사진</span>`;
        } else {
          previewEl.innerHTML = `<span class="mpc-hero-photo-empty">기본 브랜드 엠블럼 표시 중</span>`;
        }
      }
      if (resetBtn) resetBtn.disabled = !car || !safePhoto;
      if (uploadBtn) uploadBtn.disabled = !car;

      const colorHint = document.getElementById("settingsPlateColorHint");
      if (colorHint) {
        const isEv = car && String(car.fuelType || "").includes("전기");
        colorHint.textContent = isEv ? "전기차(하늘색 번호판) 자동 적용 중" : "일반 차량(흰색 번호판) 자동 적용 중";
      }
      const plateInp = document.getElementById("settingsPlateNumberInput");
      if (plateInp) {
        plateInp.value = car ? String(car.plateNumber || "") : "";
        plateInp.disabled = !car;
      }
      const plateSaveBtn = document.getElementById("settingsPlateSaveBtn");
      if (plateSaveBtn) plateSaveBtn.disabled = !car;
    }

    export function setHomeHeroStyle(style) {
      if (!["photo", "plate"].includes(style)) return;
      store.appSettings.homeHeroStyle = style;
      persistAllStateToStorage(true);
      syncHeroStyleSettingsUi();
      renderHomeHeroVisualSlot(getActiveCarObj());
      showToast(style === "plate" ? "번호판 스타일로 전환했어요" : "엠블럼·사진 스타일로 전환했어요");
    }

    export function triggerCarPhotoUpload() {
      const car = getActiveCarObj();
      if (!car) {
        showToast("차량을 먼저 등록해 주세요");
        return;
      }
      const inp = document.getElementById("carCustomPhotoFileInput");
      if (inp) {
        inp.value = "";
        inp.click();
      }
    }

    function compressCarPhotoFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("파일을 읽지 못했어요"));
        reader.onload = () => {
          const rawUrl = String(reader.result || "");
          const img = new Image();
          img.onerror = () => reject(new Error("이미지 형식을 인식하지 못했어요"));
          img.onload = () => {
            try {
              const maxSide = 360;
              const scale = Math.min(1, maxSide / Math.max(img.width || maxSide, img.height || maxSide));
              const w = Math.max(1, Math.round((img.width || maxSide) * scale));
              const h = Math.max(1, Math.round((img.height || maxSide) * scale));
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              if (!ctx) {
                resolve(rawUrl);
                return;
              }
              ctx.drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL("image/jpeg", 0.82));
            } catch (err) {
              reject(err);
            }
          };
          img.src = rawUrl;
        };
        reader.readAsDataURL(file);
      });
    }

    export async function handleCarCustomPhotoChange(ev) {
      const inp = ev && ev.target;
      const file = inp && inp.files && inp.files[0];
      if (!file) return;
      const car = getActiveCarObj();
      if (!car) {
        showToast("차량을 먼저 등록해 주세요");
        if (inp) inp.value = "";
        return;
      }
      try {
        const compressed = await compressCarPhotoFile(file);
        const safeUrl = sanitizeImageSrc(compressed);
        if (!safeUrl) {
          showToast("지원하지 않는 이미지 형식입니다");
          return;
        }
        car.customPhotoDataUrl = safeUrl;
        persistAllStateToStorage();
        renderHomeHeroVisualSlot(car);
        syncHeroStyleSettingsUi();
        showToast("내 차 사진을 등록했어요");
      } catch (e) {
        showToast("사진을 불러오는 중 문제가 발생했어요");
      } finally {
        if (inp) inp.value = "";
      }
    }

    export function resetCarCustomPhoto() {
      const car = getActiveCarObj();
      if (!car) {
        showToast("차량을 먼저 등록해 주세요");
        return;
      }
      if (!car.customPhotoDataUrl) {
        showToast("현재 기본 브랜드 엠블럼 상태예요");
        return;
      }
      car.customPhotoDataUrl = "";
      persistAllStateToStorage();
      renderHomeHeroVisualSlot(car);
      syncHeroStyleSettingsUi();
      showToast("기본 브랜드 엠블럼으로 되돌렸어요");
    }

    export function saveActiveCarPlateNumber() {
      const car = getActiveCarObj();
      if (!car) {
        showToast("차량을 먼저 등록해 주세요");
        return;
      }
      const inp = document.getElementById("settingsPlateNumberInput");
      const clean = inp ? String(inp.value || "").replace(/[<>]/g, "").trim().slice(0, 16) : "";
      car.plateNumber = clean;
      if (inp) inp.value = clean;
      persistAllStateToStorage();
      renderHomeHeroVisualSlot(car);
      syncHeroStyleSettingsUi();
      showToast(clean ? "차량 번호를 저장했어요" : "차량 번호를 비웠어요");
    }

    export function openSettingsForPlate() {
      openFullPageWindow("settings");
      setTimeout(() => {
        const el = document.getElementById("settingsPlateNumberInput");
        if (el && !el.disabled) el.focus();
      }, 180);
    }

    export function openSettingsForHeroStyle() {
      openFullPageWindow("settings");
      setTimeout(() => {
        const seg = document.getElementById("heroStyleSeg");
        if (seg && typeof seg.scrollIntoView === "function") {
          seg.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 180);
    }

    export function toggleSetting(key) {
      store.appSettings[key] = !(store.appSettings[key] !== false);
      persistAllStateToStorage();
      syncSettingsSwitches();
      if (typeof applyAppThemeMode === "function") applyAppThemeMode();
      if (key === "keepScreenOn") {
        if (typeof syncKeepScreenAwake === "function") syncKeepScreenAwake();
      }
      if (key === "maintAlertNotify") {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.setMaintAlertEnabled === "function") {
            window.AndroidBridge.setMaintAlertEnabled(Boolean(store.appSettings.maintAlertNotify));
          }
          // v2.3.8: 알림을 켤 때 Android 13+ POST_NOTIFICATIONS 런타임 권한을 함께 요청
          // (온보딩에서 알림을 건너뛴 사용자가 설정에서 다시 켜는 경우 대응)
          if (store.appSettings.maintAlertNotify !== false && window.AndroidBridge &&
              typeof window.AndroidBridge.requestNotificationPermission === "function") {
            window.AndroidBridge.requestNotificationPermission();
          }
        } catch (e) {}
        renderHomeMaintAlertsAndTab();
      }
      showToast("설정이 변경되었어요");
    }

    // 임시 알림 테스트용: 주행거리 입력 알림 / 정비 임박 알림 즉시 발송
    export function triggerTestNotification(kind) {
      const safeKind = kind === "mileage" ? "mileage" : "maint";
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.triggerTestNotification === "function") {
          window.AndroidBridge.triggerTestNotification(safeKind);
          const hasPerm = typeof window.AndroidBridge.isNotificationPermissionGranted === "function"
            ? Boolean(window.AndroidBridge.isNotificationPermissionGranted())
            : true;
          if (hasPerm) {
            showToast(safeKind === "mileage" ? "주행거리 입력 테스트 알림을 보냈어요" : "정비 임박 테스트 알림을 보냈어요");
          }
          return;
        }
      } catch (e) {}
      showToast("안드로이드 앱에서 실제 푸시 알림을 확인할 수 있어요");
    }

    // Android 13+ 알림 권한 결과 및 OS 설정 변경 동기화 콜백
    export function onNativeNotificationPermissionResult(granted) {
      const isGranted = Boolean(granted);
      if (!isGranted) {
        const wasEnabled = store.appSettings.maintAlertNotify !== false;
        if (wasEnabled) {
          store.appSettings.maintAlertNotify = false;
          persistAllStateToStorage();
          syncSettingsSwitches();
          renderHomeMaintAlertsAndTab();
        }
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.setMaintAlertEnabled === "function") {
            window.AndroidBridge.setMaintAlertEnabled(false);
          }
        } catch (e) {}
      } else {
        syncSettingsSwitches();
      }
    }


    export function resetFactoryDefaults() {
      const m = document.getElementById("factoryResetConfirmModal");
      if (m) {
        m.classList.add("open");
      }
    }

    export function closeFactoryResetModal() {
      const m = document.getElementById("factoryResetConfirmModal");
      if (m) m.classList.remove("open");
    }

    export function confirmFactoryResetNow() {
      closeFactoryResetModal();
      try {
        Object.keys(localStorage).forEach(k => {
          if (k.startsWith("mp_prod_v2_") || k.startsWith("mp_v165_")) {
            localStorage.removeItem(k);
          }
        });
      } catch (e) {}

      store.myCars = JSON.parse(JSON.stringify(INITIAL_MY_CARS));
      store.activeCarId = store.myCars.length > 0 ? store.myCars[0].id : "";
      store.currentPresetKey = "ALL";
      store.partsData = [];
      store.myMaintSets = [];
      store.selectedSetFilterId = "ALL";
      store.pendingPostAddCarId = null;
      store.IMPROVED_RELATIONS_DB = {};
      store.cart = [];
      store.purchaseHistory = [];
      store.activeMaintDetailKey = null;
      store.activeMaintDetailIsNonPeriodic = false;
      store.maintFilterMode = "ALL";
      store.maintSortByUrgent = true;
      store.maintExpensePeriodMode = "MONTH";
      store.expandedMaintGroupMap = { GRP_OIL_FILTER: true };
      store.appSettings = createDefaultAppSettings();

      const fileInp = document.getElementById("importBackupJsonFileInput");
      if (fileInp) fileInp.value = "";
      const vinInp = document.getElementById("vinInput");
      if (vinInp) vinInp.value = "";

      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.syncMaintAlertSummary === "function") {
          window.AndroidBridge.syncMaintAlertSummary("내 차량", 0, "", 0, true);
        }
      } catch (e) {}

      try {
        if (typeof applyAppFontScale === "function") applyAppFontScale();
        if (typeof applyAppThemeMode === "function") applyAppThemeMode();
        if (typeof syncSettingsSwitches === "function") syncSettingsSwitches();
        if (typeof renderSavedCarsList === "function") renderSavedCarsList();
        if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
        updateAllViews({ forceAll: true });
        closeFullPageWindow();
        switchTab("home");
      } catch (e) {}
      openFactoryResetDoneModal();
    }

    export function openFactoryResetDoneModal() {
      const m = document.getElementById("factoryResetDoneModal");
      if (m) m.classList.add("open");
    }

    export function closeFactoryResetDoneModal() {
      const m = document.getElementById("factoryResetDoneModal");
      if (m) m.classList.remove("open");
    }


    export const OPEN_SOURCE_LICENSES_LIST = [
      {
        name: "Kotlin Standard Library",
        artifact: "org.jetbrains.kotlin:kotlin-stdlib:1.9.24",
        license: "Apache License 2.0",
        copyright: "Copyright (C) JetBrains s.r.o. and Kotlin Programming Language contributors",
        desc: "Kotlin 언어 표준 런타임 및 컬렉션·문자열 핵심 라이브러리"
      },
      {
        name: "AndroidX Core & Core KTX",
        artifact: "androidx.core:core-ktx:1.15.0",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "WindowInsetsCompat 시스템 인셋, 클립보드, 알림 호환성 등 핵심 플랫폼 확장"
      },
      {
        name: "AndroidX Core SplashScreen",
        artifact: "androidx.core:core-splashscreen:1.0.1",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "Android 12+ 표준 앱 초기 구동 스플래시 스크린 전환 API"
      },
      {
        name: "AndroidX AppCompat",
        artifact: "androidx.appcompat:appcompat:1.7.0",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "안드로이드 버전 간 호환성 및 DayNight 다크·라이트 테마 리소스 지원"
      },
      {
        name: "AndroidX Activity KTX",
        artifact: "androidx.activity:activity-ktx:1.9.3",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "Edge-to-Edge 시스템 바 제어, SAF 문서 런처 및 OnBackPressedDispatcher 제스처 제어"
      },
      {
        name: "AndroidX WebKit",
        artifact: "androidx.webkit:webkit:1.12.1",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "WebViewAssetLoader 가상 HTTPS 로컬 에셋 호스팅 및 보안 WebView 확장"
      },
      {
        name: "AndroidX WorkManager Runtime KTX",
        artifact: "androidx.work:work-runtime-ktx:2.9.1",
        license: "Apache License 2.0",
        copyright: "Copyright (C) The Android Open Source Project",
        desc: "주간 주행거리 리마인더(7일 주기) 및 소모품 교체 임박 일일 로컬 알림 백그라운드 스케줄러"
      },
      {
        name: "Material Components for Android",
        artifact: "com.google.android.material:material:1.12.0",
        license: "Apache License 2.0",
        copyright: "Copyright (C) Google LLC",
        desc: "안드로이드 머티리얼 테마 컴포넌트 및 카메라 권한 안내 Snackbar UI"
      },
      {
        name: "Pretendard Variable Typeface",
        artifact: "orioncactus/pretendard v1.3.9",
        license: "SIL Open Font License 1.1",
        copyright: "Copyright (c) 2021 Kil Hyung-jin (orioncactus)",
        desc: "한글·영문·고정폭 숫자(tabular-nums) 가독성 최적화 UI 서체"
      }
    ];

    const APACHE_2_0_FULL_TEXT = `Apache License
Version 2.0, January 2004
http://www.apache.org/licenses/

TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

1. Definitions.
"License" shall mean the terms and conditions for use, reproduction, and distribution as defined by Sections 1 through 9 of this document.
"Licensor" shall mean the copyright owner or entity authorized by the copyright owner that is granting the License.
"Legal Entity" shall mean the union of the acting entity and all other entities that control, are controlled by, or are under common control with that entity. For the purposes of this definition, "control" means (i) the power, direct or indirect, to cause the direction or management of such entity, whether by contract or otherwise, or (ii) ownership of fifty percent (50%) or more of the outstanding shares, or (iii) beneficial ownership of such entity.
"You" (or "Your") shall mean an individual or Legal Entity exercising permissions granted by this License.
"Source" form shall mean the preferred form for making modifications, including but not limited to software source code, documentation source, and configuration files.
"Object" form shall mean any form resulting from mechanical transformation or translation of a Source form, including but not limited to compiled object code, generated documentation, and conversions to other media types.
"Work" shall mean the work of authorship, whether in Source or Object form, made available under the License, as indicated by a copyright notice that is included in or attached to the work.
"Derivative Works" shall mean any work, whether in Source or Object form, that is based on (or derived from) the Work and for which the editorial revisions, annotations, elaborations, or other modifications represent, as a whole, an original work of authorship.
"Contribution" shall mean any work of authorship, including the original version of the Work and any modifications or additions to that Work or Derivative Works thereof, that is intentionally submitted to Licensor for inclusion in the Work by the copyright owner or by an individual or Legal Entity authorized to submit on behalf of the copyright owner.
"Contributor" shall mean Licensor and any individual or Legal Entity on behalf of whom a Contribution has been received by Licensor and subsequently incorporated within the Work.

2. Grant of Copyright License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare Derivative Works of, publicly display, publicly perform, sublicense, and distribute the Work and such Derivative Works in Source or Object form.

3. Grant of Patent License. Subject to the terms and conditions of this License, each Contributor hereby grants to You a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable (except as stated in this section) patent license to make, have made, use, offer to sell, sell, import, and otherwise transfer the Work.

4. Redistribution. You may reproduce and distribute copies of the Work or Derivative Works thereof in any medium, with or without modifications, and in Source or Object form, provided that You meet the following conditions:
(a) You must give any other recipients of the Work or Derivative Works a copy of this License; and
(b) You must cause any modified files to carry prominent notices stating that You changed the files; and
(c) You must retain, in the Source form of any Derivative Works that You distribute, all copyright, patent, trademark, and attribution notices from the Source form of the Work; and
(d) If the Work includes a "NOTICE" text file as part of its distribution, then any Derivative Works that You distribute must include a readable copy of the attribution notices contained within such NOTICE file.

5. Submission of Contributions. Unless You explicitly state otherwise, any Contribution intentionally submitted for inclusion in the Work by You to the Licensor shall be under the terms and conditions of this License, without any additional terms or conditions.

6. Trademarks. This License does not grant permission to use the trade names, trademarks, service marks, or product names of the Licensor, except as required for reasonable and customary use in describing the origin of the Work and reproducing the content of the NOTICE file.

7. Disclaimer of Warranty. Unless required by applicable law or agreed to in writing, Licensor provides the Work (and each Contributor provides its Contributions) on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied, including, without limitation, any warranties or conditions of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A PARTICULAR PURPOSE.

8. Limitation of Liability. In no event and under no legal theory, whether in tort (including negligence), contract, or otherwise, unless required by applicable law, shall any Contributor be liable to You for damages, including any direct, indirect, special, incidental, or consequential damages of any character arising as a result of this License or out of the use or inability to use the Work.

9. Accepting Warranty or Additional Liability. While redistributing the Work or Derivative Works thereof, You may choose to offer, and charge a fee for, acceptance of support, warranty, indemnity, or other liability obligations and/or rights consistent with this License.`;

    const SIL_OFL_1_1_FULL_TEXT = `SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide development of collaborative font projects, to support the font creation efforts of academic and linguistic communities, and to provide a free and open framework in which fonts may be shared and improved in partnership with others.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the following conditions:
1) Neither the Font Software nor any of its individual components, in Original or Modified Versions, may be sold by itself.
2) Original or Modified Versions of the Font Software may be bundled, redistributed and/or sold with any software, provided that each copy contains the above copyright notice and this license.
3) No Modified Version of the Font Software may use the Reserved Font Name(s) unless explicit written permission is granted by the corresponding Copyright Holder.
4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font Software shall not be used to promote, endorse or advertise any Modified Version, except to acknowledge the contribution(s) of the Copyright Holder(s) and the Author(s) or with their explicit written permission.
5) The Font Software, modified or unmodified, in part or in whole, must be distributed entirely under this license, and must not be distributed under any other license.

TERMINATION
This license becomes null and void if any of the above conditions are not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT.`;

    export function renderOssLicensesList() {
      const container = document.getElementById("ossLicensesListContainer");
      if (!container) return;
      container.innerHTML = OPEN_SOURCE_LICENSES_LIST.map(item => `
        <div class="oss-item-card">
          <div class="oss-item-title">
            <span>${escapeHtmlSafe(item.name)}</span>
            <span class="mp-badge-blue" style="font-size:var(--text-caption);">${escapeHtmlSafe(item.license)}</span>
          </div>
          <div class="oss-item-artifact">${escapeHtmlSafe(item.artifact)}</div>
          <div class="oss-item-desc">${escapeHtmlSafe(item.desc)}</div>
          <div style="font-size:var(--text-footnote); color:var(--mp-grey-500); margin-top:4px;">${escapeHtmlSafe(item.copyright)}</div>
        </div>
      `).join("") + `
        <div class="mp-part-card" style="margin-top:10px; background:var(--mpc-tile-bg);">
          <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-800); margin-bottom:4px;">Apache License Version 2.0</div>
          <div style="font-size:var(--text-footnote); color:var(--mp-grey-600); font-family:monospace; line-height:1.45; word-break:break-word;">
            Licensed under the Apache License, Version 2.0 (the "License"); you may not use these files except in compliance with the License. You may obtain a copy of the License at https://www.apache.org/licenses/LICENSE-2.0.
          </div>
          <details class="oss-license-details">
            <summary>라이선스 전문 보기</summary>
            <pre class="oss-license-fulltext">${escapeHtmlSafe(APACHE_2_0_FULL_TEXT)}</pre>
          </details>
        </div>
        <div class="mp-part-card" style="margin-top:8px; background:var(--mpc-tile-bg);">
          <div style="font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-800); margin-bottom:4px;">SIL Open Font License 1.1</div>
          <div style="font-size:var(--text-footnote); color:var(--mp-grey-600); font-family:monospace; line-height:1.45; word-break:break-word;">
            Licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org).
          </div>
          <details class="oss-license-details">
            <summary>라이선스 전문 보기</summary>
            <pre class="oss-license-fulltext">${escapeHtmlSafe(SIL_OFL_1_1_FULL_TEXT)}</pre>
          </details>
        </div>
      `;
    }


    export function getOfficialSupportEmail() {
      return ((store.appSettings && store.appSettings.adminEmail) || DEFAULT_ADMIN_EMAIL || "support@partsnote.app").trim();
    }

    export function syncOfficialSupportEmailBindings() {
      const email = getOfficialSupportEmail();
      const legalCodeEl = document.getElementById("legalOfficialEmailCode");
      if (legalCodeEl) legalCodeEl.textContent = email;
      const inqLblEl = document.getElementById("inqOfficialReceiverLabel");
      if (inqLblEl) inqLblEl.textContent = email;
      const hiddenInp = document.getElementById("adminReceiverEmailInput");
      if (hiddenInp) hiddenInp.value = email;
    }

    export function copyOfficialSupportEmail() {
      const email = getOfficialSupportEmail();
      copyTextReliable(email).then(ok => {
        showToast(ok ? `공식 문의 이메일(${email})을 복사했어요` : `문의 이메일: ${email}`);
      });
    }

    function getInquiryDeviceSummary() {
      const ua = navigator.userAgent || "";
      const androidMatch = ua.match(/Android\s+([0-9.]+)/i);
      const modelMatch = ua.match(/;\s*([^;)]+)\s+Build\//i);
      return {
        osLabel: androidMatch ? `Android ${androidMatch[1]}` : "모바일 웹 / 브라우저",
        modelLabel: modelMatch ? modelMatch[1].trim() : "스마트폰 / PC 브라우저"
      };
    }

    export function refreshInquiryScreenInfo() {
      syncOfficialSupportEmailBindings();
      const { osLabel, modelLabel } = getInquiryDeviceSummary();
      const box = document.getElementById("inqAutoDeviceSummary");
      if (box) {
        box.innerHTML = `• 기기 모델: ${escapeHtmlSafe(modelLabel)}<br/>• OS 환경: ${escapeHtmlSafe(osLabel)}<br/>• 앱 버전: v${APP_VERSION_SHORT}`;
      }
      const manualWrap = document.getElementById("inqManualEmailInputWrap");
      if (manualWrap) manualWrap.style.display = "block";
    }


    export function submitUserInquiry() {
      const subjEl = document.getElementById("inqSubject"); const subj = (subjEl && subjEl.value ? subjEl.value : "").trim();
      const bodyEl = document.getElementById("inqContent"); const body = (bodyEl && bodyEl.value ? bodyEl.value : "").trim();
      if (!subj || !body) {
        showToast("문의 제목과 내용을 입력해 주세요");
        return;
      }

      const replyEl = document.getElementById("inqReplyEmail"); const replyEmail = (replyEl && replyEl.value ? replyEl.value : "").trim();
      const receiverEmail = (store.appSettings && store.appSettings.adminEmail) || DEFAULT_ADMIN_EMAIL;
      const { osLabel, modelLabel } = getInquiryDeviceSummary();

      const fullSubject = `[파츠노트 문의] ${subj}`;
      const fullBody = [
        body,
        "",
        "--------------------------------",
        `• 답변 받을 이메일: ${replyEmail || "미입력"}`,
        `• 기기 모델: ${modelLabel}`,
        `• OS 버전: ${osLabel}`,
        `• 앱 버전: v${APP_VERSION_SHORT}`
      ].filter(Boolean).join("\n");

      // 1) 안드로이드 네이티브 메일 앱 호출 (AndroidBridge.openEmailApp)
      if (window.AndroidBridge && typeof window.AndroidBridge.openEmailApp === "function") {
        try {
          window.AndroidBridge.openEmailApp(receiverEmail, fullSubject, fullBody);
          showToast("메일 앱을 열었습니다. 내용을 확인 후 전송해 주세요.");
          return;
        } catch (e) {}
      }

      // 2) 일반 웹 브라우저 mailto: 연동 폴백
      const mailtoUrl = `mailto:${encodeURIComponent(receiverEmail)}?subject=${encodeURIComponent(fullSubject)}&body=${encodeURIComponent(fullBody)}`;
      window.location.href = mailtoUrl;
      showToast("기본 메일 앱을 호출했습니다. 전송을 완료해 주세요.");
    }
