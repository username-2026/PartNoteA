/* 파츠노트 - 공용 전역 상태 · XSS 이스케이프 · 포맷터 · 클립보드 · 스토리지 */
import { normalizePn, showToast } from "./core_store.js";
import { createDefaultAppSettings, store } from "./store.js";
import { inferCarPhotoByPreset, resolvePresetKeyByModelAndYear } from "./vin_and_garage.js";

    export const MAX_KM_VALUE = 2000000;
    export const MAX_COST_VALUE = 100000000;
    export const MIN_INTERVAL_KM = 1000;
    export const MAX_INTERVAL_KM = 500000;
    export const MIN_INTERVAL_MONTHS = 1;
    export const MAX_INTERVAL_MONTHS = 120;
    export const MIN_TIRE_PSI = 20;
    export const MAX_TIRE_PSI = 65;
    export const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

    let _uidSeq = 0;
    export function createUniqueId(prefix = "id") {
      _uidSeq = (_uidSeq + 1) % 1000000;
      return `${prefix}-${Date.now()}-${_uidSeq.toString(36)}`;
    }

    export function isValidIsoDate(val) {
      const s = String(val || "").trim();
      const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return false;
      const y = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10);
      const d = parseInt(m[3], 10);
      if (mon < 1 || mon > 12 || d < 1 || d > 31) return false;
      const dt = new Date(y, mon - 1, d);
      return dt.getFullYear() === y && (dt.getMonth() + 1) === mon && dt.getDate() === d;
    }

    export function compareLogsDesc(a, b) {
      return String((b && b.date) || "").localeCompare(String((a && a.date) || "")) ||
        ((Number(b && b.km) || 0) - (Number(a && a.km) || 0));
    }

    export function formatTargetCarLabel(car, fallback = "현재 선택 차량") {
      if (!car) return fallback;
      const name = String(car.name || "").trim() || fallback;
      const vin = String(car.vin || "").trim();
      return vin ? `${name} (${vin})` : name;
    }

    export function isPurchaseRecordForCar(ph, car, totalCarsCount = store.myCars.length) {
      if (!ph || !car) return false;
      if (ph.carId && car.id) {
        return String(ph.carId) === String(car.id);
      }
      const carVin = String(car.vin || "").trim().toUpperCase();
      const phVin = String(ph.vin || "").trim().toUpperCase();
      if (carVin && phVin) {
        return carVin === phVin;
      }
      const carName = String(car.name || "").trim();
      const phName = String(ph.carName || "").trim();
      if (carName && phName) {
        return carName === phName;
      }
      return Number(totalCarsCount) <= 1 && !ph.carId && !phVin;
    }

    export function allocateBarPercents(values) {
      const nums = values.map(v => Math.max(0, Number(v) || 0));
      const total = nums.reduce((s, n) => s + n, 0);
      if (total <= 0) return nums.map(() => 0);
      let remaining = 100;
      const lastNonZeroIdx = nums.reduce((acc, n, i) => (n > 0 ? i : acc), -1);
      return nums.map((n, i) => {
        if (n <= 0) return 0;
        if (i === lastNonZeroIdx) return Math.max(0, remaining);
        const pct = Math.min(remaining, Math.round((n / total) * 100));
        remaining -= pct;
        return pct;
      });
    }

    export function clampKmValue(raw) {
      const n = parseInt(String(raw != null ? raw : "0"), 10);
      if (isNaN(n) || n <= 0) return 0;
      return Math.min(MAX_KM_VALUE, n);
    }

    export function clampCostValue(raw) {
      const cleaned = String(raw != null ? raw : "0").replace(/[^0-9]/g, "");
      const n = parseInt(cleaned || "0", 10);
      if (isNaN(n) || n <= 0) return 0;
      return Math.min(MAX_COST_VALUE, n);
    }

    export function validateKmField(raw, options) {
      const allowEmpty = Boolean(options && options.allowEmpty);
      const s = String(raw != null ? raw : "").trim().replace(/,/g, "");
      if (!s) {
        return allowEmpty
          ? { ok: true, value: 0, empty: true, message: "" }
          : { ok: false, value: 0, empty: true, message: "주행거리는 0 ~ 2,000,000 km 사이의 숫자로 입력해 주세요" };
      }
      if (!/^\d+$/.test(s)) {
        return { ok: false, value: 0, empty: false, message: "주행거리는 0 ~ 2,000,000 km 사이의 숫자로 입력해 주세요" };
      }
      const n = Number(s);
      if (!Number.isSafeInteger(n) || n < 0 || n > MAX_KM_VALUE) {
        return { ok: false, value: 0, empty: false, message: "주행거리는 0 ~ 2,000,000 km 사이의 숫자로 입력해 주세요" };
      }
      return { ok: true, value: n, empty: false, message: "" };
    }

    export function validateCostField(raw, options) {
      const allowEmpty = !options || options.allowEmpty !== false;
      const s = String(raw != null ? raw : "").trim().replace(/,/g, "");
      if (!s) {
        return allowEmpty
          ? { ok: true, value: 0, empty: true, message: "" }
          : { ok: false, value: 0, empty: true, message: "금액은 0 ~ 100,000,000원(1억 원) 이하의 숫자로 입력해 주세요" };
      }
      if (!/^\d+$/.test(s)) {
        return { ok: false, value: 0, empty: false, message: "금액은 0 ~ 100,000,000원(1억 원) 이하의 숫자로 입력해 주세요" };
      }
      const n = Number(s);
      if (!Number.isSafeInteger(n) || n < 0 || n > MAX_COST_VALUE) {
        return { ok: false, value: 0, empty: false, message: "금액은 0 ~ 100,000,000원(1억 원) 이하의 숫자로 입력해 주세요" };
      }
      return { ok: true, value: n, empty: false, message: "" };
    }

    export function validateIntervalKmField(raw) {
      const s = String(raw != null ? raw : "").trim().replace(/,/g, "");
      if (!/^\d+$/.test(s)) {
        return { ok: false, value: 0, message: "교환 주기(거리)는 1,000 ~ 500,000 km 사이로 입력해 주세요" };
      }
      const n = Number(s);
      if (!Number.isSafeInteger(n) || n < MIN_INTERVAL_KM || n > MAX_INTERVAL_KM) {
        return { ok: false, value: 0, message: "교환 주기(거리)는 1,000 ~ 500,000 km 사이로 입력해 주세요" };
      }
      return { ok: true, value: n, message: "" };
    }

    export function validateIntervalMonthsField(raw) {
      const s = String(raw != null ? raw : "").trim();
      if (!/^\d+$/.test(s)) {
        return { ok: false, value: 0, message: "교환 주기(기간)는 1 ~ 120개월 사이로 입력해 주세요" };
      }
      const n = Number(s);
      if (!Number.isSafeInteger(n) || n < MIN_INTERVAL_MONTHS || n > MAX_INTERVAL_MONTHS) {
        return { ok: false, value: 0, message: "교환 주기(기간)는 1 ~ 120개월 사이로 입력해 주세요" };
      }
      return { ok: true, value: n, message: "" };
    }

    export function validateTireSizeField(raw) {
      const s = String(raw != null ? raw : "").trim().replace(/\s+/g, " ");
      if (!s) return { ok: true, value: "", empty: true, message: "" };
      if (!/^(?:P|LT)?\d{3}\/\d{2}(?:ZR|R|D|-)\d{2}(?:\s*\d{2,3}[A-Z])?$/i.test(s)) {
        return { ok: false, value: s, empty: false, message: "타이어 규격 형식을 확인해 주세요 (예: 215/55R17)" };
      }
      return { ok: true, value: s.toUpperCase(), empty: false, message: "" };
    }

    export function validateTirePsiField(raw) {
      const s = String(raw != null ? raw : "").trim();
      if (!s) return { ok: true, value: "", empty: true, message: "" };
      const m = s.match(/^(\d+(?:\.\d)?)\s*(?:psi)?$/i);
      if (!m) {
        return { ok: false, value: s, empty: false, message: "공기압은 20 ~ 65 psi 범위로 입력해 주세요 (예: 34psi)" };
      }
      const n = parseFloat(m[1]);
      if (isNaN(n) || n < MIN_TIRE_PSI || n > MAX_TIRE_PSI) {
        return { ok: false, value: s, empty: false, message: "공기압은 20 ~ 65 psi 범위로 입력해 주세요 (예: 34psi)" };
      }
      return { ok: true, value: m[1] + "psi", empty: false, message: "" };
    }

    export function validatePartNoInput(raw, options) {
      const allowEmpty = Boolean(options && options.allowEmpty);
      const rawStr = String(raw != null ? raw : "").trim();
      if (!rawStr) {
        return allowEmpty
          ? { ok: true, clean: "", empty: true, reason: "", message: "" }
          : { ok: false, clean: "", empty: true, reason: "EMPTY", message: "품번을 입력해 주세요 (5자리 이상)" };
      }
      const badMatch = rawStr.match(/[^A-Za-z0-9\-\s]/);
      if (badMatch) {
        const badCh = badMatch[0];
        const isKo = /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(badCh);
        return {
          ok: false,
          clean: "",
          empty: false,
          reason: "INVALID_CHAR",
          badChar: badCh,
          message: isKo
            ? "품번은 영문과 숫자만 입력할 수 있어요 (한글 '" + badCh + "' 확인)"
            : "품번은 영문과 숫자만 입력할 수 있어요 ('" + badCh + "' 확인)"
        };
      }
      const clean = rawStr.replace(/[\-\s]+/g, "").toUpperCase();
      if (clean.length < 5) {
        return {
          ok: false,
          clean,
          empty: false,
          reason: "TOO_SHORT",
          message: "품번은 5자리 이상 입력해 주세요 (현재 " + clean.length + "자리)"
        };
      }
      return { ok: true, clean, empty: false, reason: "", message: "" };
    }

    const _modalFormSnapshots = {};
    const MODAL_TRACKED_FIELD_IDS = {
      maintEditModal: [
        "maintEditLastKm", "maintEditLastDate", "maintEditIntervalKm", "maintEditIntervalMonths",
        "maintEditPlaceInput", "maintEditCostInput", "maintEditMemoInput"
      ],
      maintLogAddModal: [
        "maintLogDateInput", "maintLogKmInput", "maintLogPlaceInput", "maintLogCostInput", "maintLogMemoInput"
      ],
      ledgerAddModal: [
        "ledgerAddDateInput", "ledgerAddCostInput", "ledgerAddTitleInput",
        "ledgerAddPlaceInput", "ledgerAddKmInput", "ledgerAddMemoInput"
      ],
      partCaptureOcrModal: [
        "ocrPasteTextInput", "regTargetSetSelect", "regPartNoInput", "regPartQtyInput",
        "regOrigPartNoInput", "regPartNameInput", "regPartSourceSelect",
        "regPartPriceInput", "regPartMemoInput", "regUserVerifiedCheckbox"
      ]
    };

    function serializeModalFormState(modalId) {
      if (typeof document === "undefined") return "";
      const parts = [];
      const fieldIds = MODAL_TRACKED_FIELD_IDS[modalId];
      if (fieldIds) {
        fieldIds.forEach((fid) => {
          const el = document.getElementById(fid);
          if (!el) return;
          const val = (el.type === "checkbox" || el.type === "radio")
            ? (el.checked ? "1" : "0")
            : String(el.value != null ? el.value : "");
          parts.push(fid + "=" + val);
        });
      }
      const modal = document.getElementById(modalId);
      if (modal && typeof modal.querySelectorAll === "function") {
        modal.querySelectorAll(".fuel-chip-btn.active, .wash-chip-btn.active").forEach((btn) => {
          const tag = (btn.getAttribute && (btn.getAttribute("data-ltype") || btn.getAttribute("data-wash"))) || btn.textContent || "";
          parts.push("chip=" + String(tag).trim());
        });
      }
      return parts.join("|");
    }

    export function captureModalFormSnapshot(modalId) {
      if (!modalId) return;
      _modalFormSnapshots[modalId] = serializeModalFormState(modalId);
    }

    export function clearModalFormSnapshot(modalId) {
      if (!modalId) return;
      delete _modalFormSnapshots[modalId];
    }

    export function isModalFormDirty(modalId) {
      if (!modalId || typeof _modalFormSnapshots[modalId] !== "string") return false;
      return serializeModalFormState(modalId) !== _modalFormSnapshots[modalId];
    }

    function resolveInlineTargetEl(inputIdOrEl) {
      if (!inputIdOrEl) return null;
      if (typeof inputIdOrEl === "string") {
        return (typeof document !== "undefined") ? document.getElementById(inputIdOrEl) : null;
      }
      return inputIdOrEl;
    }

    export function setFieldInlineError(inputIdOrEl, message, errorBoxId) {
      const el = resolveInlineTargetEl(inputIdOrEl);
      const errId = errorBoxId || (el && el.id ? (el.id + "Error") : "");
      if (el) {
        if (el.classList && typeof el.classList.add === "function") el.classList.add("is-invalid");
        if (typeof el.setAttribute === "function") el.setAttribute("aria-invalid", "true");
      }
      if (errId && typeof document !== "undefined") {
        const box = document.getElementById(errId);
        if (box) {
          box.textContent = String(message || "");
          box.style.display = message ? "block" : "none";
        }
      }
    }

    export function clearFieldInlineError(inputIdOrEl, errorBoxId) {
      const el = resolveInlineTargetEl(inputIdOrEl);
      const errId = errorBoxId || (el && el.id ? (el.id + "Error") : "");
      if (el) {
        if (el.classList && typeof el.classList.remove === "function") el.classList.remove("is-invalid");
        if (typeof el.setAttribute === "function") el.setAttribute("aria-invalid", "false");
      }
      if (errId && typeof document !== "undefined") {
        const box = document.getElementById(errId);
        if (box) {
          box.textContent = "";
          box.style.display = "none";
        }
      }
    }

    export function clearContainerInlineErrors(containerEl) {
      if (!containerEl || typeof containerEl.querySelectorAll !== "function") return;
      containerEl.querySelectorAll(".is-invalid").forEach(el => {
        if (el.classList) el.classList.remove("is-invalid");
        if (typeof el.setAttribute === "function") el.setAttribute("aria-invalid", "false");
      });
      containerEl.querySelectorAll(".field-inline-error").forEach(box => {
        box.textContent = "";
        box.style.display = "none";
      });
    }

    export function formatCommaNumber(raw) {
      const n = clampCostValue(raw);
      return n > 0 ? n.toLocaleString("ko-KR") : "";
    }

    export function formatCommaInputElement(inputEl) {
      if (!inputEl) return;
      const raw = String(inputEl.value || "");
      if (/[^0-9,\s]/.test(raw)) return;
      const digits = raw.replace(/[^0-9]/g, "");
      if (!digits) {
        inputEl.value = "";
        return;
      }
      const n = Number(digits);
      if (!Number.isSafeInteger(n) || n <= 0) {
        inputEl.value = n === 0 ? "" : raw;
        return;
      }
      if (n <= MAX_COST_VALUE) {
        inputEl.value = n.toLocaleString("ko-KR");
      }
    }


    export function escapeHtmlSafe(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    // v2.3.8: 인라인 onclick="...'${escapeJsArg(x)}'..." 전용 이스케이프
    // HTML 파서가 속성값을 먼저 디코딩(&#39; → ')한 뒤 JS로 넘기므로,
    // HTML·JS 양쪽에서 의미를 갖는 문자(\ ' " < > &)를 모두 JS 16진수 이스케이프로 변환합니다.
    export function escapeJsArg(str) {
      return String(str == null ? "" : str)
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\x27")
        .replace(/"/g, "\\x22")
        .replace(/</g, "\\x3C")
        .replace(/>/g, "\\x3E")
        .replace(/&/g, "\\x26")
        .replace(/[\u2028\u2029]/g, " ")
        .replace(/\n/g, " ")
        .replace(/\r/g, "");
    }

    // v2.3.8: 이미지 src 속성 허용 스킴 검증 (CSP img-src 'self' data: blob: 와 동일 기준)
    export function sanitizeImageSrc(src) {
      const s = String(src || "").trim();
      if (!s) return "";
      if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)) return s;
      if (/^blob:https:\/\/appassets\.androidplatform\.net\/[a-z0-9\-]+$/i.test(s)) return s;
      if (/^(\.\/)?img\/[a-z0-9_\-./]+\.(png|jpe?g|webp|svg)$/i.test(s) && !s.includes("..")) return s;
      return "";
    }

    export function formatPartNoDisplay(raw) {
      const clean = normalizePn(raw);
      if (clean.length === 10 || clean.length === 11) {
        return clean.slice(0, 5) + "-" + clean.slice(5);
      }
      return String(raw || "").trim().toUpperCase();
    }

    // 로컬 스토리지 안전 헬퍼
    export function safeLoadJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    }

    export function safeSaveJson(key, val) {
      try {
        localStorage.setItem(key, JSON.stringify(val));
      } catch (e) {}
    }

    let _persistDebounceTimer = null;

    export function flushPersistAllState() {
      if (_persistDebounceTimer) {
        clearTimeout(_persistDebounceTimer);
        _persistDebounceTimer = null;
      }
      safeSaveJson("mp_prod_v2_myCars", store.myCars);
      safeSaveJson("mp_prod_v2_activeCarId", store.activeCarId);
      safeSaveJson("mp_prod_v2_partsData", store.partsData);
      safeSaveJson("mp_prod_v2_myMaintSets", store.myMaintSets);
      safeSaveJson("mp_prod_v2_improvedRelations", store.IMPROVED_RELATIONS_DB);
      safeSaveJson("mp_prod_v2_cart", store.cart);
      safeSaveJson("mp_prod_v2_purchaseHistory", store.purchaseHistory);
      safeSaveJson("mp_prod_v2_appSettings", store.appSettings);
    }

    export function persistAllStateToStorage(immediate = false) {
      if (immediate) {
        flushPersistAllState();
        return;
      }
      if (_persistDebounceTimer) clearTimeout(_persistDebounceTimer);
      _persistDebounceTimer = setTimeout(flushPersistAllState, 180);
    }

    window.addEventListener("pagehide", flushPersistAllState);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushPersistAllState();
    });

    export function loadPersistedStateFromStorage() {
      const savedCars = safeLoadJson("mp_prod_v2_myCars", null);
      if (Array.isArray(savedCars) && savedCars.length > 0) {
        store.myCars = savedCars
          .filter(c => c && typeof c === "object" && !Array.isArray(c))
          .map(c => {
            const res = resolvePresetKeyByModelAndYear(c.presetKey, c.name, 0, `${c.name || ""} ${c.specs || ""}`);
            const fixedKey = res.key || c.presetKey;
            return {
              ...c,
              presetKey: fixedKey,
              carImageUrl: inferCarPhotoByPreset(fixedKey, c.name),
              plateNumber: String(c.plateNumber || "").trim().slice(0, 16),
              customPhotoDataUrl: sanitizeImageSrc(c.customPhotoDataUrl || "")
            };
          });
      }
      const savedActiveId = safeLoadJson("mp_prod_v2_activeCarId", null);
      if (savedActiveId && store.myCars.some(c => c.id === savedActiveId)) {
        store.activeCarId = savedActiveId;
      } else if (store.myCars.length > 0) {
        store.activeCarId = store.myCars[0].id;
      }
      const savedParts = safeLoadJson("mp_prod_v2_partsData", null);
      if (Array.isArray(savedParts)) store.partsData = savedParts;

      const savedSets = safeLoadJson("mp_prod_v2_myMaintSets", null);
      if (Array.isArray(savedSets)) store.myMaintSets = savedSets;

      const savedRel = safeLoadJson("mp_prod_v2_improvedRelations", null);
      if (savedRel && typeof savedRel === "object" && !Array.isArray(savedRel)) {
        store.IMPROVED_RELATIONS_DB = savedRel;
      }

      const savedCart = safeLoadJson("mp_prod_v2_cart", null);
      if (Array.isArray(savedCart)) store.cart = savedCart;

      const savedHist = safeLoadJson("mp_prod_v2_purchaseHistory", null);
      if (Array.isArray(savedHist)) store.purchaseHistory = savedHist;

      const savedSettings = safeLoadJson("mp_prod_v2_appSettings", null);
      const defaultSettings = createDefaultAppSettings();
      if (savedSettings && typeof savedSettings === "object" && !Array.isArray(savedSettings)) {
        const safeMerged = Object.assign({}, defaultSettings);
        Object.keys(savedSettings).forEach(k => {
          if (!FORBIDDEN_OBJECT_KEYS.has(k)) safeMerged[k] = savedSettings[k];
        });
        store.appSettings = safeMerged;
      } else {
        store.appSettings = defaultSettings;
      }

      // v2.3.8: 구버전 구글 로그인 잔여 데이터(이메일 등 개인정보)를 기기에서 즉시 파기
      try { localStorage.removeItem("mp_prod_v2_googleUser"); } catch (e) {}
    }

    export async function copyTextReliable(rawText) {
      const clean = String(rawText || "");
      if (!clean) return false;
      // 1) Android 네이티브 ClipboardManager 우선 사용 (WebView 제약 우회)
      if (window.AndroidBridge && typeof window.AndroidBridge.copyTextToClipboard === "function") {
        try {
          if (window.AndroidBridge.copyTextToClipboard(clean)) return true;
        } catch (e) {}
      }
      // 2) 브라우저 Clipboard API
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        try {
          await navigator.clipboard.writeText(clean);
          return true;
        } catch (e) {}
      }
      // 3) 오프스크린 textarea 폴백
      try {
        const ta = document.createElement("textarea");
        ta.value = clean;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        ta.style.top = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        const ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return Boolean(ok);
      } catch (e) {
        return false;
      }
    }

    export function copySinglePartNo(partNoStr) {
      const clean = String(partNoStr || "").trim();
      if (!clean) return;
      copyTextReliable(clean).then(ok => {
        if (ok) {
          showToast(`품번 [${clean}]을(를) 복사했어요`);
        } else {
          showToast("클립보드 복사에 실패했어요. 길게 눌러 직접 복사해 주세요.");
        }
      });
    }

    export function copyVinToClipboard(vinStr) {
      const clean = String(vinStr || "").trim().toUpperCase();
      if (!clean) {
        showToast("복사할 차대번호가 없어요");
        return;
      }
      copyTextReliable(clean).then(ok => {
        if (ok) {
          showToast(`차대번호 [${clean}]를 복사했어요`);
        } else {
          showToast("클립보드 복사에 실패했어요. 길게 눌러 직접 복사해 주세요.");
        }
      });
    }
