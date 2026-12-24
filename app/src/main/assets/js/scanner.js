/* 파츠노트 v2.3.7 - 바코드 스캔 검수 UI */
import { updateAllViews } from "./view_sync.js";
import { normalizePn, playScanFeedback, showToast } from "./core_store.js";
import { mpcIcon } from "./icons.js";
import { decodeOffline1DBarcodeFromImageData } from "./offline_barcode_engine.js";
import { store } from "./store.js";
import { getCartEntryResolvedInfo, isCartItemVerified } from "./tab_counter.js";
import { clearFieldInlineError, escapeHtmlSafe, formatPartNoDisplay, persistAllStateToStorage, setFieldInlineError, validatePartNoInput } from "./utils_common.js";

    // 12. 바코드 스캔 검수 (수량별 체크 및 구형 오수령 경고)
    export function renderBarcodeQuickTestList() {
      const box = document.getElementById("barcodeQuickTestList");
      if (!box) return;
      if (store.cart.length === 0) {
        box.innerHTML = `<div style="font-size:var(--text-footnote); color:var(--mp-grey-500); text-align:center; padding:8px;">먼저 대리점 제시 목록에 부품을 담아주세요.</div>`;
        return;
      }
      box.innerHTML = store.cart.map((c, idx) => {
        const info = getCartEntryResolvedInfo(c);
        const q = Number(c.qty) || 1;
        const sc = Number(c.scannedQty) || 0;
        const done = isCartItemVerified(c);
        const statusMeta = (c.purchasedChecked && sc < q) ? "구매완료" : `${sc}/${q}개 검수`;
        return `
          <div class="${done ? 'mpc-scan-row-ver' : 'mpc-scan-row-unver'}">
            <div style="min-width:0; flex:1;">
              <div style="font-family:monospace; font-size:var(--text-footnote); font-weight:900; color:var(--mp-blue-dark);">${escapeHtmlSafe(info.dispPn)}</div>
              <div style="font-size:var(--text-footnote); color:var(--mp-grey-700);">${escapeHtmlSafe(info.name)} (${statusMeta})</div>
            </div>
            <button type="button" class="btn-mp-blue" style="padding:6px 10px; font-size:var(--text-footnote); white-space:nowrap; background:${done ? 'var(--mp-green)' : 'var(--mp-blue)'};" data-action="scanOneCountForItem" data-idx="${idx}">
              ${done ? "✓ 검수완료" : "+1 스캔 대조"}
            </button>
          </div>
        `;
      }).join("");
    };

    export function scanOneCountForItem(idx) {
      if (!store.cart[idx]) return;
      const info = getCartEntryResolvedInfo(store.cart[idx]);
      processScannedBarcode(info.cleanPn);
    };

    export function processScannedBarcode(rawCode, opts) {
      const fromManual = Boolean(opts && opts.fromManual);
      const manualInp = (typeof document !== "undefined") ? document.getElementById("barcodeManualInput") : null;
      let clean = "";
      if (fromManual) {
        const pnCheck = validatePartNoInput(rawCode, { allowEmpty: false });
        if (!pnCheck.ok) {
          setFieldInlineError(manualInp || "barcodeManualInput", pnCheck.message);
          if (manualInp && typeof manualInp.focus === "function") manualInp.focus();
          return false;
        }
        clearFieldInlineError(manualInp || "barcodeManualInput");
        clean = pnCheck.clean;
      } else {
        clean = normalizePn(rawCode);
      }
      const alertBox = document.getElementById("barcodeMismatchAlertBox");
      if (clean.length < 5) {
        showToast("바코드 품번(5자리 이상)을 입력하거나 스캔해 주세요");
        return false;
      }

      const exactIdx = store.cart.findIndex(c => getCartEntryResolvedInfo(c).cleanPn === clean);
      if (exactIdx >= 0) {
        const item = store.cart[exactIdx];
        const q = Number(item.qty) || 1;
        item.scannedQty = Math.min(q, (Number(item.scannedQty) || 0) + 1);
        item.barcodeVerified = (item.scannedQty >= q);
        playScanFeedback("ok");
        if (alertBox) {
          alertBox.style.display = "block";
          alertBox.innerHTML = `
            <div class="mpc-alert-box mpc-alert-ok scan-result-pop" style="font-size:var(--text-footnote); font-weight:800; display:flex; align-items:center; gap:6px;">
              ${mpcIcon("check-circle", 15)}
              <span>정품 품번 일치! [${escapeHtmlSafe(formatPartNoDisplay(clean))}] (${item.scannedQty}/${q}개 검수 완료)</span>
            </div>
          `;
        }
        persistAllStateToStorage();
        renderBarcodeQuickTestList();
        updateAllViews();
        return;
      }

      // 구형 품번 오수령 감지
      const oldMatchIdx = store.cart.findIndex(c => normalizePn(c.origPartNo) === clean || (store.IMPROVED_RELATIONS_DB[clean] && getCartEntryResolvedInfo(c).cleanPn === normalizePn(store.IMPROVED_RELATIONS_DB[clean].newPartNo)));
      if (oldMatchIdx >= 0) {
        playScanFeedback("warn");
        const targetInfo = getCartEntryResolvedInfo(store.cart[oldMatchIdx]);
        if (alertBox) {
          alertBox.style.display = "block";
          alertBox.innerHTML = `
            <div class="mpc-alert-box mpc-alert-warn scan-result-shake">
              <strong style="display:inline-flex; align-items:center; gap:5px;">${mpcIcon("warn", 14)} 구형 품번 수령 감지!</strong><br/>
              스캔된 품번(<strong>${escapeHtmlSafe(formatPartNoDisplay(clean))}</strong>)은 주문 목표 개선품(<strong>${escapeHtmlSafe(targetInfo.dispPn)}</strong>)의 <strong>변경 전 구형 품번</strong>입니다. 카운터에 개선품 재고를 확인해 보세요!
            </div>
          `;
        }
        return;
      }

      playScanFeedback("err");
      if (alertBox) {
        alertBox.style.display = "block";
        alertBox.innerHTML = `
          <div class="mpc-alert-box mpc-alert-err scan-result-shake">
            <strong style="display:inline-flex; align-items:center; gap:5px;">${mpcIcon("x-circle", 14)} 목록 불일치 품번 (${escapeHtmlSafe(formatPartNoDisplay(clean))})</strong><br/>
            현재 대리점 제시 목록에 없는 품번입니다.
          </div>
        `;
      }
    };

    export function resetAllVerifiedStates() {
      store.cart.forEach(c => {
        c.scannedQty = 0;
        c.barcodeVerified = false;
        c.purchasedChecked = false;
      });
      const alertBox = document.getElementById("barcodeMismatchAlertBox");
      if (alertBox) alertBox.style.display = "none";
      persistAllStateToStorage();
      renderBarcodeQuickTestList();
      updateAllViews();
      showToast("모든 품목의 검수 상태를 초기화했어요");
    }

    let _cameraStarting = false;

    export function dismissStopCameraPrompt() {
      const box = document.getElementById("scannerStopConfirmBox");
      if (box) box.style.display = "none";
    }

    export function confirmStopCameraScan() {
      dismissStopCameraPrompt();
      stopRealCameraScan();
    }

    export function handleScannerViewfinderClick() {
      if (!store.cameraStream) return;
      const box = document.getElementById("scannerStopConfirmBox");
      if (box) {
        box.style.display = box.style.display === "flex" ? "none" : "flex";
      }
    }

    export function openBarcodeScannerModal() {
      const guide = document.getElementById("scannerOverlayGuide");
      if (guide) guide.style.display = "flex";
      dismissStopCameraPrompt();
      renderBarcodeQuickTestList();
      { const _el = document.getElementById("barcodeModal"); if (_el) _el.classList.add("open"); }
    }

    export function closeBarcodeScannerModal() {
      dismissStopCameraPrompt();
      stopRealCameraScan();
      { const _el = document.getElementById("barcodeModal"); if (_el) _el.classList.remove("open"); }
    }

    export async function startRealCameraScan() {
      if (_cameraStarting || store.cameraStream) return;

      const guide = document.getElementById("scannerOverlayGuide");
      const video = document.getElementById("scannerVideo");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (guide) guide.style.display = "flex";
        showToast("이 환경에서는 실시간 카메라를 지원하지 않아요. [라벨 사진 스캔]을 이용해 주세요.");
        return;
      }

      _cameraStarting = true;
      dismissStopCameraPrompt();
      if (guide) guide.style.display = "none";

      try {
        let stream = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              aspectRatio: { ideal: 16 / 9 }
            }
          });
        } catch (constraintErr) {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "environment" }
          });
        }
        const modalEl = document.getElementById("barcodeModal");
        if (modalEl && !modalEl.classList.contains("open")) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        store.cameraStream = stream;
        if (video) {
          video.muted = true;
          video.playsInline = true;
          video.srcObject = stream;
          video.style.display = "block";
          await video.play();
        }

        let detector = null;
        if ("BarcodeDetector" in window) {
          try {
            detector = new window.BarcodeDetector({
              formats: ["code_128", "code_39", "ean_13", "qr_code"]
            });
          } catch (e) {}
        }
        const scanCanvas = document.createElement("canvas");
        const scanCtx = scanCanvas.getContext("2d", { willReadFrequently: true });
        let lastOfflineCheck = 0;

        const loop = async () => {
          if (!store.cameraStream) return;
          try {
            const now = Date.now();
            if (now - store.lastCameraScanTime > 1500) {
              let detected = false;
              if (detector) {
                const codes = await detector.detect(video);
                if (!store.cameraStream) return;
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  store.lastCameraScanTime = now;
                  detected = true;
                  processScannedBarcode(codes[0].rawValue);
                }
              }
              // 100% 오프라인 Pure-JS 1D 바코드 엔진 폴백 스캔 (280ms 주기)
              if (!detected && now - lastOfflineCheck > 280 && video.videoWidth > 0 && video.videoHeight > 0) {
                lastOfflineCheck = now;
                const roiW = Math.floor(video.videoWidth * 0.86);
                const roiH = Math.floor(video.videoHeight * 0.36);
                const roiX = Math.floor((video.videoWidth - roiW) / 2);
                const roiY = Math.floor((video.videoHeight - roiH) / 2);
                scanCanvas.width = roiW;
                scanCanvas.height = roiH;
                scanCtx.drawImage(video, roiX, roiY, roiW, roiH, 0, 0, roiW, roiH);
                const imgData = scanCtx.getImageData(0, 0, roiW, roiH);
                const offlineDecoded = decodeOffline1DBarcodeFromImageData(imgData);
                if (offlineDecoded) {
                  store.lastCameraScanTime = now;
                  processScannedBarcode(offlineDecoded);
                }
              }
            }
          } catch (e) {}
          if (store.cameraStream) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      } catch (err) {
        stopRealCameraScan();
        showToast("카메라를 시작할 수 없어요. 권한을 확인하거나 [라벨 사진 스캔]을 이용해 주세요.");
      } finally {
        _cameraStarting = false;
      }
    }

    export function stopRealCameraScan() {
      dismissStopCameraPrompt();
      if (store.cameraStream) {
        try {
          store.cameraStream.getTracks().forEach(t => t.stop());
        } catch (e) {}
        store.cameraStream = null;
      }
      const video = document.getElementById("scannerVideo");
      if (video) {
        try { if (typeof video.pause === "function") video.pause(); } catch (e) {}
        video.srcObject = null;
        video.style.display = "none";
      }
      const guide = document.getElementById("scannerOverlayGuide");
      if (guide) guide.style.display = "flex";
    }


    export async function handleBarcodePhotoUploadScan(event) {
      const inputEl = event ? event.target : null;
      const file = (inputEl && inputEl.files) ? inputEl.files[0] : undefined;
      if (!file) return;
      showToast("라벨 사진에서 바코드를 분석 중입니다...");
      let bmp = null;
      try {
        bmp = await createImageBitmap(file);
        const canvas = document.createElement("canvas");
        const initRatio = bmp.width > 1600 ? (1600 / bmp.width) : 1;
        canvas.width = Math.max(1, Math.round(bmp.width * initRatio));
        canvas.height = Math.max(1, Math.round(bmp.height * initRatio));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);

        const applyScanInput = (code) => {
          const manualInp = document.getElementById("barcodeManualInput");
          if (manualInp) manualInp.value = code;
          processScannedBarcode(code);
        };

        if ("BarcodeDetector" in window) {
          try {
            const det = new window.BarcodeDetector();
            const codes = await det.detect(canvas);
            if (codes && codes.length > 0 && codes[0].rawValue) {
              applyScanInput(codes[0].rawValue);
              return;
            }
          } catch (e) {}
        }

        // 100% 오프라인 Pure-JS 1D 바코드(Code 128/39) 다중 해상도 분석 (외부 CDN 의존성 0%)
        const tryDecodeScale = (targetW) => {
          const ratio = targetW && bmp.width > targetW ? (targetW / bmp.width) : 1;
          const w = Math.max(1, Math.round(bmp.width * ratio));
          const h = Math.max(1, Math.round(bmp.height * ratio));
          canvas.width = w;
          canvas.height = h;
          ctx.drawImage(bmp, 0, 0, w, h);
          const imgData = ctx.getImageData(0, 0, w, h);
          return decodeOffline1DBarcodeFromImageData(imgData);
        };

        for (const scaleW of [1600, 1280, 960]) {
          try {
            const offlineCode = tryDecodeScale(scaleW);
            if (offlineCode) {
              applyScanInput(offlineCode);
              return;
            }
          } catch (e) {}
        }
        showToast("사진에서 바코드를 찾지 못했어요. 아래 입력창에 품번을 직접 입력해 주세요.");
      } catch (err) {
        showToast("이미지 분석 중 오류가 발생했어요.");
      } finally {
        if (bmp && typeof bmp.close === "function") {
          try { bmp.close(); } catch (e) {}
        }
        if (inputEl) inputEl.value = "";
      }
    }

