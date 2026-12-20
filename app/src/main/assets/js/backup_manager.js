/* 파츠노트 - JSON 백업 심층 검증 · 내보내기/가져오기 병합 복원 */
import { updateAllViews } from "./view_sync.js";
import { APP_VERSION_SHORT, getLocalTodayIso, normalizePn, showToast } from "./core_store.js";
import { applyAppFontScale, applyAppThemeMode, syncSettingsSwitches } from "./drawer_settings.js";
import { renderHistoryCalendarAndList } from "./ledger_calendar.js";
import { ensureCarMaintAndSpecs, inferFuelTypeForCar } from "./maint_catalog.js";
import { store } from "./store.js";
import { upsertPartDataCatalogRecord } from "./tab_sets.js";
import { FORBIDDEN_OBJECT_KEYS, MAX_COST_VALUE, MAX_KM_VALUE, compareLogsDesc, copyTextReliable, createUniqueId, formatPartNoDisplay, isValidIsoDate, persistAllStateToStorage, sanitizeImageSrc } from "./utils_common.js";
import { inferCarPhotoByPreset, renderSavedCarsList, resolvePresetKeyByModelAndYear, selectMyCar } from "./vin_and_garage.js";

    export function sanitizeStrField(val, maxLen = 120) {
      return String(val || "").replace(/[<>]/g, "").trim().slice(0, maxLen);
    }

    // =========================================================================
    // v2.3.8: JSON 백업 병합 시 차량 하위 중첩 객체 심층 검증 헬퍼
    // - 배열/원시값 유입 차단, 키 패턴 화이트리스트, 문자열 길이·숫자 범위 정규화
    // =========================================================================
    export const BACKUP_SAFE_KEY_RE = /^[A-Za-z0-9_\-]{1,48}$/;
    export const BACKUP_MAX_KM = MAX_KM_VALUE;
    export const BACKUP_MAX_COST = MAX_COST_VALUE;

    export function isPlainBackupObject(v) {
      return Boolean(v) && typeof v === "object" && !Array.isArray(v);
    }

    export function sanitizeBackupDate(val) {
      const s = String(val || "").trim();
      return isValidIsoDate(s) ? s : "";
    }

    export function clampBackupNum(val, max) {
      const n = Number(val);
      if (!isFinite(n)) return 0;
      return Math.max(0, Math.min(max, Math.round(n)));
    }

    export function sanitizeBackupMaintLog(lg, idx) {
      if (!isPlainBackupObject(lg)) return null;
      const date = sanitizeBackupDate(lg.date);
      if (!date) return null;
      const out = {
        id: sanitizeStrField(lg.id, 60) || createUniqueId("lg-imp-" + idx),
        date,
        km: clampBackupNum(lg.km, BACKUP_MAX_KM),
        place: sanitizeStrField(lg.place, 80),
        cost: clampBackupNum(lg.cost, BACKUP_MAX_COST),
        memo: sanitizeStrField(lg.memo, 300)
      };
      const washType = sanitizeStrField(lg.washType, 20);
      if (washType) out.washType = washType;
      return out;
    }

    export function sanitizeBackupLogArray(arr) {
      if (!Array.isArray(arr)) return [];
      return arr.slice(0, 300)
        .map((lg, i) => sanitizeBackupMaintLog(lg, i))
        .filter(Boolean)
        .sort(compareLogsDesc);
    }

    export function sanitizeBackupDetailSpecs(specs) {
      if (!isPlainBackupObject(specs)) return undefined;
      const out = {};
      Object.entries(specs).slice(0, 24).forEach(([k, v]) => {
        if (!BACKUP_SAFE_KEY_RE.test(k) || FORBIDDEN_OBJECT_KEYS.has(k)) return;
        if (typeof v !== "string" && typeof v !== "number") return;
        out[k] = sanitizeStrField(v, 120);
      });
      return Object.keys(out).length > 0 ? out : undefined;
    }

    export function sanitizeBackupMaintRecords(records) {
      const out = {};
      if (!isPlainBackupObject(records)) return out;
      Object.entries(records).slice(0, 80).forEach(([k, rec]) => {
        if (!BACKUP_SAFE_KEY_RE.test(k) || FORBIDDEN_OBJECT_KEYS.has(k) || !isPlainBackupObject(rec)) return;
        const logs = sanitizeBackupLogArray(rec.logs);
        const lastDate = sanitizeBackupDate(rec.lastDate) || (logs[0] ? logs[0].date : "");
        const safeRec = {
          recorded: Boolean(rec.recorded) || logs.length > 0,
          lastKm: clampBackupNum(rec.lastKm != null ? rec.lastKm : (logs[0] ? logs[0].km : 0), BACKUP_MAX_KM),
          lastDate,
          logs
        };
        const ik = clampBackupNum(rec.intervalKm, 500000);
        const im = clampBackupNum(rec.intervalMonths, 240);
        if (ik >= 1000) safeRec.intervalKm = ik;
        if (im >= 1) safeRec.intervalMonths = im;
        out[k] = safeRec;
      });
      return out;
    }

    export function sanitizeBackupNonPeriodicLogs(npLogs) {
      const out = {};
      if (!isPlainBackupObject(npLogs)) return out;
      Object.entries(npLogs).slice(0, 40).forEach(([k, arr]) => {
        if (!BACKUP_SAFE_KEY_RE.test(k) || FORBIDDEN_OBJECT_KEYS.has(k) || !Array.isArray(arr)) return;
        out[k] = sanitizeBackupLogArray(arr);
      });
      return out;
    }



    export function mergeSnapshotCars(rawCars) {
      if (!Array.isArray(rawCars)) return;
      const map = new Map(store.myCars.map(c => [c.vin || c.id, c]));
      const idToKey = new Map(store.myCars.map(c => [c.id, c.vin || c.id]));
      rawCars.slice(0, 30).forEach((c, idx) => {
        if (!c || typeof c !== "object" || Array.isArray(c)) return;
        const vin = sanitizeStrField(c.vin, 17).toUpperCase();
        const id = sanitizeStrField(c.id, 40) || createUniqueId("car-" + idx);
        const name = sanitizeStrField(c.name, 60) || "가져온 차량";
        const specs = sanitizeStrField(c.specs, 120);
        const rawPreset = sanitizeStrField(c.presetKey, 30);
        const resolvedObj = (typeof resolvePresetKeyByModelAndYear === "function")
          ? resolvePresetKeyByModelAndYear(rawPreset, name, 0, `${name} ${specs}`)
          : { key: rawPreset || "AVANTE" };
        const fixedPreset = resolvedObj.key || rawPreset || "AVANTE";
        const rawImg = String(c.carImageUrl || "").trim();
        const fixedImg = (typeof inferCarPhotoByPreset === "function")
          ? inferCarPhotoByPreset(fixedPreset, name)
          : (/^https:\/\//i.test(rawImg) ? rawImg : "");
        const safeFuel = ["가솔린", "디젤", "하이브리드", "전기차"].includes(c.fuelType)
          ? c.fuelType
          : (typeof inferFuelTypeForCar === "function" ? inferFuelTypeForCar({ name }) : "가솔린");
        const key = vin || id;
        const existingKeyById = idToKey.get(id);
        const prevExistingCar = map.get(key) || (existingKeyById ? map.get(existingKeyById) : null);
        if (existingKeyById && existingKeyById !== key) {
          map.delete(existingKeyById);
        }
        const safeMonthlySnaps = {};
        if (prevExistingCar && isPlainBackupObject(prevExistingCar.monthlyKmSnapshots)) {
          Object.entries(prevExistingCar.monthlyKmSnapshots).forEach(([ymKey, kmVal]) => {
            if (/^\d{4}-\d{2}$/.test(ymKey)) safeMonthlySnaps[ymKey] = clampBackupNum(kmVal, BACKUP_MAX_KM);
          });
        }
        if (isPlainBackupObject(c.monthlyKmSnapshots)) {
          Object.entries(c.monthlyKmSnapshots).slice(0, 120).forEach(([ymKey, kmVal]) => {
            if (/^\d{4}-\d{2}$/.test(ymKey)) safeMonthlySnaps[ymKey] = clampBackupNum(kmVal, BACKUP_MAX_KM);
          });
        }
        const safeMonthStartYm = /^\d{4}-\d{2}$/.test(String(c.monthStartYm || "")) ? String(c.monthStartYm) : undefined;
        const safeMonthStartKm = typeof c.monthStartKm === "number" ? clampBackupNum(c.monthStartKm, BACKUP_MAX_KM) : undefined;

        const mergedMaintRecords = Object.assign(
          {},
          isPlainBackupObject(prevExistingCar ? prevExistingCar.maintRecords : null) ? prevExistingCar.maintRecords : {},
          sanitizeBackupMaintRecords(c.maintRecords)
        );
        const mergedNonPeriodicLogs = Object.assign(
          {},
          isPlainBackupObject(prevExistingCar ? prevExistingCar.nonPeriodicLogs : null) ? prevExistingCar.nonPeriodicLogs : {},
          sanitizeBackupNonPeriodicLogs(c.nonPeriodicLogs)
        );

        const mergedCar = {
          id,
          presetKey: fixedPreset,
          name,
          vin,
          carImageUrl: fixedImg,
          plateNumber: sanitizeStrField(c.plateNumber, 16) || (prevExistingCar ? sanitizeStrField(prevExistingCar.plateNumber, 16) : ""),
          customPhotoDataUrl: sanitizeImageSrc(c.customPhotoDataUrl || ""),
          isSuv: Boolean(c.isSuv),
          fuelType: safeFuel,
          currentKm: Math.max(clampBackupNum(c.currentKm, BACKUP_MAX_KM), prevExistingCar ? clampBackupNum(prevExistingCar.currentKm, BACKUP_MAX_KM) : 0),
          monthlyKmSnapshots: safeMonthlySnaps,
          monthStartYm: safeMonthStartYm || (prevExistingCar ? prevExistingCar.monthStartYm : undefined),
          monthStartKm: safeMonthStartKm != null ? safeMonthStartKm : (prevExistingCar ? prevExistingCar.monthStartKm : undefined),
          tireSize: sanitizeStrField(c.tireSize, 24) || (prevExistingCar && prevExistingCar.tireSize ? prevExistingCar.tireSize : ""),
          tirePsi: sanitizeStrField(c.tirePsi, 16) || (prevExistingCar && prevExistingCar.tirePsi ? prevExistingCar.tirePsi : ""),
          specs: specs || (prevExistingCar && prevExistingCar.specs ? prevExistingCar.specs : ""),
          detailSpecs: sanitizeBackupDetailSpecs(c.detailSpecs) || (prevExistingCar ? prevExistingCar.detailSpecs : undefined),
          maintRecords: mergedMaintRecords,
          nonPeriodicLogs: mergedNonPeriodicLogs,
          hiddenMaintKeys: Array.isArray(c.hiddenMaintKeys)
            ? c.hiddenMaintKeys.slice(0, 40).map(k => sanitizeStrField(k, 40)).filter(Boolean)
            : (prevExistingCar && prevExistingCar.hiddenMaintKeys ? prevExistingCar.hiddenMaintKeys : [])
        };
        if (typeof ensureCarMaintAndSpecs === "function") ensureCarMaintAndSpecs(mergedCar);
        map.set(key, mergedCar);
        idToKey.set(id, key);
      });
      store.myCars = Array.from(map.values());
      if (store.myCars.length > 0 && (!store.activeCarId || !store.myCars.some(x => x.id === store.activeCarId))) {
        store.activeCarId = store.myCars[0].id;
        store.currentPresetKey = store.myCars[0].presetKey || "ALL";
      }
    }

    export function sanitizeMaintSetItem(it) {
      return {
        partId: sanitizeStrField(it.partId, 40),
        partNo: sanitizeStrField(it.partNo, 24),
        origPartNo: sanitizeStrField(it.origPartNo, 24),
        name: sanitizeStrField(it.name, 80),
        qty: Math.max(1, Math.min(99, Number(it.qty) || 1)),
        price: clampBackupNum(it.price, BACKUP_MAX_COST),
        memo: sanitizeStrField(it.memo, 160),
        source: sanitizeStrField(it.source, 40) || "공식 WPC 직접 조회",
        targetCar: sanitizeStrField(it.targetCar, 80),
        userVerified: Boolean(it.userVerified)
      };
    }

    export function sanitizeMaintSetItems(rawItems) {
      return Array.isArray(rawItems)
        ? rawItems.slice(0, 50).filter(isPlainBackupObject).map(sanitizeMaintSetItem)
        : [];
    }

    export function mergeSnapshotMaintSets(rawSets) {
      if (!Array.isArray(rawSets)) return;
      const map = new Map(store.myMaintSets.map(s => [s.id, s]));
      rawSets.slice(0, 60).forEach(s => {
        if (!isPlainBackupObject(s) || !s.id) return;
        const sid = sanitizeStrField(s.id, 50);
        if (!sid || map.has(sid)) return;
        const safeItems = sanitizeMaintSetItems(s.items);
        map.set(sid, {
          id: sid,
          carId: sanitizeStrField(s.carId, 40) || "ALL",
          title: sanitizeStrField(s.title, 60) || "가져온 세트",
          category: sanitizeStrField(s.category, 40),
          memo: sanitizeStrField(s.memo, 120),
          items: safeItems
        });
      });
      store.myMaintSets = Array.from(map.values());
    }

    export function mergeSnapshotRelationsAndCatalog(rawRel, rawParts) {
      if (isPlainBackupObject(rawRel)) {
        Object.entries(rawRel).slice(0, 200).forEach(([k, v]) => {
          const cleanK = normalizePn(k);
          const cleanNew = v && typeof v === "object" ? normalizePn(v.newPartNo) : "";
          if (cleanK.length >= 8 && cleanNew.length >= 8 && cleanK !== cleanNew && !store.IMPROVED_RELATIONS_DB[cleanK]) {
            store.IMPROVED_RELATIONS_DB[cleanK] = {
              oldPartNo: cleanK,
              newPartNo: cleanNew,
              partName: sanitizeStrField(v.partName, 60),
              note: sanitizeStrField(v.note, 120),
              updatedAt: sanitizeStrField(v.updatedAt, 20)
            };
          }
        });
      }
      if (Array.isArray(rawParts) && typeof upsertPartDataCatalogRecord === "function") {
        rawParts.slice(0, 200).forEach(p => {
          if (!isPlainBackupObject(p)) return;
          const rawPn = sanitizeStrField(p.improvedPartNo || p.partNo || p.oldPartNo, 24);
          if (normalizePn(rawPn).length < 5) return;
          const rawOrig = sanitizeStrField(p.oldPartNo || p.origPartNo, 24);
          upsertPartDataCatalogRecord({
            partId: sanitizeStrField(p.id || p.partId, 40) || ("part-" + normalizePn(rawPn)),
            partNo: rawPn,
            origPartNo: (rawOrig && normalizePn(rawOrig) !== normalizePn(rawPn)) ? rawOrig : "",
            name: sanitizeStrField(p.nameKo || p.name, 80) || "순정부품",
            qty: Math.max(1, Math.min(99, Number(p.recommendedQty || p.qty) || 1)),
            price: clampBackupNum(p.improvedPrice || p.price, BACKUP_MAX_COST),
            memo: sanitizeStrField(p.improvedSummary || p.memo, 160),
            source: sanitizeStrField(p.sourceLabel || p.source, 40) || "공식 WPC 직접 조회",
            targetCar: sanitizeStrField(p.targetCarLabel || p.targetCar, 80)
          });
        });
      }
    }

    export function mergeSnapshotCartAndHistory(rawCart, rawHistory) {
      if (Array.isArray(rawCart)) {
        const existingPnSet = new Set(store.cart.map(c => normalizePn(c.partNo || c.partId)));
        rawCart.slice(0, 100).forEach(c => {
          if (!isPlainBackupObject(c)) return;
          const cleanPn = normalizePn(c.partNo || c.partId);
          if (cleanPn.length < 5 || existingPnSet.has(cleanPn)) return;
          existingPnSet.add(cleanPn);
          const qty = Math.max(1, Math.min(99, Number(c.qty) || 1));
          const scannedQty = Math.max(0, Math.min(qty, Number(c.scannedQty) || 0));
          store.cart.push({
            partId: sanitizeStrField(c.partId, 40) || ("part-" + cleanPn),
            partNo: formatPartNoDisplay(cleanPn),
            origPartNo: c.origPartNo ? formatPartNoDisplay(sanitizeStrField(c.origPartNo, 24)) : "",
            customName: sanitizeStrField(c.customName || c.name, 80) || "순정부품",
            useImproved: c.useImproved !== false,
            qty,
            scannedQty,
            manualPrice: clampBackupNum(c.manualPrice, BACKUP_MAX_COST),
            memo: sanitizeStrField(c.memo, 160),
            sourceLabel: sanitizeStrField(c.sourceLabel, 40) || "공식 WPC 직접 조회",
            targetCarLabel: sanitizeStrField(c.targetCarLabel, 80) || "내 차량",
            barcodeVerified: Boolean(c.barcodeVerified || scannedQty >= qty),
            purchasedChecked: Boolean(c.purchasedChecked)
          });
        });
      }
      if (Array.isArray(rawHistory)) {
        const allowedLedgerTypes = ["PARTS", "MAINT", "WASH", "FUEL", "ETC", "PARK"];
        const map = new Map(store.purchaseHistory.map(h => [h.id, h]));
        rawHistory.slice(0, 300).forEach(h => {
          if (!isPlainBackupObject(h) || !h.id) return;
          const hid = sanitizeStrField(h.id, 50);
          if (!hid || map.has(hid)) return;
          const safeLt = allowedLedgerTypes.includes(h.ledgerType) ? h.ledgerType : "PARTS";
          const safeCarId = sanitizeStrField(h.carId, 40);
          map.set(hid, {
            id: hid,
            ...(safeCarId ? { carId: safeCarId } : {}),
            date: sanitizeBackupDate(h.date) || sanitizeStrField(h.date, 16),
            carName: sanitizeStrField(h.carName, 60),
            vin: sanitizeStrField(h.vin, 17).toUpperCase(),
            ledgerType: safeLt,
            place: sanitizeStrField(h.place, 60),
            km: clampBackupNum(h.km, BACKUP_MAX_KM),
            memo: sanitizeStrField(h.memo, 160),
            totalPrice: clampBackupNum(h.totalPrice, BACKUP_MAX_COST),
            items: Array.isArray(h.items)
              ? h.items.slice(0, 50).filter(isPlainBackupObject).map(it => ({
                  partNo: sanitizeStrField(it.partNo, 24),
                  name: sanitizeStrField(it.name, 80),
                  qty: Math.max(1, Math.min(99, Number(it.qty) || 1)),
                  price: clampBackupNum(it.price, BACKUP_MAX_COST)
                }))
              : []
          });
        });
        store.purchaseHistory = Array.from(map.values());
      }
    }

    export function mergeSnapshotData(snap) {
      if (!isPlainBackupObject(snap)) return;
      mergeSnapshotCars(snap.myCars);
      mergeSnapshotMaintSets(snap.myMaintSets);
      mergeSnapshotRelationsAndCatalog(snap.improvedRelations, snap.partsData);
      mergeSnapshotCartAndHistory(snap.cart, snap.purchaseHistory);
      if (isPlainBackupObject(snap.appSettings)) {
        const s = snap.appSettings;
        if (typeof s.preferImproved === "boolean") store.appSettings.preferImproved = s.preferImproved;
        if (typeof s.autoClipboard === "boolean") store.appSettings.autoClipboard = s.autoClipboard;
        if (typeof s.scanSound === "boolean") store.appSettings.scanSound = s.scanSound;
        if (typeof s.keepScreenOn === "boolean") store.appSettings.keepScreenOn = s.keepScreenOn;
        if (typeof s.maintAlertNotify === "boolean") store.appSettings.maintAlertNotify = s.maintAlertNotify;
        if (["system", "light", "dark"].includes(s.themeMode)) store.appSettings.themeMode = s.themeMode;
        if (["small", "normal", "large", "xlarge"].includes(s.fontScale)) store.appSettings.fontScale = s.fontScale;
        if (["photo", "plate"].includes(s.homeHeroStyle)) store.appSettings.homeHeroStyle = s.homeHeroStyle;
      }
      persistAllStateToStorage();
      if (typeof applyAppFontScale === "function") applyAppFontScale();
      if (typeof applyAppThemeMode === "function") applyAppThemeMode();
      if (typeof syncSettingsSwitches === "function") syncSettingsSwitches();
      if (store.myCars.length > 0) {
        const targetCarId = (store.activeCarId && store.myCars.some(x => x.id === store.activeCarId)) ? store.activeCarId : store.myCars[0].id;
        selectMyCar(targetCarId);
        updateAllViews({ forceAll: true });
      } else {
        updateAllViews({ forceAll: true });
      }
      if (typeof renderSavedCarsList === "function") renderSavedCarsList();
      if (typeof renderHistoryCalendarAndList === "function") renderHistoryCalendarAndList();
    }

    export function isValidBackupSnapshotObject(parsed) {
      return Boolean(
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed) &&
        (Array.isArray(parsed.myCars) || Array.isArray(parsed.myMaintSets) || Array.isArray(parsed.purchaseHistory) || Array.isArray(parsed.cart))
      );
    }

    // 네이티브 SAF 저장/선택 결과가 '전체 백업'인지 '정비 세트 공유'인지 구분하는 진행 상태
    let pendingJsonExportKind = "backup";
    let pendingJsonImportKind = "backup";

    export function exportAppDataJson() {
      pendingJsonExportKind = "backup";
      const payload = {
        app: "PartsNote",
        version: APP_VERSION_SHORT,
        exportedAt: new Date().toISOString(),
        myCars: store.myCars,
        partsData: store.partsData,
        myMaintSets: store.myMaintSets,
        improvedRelations: store.IMPROVED_RELATIONS_DB,
        cart: store.cart,
        purchaseHistory: store.purchaseHistory,
        appSettings: store.appSettings
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      const fileName = `partsnote_backup_${getLocalTodayIso()}.json`;

      // Android WebView 네이티브 SAF 저장 위치 선택기 우선 호출
      if (window.AndroidBridge && typeof window.AndroidBridge.exportJsonFile === "function") {
        try {
          window.AndroidBridge.exportJsonFile(fileName, jsonStr);
          return;
        } catch (e) {}
      }

      // 일반 웹 브라우저 / Canvas 미리보기 다운로드 폴백
      try {
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("백업 JSON 파일을 다운로드 폴더에 저장했어요");
      } catch (e) {
        copyTextReliable(jsonStr).then(ok => {
          showToast(ok ? "파일 저장 대신 백업 JSON을 클립보드에 복사했어요" : "백업 파일 저장에 실패했어요");
        });
      }
    }

    export function onNativeJsonExportResult(success, msg) {
      const kind = pendingJsonExportKind;
      pendingJsonExportKind = "backup";
      if (kind === "set") {
        if (success) {
          showToast("정비 세트 공유 파일을 저장했어요. 파일을 전달해 공유해 보세요");
        } else if (msg && msg !== "CANCELLED") {
          showToast("공유 파일 저장 중 오류가 발생했어요: " + msg);
        }
        return;
      }
      if (success) {
        showToast(msg || "선택한 폴더에 백업 JSON 파일을 저장했어요");
      } else if (msg && msg !== "CANCELLED") {
        showToast("백업 저장 중 오류가 발생했어요: " + msg);
      }
    }

    export function triggerImportAppDataJson() {
      openJsonImportPicker("backup");
    }

    function openJsonImportPicker(kind) {
      pendingJsonImportKind = kind;
      // Android WebView 네이티브 SAF 파일 선택기 우선 호출
      if (window.AndroidBridge && typeof window.AndroidBridge.importJsonFile === "function") {
        try {
          window.AndroidBridge.importJsonFile();
          return;
        } catch (e) {}
      }
      const inp = document.getElementById("importBackupJsonFileInput");
      if (inp) {
        inp.value = "";
        inp.click();
      }
    }

    export function onNativeJsonImportBase64(base64Str) {
      try {
        const binStr = atob(String(base64Str || ""));
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const jsonText = new TextDecoder("utf-8").decode(bytes);
        applyImportedJsonText(jsonText);
      } catch (err) {
        showToast("올바른 JSON 파일이 아닙니다.");
      }
    }

    // 불러온 JSON 텍스트를 파일 종류(정비 세트 공유 / 전체 백업)에 따라 분기 적용
    function applyImportedJsonText(jsonText) {
      const kind = pendingJsonImportKind;
      pendingJsonImportKind = "backup";
      let parsed;
      try {
        parsed = JSON.parse(String(jsonText || ""));
      } catch (err) {
        showToast(kind === "set" ? "올바른 정비 세트 공유 파일이 아닙니다." : "올바른 백업 JSON 파일이 아닙니다.");
        return;
      }
      if (isMaintSetShareObject(parsed)) {
        importSharedMaintSets(parsed);
        return;
      }
      if (kind === "set") {
        showToast(isValidBackupSnapshotObject(parsed)
          ? "전체 백업 파일이에요. 설정의 '백업 불러오기'에서 복원해 주세요."
          : "파츠노트 정비 세트 공유 파일이 아닙니다.");
        return;
      }
      if (!isValidBackupSnapshotObject(parsed)) {
        showToast("파츠노트 백업 JSON 파일이 아닙니다.");
        return;
      }
      mergeSnapshotData(parsed);
      showToast("백업 JSON 데이터가 성공적으로 병합 복원되었어요");
    }

    export function handleImportAppDataJson(event) {
      const file = event && event.target && event.target.files ? event.target.files[0] : null;
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        pendingJsonImportKind = "backup";
        showToast("파일은 최대 5MB 이하만 불러올 수 있어요.");
        if (event && event.target) event.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => {
        showToast("백업 파일을 읽는 중 오류가 발생했어요.");
      };
      reader.onload = (ev) => {
        applyImportedJsonText(ev.target.result);
      };
      reader.readAsText(file);
    }

    /* ─────────────────────────────────────────────────────────────
     * 내 정비 세트 공유 (JSON 내보내기 · 불러오기)
     * - 개인 식별 정보(차량 ID · 내부 부품 ID)는 제외하고 세트 이름/메모/품번 목록만 담습니다.
     * - 불러온 세트는 새 ID를 발급해 현재 선택된 차량에 추가하며, 기존 세트를 덮어쓰지 않습니다.
     * ───────────────────────────────────────────────────────────── */
    export const MAINT_SET_SHARE_TYPE = "PartsNoteMaintSetShare";
    export const MAINT_SET_SHARE_FORMAT = 1;
    const MAX_SHARED_SETS_PER_FILE = 20;

    export function isMaintSetShareObject(parsed) {
      return Boolean(
        isPlainBackupObject(parsed) &&
        parsed.type === MAINT_SET_SHARE_TYPE &&
        Array.isArray(parsed.sets)
      );
    }

    export function buildMaintSetSharePayload(sets) {
      return {
        app: "PartsNote",
        type: MAINT_SET_SHARE_TYPE,
        format: MAINT_SET_SHARE_FORMAT,
        version: APP_VERSION_SHORT,
        exportedAt: new Date().toISOString(),
        sets: sets.map(s => ({
          title: s.title || "",
          category: s.category || "",
          memo: s.memo || "",
          items: (Array.isArray(s.items) ? s.items : []).map(it => ({
            partNo: it.partNo || "",
            origPartNo: it.origPartNo || "",
            name: it.name || "",
            qty: Number(it.qty) || 1,
            price: Number(it.price) || 0,
            memo: it.memo || "",
            source: it.source || "",
            targetCar: it.targetCar || ""
          }))
        }))
      };
    }

    export function exportMaintSetShareJson(setId) {
      const setObj = store.myMaintSets.find(s => s.id === setId);
      if (!setObj) {
        showToast("공유할 정비 세트를 찾을 수 없어요");
        return;
      }
      if (!Array.isArray(setObj.items) || setObj.items.length === 0) {
        showToast("품번이 없는 세트는 공유할 수 없어요. 먼저 품번을 추가해 주세요");
        return;
      }
      const jsonStr = JSON.stringify(buildMaintSetSharePayload([setObj]), null, 2);
      const fileName = `partsnote_set_${getLocalTodayIso()}.json`;

      if (window.AndroidBridge && typeof window.AndroidBridge.exportJsonFile === "function") {
        try {
          pendingJsonExportKind = "set";
          window.AndroidBridge.exportJsonFile(fileName, jsonStr);
          return;
        } catch (e) {
          pendingJsonExportKind = "backup";
        }
      }

      try {
        const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast("정비 세트 공유 파일을 다운로드 폴더에 저장했어요");
      } catch (e) {
        copyTextReliable(jsonStr).then(ok => {
          showToast(ok ? "파일 저장 대신 공유 JSON을 클립보드에 복사했어요" : "공유 파일 저장에 실패했어요");
        });
      }
    }

    export function triggerImportMaintSetShareJson() {
      openJsonImportPicker("set");
    }

    function resolveUniqueSetTitle(baseTitle, carId) {
      const taken = new Set(store.myMaintSets
        .filter(s => (s.carId || "ALL") === carId)
        .map(s => s.title));
      if (!taken.has(baseTitle)) return baseTitle;
      for (let n = 2; n < 100; n++) {
        const candidate = `${baseTitle} (${n})`;
        if (!taken.has(candidate)) return candidate;
      }
      return `${baseTitle} (${Date.now() % 1000})`;
    }

    export function importSharedMaintSets(parsed) {
      if (!isMaintSetShareObject(parsed)) {
        showToast("파츠노트 정비 세트 공유 파일이 아닙니다.");
        return 0;
      }
      const activeCarId = (store.activeCarId && store.myCars.some(c => c.id === store.activeCarId)) ? store.activeCarId : "ALL";
      const imported = [];
      parsed.sets.slice(0, MAX_SHARED_SETS_PER_FILE).forEach(raw => {
        if (!isPlainBackupObject(raw)) return;
        const items = sanitizeMaintSetItems(raw.items)
          .map(it => {
            const clean = normalizePn(it.partNo);
            if (clean.length < 5) return null;
            const cleanOrig = normalizePn(it.origPartNo);
            return {
              ...it,
              partId: "part-" + clean,
              partNo: formatPartNoDisplay(clean),
              origPartNo: cleanOrig ? formatPartNoDisplay(cleanOrig) : "",
              name: it.name || "순정부품",
              userVerified: false
            };
          })
          .filter(Boolean);
        if (items.length === 0) return;
        const baseTitle = sanitizeStrField(raw.title, 60) || "공유받은 세트";
        imported.push({
          id: createUniqueId("set"),
          carId: activeCarId,
          title: resolveUniqueSetTitle(baseTitle, activeCarId),
          category: sanitizeStrField(raw.category, 40),
          memo: sanitizeStrField(raw.memo, 120),
          items
        });
      });

      if (imported.length === 0) {
        showToast("불러올 수 있는 품번이 담긴 세트가 없어요");
        return 0;
      }

      imported.forEach(setObj => {
        setObj.items.forEach(it => upsertPartDataCatalogRecord(it));
      });
      store.myMaintSets = [...imported, ...store.myMaintSets];
      persistAllStateToStorage();
      updateAllViews({ forceAll: true });
      showToast(imported.length === 1
        ? `'${imported[0].title}' 세트를 불러왔어요`
        : `정비 세트 ${imported.length}개를 불러왔어요`);
      return imported.length;
    }
