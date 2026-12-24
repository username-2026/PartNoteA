/* 파츠노트 - 17자리 VIN 해독기 · 3단계 차량 추가 마법사 · 차고/카탈로그 관리 */
import { updateAllViews } from "./view_sync.js";
import { VEHICLE_LINEUPS_2005_2026, ensureInputVisibleOnKeyboard, isKeyboardOpen, onVinInputChange, showToast } from "./core_store.js";
import { syncSettingsSwitches } from "./drawer_settings.js";
import { svgSpriteIcon } from "./icons.js";
import { getActiveCarObj } from "./maint_catalog.js";
import { openDeleteConfirmModal } from "./maint_detail.js";
import { closeFullPageWindow } from "./navigation.js";
import { store } from "./store.js";
import { clampKmValue, clearContainerInlineErrors, clearFieldInlineError, createUniqueId, escapeHtmlSafe, persistAllStateToStorage, setFieldInlineError, validateKmField } from "./utils_common.js";
import { recordMonthlyKmSnapshot } from "./maint_tab.js";

// VIN 해독용 공식 표준 코드 맵 (ISO 3779 / ISO 3780 및 현대·기아·제네시스 국내 기준)
    export const VIN_WMI_MAP = {
      "KMH": "현대 승용", "KM8": "현대 SUV/RV", "KMF": "현대 밴/상용", "KMJ": "현대 버스/승합", "KME": "현대 트럭",
      "KNA": "기아 승용/RV", "KNC": "기아 상용/트럭", "KND": "기아 SUV/RV",
      "KMT": "제네시스 승용", "KMU": "제네시스 SUV",
      "KNM": "르노코리아", "KLA": "GM/쉐보레", "KPT": "KG모빌리티"
    };
    // 검증된 대표 국내 차종 VDS(4~8자리) 코드만 선별 유지 (미등록 코드는 임의 배기량 추정 금지)
    export const VIN_EXACT_VDS_MAP = {
      "E341C": "LF쏘나타 2.0", "EC41C": "YF쏘나타 2.0", "E341D": "LF쏘나타 LPi",
      "D841C": "아반떼AD 1.6", "D841B": "아반떼CN7 1.6", "D341C": "아반떼MD 1.6",
      "F441C": "그랜저IG 2.4", "F341C": "그랜저HG 2.4", "G441D": "제네시스 G80",
      "S881D": "싼타페TM 2.0D", "S881C": "싼타페DM 2.0D", "J881C": "투싼TL/NX4",
      "MC81A": "카니발YP 2.2D", "MC81B": "카니발KA4 2.2D", "PC813": "스포티지R 2.0D",
      "FU411": "포르테 1.6", "FK41C": "K3 1.6 가솔린", "E441C": "K5 2.0 가솔린",
      "M881D": "쏘렌토UM/MQ4"
    };
    // ISO 3779 공식 연식 코드 (금지문자 I, O, Q, U, Z, 0 완전 제외)
    export const VIN_YEAR_MAP = {
      "1": "2001년형", "2": "2002년형", "3": "2003년형", "4": "2004년형",
      "5": "2005년형", "6": "2006년형", "7": "2007년형", "8": "2008년형", "9": "2009년형",
      "A": "2010년형", "B": "2011년형", "C": "2012년형", "D": "2013년형",
      "E": "2014년형", "F": "2015년형", "G": "2016년형", "H": "2017년형",
      "J": "2018년형", "K": "2019년형", "L": "2020년형", "M": "2021년형",
      "N": "2022년형", "P": "2023년형", "R": "2024년형", "S": "2025년형", "T": "2026년형",
      "V": "2027년형(또는 1997)", "W": "2028년형(또는 1998)", "X": "2029년형(또는 1999)", "Y": "2030년형(또는 2000)"
    };
    const VIN_FORBIDDEN_YEAR_CHARS = new Set(["I", "O", "Q", "U", "Z", "0"]);
    export const VIN_MIN_LENGTH = 10;
    export const VIN_MAX_LENGTH = 17;
    export const CAR_NAME_MAX_LENGTH = 40;
    const _vinFilterNotice = { home: "", wizard: "" };

    export function clearVinFilterNotice(slot) {
      if (slot === "home" || slot === "wizard") {
        _vinFilterNotice[slot] = "";
      } else {
        _vinFilterNotice.home = "";
        _vinFilterNotice.wizard = "";
      }
    }

    export function validateCarNameValue(raw) {
      const trimmed = String(raw != null ? raw : "").trim();
      if (!trimmed) {
        return { ok: false, value: "", reason: "EMPTY", message: "차량 이름을 입력해 주세요" };
      }
      if (trimmed.length > CAR_NAME_MAX_LENGTH) {
        return {
          ok: false,
          value: trimmed,
          reason: "TOO_LONG",
          message: "차량 이름은 " + CAR_NAME_MAX_LENGTH + "자 이하로 입력해 주세요 (현재 " + trimmed.length + "자)"
        };
      }
      return { ok: true, value: trimmed, reason: "", message: "" };
    }

    export function onWizardCarNameInput(rawVal) {
      const inp = (typeof document !== "undefined") ? document.getElementById("newCarNameInput") : null;
      const valStr = rawVal != null ? String(rawVal) : (inp ? String(inp.value || "") : "");
      addCarWizardState.step4DraftName = valStr;
      const trimmed = valStr.trim();
      if (trimmed.length > CAR_NAME_MAX_LENGTH) {
        setFieldInlineError(inp || "newCarNameInput", "차량 이름은 " + CAR_NAME_MAX_LENGTH + "자 이하로 입력해 주세요 (현재 " + trimmed.length + "자)");
        if (inp && isKeyboardOpen()) {
          ensureInputVisibleOnKeyboard(inp, { immediate: true, force: true });
        }
        return false;
      }
      clearFieldInlineError(inp || "newCarNameInput");
      return true;
    }

    export function sanitizeVinInputValue(raw) {
      const rawTrimmed = String(raw != null ? raw : "").trim();
      const upper = rawTrimmed.toUpperCase();
      let cleaned = "";
      let hadForbiddenIOQ = false;
      let hadInvalidChars = false;
      for (let i = 0; i < upper.length; i++) {
        const ch = upper.charAt(i);
        if (ch === "I" || ch === "O" || ch === "Q") {
          hadForbiddenIOQ = true;
        } else if (/^[A-Z0-9]$/.test(ch)) {
          if (cleaned.length < VIN_MAX_LENGTH) cleaned += ch;
        } else {
          hadInvalidChars = true;
        }
      }
      return { cleaned, hadForbiddenIOQ, hadInvalidChars, rawTrimmed };
    }

    export function validateVinValue(raw, options) {
      const allowEmpty = Boolean(options && options.allowEmpty);
      const { cleaned, hadForbiddenIOQ, hadInvalidChars, rawTrimmed } = sanitizeVinInputValue(raw);
      if (!rawTrimmed) {
        return allowEmpty
          ? { ok: true, value: "", empty: true, reason: "", message: "" }
          : { ok: false, value: "", empty: true, reason: "EMPTY", message: "차대번호(10~17자리)를 입력해 주세요" };
      }
      if (hadInvalidChars) {
        return {
          ok: false,
          value: cleaned,
          empty: false,
          reason: "INVALID_CHAR",
          message: "차대번호는 영문과 숫자만 입력할 수 있어요 (한글·특수문자 불가)"
        };
      }
      if (hadForbiddenIOQ) {
        return {
          ok: false,
          value: cleaned,
          empty: false,
          reason: "FORBIDDEN_IOQ",
          message: "차대번호에는 영문 I·O·Q를 사용할 수 없어요 (숫자 1·0 확인)"
        };
      }
      if (cleaned.length < VIN_MIN_LENGTH || cleaned.length > VIN_MAX_LENGTH) {
        return {
          ok: false,
          value: cleaned,
          empty: false,
          reason: "LENGTH",
          message: "차대번호는 10~17자리로 입력해 주세요 (현재 " + cleaned.length + "자리)"
        };
      }
      if (cleaned.length === VIN_MAX_LENGTH && VIN_FORBIDDEN_YEAR_CHARS.has(cleaned.charAt(9))) {
        return {
          ok: false,
          value: cleaned,
          empty: false,
          reason: "INVALID_YEAR_CHAR",
          message: "10번째 연식 코드에 사용할 수 없는 문자(" + cleaned.charAt(9) + ")가 포함되어 있어요"
        };
      }
      return { ok: true, value: cleaned, empty: false, reason: "", message: "" };
    }

    export function setHomeVinInlineMsg(msg, tone) {
      const box = (typeof document !== "undefined") ? document.getElementById("homeVinInlineMsg") : null;
      const inp = (typeof document !== "undefined") ? document.getElementById("vinInput") : null;
      if (box) {
        if (!msg) {
          box.textContent = "";
          box.className = "wizard-vin-hint";
          box.style.display = "none";
        } else {
          box.textContent = msg;
          box.className = tone === "warn" ? "wizard-vin-hint is-warn" : (tone === "ok" ? "wizard-vin-hint is-ok" : "wizard-vin-hint");
          box.style.display = "block";
        }
      }
      if (inp) {
        if (inp.classList) inp.classList.toggle("is-invalid", tone === "warn");
        if (typeof inp.setAttribute === "function") inp.setAttribute("aria-invalid", tone === "warn" ? "true" : "false");
      }
    }

    function wmiBrandGroup(wmiDesc) {
      if (!wmiDesc) return "";
      if (wmiDesc.indexOf("현대") === 0) return "현대";
      if (wmiDesc.indexOf("기아") === 0) return "기아";
      if (wmiDesc.indexOf("제네시스") === 0) return "제네시스";
      return "";
    }

    function buildVinValidSummaryText(v) {
      const wmi = v.substring(0, 3);
      const knownWmi = VIN_WMI_MAP[wmi] || "";
      if (v.length === VIN_MAX_LENGTH && knownWmi) {
        const yrDesc = VIN_YEAR_MAP[v.charAt(9)] || "";
        const plantDesc = decodePlantCode(v.charAt(10), wmi);
        const parts = [
          knownWmi,
          yrDesc,
          plantDesc && !plantDesc.startsWith("미확인") && plantDesc !== "미입력" ? plantDesc : ""
        ].filter(Boolean);
        return parts.join(" · ") + " (17자리)";
      }
      if (v.length === VIN_MAX_LENGTH && !knownWmi) {
        return "제조사를 알 수 없는 번호예요. 등록증과 같은지 확인해 주세요 (17자리)";
      }
      return v.length + "자리 입력됨 · 보통 17자리예요. 등록증을 확인해 주세요";
    }

    function buildWizardVinMismatchNotice(v) {
      if (!v || v.length !== VIN_MAX_LENGTH) return "";
      const knownWmi = VIN_WMI_MAP[v.substring(0, 3)] || "";
      if (!knownWmi) return "";
      const notes = [];
      const selectedBrand = addCarWizardState && addCarWizardState.brand ? addCarWizardState.brand : "";
      const vinBrand = wmiBrandGroup(knownWmi);
      if (selectedBrand && vinBrand && selectedBrand !== vinBrand) {
        notes.push("선택한 브랜드(" + selectedBrand + ")와 차대번호 제조사(" + knownWmi + ")가 달라요");
      }
      const selectedYear = Number(addCarWizardState && addCarWizardState.year) || 0;
      const yrText = VIN_YEAR_MAP[v.charAt(9)] || "";
      const yrMatch = yrText.match(/(19|20)\d{2}/);
      if (selectedYear > 0 && yrMatch) {
        const vinYear = parseInt(yrMatch[0], 10);
        if (Math.abs(vinYear - selectedYear) >= 2) {
          notes.push("선택한 연식(" + selectedYear + "년형)과 차대번호 연식(" + vinYear + "년형)이 달라요");
        }
      }
      return notes.join(" · ");
    }

    function getVinFilterPrefix(noticeCode) {
      if (noticeCode === "FORBIDDEN_IOQ") return "영문 I·O·Q는 사용할 수 없어 제외했어요";
      if (noticeCode === "INVALID_CHAR") return "한글·특수문자는 입력할 수 없어 제외했어요";
      return "";
    }

    export function handleVinFieldInput(inputEl, hintEl, opts) {
      const isHome = Boolean(opts && opts.isHome);
      const slot = isHome ? "home" : "wizard";
      const isComposing = Boolean(opts && opts.isComposing);
      const rawVal = (inputEl && typeof inputEl.value === "string")
        ? inputEl.value
        : String((opts && opts.fallbackVal) || "");

      if (isComposing) {
        const compInfo = sanitizeVinInputValue(rawVal);
        let compMsg = "";
        let compTone = "";
        if (!compInfo.rawTrimmed) {
          _vinFilterNotice[slot] = "";
          compMsg = isHome ? "" : "지금 모르시면 비워두고 등록한 뒤 홈 화면에서 입력하셔도 돼요";
          compTone = "";
        } else if (compInfo.hadForbiddenIOQ) {
          _vinFilterNotice[slot] = "FORBIDDEN_IOQ";
          compMsg = "영문 I·O·Q는 사용할 수 없어 제외했어요 · " + compInfo.cleaned.length + " / 10~17자리";
          compTone = "warn";
        } else if (compInfo.hadInvalidChars) {
          _vinFilterNotice[slot] = "INVALID_CHAR";
          compMsg = "차대번호는 영문과 숫자만 입력할 수 있어요 (한글·특수문자 불가) · " + compInfo.cleaned.length + " / 10~17자리";
          compTone = "warn";
        } else if (compInfo.cleaned.length < VIN_MIN_LENGTH) {
          const filterPrefix = getVinFilterPrefix(_vinFilterNotice[slot]);
          compMsg = filterPrefix
            ? filterPrefix + " · " + compInfo.cleaned.length + " / 10~17자리"
            : compInfo.cleaned.length + " / 10~17자리 입력 중 · 영문(I·O·Q 제외)·숫자로 10~17자리를 입력해 주세요";
          compTone = filterPrefix ? "warn" : "";
        } else {
          const compCheck = validateVinValue(compInfo.cleaned, { allowEmpty: false });
          if (!compCheck.ok) {
            compMsg = compCheck.message;
            compTone = "warn";
          } else {
            const filterPrefix = getVinFilterPrefix(_vinFilterNotice[slot]);
            const summary = buildVinValidSummaryText(compInfo.cleaned);
            const mismatch = isHome ? "" : buildWizardVinMismatchNotice(compInfo.cleaned);
            const isKnown17 = compInfo.cleaned.length === VIN_MAX_LENGTH && Boolean(VIN_WMI_MAP[compInfo.cleaned.substring(0, 3)]);
            compMsg = [filterPrefix, summary, mismatch].filter(Boolean).join(" · ");
            compTone = (filterPrefix || mismatch) ? "warn" : (isKnown17 ? "ok" : "");
          }
        }
        if (isHome) {
          setHomeVinInlineMsg(compMsg, compTone);
        } else {
          if (hintEl) {
            hintEl.textContent = compMsg;
            hintEl.className = compTone === "warn" ? "wizard-vin-hint is-warn" : (compTone === "ok" ? "wizard-vin-hint is-ok" : "wizard-vin-hint");
          }
          if (inputEl && inputEl.classList) inputEl.classList.toggle("is-invalid", compTone === "warn");
        }
        if (inputEl && isKeyboardOpen()) {
          ensureInputVisibleOnKeyboard(inputEl, { immediate: true, force: true });
        }
        return rawVal;
      }

      const { cleaned, hadForbiddenIOQ, hadInvalidChars, rawTrimmed } = sanitizeVinInputValue(rawVal);
      if (inputEl && !(opts && opts.skipMutate) && inputEl.value !== cleaned) {
        inputEl.value = cleaned;
      }
      if (!isHome) {
        addCarWizardState.step4DraftVin = cleaned;
      }

      if (isHome) {
        const clearBtn = (typeof document !== "undefined") ? document.getElementById("vinClearBtn") : null;
        if (clearBtn) clearBtn.style.display = cleaned.length > 0 ? "inline-flex" : "none";
      }

      if (hadForbiddenIOQ) {
        _vinFilterNotice[slot] = "FORBIDDEN_IOQ";
      } else if (hadInvalidChars) {
        _vinFilterNotice[slot] = "INVALID_CHAR";
      } else if (!rawTrimmed || cleaned.length === 0) {
        _vinFilterNotice[slot] = "";
      }

      let msg = "";
      let tone = "";
      if (!rawTrimmed || cleaned.length === 0) {
        msg = isHome ? "" : "지금 모르시면 비워두고 등록한 뒤 홈 화면에서 입력하셔도 돼요";
        tone = "";
      } else if (cleaned.length < VIN_MIN_LENGTH) {
        if (hadForbiddenIOQ || _vinFilterNotice[slot] === "FORBIDDEN_IOQ") {
          msg = "영문 I·O·Q는 사용할 수 없어 제외했어요 (숫자 1·0 확인) · " + cleaned.length + " / 10~17자리";
          tone = "warn";
        } else if (hadInvalidChars || _vinFilterNotice[slot] === "INVALID_CHAR") {
          msg = "한글·특수문자는 입력할 수 없어 제외했어요 (영문·숫자만 가능) · " + cleaned.length + " / 10~17자리";
          tone = "warn";
        } else {
          msg = cleaned.length + " / 10~17자리 입력 중 · 영문(I·O·Q 제외)·숫자로 10~17자리를 입력해 주세요";
          tone = "";
        }
      } else {
        const valid = validateVinValue(cleaned, { allowEmpty: false });
        if (!valid.ok) {
          msg = valid.message;
          tone = "warn";
        } else {
          const filterPrefix = getVinFilterPrefix(_vinFilterNotice[slot]);
          const summary = buildVinValidSummaryText(cleaned);
          const mismatch = isHome ? "" : buildWizardVinMismatchNotice(cleaned);
          const isKnown17 = cleaned.length === VIN_MAX_LENGTH && Boolean(VIN_WMI_MAP[cleaned.substring(0, 3)]);
          msg = [filterPrefix, summary, mismatch].filter(Boolean).join(" · ");
          tone = (filterPrefix || mismatch) ? "warn" : (isKnown17 ? "ok" : "");
        }
      }

      if (isHome) {
        setHomeVinInlineMsg(msg, tone);
        decodeVinLive(cleaned);
      } else {
        if (hintEl) {
          hintEl.textContent = msg;
          hintEl.className = tone === "warn" ? "wizard-vin-hint is-warn" : (tone === "ok" ? "wizard-vin-hint is-ok" : "wizard-vin-hint");
        }
        if (inputEl) {
          if (inputEl.classList) inputEl.classList.toggle("is-invalid", tone === "warn");
          if (typeof inputEl.setAttribute === "function") inputEl.setAttribute("aria-invalid", tone === "warn" ? "true" : "false");
        }
      }
      if (inputEl && isKeyboardOpen()) {
        ensureInputVisibleOnKeyboard(inputEl, { immediate: true, force: true });
      }
      return cleaned;
    }
    // 검증된 현대·기아 국내 공장 코드 (11번째 자리)
    export const VIN_PLANT_MAP = {
      "U": "울산공장", "A": "아산공장", "C": "전주공장",
      "5": "화성공장", "6": "소하리(광명)공장", "7": "광주공장", "Y": "서산공장(동희오토)"
    };

    export function decodePlantCode(plantChar, wmiStr) {
      if (!plantChar || plantChar === "-") return "미입력";
      if (wmiStr.startsWith("KN")) {
        const kiaPlants = {
          "5": "화성공장", "A": "화성공장", "6": "소하리(광명)공장", "7": "광주공장", "Y": "서산공장(동희오토)"
        };
        return kiaPlants[plantChar] || "미확인 공장 (WPC 확인)";
      }
      if (wmiStr.startsWith("KM")) {
        const hyundaiPlants = {
          "U": "울산공장", "A": "아산공장", "C": "전주공장"
        };
        return hyundaiPlants[plantChar] || "미확인 공장 (WPC 확인)";
      }
      return VIN_PLANT_MAP[plantChar] || "미확인 공장 (WPC 확인)";
    }

    export function decodeVdsSmart(vdsStr, wmiStr) {
      if (!vdsStr || vdsStr === "-----") return "미입력";
      if (VIN_EXACT_VDS_MAP[vdsStr]) return VIN_EXACT_VDS_MAP[vdsStr];
      // 제조사 공식 DB 없이 4~8자리 세부 배기량·트림을 임의 추정하면 오해독 위험이 있으므로 정직하게 안내
      return "세부 사양 · WPC 확인";
    }

    function resetVinSegments(summaryText, isEmptyState) {
      const setSegEmpty = (codeId, descId) => {
        const cEl = document.getElementById(codeId);
        const dEl = document.getElementById(descId);
        if (cEl) {
          cEl.textContent = "미입력";
          cEl.classList.add("is-empty");
        }
        if (dEl) dEl.textContent = "";
      };
      setSegEmpty("segWmi", "segWmiDesc");
      setSegEmpty("segVds", "segVdsDesc");
      setSegEmpty("segYear", "segYearDesc");
      setSegEmpty("segPlant", "segPlantDesc");
      const sumEl = document.getElementById("vinSummaryLineText");
      if (sumEl) {
        sumEl.textContent = summaryText;
        sumEl.classList.toggle("is-empty", Boolean(isEmptyState));
      }
    }

    export function decodeVinLive(rawVin) {
      const raw = String(rawVin != null ? rawVin : "").trim().toUpperCase();
      if (!raw) {
        resetVinSegments("차대번호 미입력 · 터치하여 상세 보기", true);
        return;
      }

      const check = validateVinValue(raw, { allowEmpty: false });
      if (!check.ok) {
        resetVinSegments(check.message, false);
        return;
      }

      const v = check.value;
      const wmi = v.length >= 3 ? v.substring(0, 3) : "---";
      const knownWmi = VIN_WMI_MAP[wmi] || "";
      const isFullKnown = v.length === VIN_MAX_LENGTH && Boolean(knownWmi);
      const vds = v.length >= 8 ? v.substring(3, 8) : "-----";
      const yearChar = isFullKnown ? v.charAt(9) : "-";
      const plantChar = isFullKnown ? v.charAt(10) : "-";

      const wmiText = knownWmi || "제조사 미확인";
      const vdsText = v.length < VIN_MAX_LENGTH ? "17자리 미만" : (isFullKnown ? decodeVdsSmart(vds, wmi) : "미확인");
      const yearDesc = v.length < VIN_MAX_LENGTH
        ? "17자리 미만"
        : (!isFullKnown ? "미확인" : (VIN_YEAR_MAP[yearChar] || "확인 불가"));
      const plantDesc = v.length < VIN_MAX_LENGTH
        ? "17자리 미만"
        : (!isFullKnown ? "미확인" : decodePlantCode(plantChar, wmi));

      const setVinSeg = (codeId, descId, isEmpty, codeVal, descVal) => {
        const cEl = document.getElementById(codeId);
        const dEl = document.getElementById(descId);
        if (cEl) {
          cEl.textContent = isEmpty ? "미입력" : codeVal;
          cEl.classList.toggle("is-empty", isEmpty);
        }
        if (dEl) {
          dEl.textContent = isEmpty ? "" : descVal;
        }
      };

      const wmiEmpty = (wmi === "---");
      const vdsEmpty = (vds === "-----");
      const yearEmpty = (v.length < 10);
      const plantEmpty = (v.length < 11);

      setVinSeg("segWmi", "segWmiDesc", wmiEmpty, wmi, wmiText);
      setVinSeg("segVds", "segVdsDesc", vdsEmpty, vds, vdsText);
      setVinSeg("segYear", "segYearDesc", yearEmpty, isFullKnown ? yearChar : v.charAt(9), yearDesc);
      setVinSeg("segPlant", "segPlantDesc", plantEmpty, isFullKnown ? plantChar : v.charAt(10), plantDesc);

      const sumEl = document.getElementById("vinSummaryLineText");
      if (sumEl) {
        sumEl.textContent = buildVinValidSummaryText(v);
        sumEl.classList.remove("is-empty");
      }
    }

    export function inferKnownPresetKeyFromVinStrict(vin, carName) {
      const v = String(vin || "").toUpperCase();
      if (v.length !== VIN_MAX_LENGTH) return "";
      const wmi = v.substring(0, 3);
      if (!VIN_WMI_MAP[wmi]) return "";
      const vds = v.substring(3, 8);
      if (VIN_EXACT_VDS_MAP[vds]) {
        return inferPresetKeyFromVin(v, VIN_EXACT_VDS_MAP[vds]);
      }
      const n = String(carName || "").toUpperCase();
      const hasKnownPrefix = /^(KMHD|KMHE|KMHF|KMHS|KMHJ|KNAMC)/.test(v);
      const hasModelKeyword = Boolean(n && n !== "세부 사양 · WPC 확인" && n !== "미입력" && n !== "17자리 미만" && n !== "미확인");
      if (hasKnownPrefix || hasModelKeyword) {
        const res = inferPresetKeyFromVin(v, hasModelKeyword ? n : "");
        return res || "";
      }
      return "";
    }

    export function toggleVinDecodeAccordion() {
      const wrap = document.getElementById("vinDecodeAccordion");
      const btn = document.getElementById("vinSummaryToggleBtn");
      if (!wrap) return;
      const isOpen = wrap.classList.toggle("expanded");
      if (btn) btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }

    export function inferPresetKeyFromVin(vin, carName) {
      const v = String(vin || "").toUpperCase();
      const n = String(carName || "").toUpperCase();
      const combined = n + " " + v;

      for (const item of VEHICLE_LINEUPS_2005_2026) {
        for (const kw of item.keywords) {
          if (kw.length >= 2 && combined.includes(kw.toUpperCase())) {
            return item.key;
          }
        }
      }

      const yearChar = v.charAt(9);
      const is2005to2010 = ["5", "6", "7", "8", "9", "A"].includes(yearChar) || /200[5-9]|2010/.test(n);
      const is2011to2015 = ["B", "C", "D", "E", "F"].includes(yearChar) || /201[1-4]/.test(n);
      const is2020plus = ["L", "M", "N", "P", "R", "S", "T"].includes(yearChar) || /202[0-6]/.test(n);

      if (combined.includes("아반떼") || combined.includes("아반테") || v.startsWith("KMHD")) {
        if (is2005to2010) return "AVANTE_HD";
        if (is2011to2015) return "AVANTE_MD";
        if (is2020plus) return "AVANTE_CN7";
        return "AVANTE";
      }
      if (combined.includes("쏘나타") || combined.includes("소나타") || v.startsWith("KMHE")) {
        if (is2005to2010) return "NF_SONATA";
        if (is2011to2015) return "YF_SONATA";
        if (is2020plus) return "DN8_SONATA";
        return "LF_SONATA";
      }
      if (combined.includes("그랜저") || combined.includes("그랜져") || v.startsWith("KMHF")) {
        if (is2005to2010) return "GRANDEUR_TG";
        if (is2011to2015) return "GRANDEUR_HG";
        if (is2020plus) return "GRANDEUR_GN7";
        return "GRANDEUR";
      }
      if (combined.includes("싼타페") || combined.includes("산타페") || v.startsWith("KMHS")) {
        if (is2005to2010) return "SANTAFE_CM";
        if (is2011to2015) return "SANTAFE_DM";
        return "HYUNDAI_SUV";
      }
      if (combined.includes("투싼") || v.startsWith("KMHJ")) {
        if (is2005to2010 || is2011to2015) return "TUCSON_JM_IX";
        return "TUCSON_TL_NX4";
      }
      if (combined.includes("카니발") || v.startsWith("KNAMC")) return "YP_CARNIVAL";
      if (combined.includes("쏘렌토") || combined.includes("소렌토") || combined.includes("모하비")) return "KIA_SUV";
      if (combined.includes("스포티지") || combined.includes("셀토스")) return "SPORTAGE_ALL";
      if (combined.includes("K5") || combined.includes("로체")) return "KIA_SEDAN";
      if (combined.includes("K7") || combined.includes("K8") || combined.includes("오피러스")) return "K7_K8";
      if (combined.includes("K3")) return "K3_BD";
      if (combined.includes("모닝") || combined.includes("레이") || combined.includes("캐스퍼")) return "MORNING_RAY";
      if (combined.includes("제네시스") || combined.includes("G80") || combined.includes("GV80") || combined.includes("G70")) return "GENESIS_G80";
      if (combined.includes("스타렉스") || combined.includes("스타리아")) return "STAREX_STARIA";
      if (combined.includes("포터") || combined.includes("봉고")) return "PORTER2";
      if (combined.includes("팰리세이드") || combined.includes("베라크루즈")) return "PALISADE_VERACRUZ";

      return "AVANTE";
    }

    export function inferCarPhotoByPreset(presetKey, carName) {
      const resolvedKey = presetKey && presetKey !== "ALL" ? presetKey : inferPresetKeyFromVin("", carName);
      const found = VEHICLE_LINEUPS_2005_2026.find(x => x.key === resolvedKey);
      if (found && found.photo) return found.photo;
      return "";
    }

    // 브랜드 → 차종 → 실존 연식 소분류 차량추가 위자드 (2005~2026 국내 출시·단종 실데이터 반영)
    export const BRAND_MODELS_DB = {
      "현대": [
        { name: "아반떼 (HD/MD/AD/CN7)", key: "AVANTE_CN7", body: "sedan", seg: "sedan", startYear: 2006, endYear: 2026 },
        { name: "쏘나타 (NF/YF/LF/DN8)", key: "DN8_SONATA", body: "sedan", seg: "sedan", startYear: 2005, endYear: 2026 },
        { name: "그랜저 (TG/HG/IG/GN7)", key: "GRANDEUR_GN7", body: "sedan", seg: "sedan", startYear: 2005, endYear: 2026 },
        { name: "싼타페 (CM/DM/TM/MX5)", key: "HYUNDAI_SUV", body: "suv", seg: "suv", startYear: 2005, endYear: 2026 },
        { name: "투싼 (JM/ix/TL/NX4)", key: "TUCSON_TL_NX4", body: "suv", seg: "suv", startYear: 2005, endYear: 2026 },
        { name: "팰리세이드 (LX2/LX3)", key: "PALISADE_VERACRUZ", body: "suv", seg: "suv", startYear: 2018, endYear: 2026 },
        { name: "코나 (OS/SX2)", key: "KONA", body: "suv", seg: "suv", startYear: 2017, endYear: 2026 },
        { name: "베뉴", key: "VENUE", body: "suv", seg: "suv", startYear: 2019, endYear: 2026 },
        { name: "캐스퍼", key: "CASPER", body: "keicar", seg: "utility", startYear: 2021, endYear: 2026 },
        { name: "캐스퍼 일렉트릭", key: "CASPER_EV", body: "keicar", seg: "ev", startYear: 2024, endYear: 2026 },
        { name: "아이오닉 5", key: "IONIQ5", body: "suv", seg: "ev", startYear: 2021, endYear: 2026 },
        { name: "아이오닉 6", key: "IONIQ6", body: "sedan", seg: "ev", startYear: 2022, endYear: 2026 },
        { name: "아이오닉 9", key: "IONIQ9", body: "suv", seg: "ev", startYear: 2025, endYear: 2026 },
        { name: "넥쏘", key: "NEXO", body: "suv", seg: "ev", startYear: 2018, endYear: 2026 },
        { name: "스타리아", key: "STAREX_STARIA", body: "mpv", seg: "suv", startYear: 2021, endYear: 2026 },
        { name: "포터 2", key: "PORTER2", body: "truck", seg: "utility", startYear: 2005, endYear: 2026 },
        { name: "ST1", key: "ST1", body: "truck", seg: "ev", startYear: 2024, endYear: 2026 },
        { name: "그랜드 스타렉스", key: "STAREX_STARIA", body: "mpv", seg: "suv", startYear: 2007, endYear: 2021 },
        { name: "맥스크루즈", key: "PALISADE_VERACRUZ", body: "suv", seg: "suv", startYear: 2013, endYear: 2018 },
        { name: "베라크루즈", key: "PALISADE_VERACRUZ", body: "suv", seg: "suv", startYear: 2006, endYear: 2015 },
        { name: "에쿠스 (VI)", key: "EQUUS", body: "sedan", seg: "sedan", startYear: 2009, endYear: 2015 },
        { name: "아슬란", key: "GRANDEUR_HG", body: "sedan", seg: "sedan", startYear: 2014, endYear: 2017 },
        { name: "아이오닉 (하이브리드/EV)", key: "IONIQ5", body: "sedan", seg: "ev", startYear: 2016, endYear: 2020 },
        { name: "i30 (FD/GD/PD)", key: "I30", body: "sedan", seg: "sedan", startYear: 2007, endYear: 2020 },
        { name: "i40", key: "I30", body: "sedan", seg: "sedan", startYear: 2011, endYear: 2019 },
        { name: "엑센트 (RB)", key: "AVANTE_MD", body: "sedan", seg: "sedan", startYear: 2010, endYear: 2019 },
        { name: "벨로스터 (FS/JS)", key: "VELOSTER", body: "sedan", seg: "sedan", startYear: 2011, endYear: 2022 }
      ],
      "기아": [
        { name: "모닝 (SA/TA/JA)", key: "MORNING_RAY", body: "keicar", seg: "utility", startYear: 2005, endYear: 2026 },
        { name: "레이", key: "RAY", body: "keicar", seg: "utility", startYear: 2011, endYear: 2026 },
        { name: "레이 EV", key: "RAY", body: "keicar", seg: "ev", startYear: 2011, endYear: 2026 },
        { name: "K5 (TF/JF/DL3)", key: "KIA_SEDAN", body: "sedan", seg: "sedan", startYear: 2010, endYear: 2026 },
        { name: "K8 (GL3)", key: "K7_K8", body: "sedan", seg: "sedan", startYear: 2021, endYear: 2026 },
        { name: "K9 (KH/RJ)", key: "K7_K8", body: "sedan", seg: "sedan", startYear: 2012, endYear: 2026 },
        { name: "스포티지 (KM/R/QL/NQ5)", key: "SPORTAGE_ALL", body: "suv", seg: "suv", startYear: 2005, endYear: 2026 },
        { name: "쏘렌토 (BL/R/UM/MQ4)", key: "KIA_SUV", body: "suv", seg: "suv", startYear: 2005, endYear: 2026 },
        { name: "카니발 (VQ/YP/KA4)", key: "YP_CARNIVAL", body: "mpv", seg: "suv", startYear: 2005, endYear: 2026 },
        { name: "셀토스 (SP2)", key: "SELTOS", body: "suv", seg: "suv", startYear: 2019, endYear: 2026 },
        { name: "니로 (DE/SG2)", key: "NIRO", body: "suv", seg: "ev", startYear: 2016, endYear: 2026 },
        { name: "EV3", key: "EV3", body: "suv", seg: "ev", startYear: 2024, endYear: 2026 },
        { name: "EV4", key: "EV4", body: "sedan", seg: "ev", startYear: 2025, endYear: 2026 },
        { name: "EV5", key: "EV5", body: "suv", seg: "ev", startYear: 2025, endYear: 2026 },
        { name: "EV6", key: "EV6", body: "suv", seg: "ev", startYear: 2021, endYear: 2026 },
        { name: "EV9", key: "EV9", body: "suv", seg: "ev", startYear: 2023, endYear: 2026 },
        { name: "타스만", key: "TASMAN", body: "truck", seg: "utility", startYear: 2025, endYear: 2026 },
        { name: "PV5", key: "PV5", body: "mpv", seg: "ev", startYear: 2025, endYear: 2026 },
        { name: "봉고 3", key: "PORTER2", body: "truck", seg: "utility", startYear: 2005, endYear: 2026 },
        { name: "K3 (YD/BD)", key: "K3_BD", body: "sedan", seg: "sedan", startYear: 2012, endYear: 2024 },
        { name: "포르테", key: "FORTE_SPORTAGE", body: "sedan", seg: "sedan", startYear: 2008, endYear: 2012 },
        { name: "K7 (VG/YG)", key: "K7_K8", body: "sedan", seg: "sedan", startYear: 2009, endYear: 2021 },
        { name: "모하비 (HM)", key: "MOHAVE", body: "suv", seg: "suv", startYear: 2008, endYear: 2024 },
        { name: "스팅어 (CK)", key: "KIA_SEDAN", body: "sedan", seg: "sedan", startYear: 2017, endYear: 2023 },
        { name: "로체 (MG)", key: "KIA_SEDAN", body: "sedan", seg: "sedan", startYear: 2005, endYear: 2010 },
        { name: "오피러스 (GH)", key: "K7_K8", body: "sedan", seg: "sedan", startYear: 2005, endYear: 2011 },
        { name: "카렌스 (UN/RP)", key: "CARENS", body: "mpv", seg: "suv", startYear: 2006, endYear: 2018 },
        { name: "쏘울 (AM/PS/SK3)", key: "SOUL", body: "suv", seg: "suv", startYear: 2008, endYear: 2021 },
        { name: "프라이드 (JB/UB)", key: "FORTE_SPORTAGE", body: "sedan", seg: "sedan", startYear: 2005, endYear: 2017 }
      ],
      "제네시스": [
        { name: "G70 / 슈팅브레이크 (IK)", key: "GENESIS_G70", body: "sedan", seg: "sedan", startYear: 2017, endYear: 2026 },
        { name: "G80 (DH/RG3)", key: "GENESIS_G80", body: "sedan", seg: "sedan", startYear: 2016, endYear: 2026 },
        { name: "G80 전동화 모델", key: "GENESIS_G80", body: "sedan", seg: "ev", startYear: 2021, endYear: 2026 },
        { name: "G90 (HI/RS4)", key: "GENESIS_G90", body: "sedan", seg: "sedan", startYear: 2018, endYear: 2026 },
        { name: "GV60 (JW)", key: "GENESIS_GV60", body: "suv", seg: "ev", startYear: 2021, endYear: 2026 },
        { name: "GV70 (JK)", key: "GENESIS_GV70", body: "suv", seg: "suv", startYear: 2020, endYear: 2026 },
        { name: "GV70 전동화 모델", key: "GENESIS_GV70", body: "suv", seg: "ev", startYear: 2022, endYear: 2026 },
        { name: "GV80 / GV80 쿠페 (JX)", key: "GENESIS_GV80", body: "suv", seg: "suv", startYear: 2020, endYear: 2026 },
        { name: "제네시스 (BH/DH · 구형)", key: "GENESIS_G80", body: "sedan", seg: "sedan", startYear: 2008, endYear: 2016 },
        { name: "EQ900 (HI)", key: "GENESIS_G90", body: "sedan", seg: "sedan", startYear: 2015, endYear: 2018 }
      ]
    };

    export function resolvePresetKeyByModelAndYear(baseKey, modelName, yearNum, fallbackName) {
      // 괄호 안 다중 세대 목록(예: (HD/MD/AD/CN7))은 오매핑 방지를 위해 제거한 뒤 판별
      const cleanModelForMatch = String(modelName || "").replace(/\([^)]*\/[^)]*\)/g, " ");
      const text = `${cleanModelForMatch} ${fallbackName || ""}`.toUpperCase();
      let yr = Number(yearNum) || 0;
      if (!yr) {
        const m = `${modelName || ""} ${fallbackName || ""}`.match(/(20\d{2})/);
        if (m) yr = parseInt(m[1], 10);
      }

      // 아반떼 세대별 정확 매핑 (HD 06~10 / MD 11~15 / AD 16~19 / CN7 20+)
      if (text.includes("아반떼")) {
        if (yr > 0) {
          if (yr <= 2010) return { key: "AVANTE_HD", gen: "HD" };
          if (yr <= 2015) return { key: "AVANTE_MD", gen: "MD" };
          if (yr <= 2019) return { key: "AVANTE", gen: "AD" };
          return { key: "AVANTE_CN7", gen: "CN7" };
        }
        if (text.includes("HD")) return { key: "AVANTE_HD", gen: "HD" };
        if (text.includes("MD")) return { key: "AVANTE_MD", gen: "MD" };
        if (text.includes("AD")) return { key: "AVANTE", gen: "AD" };
        return { key: "AVANTE_CN7", gen: "CN7" };
      }
      // 쏘나타 세대별 정확 매핑 (NF 05~08 / YF 09~13 / LF 14~18 / DN8 19+)
      if (text.includes("쏘나타") || text.includes("소나타")) {
        if (yr > 0) {
          if (yr <= 2008) return { key: "NF_SONATA", gen: "NF" };
          if (yr <= 2013) return { key: "YF_SONATA", gen: "YF" };
          if (yr <= 2018) return { key: "LF_SONATA", gen: "LF" };
          return { key: "DN8_SONATA", gen: "DN8" };
        }
        if (text.includes("NF")) return { key: "NF_SONATA", gen: "NF" };
        if (text.includes("YF")) return { key: "YF_SONATA", gen: "YF" };
        if (text.includes("LF")) return { key: "LF_SONATA", gen: "LF" };
        return { key: "DN8_SONATA", gen: "DN8" };
      }
      // 그랜저 세대별 정확 매핑 (TG 05~10 / HG 11~16 / IG 17~22 / GN7 23+)
      if (text.includes("그랜저")) {
        if (yr > 0) {
          if (yr <= 2010) return { key: "GRANDEUR_TG", gen: "TG" };
          if (yr <= 2016) return { key: "GRANDEUR_HG", gen: "HG" };
          if (yr <= 2022) return { key: "GRANDEUR", gen: "IG" };
          return { key: "GRANDEUR_GN7", gen: "GN7" };
        }
        if (text.includes("TG")) return { key: "GRANDEUR_TG", gen: "TG" };
        if (text.includes("HG")) return { key: "GRANDEUR_HG", gen: "HG" };
        if (text.includes("IG")) return { key: "GRANDEUR", gen: "IG" };
        return { key: "GRANDEUR_GN7", gen: "GN7" };
      }
      // 싼타페 세대별 정확 매핑 (CM 05~11 / DM 12~17 / TM 18~23 / MX5 24+)
      if (text.includes("싼타페")) {
        if (yr > 0) {
          if (yr <= 2011) return { key: "SANTAFE_CM", gen: "CM" };
          if (yr <= 2017) return { key: "SANTAFE_DM", gen: "DM" };
          return { key: "HYUNDAI_SUV", gen: yr >= 2024 ? "MX5" : "TM" };
        }
        if (text.includes("CM")) return { key: "SANTAFE_CM", gen: "CM" };
        if (text.includes("DM")) return { key: "SANTAFE_DM", gen: "DM" };
        if (text.includes("MX5")) return { key: "HYUNDAI_SUV", gen: "MX5" };
        return { key: "HYUNDAI_SUV", gen: "TM" };
      }
      // 투싼 세대별 정확 매핑 (JM 05~09 / ix 10~14 / TL 15~20 / NX4 21+)
      if (text.includes("투싼")) {
        if (yr > 0) {
          if (yr <= 2009) return { key: "TUCSON_JM_IX", gen: "JM" };
          if (yr <= 2014) return { key: "TUCSON_JM_IX", gen: "ix" };
          return { key: "TUCSON_TL_NX4", gen: yr >= 2021 ? "NX4" : "TL" };
        }
        if (text.includes("JM")) return { key: "TUCSON_JM_IX", gen: "JM" };
        if (text.includes("IX")) return { key: "TUCSON_JM_IX", gen: "ix" };
        if (text.includes("TL")) return { key: "TUCSON_TL_NX4", gen: "TL" };
        return { key: "TUCSON_TL_NX4", gen: "NX4" };
      }
      if (text.includes("팰리세이드")) {
        return { key: "PALISADE_VERACRUZ", gen: yr >= 2025 ? "LX3" : "LX2" };
      }
      if (text.includes("코나")) {
        return { key: "KONA", gen: yr >= 2023 ? "SX2" : "OS" };
      }
      if (text.includes("베뉴")) return { key: "VENUE", gen: "" };
      if (text.includes("캐스퍼 일렉트릭") || text.includes("캐스퍼 EV")) return { key: "CASPER_EV", gen: "" };
      if (text.includes("캐스퍼")) return { key: "CASPER", gen: "" };
      if (text.includes("아이오닉 9") || text.includes("아이오닉9")) return { key: "IONIQ9", gen: "" };
      if (text.includes("아이오닉 6") || text.includes("아이오닉6")) return { key: "IONIQ6", gen: "" };
      if (text.includes("아이오닉 5") || text.includes("아이오닉5") || text.includes("아이오닉")) return { key: "IONIQ5", gen: "" };
      if (text.includes("ST1")) return { key: "ST1", gen: "" };
      if (text.includes("스타리아") || text.includes("스타렉스")) return { key: "STAREX_STARIA", gen: "" };
      if (text.includes("에쿠스")) return { key: "EQUUS", gen: "VI" };
      if (text.includes("아슬란")) return { key: "GRANDEUR_HG", gen: "" };
      if (text.includes("맥스크루즈") || text.includes("베라크루즈")) return { key: "PALISADE_VERACRUZ", gen: "" };
      if (text.includes("엑센트")) return { key: "AVANTE_MD", gen: "RB" };
      if (text.includes("벨로스터")) return { key: "VELOSTER", gen: "" };
      if (text.includes("넥쏘")) return { key: "NEXO", gen: "" };
      if (text.includes("I30") || text.includes("I40")) return { key: "I30", gen: "" };

      // 기아 세대별 매핑
      if (text.includes("포르테") || text.includes("프라이드")) {
        return { key: "FORTE_SPORTAGE", gen: "" };
      }
      if (text.includes("K3")) {
        if (yr > 0) return { key: "K3_BD", gen: yr >= 2018 ? "BD" : "YD" };
        return { key: "K3_BD", gen: "" };
      }
      if (text.includes("K5")) {
        if (yr > 0) {
          if (yr <= 2014) return { key: "KIA_SEDAN", gen: "TF" };
          if (yr <= 2019) return { key: "KIA_SEDAN", gen: "JF" };
          return { key: "KIA_SEDAN", gen: "DL3" };
        }
        return { key: "KIA_SEDAN", gen: "" };
      }
      if (text.includes("로체") || text.includes("스팅어")) return { key: "KIA_SEDAN", gen: "" };
      if (text.includes("K7")) {
        if (yr > 0) return { key: "K7_K8", gen: yr >= 2016 ? "YG" : "VG" };
        return { key: "K7_K8", gen: "" };
      }
      if (text.includes("K8")) return { key: "K7_K8", gen: "GL3" };
      if (text.includes("K9") || text.includes("오피러스")) return { key: "K7_K8", gen: "" };
      if (text.includes("스포티지")) {
        if (yr > 0) {
          if (yr <= 2009) return { key: "SPORTAGE_ALL", gen: "KM" };
          if (yr <= 2015) return { key: "SPORTAGE_ALL", gen: "R" };
          if (yr <= 2021) return { key: "SPORTAGE_ALL", gen: "QL" };
          return { key: "SPORTAGE_ALL", gen: "NQ5" };
        }
        return { key: "SPORTAGE_ALL", gen: "" };
      }
      if (text.includes("쏘렌토")) {
        if (yr > 0) {
          if (yr <= 2008) return { key: "KIA_SUV", gen: "BL" };
          if (yr <= 2014) return { key: "KIA_SUV", gen: "R" };
          if (yr <= 2019) return { key: "KIA_SUV", gen: "UM" };
          return { key: "KIA_SUV", gen: "MQ4" };
        }
        return { key: "KIA_SUV", gen: "" };
      }
      if (text.includes("카니발")) {
        if (yr > 0) {
          if (yr <= 2013) return { key: "YP_CARNIVAL", gen: "VQ" };
          if (yr <= 2020) return { key: "YP_CARNIVAL", gen: "YP" };
          return { key: "YP_CARNIVAL", gen: "KA4" };
        }
        return { key: "YP_CARNIVAL", gen: "" };
      }
      if (text.includes("모닝")) {
        if (yr > 0) {
          if (yr <= 2010) return { key: "MORNING_RAY", gen: "SA" };
          if (yr <= 2016) return { key: "MORNING_RAY", gen: "TA" };
          return { key: "MORNING_RAY", gen: "JA" };
        }
        return { key: "MORNING_RAY", gen: "" };
      }
      if (text.includes("레이")) return { key: "RAY", gen: "" };
      if (text.includes("셀토스")) return { key: "SELTOS", gen: "" };
      if (text.includes("니로")) return { key: "NIRO", gen: yr >= 2022 ? "SG2" : (yr > 0 ? "DE" : "") };
      if (text.includes("모하비")) return { key: "MOHAVE", gen: "" };
      if (text.includes("카렌스")) return { key: "CARENS", gen: "" };
      if (text.includes("쏘울")) return { key: "SOUL", gen: "" };
      if (text.includes("타스만")) return { key: "TASMAN", gen: "" };
      if (text.includes("PV5")) return { key: "PV5", gen: "" };
      if (text.includes("EV3")) return { key: "EV3", gen: "" };
      if (text.includes("EV4")) return { key: "EV4", gen: "" };
      if (text.includes("EV5")) return { key: "EV5", gen: "" };
      if (text.includes("EV6")) return { key: "EV6", gen: "" };
      if (text.includes("EV9")) return { key: "EV9", gen: "" };
      if (text.includes("포터") || text.includes("봉고")) return { key: "PORTER2", gen: "" };

      // 제네시스 세대별 매핑
      if (text.includes("GV80")) return { key: "GENESIS_GV80", gen: "" };
      if (text.includes("GV70")) return { key: "GENESIS_GV70", gen: "" };
      if (text.includes("GV60")) return { key: "GENESIS_GV60", gen: "" };
      if (text.includes("G90")) return { key: "GENESIS_G90", gen: yr >= 2022 ? "RS4" : (yr > 0 ? "HI" : "") };
      if (text.includes("EQ900")) return { key: "GENESIS_G90", gen: "" };
      if (text.includes("G70")) return { key: "GENESIS_G70", gen: "" };
      if (text.includes("G80 전동화")) return { key: "GENESIS_G80", gen: "" };
      if (text.includes("G80")) return { key: "GENESIS_G80", gen: yr >= 2020 ? "RG3" : (yr > 0 ? "DH" : "") };
      if (text.includes("제네시스")) return { key: "GENESIS_G80", gen: yr >= 2014 ? "DH" : (yr > 0 ? "BH" : "") };

      return { key: baseKey || inferPresetKeyFromVin("", fallbackName || modelName), gen: "" };
    }

    let addCarWizardState = {
      step: 1, brand: "", model: null, year: null, fuelType: "가솔린", seg: "ALL", resolvedKey: "",
      lastStep4Key: "", step4DraftName: "", step4DraftFuel: "", step4DraftVin: ""
    };
    let _isRegisteringVehicle = false;

    export function getAddCarWizardStep() {
      return Number(addCarWizardState && addCarWizardState.step) || 1;
    }

    function restoreAddCarSubmitBtn() {
      const btn = (typeof document !== "undefined" && typeof document.querySelector === "function")
        ? document.querySelector('#addCarStep4 [data-action="registerNewVehicle"]')
        : null;
      if (btn) {
        btn.disabled = false;
        if (typeof btn.removeAttribute === "function") btn.removeAttribute("aria-busy");
        btn.textContent = "차량 등록 완료";
      }
      return btn;
    }

    export function isAddCarWizardPristine() {
      const submitBtn = (typeof document !== "undefined" && typeof document.querySelector === "function")
        ? document.querySelector('#addCarStep4 [data-action="registerNewVehicle"]')
        : null;
      return addCarWizardState.step === 1 &&
        !addCarWizardState.brand &&
        !addCarWizardState.model &&
        !addCarWizardState.year &&
        !_isRegisteringVehicle &&
        !(submitBtn && submitBtn.disabled);
    }

    function syncRegisteredCarHeaderQuick(car) {
      if (!car) return;
      renderHeroVehTitle(car.name, car.specs);
      const vehSpecsEl = document.getElementById("vehSpecs");
      if (vehSpecsEl) vehSpecsEl.textContent = car.specs || "등록된 내 차량";
      const vinInp = document.getElementById("vinInput");
      if (vinInp) vinInp.value = car.vin || "";
      const kmInp = document.getElementById("homeCurrentKmInput");
      if (kmInp) kmInp.value = car.currentKm > 0 ? String(car.currentKm) : "";
      const cVinEl = document.getElementById("counterVinText");
      const cCarEl = document.getElementById("counterCarText");
      if (cVinEl) cVinEl.textContent = car.vin || "차대번호 미입력";
      if (cCarEl) cCarEl.textContent = car.name;
    }

    export function resetAddCarWizard() {
      _isRegisteringVehicle = false;
      restoreAddCarSubmitBtn();
      addCarWizardState = {
        step: 1, brand: "", model: null, year: null, fuelType: "가솔린", seg: "ALL", resolvedKey: "",
        lastStep4Key: "", step4DraftName: "", step4DraftFuel: "", step4DraftVin: ""
      };
      const nameInp = document.getElementById("newCarNameInput");
      const vinInp = document.getElementById("newCarVinInput");
      const searchInp = document.getElementById("wizardModelSearchInput");
      const globalInp = document.getElementById("wizardGlobalSearchInput");
      const vinHint = document.getElementById("wizardVinLiveHint");
      if (nameInp) nameInp.value = "";
      clearFieldInlineError("newCarNameInput");
      clearVinFilterNotice("wizard");
      if (vinInp) vinInp.value = "";
      if (searchInp) searchInp.value = "";
      if (globalInp) globalInp.value = "";
      if (vinHint) {
        vinHint.textContent = "지금 모르시면 비워두고 등록한 뒤 홈 화면에서 입력하셔도 돼요";
        vinHint.className = "wizard-vin-hint";
      }
      if (vinInp) {
        if (vinInp.classList) vinInp.classList.remove("is-invalid");
        if (typeof vinInp.setAttribute === "function") vinInp.setAttribute("aria-invalid", "false");
        if (vinInp.dataset) vinInp.dataset.composing = "0";
      }
      filterWizardGlobalModels("");
      syncWizardSegmentChips("ALL");
      goAddCarWizardStep(1);
    }

    export function filterWizardGlobalModels(keyword) {
      const box = document.getElementById("wizardGlobalSearchResults");
      if (!box) return;
      const q = String(keyword || "").trim().toLowerCase();
      if (!q) {
        box.style.display = "none";
        box.innerHTML = "";
        return;
      }
      const matches = [];
      ["현대", "기아", "제네시스"].forEach(brand => {
        (BRAND_MODELS_DB[brand] || []).forEach((m, idx) => {
          const hay = `${brand} ${m.name} ${m.key}`.toLowerCase();
          if (hay.includes(q)) {
            matches.push({ brand, m, idx });
          }
        });
      });
      box.style.display = "flex";
      if (matches.length === 0) {
        box.innerHTML = `<div class="wizard-global-empty">일치하는 차종이 없습니다 · 아래 브랜드를 눌러 확인해 보세요</div>`;
        return;
      }
      const liveCurrentYear = new Date().getFullYear();
      box.innerHTML = matches.slice(0, 8).map(({ brand, m, idx }) => {
        const isOngoing = m.endYear >= 2026;
        const displayEnd = isOngoing ? liveCurrentYear : Math.min(m.endYear, liveCurrentYear);
        return `
          <button type="button" class="wizard-global-item" data-action="quickPickWizardModel" data-brand="${escapeHtmlSafe(brand)}" data-idx="${idx}">
            <span class="wizard-global-brand-tag">${escapeHtmlSafe(brand)}</span>
            <span class="wizard-global-name">${escapeHtmlSafe(m.name)}</span>
            <span class="wizard-global-years">${m.startYear}~${displayEnd} ›</span>
          </button>
        `;
      }).join("");
    }

    export function quickPickWizardModel(brandName, modelIdx) {
      addCarWizardState.brand = brandName;
      ["Hyundai", "Kia", "Genesis"].forEach(k => {
        { const el = document.getElementById("brandBtn" + k); if (el) el.classList.remove("selected"); }
      });
      const idMap = { "현대": "brandBtnHyundai", "기아": "brandBtnKia", "제네시스": "brandBtnGenesis" };
      { const el = document.getElementById(idMap[brandName]); if (el) el.classList.add("selected"); }
      renderWizardModelGrid(brandName, "", "ALL");
      selectWizardModel(brandName, modelIdx);
    }

    export function syncWizardSegmentChips(seg) {
      addCarWizardState.seg = seg || "ALL";
      document.querySelectorAll("#wizardSegmentFilterRow .wizard-seg-chip").forEach(btn => {
        btn.classList.toggle("active", (btn.getAttribute("data-seg") || "ALL") === addCarWizardState.seg);
      });
    }

    export function selectWizardSegment(seg) {
      syncWizardSegmentChips(seg || "ALL");
      const q = (document.getElementById("wizardModelSearchInput") ? document.getElementById("wizardModelSearchInput").value : "") || "";
      if (addCarWizardState.brand) {
        renderWizardModelGrid(addCarWizardState.brand, q, addCarWizardState.seg);
      }
    }

    export function goAddCarWizardStep(stepNum) {
      if (stepNum === 2 && !addCarWizardState.brand) {
        showToast("먼저 브랜드를 선택해 주세요");
        return;
      }
      if (stepNum === 3 && !addCarWizardState.model) {
        showToast("먼저 차종을 선택해 주세요");
        return;
      }
      if (stepNum === 4 && !addCarWizardState.year) {
        showToast("먼저 연식을 선택해 주세요");
        return;
      }
      const prevStep = addCarWizardState.step;
      addCarWizardState.step = stepNum;
      [1, 2, 3, 4].forEach(n => {
        const el = document.getElementById("addCarStep" + n);
        const pill = document.getElementById("wizPill" + n);
        if (el) el.style.display = (n === stepNum) ? "flex" : "none";
        if (el && el.classList) el.classList.remove("wiz-step-enter-fwd", "wiz-step-enter-back");
        if (pill) {
          pill.classList.remove("active", "done");
          if (n === stepNum) pill.classList.add("active");
          else if (n < stepNum) pill.classList.add("done");
        }
      });
      const chip = document.getElementById("addCarWizardSummaryChip");
      const labels = {
        1: "1 / 4 · 브랜드",
        2: `2 / 4 · ${addCarWizardState.brand}`,
        3: `3 / 4 · ${addCarWizardState.model ? addCarWizardState.model.name.split("(")[0].trim() : "연식"}`,
        4: "4 / 4 · 정보 입력"
      };
      if (chip) chip.textContent = labels[stepNum] || "";
      const fill = document.getElementById("addCarWizardProgressFill");
      if (fill) fill.style.width = `${stepNum * 25}%`;
      if (prevStep !== stepNum) playWizardStepEnter(stepNum, stepNum > prevStep ? "fwd" : "back");
    }

    // 단계가 바뀔 때 새 단계만 옆에서 밀려 들어옵니다(다음: 오른쪽, 이전: 왼쪽).
    // 화면이 바뀌는 중에 다시 누르면 클래스를 지웠다 붙여 처음부터 다시 재생합니다.
    function playWizardStepEnter(stepNum, dir) {
      const el = document.getElementById("addCarStep" + stepNum);
      if (!el || !el.classList || typeof el.getBoundingClientRect !== "function") return;
      const cls = dir === "fwd" ? "wiz-step-enter-fwd" : "wiz-step-enter-back";
      void el.offsetWidth;
      el.classList.add(cls);
      const onEnd = (e) => {
        if (e.target !== el) return; // 안쪽 요소의 애니메이션 종료는 무시
        el.classList.remove("wiz-step-enter-fwd", "wiz-step-enter-back");
        el.removeEventListener("animationend", onEnd);
      };
      el.addEventListener("animationend", onEnd);
    }

    export function renderWizardModelGrid(brandName, keyword = "", segFilter = addCarWizardState.seg || "ALL") {
      const models = BRAND_MODELS_DB[brandName] || [];
      const titleEl = document.getElementById("addCarStep2Title");
      if (titleEl) titleEl.textContent = `${brandName} 차종을 선택해주세요 (${models.length}종)`;
      const grid = document.getElementById("wizardModelGrid");
      if (!grid) return;

      const q = String(keyword || "").trim().toLowerCase();
      const seg = String(segFilter || "ALL");
      const filtered = models
        .map((m, idx) => ({ m, idx }))
        .filter(({ m }) => {
          const matchSeg = seg === "ALL" || m.seg === seg;
          const matchKw = !q || `${m.name || ""} ${m.key || ""}`.toLowerCase().includes(q);
          return matchSeg && matchKw;
        });

      if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column:1 / -1; text-align:center; padding:24px 12px; color:var(--text-muted); font-size:var(--text-subhead);">조건에 맞는 차종이 없습니다</div>`;
        return;
      }

      const liveCurrentYear = new Date().getFullYear();
      grid.innerHTML = filtered.map(({ m, idx }) => {
        const isOngoing = m.endYear >= 2026;
        const displayEndYear = isOngoing ? liveCurrentYear : Math.min(m.endYear, liveCurrentYear);
        return `
          <button type="button" class="model-pick-btn" data-action="selectWizardModel" data-brand="${escapeHtmlSafe(brandName)}" data-idx="${idx}">
            <div style="font-size:var(--text-subhead); font-weight:700; color:var(--mp-grey-900); line-height:1.3;">${escapeHtmlSafe(m.name)}</div>
            <span class="wizard-model-year-pill">${m.startYear} ~ ${displayEndYear}${isOngoing ? '' : ' (단종)'}</span>
          </button>
        `;
      }).join("");
    }

    export function filterWizardModels(keyword) {
      if (!addCarWizardState.brand) return;
      renderWizardModelGrid(addCarWizardState.brand, keyword, addCarWizardState.seg || "ALL");
    }

    export function selectWizardBrand(brandName) {
      addCarWizardState.brand = brandName;
      addCarWizardState.model = null;
      addCarWizardState.year = null;
      ["Hyundai", "Kia", "Genesis"].forEach(k => {
        const btn = document.getElementById("brandBtn" + k);
        if (btn) btn.classList.remove("selected");
      });
      const idMap = { "현대": "brandBtnHyundai", "기아": "brandBtnKia", "제네시스": "brandBtnGenesis" };
      { const el = document.getElementById(idMap[brandName]); if (el) el.classList.add("selected"); }

      const searchInp = document.getElementById("wizardModelSearchInput");
      if (searchInp) searchInp.value = "";
      syncWizardSegmentChips("ALL");
      renderWizardModelGrid(brandName, "", "ALL");
      goAddCarWizardStep(2);
    }

    export function selectWizardModel(brandName, modelIdx) {
      const models = BRAND_MODELS_DB[brandName] || [];
      const model = models[modelIdx];
      if (!model) return;
      addCarWizardState.model = model;
      addCarWizardState.year = null;

      const titleEl = document.getElementById("addCarStep3Title");
      if (titleEl) titleEl.textContent = `${model.name} 연식을 선택해주세요`;
      const currentYear = new Date().getFullYear();
      const isOngoing = model.endYear >= 2026;
      const maxDisplayYear = isOngoing ? currentYear : Math.min(model.endYear, currentYear);
      const years = [];
      for (let y = maxDisplayYear; y >= model.startYear; y--) {
        years.push(y);
      }
      const grid = document.getElementById("wizardYearGrid");
      if (grid) {
        const cleanName = model.name.split("(")[0].trim();
        grid.innerHTML = years.map(y => {
          const genInfo = resolvePresetKeyByModelAndYear(model.key, model.name, y, cleanName);
          const genTag = genInfo && genInfo.gen
            ? `<span class="year-gen-tag">${escapeHtmlSafe(genInfo.gen)}</span>`
            : "";
          return `<button type="button" class="year-pick-btn" data-action="selectWizardYear" data-year="${y}"><span>${y}년형</span>${genTag}</button>`;
        }).join("");
      }
      goAddCarWizardStep(3);
    }

    export function selectWizardYear(yearNum) {
      const currentYear = new Date().getFullYear();
      if (Number(yearNum) > currentYear) {
        showToast("아직 출시되지 않은 예정 연식은 선택할 수 없어요");
        return;
      }
      addCarWizardState.year = yearNum;
      const m = addCarWizardState.model;
      const cleanModelName = m ? m.name.split("(")[0].trim() : "";
      const nameInp = document.getElementById("newCarNameInput");
      const vinInp = document.getElementById("newCarVinInput");
      const summaryEl = document.getElementById("wizardSelectedSummaryText");
      const resolvedGen = resolvePresetKeyByModelAndYear(m ? m.key : "", m ? m.name : "", yearNum, cleanModelName);
      addCarWizardState.resolvedKey = resolvedGen.key;
      const genSuffix = resolvedGen.gen && !cleanModelName.toUpperCase().includes(resolvedGen.gen.toUpperCase()) ? ` ${resolvedGen.gen}` : "";
      const nextStep4Key = addCarWizardState.brand + "|" + (m ? m.key : "") + "|" + yearNum;
      const isSameSelection = Boolean(addCarWizardState.lastStep4Key && addCarWizardState.lastStep4Key === nextStep4Key);
      const defaultName = `${addCarWizardState.brand} ${cleanModelName}${genSuffix} (${yearNum}년형)`;
      if (nameInp) {
        if (isSameSelection && addCarWizardState.step4DraftName) {
          nameInp.value = addCarWizardState.step4DraftName;
        } else {
          nameInp.value = defaultName;
          addCarWizardState.step4DraftName = defaultName;
        }
      }
      clearFieldInlineError("newCarNameInput");
      if (summaryEl) {
        summaryEl.textContent = `${addCarWizardState.brand} · ${cleanModelName}${genSuffix} · ${yearNum}년형`;
      }

      const mName = m ? m.name : "";
      const yr = Number(yearNum) || 0;
      let guessedFuel = "가솔린";
      if (/아이오닉\s*[569]|EV3|EV4|EV5|EV6|EV9|GV60|일렉트릭|레이 EV|전동화|ST1|PV5|넥쏘/.test(mName)) {
        guessedFuel = "전기차";
      } else if (/니로|아이오닉\s*\(하이브리드/.test(mName) || (mName.includes("카니발") && yr >= 2024)) {
        guessedFuel = "하이브리드";
      } else if (
        /모하비|베라크루즈|맥스크루즈|그랜드 스타렉스/.test(mName) ||
        (mName.includes("카니발") && yr > 0 && yr <= 2023) ||
        (/포터|봉고/.test(mName) && yr > 0 && yr <= 2023)
      ) {
        guessedFuel = "디젤";
      }
      const nextFuel = (isSameSelection && addCarWizardState.step4DraftFuel) ? addCarWizardState.step4DraftFuel : guessedFuel;
      selectWizardFuelType(nextFuel);

      const savedVinDraft = (addCarWizardState.step4DraftVin || "").trim();
      const homePendingVin = (store.pendingHomeVin || "").trim().toUpperCase();
      const alreadyRegisteredVin = homePendingVin
        ? store.myCars.some(c => c && String(c.vin || "").trim().toUpperCase() === homePendingVin)
        : false;
      const shouldPrefillFromHome = !savedVinDraft && Boolean(homePendingVin) && !alreadyRegisteredVin;
      const vinToApply = savedVinDraft || (shouldPrefillFromHome ? homePendingVin : "");
      if (!savedVinDraft) clearVinFilterNotice("wizard");
      if (vinInp) {
        vinInp.value = vinToApply;
      }
      addCarWizardState.lastStep4Key = nextStep4Key;
      onWizardVinInput(vinToApply);
      if (shouldPrefillFromHome && vinToApply) {
        const hintEl = document.getElementById("wizardVinLiveHint");
        const mismatch = buildWizardVinMismatchNotice(vinToApply);
        const sumText = buildVinValidSummaryText(vinToApply);
        if (hintEl) {
          hintEl.textContent = ["홈에서 입력한 차대번호예요", sumText, mismatch].filter(Boolean).join(" · ");
          hintEl.className = mismatch ? "wizard-vin-hint is-warn" : "wizard-vin-hint is-ok";
        }
      }
      goAddCarWizardStep(4);
    }

    export function onWizardVinInput(rawVal, opts) {
      const vinInp = (typeof document !== "undefined") ? document.getElementById("newCarVinInput") : null;
      const hint = (typeof document !== "undefined") ? document.getElementById("wizardVinLiveHint") : null;
      return handleVinFieldInput(vinInp, hint, {
        isHome: false,
        isComposing: Boolean(opts && opts.isComposing),
        skipMutate: Boolean(opts && opts.skipMutate),
        fallbackVal: rawVal
      });
    }

    export function selectWizardFuelType(fuel) {
      addCarWizardState.fuelType = fuel || "가솔린";
      addCarWizardState.step4DraftFuel = addCarWizardState.fuelType;
      document.querySelectorAll("#wizardFuelTypeRow .fuel-chip-btn").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-fuel") === addCarWizardState.fuelType);
      });
    }



    export function handleVinSearch() {
      const vinInp = document.getElementById("vinInput");
      const raw = String(vinInp ? vinInp.value : "").trim();
      const check = validateVinValue(raw, { allowEmpty: false });
      if (!check.ok) {
        setHomeVinInlineMsg(check.message, "warn");
        decodeVinLive(raw);
        return false;
      }

      const validVin = check.value;
      if (vinInp) vinInp.value = validVin;
      decodeVinLive(validVin);
      const filterPrefix = getVinFilterPrefix(_vinFilterNotice.home);
      const summaryMsg = buildVinValidSummaryText(validVin);
      const isKnown17 = validVin.length === VIN_MAX_LENGTH && Boolean(VIN_WMI_MAP[validVin.substring(0, 3)]);
      const appliedMsg = filterPrefix ? (filterPrefix + " · " + summaryMsg) : summaryMsg;
      const appliedTone = filterPrefix ? "warn" : (isKnown17 ? "ok" : "");
      setHomeVinInlineMsg(appliedMsg, appliedTone);

      const matchedCar = store.myCars.find(c => c && (c.vin || "").toUpperCase() === validVin);
      if (matchedCar) {
        store.pendingHomeVin = "";
        selectMyCar(matchedCar.id);
      } else {
        store.pendingHomeVin = validVin;
        const vdsDesc = (document.getElementById("segVdsDesc") ? document.getElementById("segVdsDesc").textContent : "") || "";
        const yearDesc = (document.getElementById("segYearDesc") ? document.getElementById("segYearDesc").textContent : "") || "";
        const plantDesc = (document.getElementById("segPlantDesc") ? document.getElementById("segPlantDesc").textContent : "") || "";
        const knownPreset = inferKnownPresetKeyFromVinStrict(validVin, vdsDesc);
        if (knownPreset) {
          store.currentPresetKey = knownPreset;
          const isKia = validVin.startsWith("KN");
          const isHyundai = validVin.startsWith("KM");
          const brandPrefix = isKia ? "기아 " : (isHyundai ? "현대 " : "");
          const hasYear = yearDesc && yearDesc !== "미입력" && yearDesc !== "확인 불가" && yearDesc !== "17자리 미만" && yearDesc !== "미확인";
          const yearSuffix = hasYear ? " (" + yearDesc + ")" : "";
          const modelLabel = (vdsDesc && vdsDesc !== "세부 사양 · WPC 확인" && vdsDesc !== "17자리 미만" && vdsDesc !== "미확인")
            ? vdsDesc
            : (VIN_WMI_MAP[validVin.substring(0, 3)] || "");
          const newTitle = `${brandPrefix}${modelLabel}${yearSuffix}`.trim();
          updateAllViews();
          if (vinInp) vinInp.value = validVin;
          decodeVinLive(validVin);
          setHomeVinInlineMsg(appliedMsg, appliedTone);
          if (newTitle) renderHeroVehTitle(newTitle, yearDesc);
          const vehSpecsEl = document.getElementById("vehSpecs");
          const cVinEl = document.getElementById("counterVinText");
          const cCarEl = document.getElementById("counterCarText");
          if (vehSpecsEl && plantDesc && !plantDesc.startsWith("미확인") && plantDesc !== "미입력" && plantDesc !== "17자리 미만") {
            vehSpecsEl.textContent = `${plantDesc} 출고 · 차대번호 기준 부품 목록이에요`;
          }
          if (cVinEl) cVinEl.textContent = validVin;
          if (cCarEl && newTitle) cCarEl.textContent = newTitle;
          showToast(`${modelLabel || "차대번호"} 기준 부품 목록으로 전환했어요`);
        } else {
          const cVinEl = document.getElementById("counterVinText");
          if (cVinEl) cVinEl.textContent = validVin;
        }
      }
      return true;
    }

    export function renderMyCarsQuickBar() {
      const bar = document.getElementById("myCarsQuickBar");
      if (!bar) return;
      if (store.myCars.length === 0) {
        bar.classList.add("is-single-cta");
        if (!bar.innerHTML.includes("mpc-hero-addcar-cta")) {
          bar.innerHTML = `
          <button type="button" class="btn-mp-primary-lg mpc-hero-addcar-cta" data-action="openFullPage" data-screen="addcar">
            + 내 차량 등록하기
          </button>
        `;
        }
        const vehName = document.getElementById("vehName");
        const vehSpecs = document.getElementById("vehSpecs");
        const vinInp = document.getElementById("vinInput");
        const vinClearBtn = document.getElementById("vinClearBtn");
        const counterCar = document.getElementById("counterCarText");
        const counterVin = document.getElementById("counterVinText");
        const hasTypedVin = Boolean(vinInp && String(vinInp.value || "").trim().length > 0);
        if (!hasTypedVin) {
          if (vehName) vehName.textContent = "내 차량을 등록해 주세요";
          if (vehSpecs) vehSpecs.textContent = "브랜드·차종·연식을 선택하면 정비 주기와 순정 부품 관리가 시작돼요";
          if (vinClearBtn) vinClearBtn.style.display = "none";
          if (typeof decodeVinLive === "function") decodeVinLive("");
          if (counterCar) counterCar.textContent = "등록된 차량 없음";
          if (counterVin) counterVin.textContent = "차대번호 미입력";
        }
      } else {
        bar.classList.remove("is-single-cta");
        const chipsHtml = store.myCars.map(car => `
          <button
            type="button"
            class="preset-pill ${car.id === store.activeCarId && store.currentPresetKey !== 'ALL' ? 'active' : ''}"
            data-action="selectMyCar"
            data-car-id="${escapeHtmlSafe(car.id)}"
          >
            ${escapeHtmlSafe(car.name)}
          </button>
        `).join("") + `
          <button
            type="button"
            class="preset-pill ${store.currentPresetKey === 'ALL' ? 'active' : ''}"
            data-action="selectAllVehiclesMode"
          >
            전 차종 통합
          </button>
        `;
        bar.innerHTML = chipsHtml;
      }

      const subEl = document.getElementById("menuCarCountSub");
      if (subEl) subEl.textContent = `등록된 차량 ${store.myCars.length}대 · 차대번호 관리`;
    }

    export function renderHeroVehTitle(rawName, specs) {
      const el = document.getElementById("vehName");
      if (!el) return;
      const full = String(rawName || "").trim();
      if (!full) {
        el.textContent = "내 차량을 등록해 주세요";
        return;
      }
      let mainName = full;
      let yearText = "";
      const mParen = full.match(/\s*\(((?:19|20)\d{2}년형?)\)\s*$/);
      if (mParen) {
        mainName = full.slice(0, mParen.index).trim();
        yearText = mParen[1].endsWith("형") ? mParen[1] : (mParen[1] + "형");
      } else {
        const mSpec = String(specs || "").match(/((?:19|20)\d{2}년형)/);
        if (mSpec) yearText = mSpec[1];
      }
      if (yearText) {
        el.innerHTML = `<span class="hero-car-name-line">${escapeHtmlSafe(mainName)}</span> <span class="hero-car-year-line">${escapeHtmlSafe(yearText)}</span>`;
      } else {
        el.innerHTML = `<span class="hero-car-name-line">${escapeHtmlSafe(mainName)}</span>`;
      }
    }

    export function selectMyCar(carId) {
      const car = store.myCars.find(c => c.id === carId);
      if (!car) return;
      store.activeCarId = car.id;
      store.currentPresetKey = car.presetKey || inferPresetKeyFromVin(car.vin, car.name);
      car.presetKey = store.currentPresetKey;
      car.carImageUrl = inferCarPhotoByPreset(store.currentPresetKey, car.name);

      const vinInp = document.getElementById("vinInput");
      if (vinInp) vinInp.value = car.vin || "";
      const clearBtn = document.getElementById("vinClearBtn");
      if (clearBtn) clearBtn.style.display = (car.vin && car.vin.length > 0) ? "inline-flex" : "none";
      store.pendingHomeVin = "";
      clearVinFilterNotice("home");
      setHomeVinInlineMsg("", "");
      decodeVinLive(car.vin || "");

      renderHeroVehTitle(car.name, car.specs);
      const vehSpecsEl = document.getElementById("vehSpecs");
      if (vehSpecsEl) {
        vehSpecsEl.textContent = car.specs || (car.vin ? `차대번호 ${car.vin} 전용 맞춤 부품 목록이에요` : "등록된 내 차량");
      }
      const cVinEl = document.getElementById("counterVinText");
      const cCarEl = document.getElementById("counterCarText");
      if (cVinEl) cVinEl.textContent = car.vin || "차대번호 미입력";
      if (cCarEl) cCarEl.textContent = car.name;

      persistAllStateToStorage();
      updateAllViews();
    }

    export function selectAllVehiclesMode() {
      store.currentPresetKey = "ALL";
      store.currentCategory = "ALL";
      const kwInput = document.getElementById("partKeyword");
      const kwClearBtn = document.getElementById("partKeywordClearBtn");
      if (kwInput) kwInput.value = "";
      if (kwClearBtn) kwClearBtn.style.display = "none";
      document.getElementById("vehName").textContent = "현대·기아 전 차종 통합 보기";
      document.getElementById("vehSpecs").textContent = "등록된 모든 차종의 순정부품과 개선품 비교 목록이에요";
      updateAllViews();
      showToast("검색 필터를 초기화하고 전 차종 부품을 표시했어요");
    }


    export function renderSavedCarsList() {
      const container = document.getElementById("savedCarsListContainer");
      if (!container) return;

      if (store.myCars.length === 0) {
        container.innerHTML = `
          <div class="mp-part-card empty-state-box" style="text-align:center; padding:28px 16px; grid-column:1 / -1;">
            <div style="display:flex; justify-content:center; margin-bottom:12px;">
              <span class="mpc-empty-car-hero" aria-hidden="true">
                ${svgSpriteIcon("car-glyph", 28)}
                <span class="mpc-empty-car-plus">+</span>
              </span>
            </div>
            <div style="font-size:var(--text-body); font-weight:800; color:var(--mp-grey-900);">등록된 차량이 없습니다</div>
            <p style="font-size:var(--text-footnote); color:var(--mp-grey-600); margin:6px 0 14px; line-height:1.55;">
              오른쪽 위 <strong>+</strong> 버튼이나 아래 버튼을 눌러 내 차량을 추가해 보세요.
            </p>
            <button type="button" class="mpc-cta-btn" style="max-width:240px; margin:0 auto;" data-action="openFullPage" data-screen="addcar">+ 새 차량 추가하기</button>
          </div>
        `;
        return;
      }

      container.innerHTML = store.myCars.map(car => {
        const isCurrent = car.id === store.activeCarId;
        return `
          <div class="mp-part-card" style="padding:16px 18px; border:${isCurrent ? '2px solid var(--mp-blue)' : 'none'};">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
              <div style="cursor:pointer; flex:1; min-width:0;" data-action="switchSavedCar" data-car-id="${escapeHtmlSafe(car.id)}" data-car-name="${escapeHtmlSafe(car.name)}">
                <div style="margin-bottom:4px;">
                  ${isCurrent ? `<span class="mp-badge-blue">현재 선택됨</span>` : `<span class="mp-badge-grey">터치해서 선택</span>`}
                </div>
                <div style="font-size:var(--text-body); font-weight:800; color:var(--mp-grey-900);">${escapeHtmlSafe(car.name)}</div>
                <div style="font-family:monospace; font-size:var(--text-footnote); font-weight:700; color:var(--mp-grey-600); margin-top:3px; font-variant-numeric:tabular-nums;">
                  ${escapeHtmlSafe(car.vin || "차대번호 미입력")}
                </div>
              </div>
              <button type="button" class="btn-mp-light" style="padding:7px 11px; font-size:var(--text-footnote); color:var(--mp-red); flex-shrink:0;" data-action="requestDeleteMyCar" data-car-id="${escapeHtmlSafe(car.id)}">
                삭제
              </button>
            </div>
          </div>
        `;
      }).join("");
    }

    export function requestDeleteMyCar(carId) {
      const target = store.myCars.find(c => c.id === carId);
      if (!target) return;
      const body = `<strong>${escapeHtmlSafe(target.name)}</strong> 차량과 해당 차량의 주행거리·정비 주기 기록을 삭제할까요?<br/>삭제 후에는 복구할 수 없어요.`;
      if (typeof openDeleteConfirmModal === "function") {
        openDeleteConfirmModal("등록 차량을 삭제할까요?", body, { type: "MY_CAR", carId });
      } else {
        deleteMyCar(carId);
      }
    }

    export function deleteMyCar(carId) {
      store.myCars = store.myCars.filter(c => c.id !== carId);
      if (store.activeCarId === carId) {
        if (store.myCars.length > 0) {
          selectMyCar(store.myCars[0].id);
        } else {
          store.activeCarId = "";
          store.currentPresetKey = "ALL";
          const vinInp = document.getElementById("vinInput");
          if (vinInp) vinInp.value = "";
          updateAllViews();
        }
      } else {
        updateAllViews();
      }
      persistAllStateToStorage(true);
      renderSavedCarsList();
      showToast("차량을 삭제했어요");
    }

    export function registerNewVehicle() {
      if (_isRegisteringVehicle) return;
      const nameInp = document.getElementById("newCarNameInput");
      const nameVal = (nameInp ? nameInp.value : "").trim();
      const vinInp = document.getElementById("newCarVinInput");
      const rawVin = (vinInp ? vinInp.value : "").trim();
      const vinHint = document.getElementById("wizardVinLiveHint");

      const nameCheck = validateCarNameValue(nameVal);
      if (!nameCheck.ok) {
        setFieldInlineError(nameInp || "newCarNameInput", nameCheck.message);
        if (nameInp && typeof nameInp.focus === "function") nameInp.focus();
        if (nameInp) ensureInputVisibleOnKeyboard(nameInp, { immediate: true, force: true });
        return;
      }
      clearFieldInlineError(nameInp || "newCarNameInput");
      const vinCheck = validateVinValue(rawVin, { allowEmpty: true });
      if (!vinCheck.ok) {
        if (vinHint) {
          vinHint.textContent = vinCheck.message;
          vinHint.className = "wizard-vin-hint is-warn";
        }
        if (vinInp) {
          if (vinInp.classList) vinInp.classList.add("is-invalid");
          if (typeof vinInp.setAttribute === "function") vinInp.setAttribute("aria-invalid", "true");
          if (typeof vinInp.focus === "function") vinInp.focus();
          ensureInputVisibleOnKeyboard(vinInp, { immediate: true, force: true });
        }
        return;
      }
      const vinVal = vinCheck.value;

      _isRegisteringVehicle = true;
      const submitBtn = (typeof document !== "undefined" && typeof document.querySelector === "function")
        ? document.querySelector('#addCarStep4 [data-action="registerNewVehicle"]')
        : null;
      if (submitBtn) {
        submitBtn.disabled = true;
        if (typeof submitBtn.setAttribute === "function") submitBtn.setAttribute("aria-busy", "true");
        submitBtn.textContent = "차량 등록 중...";
      }

      try {
        const wizModel = addCarWizardState && addCarWizardState.model;
        const wizYear = addCarWizardState && addCarWizardState.year;
        const resolvedObj = resolvePresetKeyByModelAndYear(
          (addCarWizardState && addCarWizardState.resolvedKey) || (wizModel && wizModel.key) || "",
          wizModel ? wizModel.name : "",
          wizYear,
          nameVal
        );
        const preset = resolvedObj.key || inferPresetKeyFromVin(vinVal, nameVal);
        const yearStr = addCarWizardState && addCarWizardState.year ? `${addCarWizardState.year}년형` : "내 차량";
        const initialKm = store.pendingHomeKm > 0 ? clampKmValue(store.pendingHomeKm) : 0;

        const newCar = {
          id: createUniqueId("car"),
          presetKey: preset,
          name: nameVal,
          vin: vinVal,
          carImageUrl: inferCarPhotoByPreset(preset, nameVal),
          plateNumber: "",
          customPhotoDataUrl: "",
          isSuv: (wizModel && wizModel.body === "suv") || nameVal.includes("싼타페") || nameVal.includes("투싼") || nameVal.includes("쏘렌토") || nameVal.includes("스포티지") || nameVal.includes("카니발") || nameVal.includes("GV"),
          fuelType: (addCarWizardState && addCarWizardState.fuelType) || "가솔린",
          currentKm: initialKm,
          tireSize: "",
          tirePsi: "",
          detailSpecs: {
            engine: "",
            oil: "",
            trans: "",
            coolant: "",
            brake: "",
            battery: ""
          },
          maintRecords: {},
          hiddenMaintKeys: [],
          nonPeriodicLogs: {},
          specs: `${yearStr} · ${vinVal ? "차대번호 등록됨" : "차대번호 미입력 (홈에서 입력 가능)"}`
        };

        store.myCars.unshift(newCar);
        store.activeCarId = newCar.id;
        store.currentPresetKey = newCar.presetKey;
        store.pendingHomeVin = "";
        clearVinFilterNotice("wizard");
        persistAllStateToStorage(true);

        syncRegisteredCarHeaderQuick(newCar);
        openPostAddCarSetupModal(newCar);
        closeFullPageWindow();

        const refreshUiAfterOpen = () => {
          if (newCar.vin) {
            onVinInputChange(newCar.vin);
          } else {
            clearVinFilterNotice("home");
            onVinInputChange("", { isComposing: false });
          }
          updateAllViews();
        };
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(refreshUiAfterOpen);
        } else {
          refreshUiAfterOpen();
        }
      } catch (err) {
        restoreAddCarSubmitBtn();
        console.error(err);
      } finally {
        _isRegisteringVehicle = false;
      }
    }


    export function syncPostAddCarScrollCue() {
      const modal = (typeof document !== "undefined") ? document.getElementById("postAddCarSetupModal") : null;
      const cue = (typeof document !== "undefined") ? document.getElementById("postAddCarScrollCue") : null;
      if (!cue) return;
      if (!modal || !modal.classList || !modal.classList.contains("open") || isKeyboardOpen()) {
        cue.style.display = "none";
        return;
      }
      const body = typeof modal.querySelector === "function" ? modal.querySelector(".mpc-center-popup-body") : null;
      if (!body) {
        cue.style.display = "none";
        return;
      }
      const hasOverflow = (body.scrollHeight - body.clientHeight) > 8;
      const atBottom = (body.scrollTop + body.clientHeight) >= (body.scrollHeight - 8);
      cue.style.display = (hasOverflow && !atBottom) ? "block" : "none";
    }

    export function openPostAddCarSetupModal(carObj) {
      store.pendingPostAddCarId = carObj ? carObj.id : store.activeCarId;
      const titleEl = document.getElementById("postAddCarModalTitle");
      if (titleEl) titleEl.textContent = `${carObj ? carObj.name : "내 차량"} 등록 완료!`;
      const kmInp = document.getElementById("postAddCarKmInput");
      const prefillKm = (carObj && carObj.currentKm > 0) ? carObj.currentKm : store.pendingHomeKm;
      clearFieldInlineError("postAddCarKmInput");
      if (kmInp) kmInp.value = prefillKm > 0 ? String(prefillKm) : "";
      const modal = document.getElementById("postAddCarSetupModal");
      if (modal) {
        clearContainerInlineErrors(modal);
        const body = typeof modal.querySelector === "function" ? modal.querySelector(".mpc-center-popup-body") : null;
        if (body) {
          body.scrollTop = 0;
          if (!body.dataset || body.dataset.cueScrollBound !== "1") {
            if (body.dataset) body.dataset.cueScrollBound = "1";
            if (typeof body.addEventListener === "function") {
              body.addEventListener("scroll", syncPostAddCarScrollCue, { passive: true });
            }
          }
        }
        modal.classList.add("open");
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(syncPostAddCarScrollCue);
        } else {
          syncPostAddCarScrollCue();
        }
      }
    }

    export function finishPostAddCarSetup(allowNotifications, skipValidation = false) {
      const kmInp = document.getElementById("postAddCarKmInput");
      const kmRaw = (kmInp ? kmInp.value : "") || "";
      let kmNum = 0;
      if (!skipValidation) {
        const kmCheck = validateKmField(kmRaw, { allowEmpty: true });
        if (!kmCheck.ok) {
          setFieldInlineError(kmInp || "postAddCarKmInput", kmCheck.message);
          if (kmInp && typeof kmInp.scrollIntoView === "function") {
            kmInp.scrollIntoView({ block: "center", behavior: "auto" });
          }
          if (typeof syncPostAddCarScrollCue === "function") syncPostAddCarScrollCue();
          return false;
        }
        clearFieldInlineError(kmInp || "postAddCarKmInput");
        kmNum = kmCheck.value;
      } else {
        clearFieldInlineError("postAddCarKmInput");
      }

      const modal = document.getElementById("postAddCarSetupModal");
      if (modal) modal.classList.remove("open");

      const targetId = store.pendingPostAddCarId || store.activeCarId;
      store.pendingPostAddCarId = null;
      const car = store.myCars.find(c => c.id === targetId) || getActiveCarObj();

      if (!skipValidation && car && kmNum > 0) {
        recordMonthlyKmSnapshot(car, kmNum);
        car.currentKm = kmNum;
      }
      store.pendingHomeKm = 0;

      store.appSettings.maintAlertNotify = Boolean(allowNotifications);
      persistAllStateToStorage(true);
      resetAddCarWizard();
      syncSettingsSwitches();
      updateAllViews({ forceAll: true });

      if (allowNotifications) {
        try {
          if (window.AndroidBridge) {
            if (typeof window.AndroidBridge.setMaintAlertEnabled === "function") {
              window.AndroidBridge.setMaintAlertEnabled(true);
            }
            if (typeof window.AndroidBridge.requestNotificationPermission === "function") {
              window.AndroidBridge.requestNotificationPermission();
            }
          }
        } catch (e) {}
        showToast(kmNum > 0
          ? `주행거리(${kmNum.toLocaleString()}km)와 정비 알림이 설정되었어요`
          : "정비 알림이 활성화되었어요");
      } else {
        try {
          if (window.AndroidBridge && typeof window.AndroidBridge.setMaintAlertEnabled === "function") {
            window.AndroidBridge.setMaintAlertEnabled(false);
          }
        } catch (e) {}
        if (!skipValidation && kmNum > 0) {
          showToast(`주행거리 ${kmNum.toLocaleString()}km가 저장되었어요`);
        }
      }
      return true;
    }


    export function renderCatalog(keepLimit = false) {
      if (!keepLimit) {
        store.catalogDisplayLimit = 40;
      }
      const curCar = store.myCars.find(c => c.id === store.activeCarId) || store.myCars[0];
      const miniNameEl = document.getElementById("catalogMiniCarName");
      const miniSubEl = document.getElementById("catalogMiniCarSub");
      if (!curCar) {
        if (miniNameEl) miniNameEl.textContent = "등록된 차량 없음";
        if (miniSubEl) miniSubEl.textContent = "홈에서 내 차량을 먼저 등록해 주세요";
      } else {
        if (miniNameEl) {
          miniNameEl.textContent = store.currentPresetKey === "ALL" ? "현대·기아 전 차종 통합 보기" : curCar.name;
        }
        if (miniSubEl) {
          const vinTxt = curCar.vin ? curCar.vin : "차대번호 미입력";
          const kmTxt = Number(curCar.currentKm || 0).toLocaleString("ko-KR") + " km";
          const rawTire = (curCar.tireSize || "").trim();
          const tireTxt = rawTire ? `타이어 ${rawTire}` : "타이어 규격 미입력";
          miniSubEl.innerHTML = `<span class="mpc-code-num" style="font-weight:800; letter-spacing:0.015em;">${escapeHtmlSafe(vinTxt)}</span><br/><span style="color:var(--text-muted);">${escapeHtmlSafe(kmTxt)} · ${escapeHtmlSafe(tireTxt)}</span>`;
        }
      }
    }
