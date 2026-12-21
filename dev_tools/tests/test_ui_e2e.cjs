const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

const ASSETS_DIR = path.resolve(__dirname, "../../app/src/main/assets");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8"
};

function loadPlaywright() {
  try {
    return require("playwright");
  } catch (_err) {
    const globalRoot = execSync("npm root -g", { encoding: "utf8" }).trim();
    return require(path.join(globalRoot, "playwright"));
  }
}

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || "/").split("?")[0];
      const rel = cleanUrl === "/" ? "index.html" : cleanUrl.replace(/^\/+/, "");
      const filePath = path.join(ASSETS_DIR, rel);
      if (!filePath.startsWith(ASSETS_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function openSeededPage(browser, port, themeMode = "light", cartItemsOverride = null, maintSetsOverride = null) {
  const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
  const page = await context.newPage();
  const initialCart = cartItemsOverride || [{
    partId: "part-2630035505",
    partNo: "26300-35505",
    customName: "순정 오일필터",
    qty: 2,
    scannedQty: 0,
    manualPrice: 12500,
    memo: "드레인 와셔 포함",
    barcodeVerified: false,
    purchasedChecked: false
  }];
  await page.addInitScript(({ mode, cartSeed, maintSetsSeed }) => {
    localStorage.setItem("mp_prod_v2_myCars", JSON.stringify([{
      id: "car-e2e",
      presetKey: "GN7_GRANDEUR",
      fuelType: "가솔린",
      name: "현대 디 올 뉴 그랜저",
      vin: "KMHL341EBRA012345",
      currentKm: 19000,
      maintRecords: {
        ENGINE_OIL: {
          recorded: true,
          lastKm: 10000,
          lastDate: "2026-06-01",
          intervalKm: 10000,
          intervalMonths: 12,
          logs: [{ id: "eo-e2e", date: "2026-06-01", km: 10000, place: "블루핸즈", cost: 92000, memo: "" }]
        }
      },
      nonPeriodicLogs: {}
    }]));
    localStorage.setItem("mp_prod_v2_activeCarId", JSON.stringify("car-e2e"));
    localStorage.setItem("mp_prod_v2_cart", JSON.stringify(cartSeed));
    if (Array.isArray(maintSetsSeed)) {
      localStorage.setItem("mp_prod_v2_myMaintSets", JSON.stringify(maintSetsSeed));
    }
    localStorage.setItem("mp_prod_v2_appSettings", JSON.stringify({ themeMode: mode }));

    window.__mockCameraState = { calls: 0, stops: 0 };
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = async () => {
        window.__mockCameraState.calls += 1;
        const canvas = document.createElement("canvas");
        canvas.width = 320;
        canvas.height = 180;
        const stream = canvas.captureStream(1);
        const origGetTracks = stream.getTracks.bind(stream);
        stream.getTracks = () => origGetTracks().map((track) => {
          const origStop = track.stop.bind(track);
          track.stop = () => {
            window.__mockCameraState.stops += 1;
            origStop();
          };
          return track;
        });
        return stream;
      };
    }
  }, { mode: themeMode, cartSeed: initialCart, maintSetsSeed: maintSetsOverride });

  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "networkidle" });
  await page.waitForTimeout(450);
  await page.evaluate(() => {
    const splash = document.getElementById("splashDoorOverlay");
    if (splash) splash.style.display = "none";
  });
  return { context, page };
}

let server;
let port;
let browser;

test.before(async () => {
  const started = await startStaticServer();
  server = started.server;
  port = started.port;
  const { chromium } = loadPlaywright();
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
});

test("E2E 1) 전화 브리핑 항목 클릭 시 호출/연락 완료 표시 토글 검증", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.click('[data-tab="counter"]');
    await page.click('[data-action="openPhoneBriefModal"]');

    const before = await page.evaluate(() => {
      const card = document.querySelector(".mpc-brief-item-card");
      return {
        called: card.classList.contains("called"),
        bg: getComputedStyle(card).backgroundColor,
        hasBadge: Boolean(document.querySelector(".mpc-brief-called-badge"))
      };
    });
    assert.equal(before.called, false);
    assert.equal(before.hasBadge, false);

    await page.click(".mpc-brief-item-card");
    const afterCheck = await page.evaluate(() => {
      const card = document.querySelector(".mpc-brief-item-card");
      return {
        called: card.classList.contains("called"),
        bg: getComputedStyle(card).backgroundColor,
        hasBadge: Boolean(document.querySelector(".mpc-brief-called-badge"))
      };
    });
    assert.equal(afterCheck.called, true);
    assert.equal(afterCheck.hasBadge, true);
    assert.notEqual(afterCheck.bg, before.bg);

    await page.click(".mpc-brief-item-card");
    const afterUncheck = await page.evaluate(() => {
      const card = document.querySelector(".mpc-brief-item-card");
      return {
        called: card.classList.contains("called"),
        hasBadge: Boolean(document.querySelector(".mpc-brief-called-badge"))
      };
    });
    assert.equal(afterUncheck.called, false);
    assert.equal(afterUncheck.hasBadge, false);
  } finally {
    await context.close();
  }
});

test("E2E 2) 라이트·다크모드 구매 체크 상태 대비 및 검수 카운트 중복 방지·취소 감소 검증", async () => {
  const { context: lightCtx, page: lightPage } = await openSeededPage(browser, port, "light");
  try {
    await lightPage.click('[data-tab="counter"]');
    await lightPage.click(".mpc-cart-toggle-btn");
    await lightPage.waitForTimeout(300);
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 0/1 완료");

    await lightPage.click(".purchase-check-btn");
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 1/1 완료");
    assert.equal(await lightPage.getAttribute(".purchase-check-btn", "aria-pressed"), "true");

    await lightPage.click('[data-action="openBarcodeScannerModal"]');
    await lightPage.click('[data-action="scanOneCountForItem"]');
    await lightPage.click('[data-action="scanOneCountForItem"]');
    await lightPage.click('[data-action="closeBarcodeScannerModal"]');
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 1/1 완료");

    await lightPage.click('[data-action="openBarcodeScannerModal"]');
    await lightPage.click('[data-action="resetAllVerifiedStates"]');
    await lightPage.click('[data-action="closeBarcodeScannerModal"]');
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 0/1 완료");

    await lightPage.click(".purchase-check-btn");
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 1/1 완료");
    await lightPage.click(".purchase-check-btn");
    assert.equal(await lightPage.textContent("#cartVerifiedStatusBadge"), "검수 0/1 완료");
  } finally {
    await lightCtx.close();
  }

  const { context: darkCtx, page: darkPage } = await openSeededPage(browser, port, "dark");
  try {
    await darkPage.click('[data-tab="counter"]');
    await darkPage.click(".mpc-cart-toggle-btn");
    await darkPage.waitForTimeout(300);
    const darkBefore = await darkPage.evaluate(() => {
      const btn = document.querySelector(".purchase-check-btn");
      const cs = getComputedStyle(btn);
      return { bg: cs.backgroundColor, border: cs.borderTopColor, color: cs.color };
    });

    await darkPage.click(".purchase-check-btn");
    const darkAfter = await darkPage.evaluate(() => {
      const btn = document.querySelector(".purchase-check-btn");
      const cs = getComputedStyle(btn);
      return {
        checked: btn.classList.contains("checked"),
        bg: cs.backgroundColor,
        border: cs.borderTopColor,
        color: cs.color
      };
    });
    assert.equal(darkAfter.checked, true);
    assert.notEqual(darkAfter.bg, darkBefore.bg);
    assert.notEqual(darkAfter.border, darkBefore.border);
    assert.equal(darkAfter.bg, "rgb(4, 120, 87)");
    assert.equal(darkAfter.border, "rgb(52, 211, 153)");
    assert.equal(darkAfter.color, "rgb(255, 255, 255)");
  } finally {
    await darkCtx.close();
  }
});

test("E2E 3) 단가 입력창 천 단위 콤마(0, 999, 1000, 1000000) 실시간 포맷 검증", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.click('[data-tab="counter"]');
    await page.click(".mpc-cart-toggle-btn");
    const results = await page.evaluate(() => {
      const inp = document.querySelector(".mpc-cart-price-input");
      return ["0", "999", "1000", "1000000"].map((raw) => {
        inp.value = raw;
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        return inp.value;
      });
    });
    assert.deepEqual(results, ["", "999", "1,000", "1,000,000"]);
  } finally {
    await context.close();
  }
});

test("E2E 4) 장바구니 드롭다운 애니메이션·단가/수량 1행·하단 상세 버튼·상세 즉시노출/드래그 제거 검증", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.click('[data-tab="counter"]');

    const collapsed = await page.evaluate(() => {
      const card = document.querySelector(".mpc-cart-dropdown-card");
      const head = card.querySelector(".mpc-cart-card-head");
      const body = card.querySelector(".mpc-cart-card-body");
      const toggle = card.querySelector(".mpc-cart-toggle-btn");
      const bodyCs = getComputedStyle(body);
      return {
        svgCount: card.querySelectorAll(".mpc-blueprint-frame").length,
        headText: head.innerText,
        headHasRemove: Boolean(head.querySelector('[data-action="removeFromCart"]')),
        toggleExpanded: toggle.getAttribute("aria-expanded"),
        bodyHeight: Math.round(body.getBoundingClientRect().height),
        bodyVisibility: bodyCs.visibility,
        hasTransition: bodyCs.transitionProperty.includes("grid-template-rows")
      };
    });
    assert.equal(collapsed.svgCount, 0);
    assert.ok(collapsed.headText.includes("26300-35505"));
    assert.ok(collapsed.headText.includes("순정 오일필터"));
    assert.equal(collapsed.headHasRemove, false);
    assert.equal(collapsed.toggleExpanded, "false");
    assert.equal(collapsed.bodyHeight, 0);
    assert.equal(collapsed.bodyVisibility, "hidden");
    assert.equal(collapsed.hasTransition, true);

    await page.click(".mpc-cart-toggle-btn");
    await page.waitForTimeout(300);
    const expanded = await page.evaluate(() => {
      const card = document.querySelector(".mpc-cart-dropdown-card");
      const body = card.querySelector(".mpc-cart-card-body");
      const toggle = card.querySelector(".mpc-cart-toggle-btn");
      const priceGroup = card.querySelector(".mpc-cart-price-group");
      const qtyGroup = card.querySelector(".mpc-cart-qty-group");
      const priceRect = priceGroup.getBoundingClientRect();
      const qtyRect = qtyGroup.getBoundingClientRect();
      return {
        toggleExpanded: toggle.getAttribute("aria-expanded"),
        bodyHeight: Math.round(body.getBoundingClientRect().height),
        bodyVisibility: getComputedStyle(body).visibility,
        priceVal: card.querySelector(".mpc-cart-price-input").value,
        sameRow: Math.abs(priceRect.top - qtyRect.top) < 12 && qtyRect.left >= priceRect.right - 2,
        hasBottomClose: Boolean(body.querySelector('[data-action="collapseCounterCard"]')),
        hasBottomDetail: Boolean(body.querySelector(".mpc-cart-detail-btn")),
        hasBottomRemove: Boolean(body.querySelector('[data-action="removeFromCart"]'))
      };
    });
    assert.equal(expanded.toggleExpanded, "true");
    assert.ok(expanded.bodyHeight > 100);
    assert.equal(expanded.bodyVisibility, "visible");
    assert.equal(expanded.priceVal, "12,500");
    assert.equal(expanded.sameRow, true);
    assert.equal(expanded.hasBottomClose, false);
    assert.equal(expanded.hasBottomDetail, true);
    assert.equal(expanded.hasBottomRemove, true);

    await page.click(".mpc-cart-detail-btn");
    await page.waitForTimeout(200);
    const detailState = await page.evaluate(() => {
      const modal = document.getElementById("detailModal");
      const body = document.getElementById("detailModalScrollBody");
      const grabber = modal.querySelector(".sheet-grabber");
      return {
        isOpen: modal.classList.contains("open"),
        hasInnerDropdown: Boolean(document.getElementById("detailCardToggleBtn")),
        bodyText: body.innerText,
        grabberDisplay: grabber ? getComputedStyle(grabber).display : "none"
      };
    });
    assert.equal(detailState.isOpen, true);
    assert.equal(detailState.hasInnerDropdown, false);
    assert.ok(detailState.bodyText.includes("12,500원"));
    assert.ok(detailState.bodyText.includes("2개"));
    assert.equal(detailState.grabberDisplay, "none");

    const sheetBox = await page.locator("#detailModal .mp-sheet").boundingBox();
    const cx = sheetBox.x + sheetBox.width / 2;
    const cy = sheetBox.y + 30;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - 80, { steps: 6 });
    const dragUpCheck = await page.evaluate(() => {
      const sh = document.querySelector("#detailModal .mp-sheet");
      return {
        dragging: sh.classList.contains("is-dragging"),
        inlineTransform: sh.style.transform
      };
    });
    await page.mouse.up();
    assert.equal(dragUpCheck.dragging, false);
    assert.equal(dragUpCheck.inlineTransform, "");

    await page.click('#detailModal [data-action="closeDetailModal"]');
    await page.waitForTimeout(150);

    await page.click('[data-action="openMechanicSummaryModal"]');
    const mechText = await page.textContent("#mechanicSummaryModalBody");
    assert.ok(mechText.includes("수량 2개"));
    assert.ok(mechText.includes("품번: 26300-35505"));
  } finally {
    await context.close();
  }
});

test("E2E 7) 장바구니 500ms 롱프레스 & [선택] 버튼 다중 삭제 · 다음 탭 즉시 동작 · 다크 드로어 통일 검증", async () => {
  const multiCart = [
    { partId: "part-2630035505", partNo: "26300-35505", customName: "순정 오일필터", qty: 1, scannedQty: 0, manualPrice: 12500, memo: "", barcodeVerified: false, purchasedChecked: false },
    { partId: "part-97133L1000", partNo: "97133-L1000", customName: "에어컨 필터", qty: 1, scannedQty: 0, manualPrice: 18000, memo: "", barcodeVerified: false, purchasedChecked: false },
    { partId: "part-28113L1000", partNo: "28113-L1000", customName: "에어크리너 필터", qty: 1, scannedQty: 0, manualPrice: 14000, memo: "", barcodeVerified: false, purchasedChecked: false }
  ];
  const { context, page } = await openSeededPage(browser, port, "dark", multiCart);
  try {
    await page.click('[data-action="openSideMenuDrawer"]');
    await page.waitForTimeout(250);
    const drawerColors = await page.evaluate(() => {
      const panelBg = getComputedStyle(document.getElementById("sideDrawerPanel")).backgroundColor;
      const headerBg = getComputedStyle(document.querySelector(".drawer-fixed-header")).backgroundColor;
      const bodyBg = getComputedStyle(document.querySelector(".drawer-scroll-body")).backgroundColor;
      return { panelBg, headerBg, bodyBg };
    });
    assert.equal(drawerColors.panelBg, drawerColors.headerBg);
    assert.equal(drawerColors.panelBg, drawerColors.bodyBg);
    await page.click('[data-action="closeSideMenuDrawer"]');
    await page.waitForTimeout(200);

    await page.click('[data-tab="counter"]');
    await page.waitForTimeout(200);

    const firstCardBox = await page.locator(".mpc-cart-dropdown-card").first().boundingBox();
    await page.mouse.move(firstCardBox.x + 60, firstCardBox.y + 30);
    await page.mouse.down();
    await page.waitForTimeout(620);
    await page.mouse.up();
    await page.waitForTimeout(100);

    const afterLongPress = await page.evaluate(() => ({
      selectBarVisible: Boolean(document.getElementById("cartSelectionActionBar")),
      selectedCount: document.querySelectorAll(".mpc-cart-dropdown-card.is-selected").length
    }));
    assert.equal(afterLongPress.selectBarVisible, true);
    assert.equal(afterLongPress.selectedCount, 1);

    await page.locator('.mpc-cart-dropdown-card[data-cart-part-id="part-28113L1000"] .mpc-cart-head-summary').click();
    const afterSecondSelect = await page.evaluate(() => ({
      selectedCount: document.querySelectorAll(".mpc-cart-dropdown-card.is-selected").length,
      barText: document.getElementById("cartSelectionActionBar")?.innerText || ""
    }));
    assert.equal(afterSecondSelect.selectedCount, 2);
    assert.ok(afterSecondSelect.barText.includes("2개 선택됨"));

    await page.click('[data-action="cancelCartSelectionMode"]');
    await page.click('[data-action="enterCartSelectionMode"]');
    const emptySelectCheck = await page.evaluate(() => ({
      selectBarVisible: Boolean(document.getElementById("cartSelectionActionBar")),
      deleteDisabled: Boolean(document.querySelector('[data-action="deleteSelectedCartItems"]')?.disabled)
    }));
    assert.equal(emptySelectCheck.selectBarVisible, true);
    assert.equal(emptySelectCheck.deleteDisabled, true);

    await page.locator('.mpc-cart-dropdown-card[data-cart-part-id="part-2630035505"] .mpc-cart-head-summary').click();
    await page.locator('.mpc-cart-dropdown-card[data-cart-part-id="part-28113L1000"] .mpc-cart-head-summary').click();

    await page.click('[data-action="deleteSelectedCartItems"]');
    await page.waitForTimeout(150);
    const afterDelete = await page.evaluate(() => {
      const cards = Array.from(document.querySelectorAll(".mpc-cart-dropdown-card"));
      return {
        remainCount: cards.length,
        remainPartId: cards[0]?.getAttribute("data-cart-part-id") || "",
        selectBarGone: !document.getElementById("cartSelectionActionBar")
      };
    });
    assert.equal(afterDelete.remainCount, 1);
    assert.equal(afterDelete.remainPartId, "part-97133L1000");
    assert.equal(afterDelete.selectBarGone, true);
  } finally {
    await context.close();
  }
});

test("E2E 8) 정비세트 실시간 검색 필터링 · 헤더 3버튼 · 모두 펼치기 숨김 및 동작 검증", async () => {
  const seedSets = [
    { id: "set-e1", title: "엔진오일 세트", memo: "정기교환", carId: "ALL", items: [{ id: "it1", partNo: "26300-35505", name: "오일필터", qty: 1, price: 6500, memo: "" }] },
    { id: "set-e2", title: "에어컨 필터 세트", memo: "봄맞이", carId: "ALL", items: [{ id: "it2", partNo: "97133-L1000", name: "에어컨필터", qty: 1, price: 18000, memo: "" }] }
  ];
  const { context, page } = await openSeededPage(browser, port, "light", null, seedSets);
  try {
    await page.click('[data-tab="catalog"]');
    await page.waitForTimeout(200);

    const beforeSearch = await page.evaluate(() => ({
      hasImport: Boolean(document.querySelector('[data-action="triggerImportMaintSetShareJson"]')),
      hasNew: Boolean(document.querySelector('[data-action="openCreateMaintSetModal"]')),
      hasToggleAll: Boolean(document.querySelector('[data-action="toggleAllMaintSetsAccordion"]')),
      setCount: document.querySelectorAll("#myMaintSetsContainer .set-acc-card").length
    }));
    assert.equal(beforeSearch.hasImport, true);
    assert.equal(beforeSearch.hasNew, true);
    assert.equal(beforeSearch.hasToggleAll, true);
    assert.equal(beforeSearch.setCount, 2);

    await page.click('[data-action="toggleAllMaintSetsAccordion"]');
    const allOpenCount = await page.evaluate(() => document.querySelectorAll("#myMaintSetsContainer .set-acc-card.expanded").length);
    assert.equal(allOpenCount, 2);

    await page.fill("#partKeyword", "97133L1000");
    await page.waitForTimeout(150);
    const duringSearch = await page.evaluate(() => ({
      hasToggleAll: Boolean(document.querySelector('[data-action="toggleAllMaintSetsAccordion"]')),
      text: document.getElementById("myMaintSetsContainer").innerText,
      setCount: document.querySelectorAll("#myMaintSetsContainer .set-acc-card").length
    }));
    assert.equal(duringSearch.hasToggleAll, false);
    assert.equal(duringSearch.setCount, 1);
    assert.ok(duringSearch.text.includes("에어컨 필터 세트"));
  } finally {
    await context.close();
  }
});

test("E2E 9) 정비 탭 3행 그룹 헤더 · 소모품명 줄바꿈 · 12px 상단 패딩 · 90% 알림 안내 확인", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.click('[data-tab="maint"]');
    await page.waitForTimeout(220);

    const headerCheck = await page.evaluate(() => ({
      row1: document.querySelectorAll(".maint-acc-head-row1").length,
      row2: document.querySelectorAll(".maint-acc-head-row2").length,
      row3: document.querySelectorAll(".maint-acc-head-row3").length
    }));
    assert.ok(headerCheck.row1 >= 3);
    assert.ok(headerCheck.row2 >= 3);
    assert.ok(headerCheck.row3 >= 3);

    await page.locator("#maintAcc_GRP_OIL_FILTER .maint-acc-header").click();
    await page.waitForTimeout(200);
    const itemStyleCheck = await page.evaluate(() => {
      const wrap = document.querySelector("#maintAcc_GRP_OIL_FILTER .maint-subitems-wrap");
      const nameEl = document.querySelector("#maintAcc_GRP_OIL_FILTER .maint-item-name");
      return {
        wrapPaddingTop: getComputedStyle(wrap).paddingTop,
        nameTextOverflow: getComputedStyle(nameEl).textOverflow,
        nameWhiteSpace: getComputedStyle(nameEl).whiteSpace
      };
    });
    assert.equal(itemStyleCheck.wrapPaddingTop, "12px");
    assert.notEqual(itemStyleCheck.nameTextOverflow, "ellipsis");
    assert.equal(itemStyleCheck.nameWhiteSpace, "normal");

    await page.click('[data-action="openSideMenuDrawer"]');
    await page.waitForTimeout(150);
    await page.click('[data-action="openFullPage"][data-screen="settings"]');
    await page.waitForTimeout(150);
    const settingsText = await page.textContent("#fpScreenSettings");
    assert.ok(settingsText.includes("90%"));
    assert.ok(!settingsText.includes("80%"));
  } finally {
    await context.close();
  }
});

test("E2E 5) 바코드 스캔 레이저 미노출 · 카메라 클릭 시 재로딩 방지 및 끄기 확인 메뉴 검증", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.click('[data-tab="counter"]');
    await page.click('[data-action="openBarcodeScannerModal"]');

    const initial = await page.evaluate(() => {
      const photoBtn = document.querySelector(".scanner-photo-btn");
      const cs = getComputedStyle(photoBtn);
      return {
        laserCount: document.querySelectorAll(".scanner-laser").length,
        photoBg: cs.backgroundColor,
        photoColor: cs.color
      };
    });
    assert.equal(initial.laserCount, 0);
    assert.equal(initial.photoBg, "rgb(30, 94, 255)");
    assert.equal(initial.photoColor, "rgb(255, 255, 255)");

    await page.click('[data-action="startRealCameraScan"]');
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => window.__mockCameraState.calls), 1);

    await page.click(".scanner-viewfinder");
    const promptShown = await page.evaluate(() => ({
      calls: window.__mockCameraState.calls,
      stops: window.__mockCameraState.stops,
      display: getComputedStyle(document.getElementById("scannerStopConfirmBox")).display,
      text: document.getElementById("scannerStopConfirmBox").innerText
    }));
    assert.equal(promptShown.calls, 1);
    assert.equal(promptShown.stops, 0);
    assert.equal(promptShown.display, "flex");
    assert.ok(promptShown.text.includes("카메라를 끌까요?"));

    await page.click('[data-action="dismissStopCameraPrompt"]');
    const afterCancel = await page.evaluate(() => ({
      stops: window.__mockCameraState.stops,
      display: getComputedStyle(document.getElementById("scannerStopConfirmBox")).display,
      videoDisplay: getComputedStyle(document.getElementById("scannerVideo")).display
    }));
    assert.equal(afterCancel.stops, 0);
    assert.equal(afterCancel.display, "none");
    assert.equal(afterCancel.videoDisplay, "block");

    await page.click(".scanner-viewfinder");
    await page.click('[data-action="confirmStopCameraScan"]');
    const afterConfirm = await page.evaluate(() => ({
      stops: window.__mockCameraState.stops,
      videoDisplay: getComputedStyle(document.getElementById("scannerVideo")).display,
      guideDisplay: getComputedStyle(document.getElementById("scannerOverlayGuide")).display
    }));
    assert.ok(afterConfirm.stops >= 1);
    assert.equal(afterConfirm.videoDisplay, "none");
    assert.equal(afterConfirm.guideDisplay, "flex");
  } finally {
    await context.close();
  }
});

test("E2E 6) 알림 클릭 딥링크로 해당 정비 항목 상세 화면 직행 라우팅 검증", async () => {
  const { context, page } = await openSeededPage(browser, port, "light");
  try {
    await page.evaluate(() => window.onNativeOpenMaintDetail("ENGINE_OIL"));
    await page.waitForTimeout(200);
    const routeState = await page.evaluate(() => ({
      fpOpen: document.getElementById("fullPageWindow").classList.contains("open"),
      detailVisible: getComputedStyle(document.getElementById("fpScreenMaintDetail")).display,
      title: document.getElementById("fullPageTitle").textContent
    }));
    assert.equal(routeState.fpOpen, true);
    assert.notEqual(routeState.detailVisible, "none");
    assert.ok(routeState.title.includes("엔진오일"));
  } finally {
    await context.close();
  }
});
