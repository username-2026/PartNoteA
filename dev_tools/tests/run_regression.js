#!/usr/bin/env node
/**
 * 파츠노트 (PartsNote) — 정식 자동 회귀 테스트 스위트 (v2.6.0 ES Modules & AppStore 대응)
 * 위치: dev_tools/tests/run_regression.js (출시용 APK 미포함 영역)
 *
 * 실행 방법:
 *   node dev_tools/tests/run_regression.js
 *
 * 특징:
 * - 외부 npm 의존성 0개 (Node.js 내장 fs, path, vm, assert, child_process만 사용)
 * - index.html의 <script type="module"> 엔트리포인트에서 전체 ES Module 의존성 그래프를 동적 추적·검증합니다.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const { execFileSync } = require("child_process");

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const P = rel => path.join(PROJECT_ROOT, rel);
const read = rel => fs.readFileSync(P(rel), "utf8");

let passed = 0;
let failed = 0;
const failures = [];

function runSuite(name, fn) {
  const t0 = Date.now();
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name} (${Date.now() - t0}ms)`);
  } catch (err) {
    failed++;
    failures.push({ name, err });
    console.error(`  [FAIL] ${name}\n         -> ${err && err.message ? err.message : err}`);
  }
}

console.log("==============================================================");
console.log("  파츠노트 (PartsNote) 정식 회귀 테스트 스위트 실행");
console.log("==============================================================");

const indexHtml = read("app/src/main/assets/index.html");
const htmlModuleTags = [...indexHtml.matchAll(/<script\b[^>]*\btype="module"[^>]*\bsrc="([^"]+)"[^>]*>/gi)].map(m => m[1]);
const htmlAllScriptTags = [...indexHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/gi)].map(m => m[1]);
const htmlStyles = [...indexHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi)].map(m => m[1]);

// ES Module 의존성 그래프 정적 탐색기
function buildStaticEsmGraph(entryRel) {
  const visited = new Set();
  const order = [];
  const exportsMap = new Map();
  const importsMap = new Map();

  function parseModule(relPath) {
    if (visited.has(relPath)) return;
    visited.add(relPath);
    const code = read("app/src/main/assets/" + relPath);
    const ex = new Set();
    for (const m of code.matchAll(/^[ \t]*export\s+(?:async\s+)?(?:function|const|let)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm)) {
      ex.add(m[1]);
    }
    exportsMap.set(relPath, ex);

    const imps = [];
    for (const m of code.matchAll(/^[ \t]*import\s+\{([^}]+)\}\s+from\s+"\.\/([^"]+)";/gm)) {
      const syms = m[1].split(",").map(s => s.trim()).filter(Boolean);
      const depRel = "js/" + m[2];
      imps.push({ depRel, syms });
      parseModule(depRel);
    }
    importsMap.set(relPath, imps);
    order.push(relPath);
  }

  parseModule(entryRel);
  return { visited, order, exportsMap, importsMap };
}

const esmGraph = buildStaticEsmGraph(htmlModuleTags[0] || "js/app_init.js");
const moduleRelPaths = [...esmGraph.visited];

// ---------------------------------------------------------------------------
// 1. 정적 무결성 · ES Modules 링커 · 문법 · SemVer · 보안 정책 검증
// ---------------------------------------------------------------------------
runSuite("1. 웹 에셋(ES Modules 그래프 · CSS 레이어) 정적 링커 및 node --check 검증", () => {
  assert.strictEqual(htmlModuleTags.length, 1, `단일 <script type="module"> 엔트리포인트 위반: ${htmlModuleTags}`);
  assert.deepStrictEqual(htmlAllScriptTags, htmlModuleTags, "비-모듈 일반 <script> 태그가 혼재되어 있습니다.");
  assert.strictEqual(htmlModuleTags[0], "js/app_init.js", "엔트리포인트는 js/app_init.js여야 합니다.");
  assert(htmlStyles.length > 0, "index.html에 연결된 CSS 파일이 없습니다.");

  const htmlLineCount = indexHtml.split(/\r?\n/).length;
  assert(htmlLineCount <= 1250, `index.html 경량화 기준 초과 (${htmlLineCount}줄)`);

  const ALLOWED_FONT_CDN = "https://cdn.jsdelivr.net/gh/orioncactus/pretendard";
  const localCssLinks = [];
  let totalRootBlocks = 0;
  let combinedCss = "";
  htmlStyles.forEach(href => {
    if (/^https?:/i.test(href)) {
      assert(href.startsWith(ALLOWED_FONT_CDN), `허용되지 않은 외부 CSS 호스트: ${href}`);
    } else {
      assert(fs.existsSync(P("app/src/main/assets/" + href)), `누락된 CSS 파일: ${href}`);
      localCssLinks.push(href);
      const cssSrc = read("app/src/main/assets/" + href);
      combinedCss += "\n" + cssSrc;
      const openCnt = (cssSrc.match(/\{/g) || []).length;
      const closeCnt = (cssSrc.match(/\}/g) || []).length;
      assert.strictEqual(openCnt, closeCnt, `CSS 중괄호 불균형: ${href} ({=${openCnt}, }=${closeCnt})`);
      totalRootBlocks += (cssSrc.match(/(^|\n)\s*:root\s*\{/g) || []).length;
    }
  });

  const diskCss = fs.readdirSync(P("app/src/main/assets/css"))
    .filter(f => f.endsWith(".css"))
    .map(f => "css/" + f)
    .sort();
  assert.deepStrictEqual(diskCss, [...localCssLinks].sort(), "index.html <link> 목록과 assets/css 파일 불일치");
  assert.strictEqual(totalRootBlocks, 1, `단일 :root 토큰 통합 위반 (현재 ${totalRootBlocks}개)`);
  assert(/@media\s*\(\s*min-width:\s*600px\s*\)/.test(combinedCss), "폴더블/태블릿 600px+ 반응형 규칙 누락");
  const insetShorthand = combinedCss.match(/(^|[;{\s])inset\s*:/g) || [];
  assert.strictEqual(insetShorthand.length, 0, `구형 WebView(Chromium 86 이하) 미지원 inset 단축 속성 ${insetShorthand.length}건: top/right/bottom/left로 풀어 써야 합니다.`);

  // Node 18 호환 ES Module package.json 존재 & assets/js 미연결 고아 모듈 0건 & 전 파일 node --check 검증
  const appPkgRaw = read("app/package.json");
  const appPkg = JSON.parse(appPkgRaw);
  assert.strictEqual(appPkg.type, "module", 'app/package.json에 "type": "module" 설정 누락');

  const diskJs = fs.readdirSync(P("app/src/main/assets/js"))
    .filter(f => f.endsWith(".js"))
    .map(f => "js/" + f)
    .sort();
  assert.deepStrictEqual(diskJs, [...moduleRelPaths].sort(), `ES Module 도달 가능 그래프와 assets/js 디스크 불일치`);

  const nodeMajor = Number(process.versions.node.split(".")[0]);
  diskJs.forEach(rel => {
    const full = P("app/src/main/assets/" + rel);
    const checkArgs = nodeMajor >= 22 ? ["--no-experimental-detect-module", "--check", full] : ["--check", full];
    execFileSync(process.execPath, checkArgs, { stdio: "pipe" });
  });

  for (const [mod, imps] of esmGraph.importsMap.entries()) {
    for (const { depRel, syms } of imps) {
      assert.notStrictEqual(depRel, "js/app_init.js", `엔트리포인트 역참조 금지 위반: ${mod} -> js/app_init.js`);
      const depExports = esmGraph.exportsMap.get(depRel);
      assert(depExports, `${mod} -> 존재하지 않는 모듈 참조: ${depRel}`);
      for (const s of syms) {
        assert(depExports.has(s), `ES Module 정적 링크 불일치: ${mod}가 ${depRel}에서 미수출 심볼 '${s}'를 import함`);
      }
    }
  }
});

runSuite("2. SemVer 버전 자동 동기화 검증 (build.gradle.kts ↔ core_store.js ↔ index.html ↔ AGENTS.md)", () => {
  const gradle = read("app/build.gradle.kts");
  const codeMatch = gradle.match(/versionCode\s*=\s*(\d+)/);
  const nameMatch = gradle.match(/versionName\s*=\s*"([^"]+)"/);
  assert(codeMatch && nameMatch, "app/build.gradle.kts에서 versionCode/versionName을 찾을 수 없습니다.");

  const verCode = codeMatch[1];
  const verName = nameMatch[1];
  const fullLabel = `${verName} (Build ${verCode})`;

  const core = read("app/src/main/assets/js/core_store.js");
  assert(core.includes(`APP_VERSION_SHORT = "${verName}"`), `core_store.js APP_VERSION_SHORT 불일치 (기대: ${verName})`);
  assert(core.includes(`APP_VERSION_FULL = "${fullLabel}"`), `core_store.js APP_VERSION_FULL 불일치 (기대: ${fullLabel})`);
  assert(core.includes(`APP_VERSION_STRING = "${verName}"`), `core_store.js APP_VERSION_STRING 불일치 (기대: ${verName})`);

  assert(indexHtml.includes(`<title>파츠노트 v${verName}</title>`), `index.html <title> 버전 불일치 (기대: v${verName})`);
  assert(indexHtml.includes(`v${verName} · 최신 정식판`), `index.html #fpScreenNotice 최신 카드 버전 불일치 (기대: v${verName})`);
  assert(indexHtml.includes(`v${fullLabel}`), `index.html 설정 버전 배지 불일치 (기대: v${fullLabel})`);

  const agents = read("AGENTS.md");
  assert(agents.includes(`v${verName}`) && agents.includes(verCode), `AGENTS.md 버전 표기 미동기화 (${verName} / ${verCode})`);
});

runSuite("3. 안드로이드 매니페스트 · CSP('unsafe-inline' 제거) · WebView 보안 불변 규칙 검증", () => {
  const cspMetaMatch = indexHtml.match(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i);
  assert(cspMetaMatch, "index.html CSP 메타 태그 누락");
  const cspContent = cspMetaMatch[1];
  assert(cspContent.includes("object-src 'none'"), "CSP object-src 'none' 누락");
  assert(!/script-src[^;]*'unsafe-inline'/i.test(cspContent), "CSP script-src에 'unsafe-inline'이 남아 있습니다.");
  assert(!/script-src[^;]*'unsafe-eval'/i.test(cspContent), "CSP script-src에 'unsafe-eval'이 포함되어 있습니다.");
  assert(cspContent.includes("script-src 'self' https://appassets.androidplatform.net;"), "CSP script-src 엄격 정책 불일치");

  const manifest = read("app/src/main/AndroidManifest.xml");
  assert(manifest.includes('android:allowBackup="false"'), "allowBackup=false 누락");
  assert(manifest.includes('android:dataExtractionRules="@xml/data_extraction_rules"'), "Android 12+ dataExtractionRules 누락");
  assert(manifest.includes('android:usesCleartextTraffic="false"'), "usesCleartextTraffic=false 누락");
  assert(manifest.includes('android:resizeableActivity="true"'), "폴더블 대응 resizeableActivity=true 누락");
  assert(manifest.includes("screenLayout") && manifest.includes("smallestScreenSize"), "폴더블 configChanges(screenLayout|smallestScreenSize) 누락");

  const dataExtXml = read("app/src/main/res/xml/data_extraction_rules.xml");
  assert(dataExtXml.includes("<cloud-backup>") && dataExtXml.includes("<device-transfer>"), "data_extraction_rules.xml 규칙 섹션 누락");
  assert(dataExtXml.includes('<exclude domain="sharedpref" path="." />'), "data_extraction_rules.xml sharedpref 제외 누락");

  const webCfg = read("app/src/main/java/com/cosmo/partsnote/WebViewConfigurator.kt");
  assert(webCfg.includes("allowFileAccess = false"), "WebView allowFileAccess=false 누락");
  assert(webCfg.includes("MIXED_CONTENT_NEVER_ALLOW"), "WebView MIXED_CONTENT_NEVER_ALLOW 누락");
  assert(webCfg.includes("appassets.androidplatform.net"), "WebViewAssetLoader 가상 HTTPS 호스트 누락");
  assert(webCfg.includes("override fun onRenderProcessGone"), "WebView 렌더러 종료(onRenderProcessGone) 복구 처리 누락");

  const mainKt = read("app/src/main/java/com/cosmo/partsnote/MainActivity.kt");
  assert(mainKt.includes("WindowInsetsCompat"), "Edge-to-Edge WindowInsetsCompat 누락");
  assert(mainKt.includes("initExecutor.shutdown()"), "알림 초기화 스레드 shutdown() 누락");
  assert(mainKt.includes("NOTIF_PERMISSION_REQ_CODE") && mainKt.includes("onNativeNotificationPermissionResult"), "알림 권한 결과 동기화 누락");
  assert(!mainKt.includes("maxOf(bars.bottom, ime.bottom)"), "MainActivity.kt에 구형 IME 이중 패딩(maxOf)이 남아 있습니다.");
  assert(mainKt.includes("view.setPadding(bars.left, bars.top, bars.right, bars.bottom)") && mainKt.includes("onNativeKeyboardInset"), "MainActivity.kt 단일 IME 인셋 전달 누락");
  assert(manifest.includes('android:icon="@mipmap/ic_launcher"'), "AndroidManifest android:icon 선언 누락");
  assert(manifest.includes('android:roundIcon="@mipmap/ic_launcher_round"'), "AndroidManifest android:roundIcon 선언 누락");
  [
    "app/src/main/res/drawable/ic_launcher_background.xml",
    "app/src/main/res/drawable/ic_launcher_foreground.xml",
    "app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml",
    "app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml"
  ].forEach(rel => assert(fs.existsSync(P(rel)), `런처 Adaptive Icon 리소스 누락: ${rel}`));
  ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"].forEach(dpi => {
    assert(fs.existsSync(P(`app/src/main/res/mipmap-${dpi}/ic_launcher.png`)), `mipmap-${dpi}/ic_launcher.png 누락`);
    assert(fs.existsSync(P(`app/src/main/res/mipmap-${dpi}/ic_launcher_round.png`)), `mipmap-${dpi}/ic_launcher_round.png 누락`);
  });

  const compCss = read("app/src/main/assets/css/components.css");
  const baseCss = read("app/src/main/assets/css/base_layout.css");
  assert(!compCss.includes(".keyboard-active-scroll"), "components.css에 구형 고정 260px .keyboard-active-scroll 규칙이 남아 있습니다.");
  assert(baseCss.includes("html.ime-open .mp-bottom-bar"), "base_layout.css에 키보드 활성 시 하단 탭바 숨김 규칙 누락");

  const nightColors = read("app/src/main/res/values-night/colors.xml");
  const nightThemes = read("app/src/main/res/values-night/themes.xml");
  assert(nightColors.includes("#0B0D12") && nightThemes.includes("#0B0D12"), "values-night 다크모드 스플래시/배경 리소스 누락");

  const bridgeKt = read("app/src/main/java/com/cosmo/partsnote/WebAppBridge.kt");
  assert(!bridgeKt.includes("fun getClipboardText("), "WebAppBridge에 블로킹 @Deprecated getClipboardText가 남아 있습니다.");
  assert(!bridgeKt.includes("CountDownLatch"), "WebAppBridge에 메인 스레드 대기용 CountDownLatch가 남아 있습니다.");
  assert(bridgeKt.includes("fun requestClipboardTextAsync("), "WebAppBridge 비동기 클립보드 메서드 누락");
  assert(bridgeKt.includes("fun triggerTestNotification("), "WebAppBridge 임시 테스트 알림 브리지 메서드 누락");
  const notifKt = read("app/src/main/java/com/cosmo/partsnote/NotificationWorkers.kt");
  assert(notifKt.includes("fun showTestNotification("), "NotificationWorkers showTestNotification 메서드 누락");

  // Kotlin 메인 소스 전체에서 BuildConfig.DEBUG 가드 없는 printStackTrace() 차단 검증
  const ktDir = P("app/src/main/java/com/cosmo/partsnote");
  fs.readdirSync(ktDir).filter(f => f.endsWith(".kt")).forEach(f => {
    const lines = fs.readFileSync(path.join(ktDir, f), "utf8").split(/\r?\n/);
    lines.forEach((line, idx) => {
      if (line.includes("printStackTrace()") && !line.includes("BuildConfig.DEBUG")) {
        throw new Error(`릴리스 무가드 printStackTrace() 발견: ${f}:${idx + 1}`);
      }
    });
  });

  // Android XML 리소스/매니페스트 주석 내부 이중 하이픈(--) 금지 검증
  const scanXmlComments = (dir) => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(ent => {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        scanXmlComments(full);
      } else if (ent.name.endsWith(".xml")) {
        const xmlText = fs.readFileSync(full, "utf8");
        for (const m of xmlText.matchAll(/<!--([\s\S]*?)-->/g)) {
          assert(!m[1].includes("--"), `XML 주석 내부 이중 하이픈(--) 금지 위반: ${full}`);
        }
      }
    });
  };
  scanXmlComments(P("app/src/main"));
});

// ---------------------------------------------------------------------------
// 2. VM 런타임 샌드박스 구성 및 ES Modules 그래프 로드
// ---------------------------------------------------------------------------
const bridgeCalls = { keepScreenOn: [], notifPerm: 0, maintAlert: [], maintAlertDetail: [], clipboard: [], asyncClipReq: 0, darkBars: [] };
const mockElements = {};
function makeEl(id) {
  if (!mockElements[id]) {
    const classes = new Set();
    const attrs = new Map();
    const styleProps = new Map();
    const styleObj = {
      setProperty: (k, v) => styleProps.set(String(k), String(v)),
      getPropertyValue: k => styleProps.get(String(k)) || ""
    };
    mockElements[id] = {
      id,
      value: "",
      checked: false,
      innerHTML: "",
      textContent: "",
      style: styleObj,
      dataset: {},
      options: [],
      clientWidth: 820,
      scrollWidth: 820,
      offsetWidth: 820,
      classList: {
        add: (...c) => c.forEach(x => classes.add(x)),
        remove: (...c) => c.forEach(x => classes.delete(x)),
        toggle: (c, f) => {
          const next = f === undefined ? !classes.has(c) : Boolean(f);
          if (next) classes.add(c); else classes.delete(c);
          return next;
        },
        contains: c => classes.has(c)
      },
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      insertAdjacentHTML: (_p, h) => { mockElements[id].innerHTML += h; },
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: k => (attrs.has(k) ? attrs.get(k) : ""),
      hasAttribute: k => attrs.has(k),
      closest: () => null
    };
  }
  return mockElements[id];
}

const storageMap = new Map();
const sandbox = {
  console,
  Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Map, Set, Error,
  Uint8Array, Uint8ClampedArray, Int32Array, Float32Array,
  TextDecoder, atob, btoa,
  parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
  setTimeout: () => 1,
  clearTimeout: () => {},
  setInterval: () => 1,
  clearInterval: () => {},
  requestAnimationFrame: cb => cb(),
  localStorage: {
    getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: k => storageMap.delete(k),
    clear: () => storageMap.clear()
  },
  navigator: {
    userAgent: "Mozilla/5.0 (Linux; Android 15; SM-F956N Build/AP3A)",
    clipboard: { writeText: async () => {}, readText: async () => "" }
  },
  document: {
    readyState: "loading",
    visibilityState: "visible",
    documentElement: makeEl("__html"),
    body: makeEl("__body"),
    getElementById: id => makeEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    createElement: () => makeEl("__tmp_" + Math.random())
  },
  MutationObserver: function () { return { observe: () => {}, disconnect: () => {} }; },
  AudioContext: undefined,
  webkitAudioContext: undefined,
  window: null
};
sandbox.window = sandbox;
sandbox.innerHeight = 840;
sandbox.addEventListener = () => {};
sandbox.matchMedia = () => ({ matches: false, addEventListener: () => {} });
sandbox.AndroidBridge = {
  setKeepScreenOn: v => bridgeCalls.keepScreenOn.push(Boolean(v)),
  requestNotificationPermission: () => { bridgeCalls.notifPerm++; },
  setMaintAlertEnabled: v => bridgeCalls.maintAlert.push(Boolean(v)),
  copyTextToClipboard: t => { bridgeCalls.clipboard.push(String(t)); return true; },
  requestClipboardTextAsync: () => { bridgeCalls.asyncClipReq++; },
  isSystemDarkMode: () => false,
  setSystemBarsDarkMode: v => bridgeCalls.darkBars.push(Boolean(v)),
  syncMaintAlertSummary: () => {},
  syncMaintAlertDetail: (itemKey, itemName, currentPct, remainPct, metricText, alertCount, enabled) => {
    bridgeCalls.maintAlertDetail.push({ itemKey, itemName, currentPct, remainPct, metricText, alertCount, enabled });
  }
};

vm.createContext(sandbox);

// ES Module 위상 정렬 순서(store.js 우선, app_init.js 최후)대로 선언 변환 후 샌드박스에 링크·실행
function transpileEsmForVm(code) {
  return code
    .replace(/^[ \t]*import\s+\{[^}]+\}\s+from\s+"\.\/[^"]+";\s*$/gm, "")
    .replace(/^([ \t]*)export\s+(async\s+function|function|const|let)\b/gm, "$1$2");
}

const orderedForVm = [
  "js/store.js",
  ...esmGraph.order.filter(p => p !== "js/store.js" && p !== "js/app_init.js"),
  "js/app_init.js"
];
orderedForVm.forEach(rel => {
  vm.runInContext(transpileEsmForVm(read("app/src/main/assets/" + rel)), sandbox, { filename: rel });
});

// ---------------------------------------------------------------------------
// 3. 도메인별 런타임 단위·통합 검증
// ---------------------------------------------------------------------------
runSuite("4. 정식 출시판 클린 스타트(Clean Slate) 초기 데이터 0건 검증", () => {
  assert.strictEqual(vm.runInContext("INITIAL_MY_CARS.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("INITIAL_PARTS.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("INITIAL_PURCHASE_HISTORY.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("store.myCars.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("store.cart.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("store.myMaintSets.length", sandbox), 0);
  assert.strictEqual(vm.runInContext("Object.keys(store.IMPROVED_RELATIONS_DB).length", sandbox), 0);
});

runSuite("5. XSS 이스케이프 · 허용 이미지 스킴 · 도면 SVG 보안 검증", () => {
  const escJs = vm.runInContext(`escapeJsArg("a'b\\"c<d>e&f\\\\g\\u2028h")`, sandbox);
  assert(!/['"<>&\u2028\u2029]/.test(escJs), `escapeJsArg 미치환 특수문자 잔존: ${escJs}`);

  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("javascript:alert(1)")`, sandbox), "");
  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("blob:https://appassets.androidplatform.net/\\" onerror=\\"alert(1)")`, sandbox), "");
  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("blob:https://appassets.androidplatform.net/550e8400-e29b-41d4-a716-446655440000")`, sandbox), "blob:https://appassets.androidplatform.net/550e8400-e29b-41d4-a716-446655440000");
  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("https://evil.example/x.png")`, sandbox), "");
  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("../secret.png")`, sandbox), "");
  assert.strictEqual(vm.runInContext(`sanitizeImageSrc("./img/logo_kia.png")`, sandbox), "./img/logo_kia.png");
  assert(vm.runInContext(`sanitizeImageSrc("data:image/webp;base64,UklGRg==")` , sandbox).startsWith("data:image/webp;base64,"));

  const svg = vm.runInContext(`getPartBlueprintSvg("custom", "<script>", true, "<img src=x onerror=alert(1)>")`, sandbox);
  assert(!svg.includes("<script>") && !svg.includes("<img"), "SVG 내부 원문 태그 유출");
  assert(svg.includes("&lt;script&gt;"), "SVG 텍스트 이스케이프 누락");

  const thumb = vm.runInContext(`renderPartThumbnail({ iconType: "oil", nameKo: '"><svg onload=1>', photoUrl: "javascript:alert(1)" })`, sandbox);
  assert(!thumb.includes("javascript:") && !thumb.includes("<svg onload=1>"), "썸네일 속성 XSS 차단 실패");
});

runSuite("6. 17자리 차대번호(VIN) 해독기 · 차종 프리셋 추론 검증", () => {
  vm.runInContext(`decodeVinLive("KMHE341C0FA123456")`, sandbox);
  assert.strictEqual(makeEl("segWmi").textContent, "KMH");
  assert.strictEqual(makeEl("segWmiDesc").textContent, "현대 승용");
  assert(makeEl("segVdsDesc").textContent.includes("LF쏘나타"), "LF쏘나타 VDS 해독 실패");
  assert.strictEqual(makeEl("segYearDesc").textContent, "2015년형");
  assert.strictEqual(makeEl("segPlantDesc").textContent, "아산공장");

  // ISO 3779 / 3780 공식 표준: KM8 SUV, 미등록 VDS·공장 임의 추정 금지, 금지문자(I/O/Q) 경고 검증
  vm.runInContext(`decodeVinLive("KM8L341E0RU123456")`, sandbox);
  assert.strictEqual(makeEl("segWmiDesc").textContent, "현대 SUV/RV");
  assert.strictEqual(makeEl("segVdsDesc").textContent, "세부 사양 · WPC 확인");
  assert.strictEqual(makeEl("segYearDesc").textContent, "2024년형");
  assert.strictEqual(makeEl("segPlantDesc").textContent, "울산공장");

  vm.runInContext(`decodeVinLive("KMHL341E0OZ123456")`, sandbox);
  assert.strictEqual(makeEl("segWmi").textContent, "미입력");
  assert.strictEqual(makeEl("segYearDesc").textContent, "");
  assert.strictEqual(makeEl("segPlantDesc").textContent, "");
  assert(makeEl("vinSummaryLineText").textContent.includes("I·O·Q"), "VIN 금지문자 경고 누락");
  makeEl("vinInput").value = "KMHL341E0OZ123456";
  vm.runInContext(`handleVinSearch()`, sandbox);
  assert(makeEl("homeVinInlineMsg").textContent.includes("I·O·Q"), "VIN 인라인 금지문자 경고 누락");

  vm.runInContext(`decodeVinLive("KM8L341E0RZ123456")`, sandbox);
  assert.strictEqual(makeEl("segYearDesc").textContent, "2024년형");
  assert(makeEl("segPlantDesc").textContent.includes("미확인 공장"), "미확인 공장 코드 임의 추정 차단 실패");

  assert.strictEqual(vm.runInContext(`inferPresetKeyFromVin("KMHE341C0FA123456", "LF 쏘나타")`, sandbox), "LF_SONATA");
  assert.strictEqual(vm.runInContext(`inferPresetKeyFromVin("KNAMC81ABLS000001", "카니발")`, sandbox), "YP_CARNIVAL");

  // 차종·연식 세대 정밀 매핑 및 연료 자동 추정 검증 (다중 세대 표기 오매핑 차단)
  const wizCatalogCheck = vm.runInContext(`
    (() => {
      const av26 = resolvePresetKeyByModelAndYear("AVANTE_CN7", "아반떼 (HD/MD/AD/CN7)", 2026, "아반떼");
      const av18 = resolvePresetKeyByModelAndYear("AVANTE_CN7", "아반떼 (HD/MD/AD/CN7)", 2018, "아반떼");
      const gr25 = resolvePresetKeyByModelAndYear("GRANDEUR_GN7", "그랜저 (TG/HG/IG/GN7)", 2025, "그랜저");
      const sf25 = resolvePresetKeyByModelAndYear("HYUNDAI_SUV", "싼타페 (CM/DM/TM/MX5)", 2025, "싼타페");
      const tu15 = resolvePresetKeyByModelAndYear("TUCSON_TL_NX4", "투싼 (JM/ix/TL/NX4)", 2015, "투싼");
      const k322 = resolvePresetKeyByModelAndYear("K3_BD", "K3 (YD/BD)", 2022, "K3");
      const ev4  = resolvePresetKeyByModelAndYear("EV4", "EV4", 2025, "EV4");

      const pickAndGetFuel = (brand, kw, yr) => {
        const list = BRAND_MODELS_DB[brand] || [];
        const idx = list.findIndex(m => m.name.includes(kw));
        if (idx < 0) return "NOT_FOUND";
        quickPickWizardModel(brand, idx);
        selectWizardYear(yr);
        return addCarWizardState.fuelType;
      };

      const casperFuel = pickAndGetFuel("현대", "캐스퍼", 2025);
      const casperEvFuel = pickAndGetFuel("현대", "캐스퍼 일렉트릭", 2025);
      const porter25Fuel = pickAndGetFuel("현대", "포터 2", 2025);
      const porter22Fuel = pickAndGetFuel("현대", "포터 2", 2022);
      resetAddCarWizard();
      return { av26, av18, gr25, sf25, tu15, k322, ev4, casperFuel, casperEvFuel, porter25Fuel, porter22Fuel };
    })()
  `, sandbox);
  assert.strictEqual(wizCatalogCheck.av26.key, "AVANTE_CN7");
  assert.strictEqual(wizCatalogCheck.av26.gen, "CN7");
  assert.strictEqual(wizCatalogCheck.av18.key, "AVANTE");
  assert.strictEqual(wizCatalogCheck.av18.gen, "AD");
  assert.strictEqual(wizCatalogCheck.gr25.gen, "GN7");
  assert.strictEqual(wizCatalogCheck.sf25.gen, "MX5");
  assert.strictEqual(wizCatalogCheck.tu15.gen, "TL");
  assert.strictEqual(wizCatalogCheck.k322.key, "K3_BD");
  assert.strictEqual(wizCatalogCheck.k322.gen, "BD");
  assert.strictEqual(wizCatalogCheck.ev4.key, "EV4");
  assert.strictEqual(wizCatalogCheck.casperFuel, "가솔린");
  assert.strictEqual(wizCatalogCheck.casperEvFuel, "전기차");
  assert.strictEqual(wizCatalogCheck.porter25Fuel, "가솔린");
  assert.strictEqual(wizCatalogCheck.porter22Fuel, "디젤");
});

runSuite("7. 정비 소모율 계산(주행거리/기간 선도래) · 완료 기록 · 단일 차량 삭제 확인", () => {
  vm.runInContext(`
    store.myCars = [{
      id: "car-t1",
      presetKey: "LF_SONATA",
      name: "LF 쏘나타",
      vin: "KMHE341CFAA123456",
      fuelType: "가솔린",
      currentKm: 58500,
      maintRecords: {
        ENGINE_OIL: {
          recorded: true,
          lastKm: 50000,
          lastDate: getLocalTodayIso(),
          intervalKm: 10000,
          intervalMonths: 12,
          logs: [{ id: "lg-1", date: getLocalTodayIso(), km: 50000, place: "자가", cost: 45000, memo: "" }]
        }
      },
      nonPeriodicLogs: {}
    }];
    store.activeCarId = "car-t1";
  `, sandbox);

  const ratio = vm.runInContext(`
    (() => {
      const def = MAINT_CATALOG_ITEMS.find(d => d.key === "ENGINE_OIL");
      return computeMaintItemEval(store.myCars[0], def).effectiveRatio;
    })()
  `, sandbox);
  assert(Math.abs(ratio - 0.85) < 0.02, `엔진오일 소모율 계산 오류: ${ratio}`);

  vm.runInContext(`quickMarkMaintDoneToday("ENGINE_OIL")`, sandbox);
  const afterRatio = vm.runInContext(`
    (() => {
      const def = MAINT_CATALOG_ITEMS.find(d => d.key === "ENGINE_OIL");
      return computeMaintItemEval(store.myCars[0], def).effectiveRatio;
    })()
  `, sandbox);
  assert.strictEqual(afterRatio, 0, "오늘 교체 완료 후 소모율 0% 초기화 실패");

  // 월말 setMonth() 오버플로 방지(2026-08-31 + 6개월 -> 27년 2월), 목록/상세 tone 일치, FUEL/ETC 부품 오합산 차단
  const maintFixCheck = vm.runInContext(`
    (() => {
      const defAc = MAINT_CATALOG_ITEMS.find(d => d.key === "CABIN_FILTER");
      const testCar = {
        id: "car-mfix",
        presetKey: "AVANTE_CN7",
        name: "아반떼 CN7",
        vin: "KMHLN41DBPU999999",
        fuelType: "가솔린",
        currentKm: 19500,
        maintRecords: {
          CABIN_FILTER: {
            recorded: true,
            lastKm: 10000,
            lastDate: "2026-08-31",
            intervalKm: 10000,
            intervalMonths: 6,
            logs: [{ id: "lg-m1", date: "2026-08-31", km: 10000, place: "자가", cost: 15000, memo: "" }]
          }
        },
        nonPeriodicLogs: {}
      };
      const prevCars = store.myCars;
      const prevActive = store.activeCarId;
      const prevPh = store.purchaseHistory;

      const evAc = computeMaintItemEval(testCar, defAc);
      store.myCars = [testCar];
      store.activeCarId = testCar.id;
      store.purchaseHistory = [
        { id: "ph-fuel", carId: testCar.id, date: getLocalTodayIso(), ledgerType: "FUEL", totalPrice: 70000 },
        { id: "ph-etc", carId: testCar.id, date: getLocalTodayIso(), ledgerType: "ETC", totalPrice: 120000 },
        { id: "ph-parts", carId: testCar.id, date: getLocalTodayIso(), ledgerType: "PARTS", totalPrice: 25000 }
      ];
      const exp = computeCarExpenseBreakdown(testCar, "ALL");

      // 삭제 시 active 차량이 남아도 localStorage 즉시 영속화 검증
      store.myCars = [testCar, { id: "car-mfix-2", name: "K5", vin: "", presetKey: "KIA_SEDAN", fuelType: "가솔린", currentKm: 1000 }];
      store.activeCarId = testCar.id;
      deleteMyCar(testCar.id);
      const savedCarsAfterDel = JSON.parse(localStorage.getItem("mp_prod_v2_myCars") || "[]");

      store.myCars = prevCars;
      store.activeCarId = prevActive;
      store.purchaseHistory = prevPh;
      return {
        nextDateLabel: evAc.nextDateLabel,
        evalTone: evAc.tone,
        datePct: evAc.datePct,
        kmPct: evAc.kmPct,
        expMaint: exp.maint,
        expParts: exp.parts,
        expTotal: exp.total,
        savedCountAfterDel: savedCarsAfterDel.length
      };
    })()
  `, sandbox);
  assert.strictEqual(maintFixCheck.nextDateLabel, "27년 2월", `월말 setMonth 오버플로 방지 실패: ${maintFixCheck.nextDateLabel}`);
  assert.strictEqual(maintFixCheck.evalTone, "urgent", "소모율 95% 구간 urgent 판정 불일치");
  assert.strictEqual(maintFixCheck.kmPct, 95, "kmPct 노출 불일치");
  assert.strictEqual(maintFixCheck.expMaint, 15000, `주기 정비 비용 집계 오류: ${maintFixCheck.expMaint}`);
  assert.strictEqual(maintFixCheck.expParts, 25000, `주유/기타 지출이 부품 구매에 오합산됨: ${maintFixCheck.expParts}`);
  assert.strictEqual(maintFixCheck.expTotal, 40000, "차량 유지비 3종 합산 오류");
  assert.strictEqual(maintFixCheck.savedCountAfterDel, 1, "활성 차량 삭제 시 localStorage 즉시 영속화 실패");

  // 달력 기준 기간 계산: 말일 보정 · 윤년 · 실제 월 길이(30일 근사 금지)
  const calCheck = vm.runInContext(`
    (() => {
      const d = (iso) => isoToDayNumber(iso);
      const def = MAINT_CATALOG_ITEMS.find(x => x.key === "CABIN_FILTER");
      const car = {
        id: "car-cal", name: "달력 테스트", fuelType: "가솔린", currentKm: 1000,
        maintRecords: { CABIN_FILTER: { recorded: true, lastKm: 1000, lastDate: "2026-01-31", intervalKm: 10000, intervalMonths: 1, logs: [] } },
        nonPeriodicLogs: {}
      };
      const ev = computeMaintItemEval(car, def, new Date(2026, 1, 28, 15, 0, 0));
      const evMid = computeMaintItemEval(car, def, new Date(2026, 1, 14, 9, 0, 0));
      return {
        jan31Plus1: addCalendarMonths(d("2026-01-31"), 1) === d("2026-02-28"),
        leapPlus1: addCalendarMonths(d("2028-01-31"), 1) === d("2028-02-29"),
        aug31Plus6: addCalendarMonths(d("2026-08-31"), 6) === d("2027-02-28"),
        invalidIso: isoToDayNumber("2026-02-30"),
        period58: formatPeriodKo(calendarPeriodBetween(d("2026-01-15"), d("2026-03-14"))),
        periodYear: formatPeriodKo(calendarPeriodBetween(d("2025-12-21"), d("2026-12-21"))),
        periodFeb: formatPeriodKo(calendarPeriodBetween(d("2026-01-31"), d("2026-02-28"))),
        oneMonthTotal: ev.totalDays,
        oneMonthRemain: ev.remainDays,
        oneMonthPct: ev.datePct,
        oneMonthElapsed: ev.elapsedLabel,
        oneMonthNext: ev.nextDateLabel,
        midElapsed: evMid.elapsedLabel,
        midRemain: formatRemainPeriodKo(evMid.remainDays, evMid.remainPeriod),
        remainToday: formatRemainPeriodKo(0, { years: 0, months: 0, days: 0 }),
        remainOver: formatRemainPeriodKo(-40, calendarPeriodBetween(d("2026-01-31"), d("2026-03-12")))
      };
    })()
  `, sandbox);
  assert(calCheck.jan31Plus1, "1월 31일 + 1개월이 2월 28일로 보정되지 않음");
  assert(calCheck.leapPlus1, "윤년 1월 31일 + 1개월이 2월 29일로 보정되지 않음");
  assert(calCheck.aug31Plus6, "8월 31일 + 6개월이 2월 28일로 보정되지 않음");
  assert.strictEqual(calCheck.invalidIso, null, "존재하지 않는 날짜(2월 30일)를 걸러내지 못함");
  assert.strictEqual(calCheck.period58, "1개월 27일", `달력 기준 기간 계산 오류(30일 근사 의심): ${calCheck.period58}`);
  assert.strictEqual(calCheck.periodYear, "1년", `1년 기간 계산 오류: ${calCheck.periodYear}`);
  assert.strictEqual(calCheck.periodFeb, "1개월", `말일 기준 1개월 계산 오류: ${calCheck.periodFeb}`);
  assert.strictEqual(calCheck.oneMonthTotal, 28, `1월 31일 교체 · 1개월 주기 일수가 실제 달 길이(28일)와 다름: ${calCheck.oneMonthTotal}`);
  assert.strictEqual(calCheck.oneMonthRemain, 0, `2월 28일 기준 남은 일수 오류: ${calCheck.oneMonthRemain}`);
  assert.strictEqual(calCheck.oneMonthPct, 100, `2월 28일 기준 기간 소모율 오류: ${calCheck.oneMonthPct}`);
  assert.strictEqual(calCheck.oneMonthElapsed, "1개월 경과", `경과 표기 오류: ${calCheck.oneMonthElapsed}`);
  assert.strictEqual(calCheck.oneMonthNext, "26년 2월", `다음 예정 월 오류: ${calCheck.oneMonthNext}`);
  assert.strictEqual(calCheck.midElapsed, "14일 경과", `월 중간 경과 표기 오류: ${calCheck.midElapsed}`);
  assert.strictEqual(calCheck.midRemain, "14일 남음", `월 중간 남은 기간 표기 오류: ${calCheck.midRemain}`);
  assert.strictEqual(calCheck.remainToday, "오늘까지", `교체 당일 표기 오류: ${calCheck.remainToday}`);
  assert.strictEqual(calCheck.remainOver, "1개월 12일 지났어요", `초과 기간 표기 오류: ${calCheck.remainOver}`);

  vm.runInContext(`
    requestDeleteMyCar("car-t1");
    executePendingDeleteAction();
  `, sandbox);
  assert.strictEqual(vm.runInContext("store.myCars.length", sandbox), 0, "단일 차량 삭제 실패");
  assert.strictEqual(vm.runInContext("store.activeCarId", sandbox), "", "차량 전체 삭제 후 activeCarId 초기화 실패");
});

runSuite("8. 개선품 사전 · 대리점 제시 장바구니 · 전체 비우기 확인 모달 검증", () => {
  vm.runInContext(`
    store.cart = [];
    store.IMPROVED_RELATIONS_DB = {};
    registerSupersessionRelation("26300-35504", "26300-35505", "엔진오일 필터 개선품", "밸브 개선");
    addOrUpdateCounterCartItem({ partNo: "26300-35504", name: "오일필터", qty: 2, price: 5200 });
  `, sandbox);
  assert.strictEqual(vm.runInContext("store.cart.length", sandbox), 1);
  assert.strictEqual(vm.runInContext("store.cart[0].qty", sandbox), 2);

  vm.runInContext(`changeCartQty(0, 1); swapCartEntryToImproved(0, "2630035505");`, sandbox);
  assert.strictEqual(vm.runInContext("store.cart[0].qty", sandbox), 3);
  assert.strictEqual(vm.runInContext("store.cart[0].partNo", sandbox), "26300-35505");
  assert.strictEqual(vm.runInContext("store.cart[0].origPartNo", sandbox), "26300-35504");

  // 검수 완료 상태에서 수량 증가 및 개선품 교체 시 barcodeVerified 자동 재검증/초기화 확인
  const cartVerifyCheck = vm.runInContext(`
    (() => {
      store.cart[0].scannedQty = 3;
      store.cart[0].barcodeVerified = true;
      changeCartQty(0, 1);
      const afterIncVerified = store.cart[0].barcodeVerified;
      store.cart[0].scannedQty = 4;
      store.cart[0].barcodeVerified = true;
      swapCartEntryToImproved(0, "2630035506");
      return {
        afterIncVerified,
        afterSwapVerified: store.cart[0].barcodeVerified,
        afterSwapScanned: store.cart[0].scannedQty
      };
    })()
  `, sandbox);
  assert.strictEqual(cartVerifyCheck.afterIncVerified, false, "수량 증가 후 검수완료 상태가 자동 해제되지 않았습니다.");
  assert.strictEqual(cartVerifyCheck.afterSwapVerified, false, "개선품 교체 후 바코드 검수 상태가 초기화되지 않았습니다.");
  assert.strictEqual(cartVerifyCheck.afterSwapScanned, 0, "개선품 교체 후 scannedQty가 초기화되지 않았습니다.");

  vm.runInContext(`clearAllCartItems(); executePendingDeleteAction();`, sandbox);
  assert.strictEqual(vm.runInContext("store.cart.length", sandbox), 0, "장바구니 전체 비우기 실패");
});

runSuite("9. 100% 오프라인 1D 바코드 엔진(Code 128B) 디코딩 & 구형 오수령 감지 검증", () => {
  const decoded = vm.runInContext(`
    (() => {
      const text = "26300-35505";
      const syms = [104];
      for (let i = 0; i < text.length; i++) syms.push(text.charCodeAt(i) - 32);
      syms.push(20);
      const unitPx = 3;
      const quietPx = 30;
      const bars = [];
      syms.forEach(idx => {
        const pat = OFFLINE_CODE128_PATTERNS[idx];
        for (let i = 0; i < pat.length; i++) {
          bars.push({ black: i % 2 === 0, w: Number(pat[i]) * unitPx });
        }
      });
      const totalW = quietPx * 2 + bars.reduce((a, b) => a + b.w, 0);
      const h = 20;
      const data = new Uint8ClampedArray(totalW * h * 4).fill(255);
      for (let y = 0; y < h; y++) {
        let x = quietPx;
        for (const seg of bars) {
          for (let k = 0; k < seg.w; k++, x++) {
            if (seg.black) {
              const p = (y * totalW + x) * 4;
              data[p] = 0; data[p + 1] = 0; data[p + 2] = 0; data[p + 3] = 255;
            }
          }
        }
      }
      return decodeOffline1DBarcodeFromImageData({ width: totalW, height: h, data });
    })()
  `, sandbox);
  assert.strictEqual(decoded, "26300-35505", `오프라인 Code 128B 디코딩 실패: ${decoded}`);

  vm.runInContext(`
    store.cart = [];
    addOrUpdateCounterCartItem({ partNo: "26300-35505", origPartNo: "26300-35504", name: "오일필터", qty: 1, price: 5500 });
    processScannedBarcode("26300-35504");
  `, sandbox);
  assert(makeEl("barcodeMismatchAlertBox").innerHTML.includes("구형 품번 수령 감지"), "구형 품번 오수령 감지 실패");
  assert.strictEqual(vm.runInContext("store.cart[0].barcodeVerified", sandbox), false);

  vm.runInContext(`processScannedBarcode("26300-35505");`, sandbox);
  assert.strictEqual(vm.runInContext("store.cart[0].barcodeVerified", sandbox), true, "정품 바코드 검수 완료 처리 실패");
});

runSuite("10. JSON 백업 병합 복원 무결성 & 중첩 객체 심층 새니타이징 · 다차량 달력 필터", () => {
  vm.runInContext(`
    store.myCars = [];
    store.purchaseHistory = [];
    store.cart = [];
    mergeSnapshotData({
      myCars: [
        {
          id: "car-a",
          name: "아반떼 CN7",
          vin: "KMHLN41DBPU000001",
          currentKm: 42000,
          monthlyKmSnapshots: { "2026-11": 41000, "bad-ym": 999 },
          detailSpecs: { engine: "1.6 <script>x</script>", "bad key!": "drop", arr: [1] },
          maintRecords: {
            ENGINE_OIL: {
              recorded: true,
              lastKm: 99999999,
              lastDate: "2026-10-10",
              logs: [{ date: "2026-10-10", km: 40000, place: "<b>정비소</b>", cost: 65000, memo: "정상" }, { date: "invalid" }]
            },
            "evil<k>": { recorded: true }
          },
          nonPeriodicLogs: {
            NP_CARWASH: [{ date: "2026-11-05", km: 41200, place: "셀프세차", cost: -100, washType: "셀프세차" }],
            NOT_ARRAY: { a: 1 }
          }
        },
        {
          id: "car-b",
          name: "쏘렌토 MQ4",
          vin: "KNAG881DBMA000002",
          currentKm: 70000
        }
      ],
      purchaseHistory: [
        { id: "ph-a", carId: "car-a", date: "2026-11-12", totalSum: 50000, ledgerType: "FUEL", place: "주유소A", km: 41500, memo: "가득", items: [{ name: "주유", partNo: "-", qty: 1, price: 50000 }] },
        { id: "ph-b", carId: "car-b", date: "2026-11-14", totalSum: 80000, ledgerType: "MAINT", place: "정비소B", km: 69800, memo: "점검", items: [{ name: "점검", partNo: "-", qty: 1, price: 80000 }] }
      ],
      cart: [{ partNo: "97133-L1000", customName: "에어컨필터", qty: 2, manualPrice: 12000 }]
    });
    store.activeCarId = "car-a";
  `, sandbox);

  const checkRes = vm.runInContext(`({
    carCount: store.myCars.length,
    snapKeys: Object.keys(store.myCars[0].monthlyKmSnapshots),
    eng: store.myCars[0].detailSpecs.engine,
    badSpec: store.myCars[0].detailSpecs["bad key!"],
    badMaint: store.myCars[0].maintRecords["evil<k>"],
    clampedKm: store.myCars[0].maintRecords.ENGINE_OIL.lastKm,
    logLen: store.myCars[0].maintRecords.ENGINE_OIL.logs.length,
    logPlace: store.myCars[0].maintRecords.ENGINE_OIL.logs[0].place,
    washCost: store.myCars[0].nonPeriodicLogs.NP_CARWASH[0].cost,
    notArr: store.myCars[0].nonPeriodicLogs.NOT_ARRAY,
    cartLen: store.cart.length,
    allEntries: getUnifiedCarLedgerEntries("ALL").length,
    activeEntries: getUnifiedCarLedgerEntries("ACTIVE").length
  })`, sandbox);

  assert.strictEqual(checkRes.carCount, 2);
  assert.deepStrictEqual(checkRes.snapKeys, ["2026-11"]);
  assert.strictEqual(checkRes.eng, "1.6 scriptx/script");
  assert.strictEqual(checkRes.badSpec, undefined);
  assert.strictEqual(checkRes.badMaint, undefined);
  assert.strictEqual(checkRes.clampedKm, 2000000);
  assert.strictEqual(checkRes.logLen, 1);
  assert.strictEqual(checkRes.logPlace, "b정비소/b");
  assert.strictEqual(checkRes.washCost, 0);
  assert.strictEqual(checkRes.notArr, undefined);
  assert.strictEqual(checkRes.cartLen, 1);
  assert(checkRes.allEntries > checkRes.activeEntries, "다차량 차계부 범위 필터(ALL vs ACTIVE) 구분 실패");

  // 타임라인 -> 해당 일자 달력 점프 & 차계부 상세보기·수정 모달 검증
  const editRes = vm.runInContext(`(() => {
    openHistoryCalendarForDate("2026-10-10");
    const jumpedYm = store.historyYear + "-" + String(store.historyMonth).padStart(2, "0") + ":" + store.selectedHistoryDate;

    openLedgerEntryDetailModal("MAINT_PERIODIC", "car-a", "ENGINE_OIL", 0, "", "");
    const beforePlace = document.getElementById("ledgerDetailPlaceInput").value;
    document.getElementById("ledgerDetailDateInput").value = "2026-10-15";
    document.getElementById("ledgerDetailCostInput").value = "72000";
    document.getElementById("ledgerDetailPlaceInput").value = "공임나라 테스트";
    document.getElementById("ledgerDetailKmInput").value = "42500";
    document.getElementById("ledgerDetailMemoInput").value = "오일필터 동시 교체";
    saveLedgerEntryDetailModal();
    const odoConfirmOpen = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    if (odoConfirmOpen) confirmOdometerUpdateAndSave();

    const editedLog = store.myCars[0].maintRecords.ENGINE_OIL.logs[0];
    const maintSyncDate = store.myCars[0].maintRecords.ENGINE_OIL.lastDate;
    const maintSyncKm = store.myCars[0].maintRecords.ENGINE_OIL.lastKm;
    const carCurrentKm = store.myCars[0].currentKm;
    const selectedAfterEdit = store.selectedHistoryDate;

    openLedgerEntryDetailModal("PURCHASE_HISTORY", "", "", -1, "", "ph-a");
    document.getElementById("ledgerDetailTitleInput").value = "고급휘발유 주유";
    document.getElementById("ledgerDetailCostInput").value = "68000";
    document.getElementById("ledgerDetailPlaceInput").value = "SK직영";
    document.getElementById("ledgerDetailMemoInput").value = "카드할인";
    saveLedgerEntryDetailModal();
    const editedPh = store.purchaseHistory.find(r => r.id === "ph-a");

    return {
      jumpedYm,
      beforePlace,
      editedLogDate: editedLog.date,
      editedLogCost: editedLog.cost,
      editedLogPlace: editedLog.place,
      editedLogKm: editedLog.km,
      editedLogMemo: editedLog.memo,
      maintSyncDate,
      maintSyncKm,
      carCurrentKm,
      selectedAfterEdit,
      editedPhTitle: editedPh && editedPh.items && editedPh.items[0] ? editedPh.items[0].name : "",
      editedPhCost: editedPh ? editedPh.totalPrice : 0,
      editedPhPlace: editedPh ? editedPh.place : "",
      editedPhMemo: editedPh ? editedPh.memo : ""
    };
  })()`, sandbox);

  assert.strictEqual(editRes.jumpedYm, "2026-10:2026-10-10", "타임라인 날짜 기반 달력 점프 실패");
  assert.strictEqual(editRes.beforePlace, "b정비소/b", "차계부 상세 모달 기존 장소 바인딩 실패");
  assert.strictEqual(editRes.editedLogDate, "2026-10-15", "정비 연동 기록 날짜 수정 실패");
  assert.strictEqual(editRes.editedLogCost, 72000, "정비 연동 기록 금액 수정 실패");
  assert.strictEqual(editRes.editedLogPlace, "공임나라 테스트", "정비 연동 기록 장소 수정 실패");
  assert.strictEqual(editRes.editedLogKm, 42500, "정비 연동 기록 주행거리 수정 실패");
  assert.strictEqual(editRes.editedLogMemo, "오일필터 동시 교체", "정비 연동 기록 메모 수정 실패");
  assert.strictEqual(editRes.maintSyncDate, "2026-10-15", "정비탭 lastDate 재계산 동기화 실패");
  assert.strictEqual(editRes.maintSyncKm, 42500, "정비탭 lastKm 재계산 동기화 실패");
  assert.strictEqual(editRes.carCurrentKm, 42500, "차량 currentKm 갱신 실패");
  assert.strictEqual(editRes.selectedAfterEdit, "2026-10-15", "날짜 수정 후 달력 선택 일자 추종 실패");
  assert.strictEqual(editRes.editedPhTitle, "고급휘발유 주유", "구매/지출 기록 제목 수정 실패");
  assert.strictEqual(editRes.editedPhCost, 68000, "구매/지출 기록 금액 수정 실패");
  assert.strictEqual(editRes.editedPhPlace, "SK직영", "구매/지출 기록 장소 수정 실패");
  assert.strictEqual(editRes.editedPhMemo, "카드할인", "구매/지출 기록 메모 수정 실패");

  // 입력 범위 검증 차단 & 정상 값 수정 시 세차·외장(WASH) 분류 이관 · 상향 주행거리 확인 모달 검증
  const washAndClampRes = vm.runInContext(`(() => {
    const clampedKm = clampKmValue("99999999");
    const clampedCost = clampCostValue("999999999");
    const negKm = clampKmValue("-500");

    // 1) 과다 금액/주행거리 입력 -> 몰래 보정하지 않고 저장 차단 + 인라인 오류 표시
    openLedgerEntryDetailModal("PURCHASE_HISTORY", "", "", -1, "", "ph-a");
    selectLedgerDetailType("WASH");
    document.getElementById("ledgerDetailTitleInput").value = "프리미엄 손세차";
    document.getElementById("ledgerDetailDateInput").value = "2026-11-18";
    document.getElementById("ledgerDetailCostInput").value = "999999999";
    document.getElementById("ledgerDetailPlaceInput").value = "워시존 판교";
    document.getElementById("ledgerDetailKmInput").value = "99999999";
    document.getElementById("ledgerDetailMemoInput").value = "하부세차 포함";
    saveLedgerEntryDetailModal();

    const blockedCostErr = document.getElementById("ledgerDetailCostInputError").textContent;
    const blockedKmErr = document.getElementById("ledgerDetailKmInputError").textContent;
    const blockedStillInPh = store.purchaseHistory.some(r => r.id === "ph-a");

    // 2) 허용 범위 내 정상 값 입력 -> 상향 주행거리 확인 모달 거쳐 NP_CARWASH 이관
    document.getElementById("ledgerDetailCostInput").value = "55000";
    document.getElementById("ledgerDetailKmInput").value = "45000";
    saveLedgerEntryDetailModal();
    const odoConfirmOpenedForWash = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    if (odoConfirmOpenedForWash) confirmOdometerUpdateAndSave();

    const carA = store.myCars.find(c => c.id === "car-a");
    const washLogs = carA && carA.nonPeriodicLogs ? (carA.nonPeriodicLogs.NP_CARWASH || []) : [];
    const migratedWash = washLogs.find(w => w.date === "2026-11-18");
    const stillInPh = store.purchaseHistory.some(r => r.id === "ph-a");

    return {
      clampedKm,
      clampedCost,
      negKm,
      blockedCostErr,
      blockedKmErr,
      blockedStillInPh,
      odoConfirmOpenedForWash,
      carACurrentKm: carA ? carA.currentKm : 0,
      migratedWashCost: migratedWash ? migratedWash.cost : -1,
      migratedWashKm: migratedWash ? migratedWash.km : -1,
      migratedWashType: migratedWash ? migratedWash.washType : "",
      migratedWashPlace: migratedWash ? migratedWash.place : "",
      stillInPh
    };
  })()`, sandbox);

  assert.strictEqual(washAndClampRes.clampedKm, 2000000, "clampKmValue 상한 클램핑 실패");
  assert.strictEqual(washAndClampRes.clampedCost, 100000000, "clampCostValue 상한 클램핑 실패");
  assert.strictEqual(washAndClampRes.negKm, 0, "clampKmValue 음수 보정 실패");
  assert(washAndClampRes.blockedCostErr.includes("100,000,000"), "과다 금액 입력 저장 차단·안내 실패");
  assert(washAndClampRes.blockedKmErr.includes("2,000,000"), "과다 주행거리 입력 저장 차단·안내 실패");
  assert.strictEqual(washAndClampRes.blockedStillInPh, true, "오류 입력 시 기존 기록이 보존되지 않음");
  assert.strictEqual(washAndClampRes.odoConfirmOpenedForWash, true, "상향 주행거리 확인 모달 미표시");
  assert.strictEqual(washAndClampRes.carACurrentKm, 45000, "수정 모달 상향 주행거리 확인 후 갱신 실패");
  assert.strictEqual(washAndClampRes.migratedWashCost, 55000, "수정 모달 지출 금액 저장 실패");
  assert.strictEqual(washAndClampRes.migratedWashKm, 45000, "세차 이관 로그 주행거리 누락");
  assert.strictEqual(washAndClampRes.migratedWashType, "손세차", "세차 방식 자동 추론 실패");
  assert.strictEqual(washAndClampRes.migratedWashPlace, "워시존 판교", "세차 이관 장소 누락");
  assert.strictEqual(washAndClampRes.stillInPh, false, "세차 이관 후 기존 purchaseHistory 중복 잔존");

  // 프로토타입 변조(__proto__) 차단 · xlarge/carId 복원 · null 아이템 방어 · 단품 다수량 단가 보존 · #fullPageTitle 미덮어쓰기
  const refactorIntegrityCheck = vm.runInContext(`(() => {
    const validFeb = isValidIsoDate("2026-02-30");
    const validMon = isValidIsoDate("2025-99-01");
    const okDate = isValidIsoDate("2026-02-28");

    const protoSnap = JSON.parse('{"appSettings":{"fontScale":"xlarge"},"myCars":[{"id":"car-sec","name":"캐스퍼","maintRecords":{"__proto__":{"recorded":true}},"nonPeriodicLogs":{"constructor":[]}}],"myMaintSets":[{"id":"set-n1","title":"테스트세트","items":[null,{"partNo":"26300-35505","name":"필터","qty":2,"price":5000}]}],"purchaseHistory":[{"id":"ph-multi","carId":"car-sec","date":"2026-11-20","ledgerType":"PARTS","totalPrice":40000,"place":"대리점X","items":[{"partNo":"26300-35505","name":"필터","qty":4,"price":10000}]}]}');
    mergeSnapshotData(protoSnap);

    const carSec = store.myCars.find(c => c.id === "car-sec");
    const protoPolluted = carSec && carSec.maintRecords ? Object.prototype.hasOwnProperty.call(carSec.maintRecords, "__proto__") : true;
    const setN1 = store.myMaintSets.find(s => s.id === "set-n1");
    const phMulti = store.purchaseHistory.find(p => p.id === "ph-multi");

    // #fullPageTitle 덮어쓰기 방지 & 단품 qty=4 총액 48,000원 -> 단가 12,000원 보존 검증
    store.activeMaintDetailKey = "ENGINE_OIL";
    store.currentFullPageKey = "history";
    document.getElementById("fullPageTitle").textContent = "차계부 · 구매/정비 달력";
    openLedgerEntryDetailModal("PURCHASE_HISTORY", "", "", -1, "", "ph-multi");
    document.getElementById("ledgerDetailCostInput").value = "48000";
    document.getElementById("ledgerDetailMemoInput").value = "메모 수정";
    saveLedgerEntryDetailModal();

    const titleAfterHistoryEdit = document.getElementById("fullPageTitle").textContent;
    const editedUnitPrice = phMulti && phMulti.items && phMulti.items[0] ? phMulti.items[0].price : 0;
    const editedQty = phMulti && phMulti.items && phMulti.items[0] ? phMulti.items[0].qty : 0;

    return {
      validFeb,
      validMon,
      okDate,
      fontScale: store.appSettings.fontScale,
      protoPolluted,
      setItemCount: setN1 ? setN1.items.length : -1,
      restoredCarId: phMulti ? phMulti.carId : "",
      titleAfterHistoryEdit,
      editedUnitPrice,
      editedQty
    };
  })()`, sandbox);

  assert.strictEqual(refactorIntegrityCheck.validFeb, false, "2월 30일 오판정 차단 실패");
  assert.strictEqual(refactorIntegrityCheck.validMon, false, "99월 오판정 차단 실패");
  assert.strictEqual(refactorIntegrityCheck.okDate, true, "정상 날짜 검증 실패");
  assert.strictEqual(refactorIntegrityCheck.fontScale, "xlarge", "백업 복원 fontScale=xlarge 누락");
  assert.strictEqual(refactorIntegrityCheck.protoPolluted, false, "백업 JSON __proto__ 키 차단 실패");
  assert.strictEqual(refactorIntegrityCheck.setItemCount, 1, "백업 set.items 내 null 요소 방어 실패");
  assert.strictEqual(refactorIntegrityCheck.restoredCarId, "car-sec", "백업 purchaseHistory.carId 보존 실패");
  assert.strictEqual(refactorIntegrityCheck.titleAfterHistoryEdit, "차계부 · 구매/정비 달력", "차계부 수정 시 #fullPageTitle 덮어쓰기 회귀");
  assert.strictEqual(refactorIntegrityCheck.editedUnitPrice, 12000, "단품 qty>1 수정 시 단가 비례 보존 실패");
  assert.strictEqual(refactorIntegrityCheck.editedQty, 4, "단품 수량 보존 실패");
});

runSuite("11. 네이티브 브리지 · 전역 이벤트 위임(인라인 on* 0건) · 중앙 SVG 스프라이트 검증", () => {
  bridgeCalls.notifPerm = 0;
  vm.runInContext(`store.appSettings.maintAlertNotify = false; toggleSetting("maintAlertNotify");`, sandbox);
  assert.strictEqual(bridgeCalls.notifPerm, 1, "설정에서 알림 ON 시 requestNotificationPermission 호출 누락");

  bridgeCalls.keepScreenOn.length = 0;
  vm.runInContext(`
    store.appSettings.keepScreenOn = true;
    switchTab("counter");
    switchTab("home");
    openPhoneBriefModal();
    closePhoneBriefModal();
  `, sandbox);
  assert.deepStrictEqual(bridgeCalls.keepScreenOn, [true, false, true, false], `화면 켜짐 브리지 상태 전이 오류: ${JSON.stringify(bridgeCalls.keepScreenOn)}`);

  const inlineAttrRe = /(?<![-\w.])on(?:click|dblclick|change|input|keydown|keyup|keypress|focus|blur|load|error|submit|touchstart|touchmove|touchend|mousedown|mouseup)\s*=/gi;
  const htmlNoComments = indexHtml.replace(/<!--[\s\S]*?-->/g, "");
  const htmlInlineHits = htmlNoComments.match(inlineAttrRe) || [];
  assert.strictEqual(htmlInlineHits.length, 0, `index.html에 인라인 이벤트 속성이 남아 있습니다: ${htmlInlineHits.join(", ")}`);

  moduleRelPaths.forEach(src => {
    const jsCode = read("app/src/main/assets/" + src)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    const jsHits = jsCode.match(inlineAttrRe) || [];
    assert.strictEqual(jsHits.length, 0, `${src}에 인라인 이벤트 속성이 남아 있습니다: ${jsHits.join(", ")}`);
  });

  const registeredActions = new Set(vm.runInContext("Object.keys(MPC_DELEGATED_ACTIONS)", sandbox));
  assert(registeredActions.size >= 85, `MPC_DELEGATED_ACTIONS 등록 개수 비정상: ${registeredActions.size}`);

  const usedActions = new Set();
  const collectActions = text => {
    for (const m of text.matchAll(/data-action="([^"$]+)"/g)) {
      usedActions.add(m[1].trim());
    }
  };
  collectActions(htmlNoComments);
  moduleRelPaths.forEach(src => collectActions(read("app/src/main/assets/" + src)));
  assert(usedActions.size >= 80, `추출된 data-action 개수 비정상: ${usedActions.size}`);

  const unmappedActions = [...usedActions].filter(act => !registeredActions.has(act));
  assert.deepStrictEqual(unmappedActions, [], `MPC_DELEGATED_ACTIONS에 미정의된 data-action 발견: ${unmappedActions.join(", ")}`);

  const symbolIds = new Set([...htmlNoComments.matchAll(/<symbol\s+id="([^"]+)"/g)].map(m => m[1]));
  assert(symbolIds.size >= 25, `index.html SVG 스프라이트 심볼 개수 부족: ${symbolIds.size}`);
  const missingSymbols = [];
  for (const m of htmlNoComments.matchAll(/<use\s+href="#([^"]+)"/g)) {
    if (!symbolIds.has(m[1])) missingSymbols.push(m[1]);
  }
  assert.deepStrictEqual(missingSymbols, [], `정의되지 않은 SVG <use> 심볼 참조: ${missingSymbols.join(", ")}`);
  assert(vm.runInContext(`svgSpriteIcon("car-glyph", 20)`, sandbox).includes("<svg"), "svgSpriteIcon 렌더링 실패");
  assert(vm.runInContext(`mpcIcon("wrench", 14)`, sandbox).includes('class="mpc-ic"'), "mpcIcon 렌더링 실패");

  // 스프라이트 <symbol> 영점 viewBox, car-glyph 0 0 64 64 일치, 홈 차량 SVG 영역·WPC 내부 메모 제거 확인
  const spriteSymMatches = [...htmlNoComments.matchAll(/<symbol\s+[^>]*id="([^"]+)"[^>]*viewBox="([^"]+)"/g)];
  assert(spriteSymMatches.length >= 25, "스프라이트 심볼 viewBox 검증 대상 부족");
  spriteSymMatches.forEach(([, symId, vb]) => {
    assert(/^0\s+0\s+/.test(vb.trim()), `스프라이트 심볼 #${symId} viewBox 원점이 0 0이 아님: ${vb}`);
  });
  for (const m of htmlNoComments.matchAll(/<svg\b([^>]*)><use\s+href="#ic-car-glyph"\s*\/><\/svg>/g)) {
    assert(/viewBox="0 0 64 64"/.test(m[1]), `ic-car-glyph 외곽 svg viewBox 누락/불일치: ${m[0]}`);
  }
  assert(!htmlNoComments.includes("vehExteriorPhotoBox"), "index.html에 제거 대상 #vehExteriorPhotoBox가 남아 있습니다.");
  assert(!htmlNoComments.includes("상용 출시 전"), "index.html WPC 안내문에 내부 개발 메모가 남아 있습니다.");
  assert(!htmlNoComments.includes("inqScreenshotInput"), "index.html에 제거 대상 #inqScreenshotInput이 남아 있습니다.");

  const delegationCheck = vm.runInContext(`
    (() => {
      switchTab("home");
      const tabBtn = {
        nodeType: 1,
        dataset: { action: "switchTab", tab: "maint" },
        hasAttribute: k => k === "data-action",
        closest: sel => (sel.includes("[data-action]") ? tabBtn : null)
      };
      dispatchDelegatedClick({ target: tabBtn });
      const afterTab = store.currentTabName;

      document.getElementById("factoryResetConfirmModal").classList.add("open");
      const backdropEl = {
        nodeType: 1,
        dataset: { action: "closeFactoryResetModal", selfOnly: "1" },
        hasAttribute: k => k === "data-action",
        closest: () => backdropEl
      };
      const innerChild = { nodeType: 1, dataset: {}, hasAttribute: () => false, closest: () => backdropEl };
      dispatchDelegatedClick({ target: innerChild });
      const stillOpenOnChildClick = document.getElementById("factoryResetConfirmModal").classList.contains("open");
      dispatchDelegatedClick({ target: backdropEl });
      const closedOnSelfClick = !document.getElementById("factoryResetConfirmModal").classList.contains("open");

      switchTab("home");
      const stopEl = {
        nodeType: 1,
        dataset: { stopClick: "1" },
        hasAttribute: k => k === "data-stop-click",
        closest: () => stopEl
      };
      dispatchDelegatedClick({ target: stopEl });
      const tabUnchangedByStop = (store.currentTabName === "home");

      return { afterTab, stillOpenOnChildClick, closedOnSelfClick, tabUnchangedByStop };
    })()
  `, sandbox);
  assert.strictEqual(delegationCheck.afterTab, "maint", "dispatchDelegatedClick switchTab 위임 실패");
  assert.strictEqual(delegationCheck.stillOpenOnChildClick, true, "data-self-only 백드롭 자식 클릭 오작동");
  assert.strictEqual(delegationCheck.closedOnSelfClick, true, "data-self-only 백드롭 본인 클릭 닫기 실패");
  assert.strictEqual(delegationCheck.tabUnchangedByStop, true, "data-stop-click 전파 차단 실패");

  const requiredNativeCallbacks = [
    "flushPersistAllState",
    "handleAndroidHardwareBack",
    "onNativeClipboardText",
    "applyAppThemeMode",
    "onNativeNotificationPermissionResult",
    "onNativeKeyboardInset",
    "onNativeJsonExportResult",
    "onNativeJsonImportBase64"
  ];
  const missingCb = requiredNativeCallbacks.filter(cb => typeof sandbox.window[cb] !== "function");
  assert.deepStrictEqual(missingCb, [], `네이티브 window 콜백 누락: ${missingCb.join(", ")}`);
});

runSuite("12. 중앙 스토어(AppStore) · Dirty-Tab 부분 렌더링 · 모달/정적문서 지연 마운트 · 비동기 클립보드 검증", () => {
  // 1) 공통 모달 셸 및 타이어 규격 옵션 마운트 검증
  assert(makeEl("appModalsRoot").innerHTML.includes('id="barcodeModal"'), "공통 모달 셸(#barcodeModal) 마운트 누락");
  assert(makeEl("appModalsRoot").innerHTML.includes('id="mpcDeleteConfirmModal"'), "공통 모달 셸(#mpcDeleteConfirmModal) 마운트 누락");
  assert(makeEl("homeTireQuickSelect").innerHTML.includes("215/55R17"), "타이어 빠른 선택 옵션 마운트 누락");

  // 2) 비동기 클립보드 단일 호출 검증
  bridgeCalls.asyncClipReq = 0;
  vm.runInContext(`readClipboardForPartRegistration(false);`, sandbox);
  assert.strictEqual(bridgeCalls.asyncClipReq, 1, "requestClipboardTextAsync 비동기 호출 실패");
  const sampleB64 = Buffer.from("모비스 순정품번 26300-35505 확인", "utf8").toString("base64");
  vm.runInContext(`window.onNativeClipboardText("${sampleB64}");`, sandbox);
  assert(makeEl("ocrExtractedCandidatesBox").innerHTML.includes("26300-35505"), "비동기 클립보드 Base64 수신 품번 추출 실패");

  // 3) Dirty-Tab 부분 렌더링 동작 검증 (활성 탭만 즉시 렌더링 + 전환 시 1회 온디맨드 플러시 + 재전환 시 0회)
  const dirtyStats = vm.runInContext(`
    (() => {
      switchTab("home");
      clearAllDirtyTabs();
      const baseActive = store.renderMetrics.activeTabRenders;
      const baseSkip = store.renderMetrics.deferredTabSkips;
      const baseFlush = store.renderMetrics.flushedOnSwitch;

      // home 탭에서 상태 갱신 호출 -> home 1개만 렌더되고 나머지 4개 탭은 dirty 지연되어야 함
      updateAllViews();
      const afterUpdate = {
        activeDelta: store.renderMetrics.activeTabRenders - baseActive,
        skipDelta: store.renderMetrics.deferredTabSkips - baseSkip,
        homeDirty: store.dirtyTabs.home,
        counterDirty: store.dirtyTabs.counter,
        maintDirty: store.dirtyTabs.maint
      };

      // counter 탭으로 이동 -> 더티 상태였던 counter 1회 플러시 후 clean 전환
      switchTab("counter");
      const flushAfterFirstSwitch = store.renderMetrics.flushedOnSwitch - baseFlush;
      const counterDirtyAfterSwitch = store.dirtyTabs.counter;

      // 추가 상태 변경 없이 home <-> counter 재이동 시 불필요한 재렌더링 0회 확인
      switchTab("home");
      switchTab("counter");
      const flushAfterCleanRoundtrip = store.renderMetrics.flushedOnSwitch - baseFlush;

      return { afterUpdate, flushAfterFirstSwitch, counterDirtyAfterSwitch, flushAfterCleanRoundtrip };
    })()
  `, sandbox);

  assert.strictEqual(dirtyStats.afterUpdate.activeDelta, 1, "활성 탭 단일 렌더링 횟수 불일치");
  assert.strictEqual(dirtyStats.afterUpdate.skipDelta, 4, "비활성 4개 탭 Dirty 지연 횟수 불일치");
  assert.strictEqual(dirtyStats.afterUpdate.homeDirty, false, "활성 탭(home)은 즉시 clean이어야 함");
  assert.strictEqual(dirtyStats.afterUpdate.counterDirty, true, "비활성 탭(counter)은 dirty여야 함");
  assert.strictEqual(dirtyStats.flushAfterFirstSwitch, 1, "더티 탭 전환 시 온디맨드 플러시 누락");
  assert.strictEqual(dirtyStats.counterDirtyAfterSwitch, false, "플러시 후 탭 clean 해제 누락");
  assert.strictEqual(dirtyStats.flushAfterCleanRoundtrip, 1, "clean 탭 왕복 전환 시 불필요한 중복 렌더링 발생");

  // 4) 공지사항 아카이브 · 사용법 · 약관 전문 온디맨드 지연 마운트 검증
  vm.runInContext(`
    openFullPageWindow("notice");
    openFullPageWindow("tips");
    openFullPageWindow("legal");
    closeFullPageWindow();
  `, sandbox);
  assert(makeEl("noticeArchiveContainer").innerHTML.includes("v2.6.0"), "공지사항 아카이브 지연 마운트 실패");
  assert(makeEl("fpScreenTips").innerHTML.includes("STEP 1"), "앱 사용법 지연 마운트 실패");
  assert(makeEl("fpScreenLegal").innerHTML.includes("Google Play Data Safety"), "개인정보 처리방침·약관 지연 마운트 실패");

  // 5) 네이티브 시스템바 다크모드 브리지 중복 호출 캐싱 검증
  bridgeCalls.darkBars.length = 0;
  vm.runInContext(`
    store.appSettings.themeMode = "light";
    applyAppThemeMode();
    applyAppThemeMode();
    applyAppThemeMode();
    store.appSettings.themeMode = "dark";
    applyAppThemeMode();
    applyAppThemeMode();
    store.appSettings.themeMode = "light";
    applyAppThemeMode();
  `, sandbox);
  assert.deepStrictEqual(bridgeCalls.darkBars, [true, false], `네이티브 시스템바 캐싱 오류 (중복 호출 발생): ${JSON.stringify(bridgeCalls.darkBars)}`);

  // 6) 카메라 스캐너 미지원/오류 시 가이드 UI 복구 및 스트림 종료(srcObject=null) 검증
  vm.runInContext(`
    let stopped = 0;
    store.cameraStream = { getTracks: () => [{ stop: () => { stopped++; } }] };
    document.getElementById("scannerVideo").srcObject = store.cameraStream;
    stopRealCameraScan();
    if (stopped !== 1) throw new Error("카메라 트랙 stop 미호출");
    startRealCameraScan();
  `, sandbox);
  assert.strictEqual(makeEl("scannerVideo").srcObject, null, "stopRealCameraScan 시 video.srcObject 해제 누락");
  assert.strictEqual(makeEl("scannerOverlayGuide").style.display, "flex", "카메라 실패/중지 시 가이드 UI 복구 실패");

  // 7) 기본 제원값 빈값 초기화 · 키로수/하이브리드 토스트 · 오픈소스 라이선스 고지 검증
  const specChecks = vm.runInContext(`
    (() => {
      const defBlank = Object.values(DEFAULT_CAR_SPECS).every(v => v === "");
      store.myCars = [];
      store.activeCarId = "";
      document.getElementById("newCarNameInput").value = "현대 아반떼 CN7 (2024년형)";
      document.getElementById("newCarVinInput").value = "";
      registerNewVehicle();
      const added = store.myCars[0];
      const addedBlank = Boolean(added) &&
        added.tireSize === "" &&
        added.tirePsi === "" &&
        Object.values(added.detailSpecs || {}).every(v => v === "");

      document.getElementById("homeCurrentKmInput").value = "35000";
      saveHomeKmValue();
      const kmToast = document.getElementById("toastMsg").textContent;

      setActiveCarFuelType("하이브리드");
      const fuelToast = document.getElementById("toastMsg").textContent;

      renderOssLicensesList();
      const ossHtml = document.getElementById("ossLicensesListContainer").innerHTML;
      const hasKotlinStdlib = OPEN_SOURCE_LICENSES_LIST.some(x => x.artifact.includes("kotlin-stdlib"));
      const hasBrowser = OPEN_SOURCE_LICENSES_LIST.some(x => x.artifact.includes("androidx.browser"));

      store.myCars = [];
      store.activeCarId = "";
      return { defBlank, addedBlank, kmToast, fuelToast, hasKotlinStdlib, hasBrowser, ossHtml };
    })()
  `, sandbox);

  // 8) Android 13+ 알림 권한 거절 콜백 시 설정 스위치·상태 자동 동기화 검증
  const notifSyncCheck = vm.runInContext(`
    (() => {
      store.appSettings.maintAlertNotify = true;
      syncSettingsSwitches();
      const beforeOn = document.getElementById("sw-maintAlertNotify").classList.contains("on");
      window.onNativeNotificationPermissionResult(false);
      const afterSetting = store.appSettings.maintAlertNotify;
      const afterOn = document.getElementById("sw-maintAlertNotify").classList.contains("on");
      return { beforeOn, afterSetting, afterOn };
    })()
  `, sandbox);
  assert.strictEqual(notifSyncCheck.beforeOn, true);
  assert.strictEqual(notifSyncCheck.afterSetting, false, "알림 권한 거절 시 maintAlertNotify=false 동기화 실패");
  assert.strictEqual(notifSyncCheck.afterOn, false, "알림 권한 거절 시 스위치 UI 해제 실패");
  assert.strictEqual(specChecks.defBlank, true, "DEFAULT_CAR_SPECS가 빈 문자열로 초기화되지 않았습니다.");
  assert.strictEqual(specChecks.addedBlank, true, "registerNewVehicle 신규 차량의 제원값·타이어 규격이 빈 값이 아닙니다.");
  assert(!specChecks.kmToast.includes("🛣"), `주행거리 저장 토스트에 이모지가 남아 있습니다: ${specChecks.kmToast}`);
  assert(specChecks.kmToast.includes("35,000 km 저장 완료"), `주행거리 저장 토스트 문구 이상: ${specChecks.kmToast}`);
  assert(specChecks.fuelToast.includes("하이브리드로") && specChecks.fuelToast.length <= 24, `연료 타입 토스트 길이/문구 이상: ${specChecks.fuelToast}`);
  assert.strictEqual(specChecks.hasKotlinStdlib, true, "오픈소스 목록에 kotlin-stdlib가 누락되었습니다.");
  assert.strictEqual(specChecks.hasBrowser, false, "오픈소스 목록에 미사용 androidx.browser가 남아 있습니다.");
  assert(specChecks.ossHtml.includes("TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION"), "오픈소스 화면에 Apache 2.0 전문이 포함되지 않았습니다.");

  // 9) 단일 IME 키보드 인셋 · 하단 탭바 숨김 · focusout 없이 닫기 원복 · 조건부 스마트 스크롤 검증
  const imeCheck = vm.runInContext(`
    (() => {
      window.onNativeKeyboardInset(true, 310);
      const openHasClass = document.documentElement.classList.contains("ime-open");
      const openCssVar = document.documentElement.style.getPropertyValue("--ime-inset");

      const scrolledTargets = [];
      const mockTabView = {
        scrollTop: 0,
        classList: { contains: () => false },
        getBoundingClientRect: () => ({ top: 64, bottom: 780 }),
        scrollTo: (opts) => scrolledTargets.push(opts.top)
      };

      // 상단 입력창(이미 64~510px 안전 영역 내) -> 스크롤 0회여야 함
      const topInput = {
        tagName: "INPUT",
        type: "text",
        readOnly: false,
        dataset: { kbScroll: "1" },
        closest: () => mockTabView,
        getBoundingClientRect: () => ({ top: 180, bottom: 224 })
      };
      ensureInputVisibleOnKeyboard(topInput, true);
      const afterTopCount = scrolledTargets.length;

      // 하단 입력창(580~628px -> visibleBottom=840-310-20=510 초과) -> 118px만큼 스크롤해야 함
      const bottomInput = {
        tagName: "INPUT",
        type: "number",
        readOnly: false,
        dataset: { kbScroll: "1" },
        closest: () => mockTabView,
        getBoundingClientRect: () => ({ top: 580, bottom: 628 })
      };
      ensureInputVisibleOnKeyboard(bottomInput, true);
      const afterBottomCount = scrolledTargets.length;
      const bottomScrollTop = scrolledTargets[scrolledTargets.length - 1];

      // focusout 없이 키보드만 닫혔을 때 즉시 원복 검증
      window.onNativeKeyboardInset(false, 0);
      const closedHasClass = document.documentElement.classList.contains("ime-open");
      const closedCssVar = document.documentElement.style.getPropertyValue("--ime-inset");

      return { openHasClass, openCssVar, afterTopCount, afterBottomCount, bottomScrollTop, closedHasClass, closedCssVar };
    })()
  `, sandbox);
  assert.strictEqual(imeCheck.openHasClass, true, "키보드 열림 시 html.ime-open 부여 실패");
  assert.strictEqual(imeCheck.openCssVar, "310px", "--ime-inset CSS 변수 설정 실패");
  assert.strictEqual(imeCheck.afterTopCount, 0, "상단 입력창 포커스 시 불필요한 강제 스크롤 발생");
  assert.strictEqual(imeCheck.afterBottomCount, 1, "하단 입력창 가림 방지 스크롤 미호출");
  assert.strictEqual(imeCheck.bottomScrollTop, 118, `하단 입력창 최소 스크롤 거리 계산 오류: ${imeCheck.bottomScrollTop}`);
  assert.strictEqual(imeCheck.closedHasClass, false, "키보드 닫힘 시 ime-open 즉시 해제 실패");
  assert.strictEqual(imeCheck.closedCssVar, "0px", "키보드 닫힘 시 --ime-inset 초기화 실패");

  // 10) 홈 상단 디자인 선택 모드(엠블럼+사진 / 번호판) · 브랜드 영문 워드마크 · VIN 바 스타일/다크모드 검증
  const heroUiCheck = vm.runInContext(`
    (() => {
      const defHeroStyle = store.appSettings.homeHeroStyle;
      store.myCars = [];
      store.activeCarId = "";
      document.getElementById("newCarNameInput").value = "현대 아반떼 HD (2008년형)";
      document.getElementById("newCarVinInput").value = "KMHDU41BP8U123456";
      registerNewVehicle();
      const car = store.myCars[0];
      renderHomeHeroVisualSlot(car);
      const slot = document.getElementById("homeHeroVisualSlot");
      const emblemHtml = slot.innerHTML;

      // 실차 사진 등록 상태 렌더링 & 초기화 확인
      car.customPhotoDataUrl = "data:image/jpeg;base64,AAAA";
      renderHomeHeroVisualSlot(car);
      const photoHtml = slot.innerHTML;
      resetCarCustomPhoto();
      const resetHtml = slot.innerHTML;

      // 번호판 모드 전환 & 연식·연료 태그 -> EV 하늘색 -> 번호 입력 저장 확인
      setHomeHeroStyle("plate");
      const platePlaceholderHtml = slot.innerHTML;
      const photoSubHidden = document.getElementById("settingsHeroPhotoSub").style.display === "none";
      const plateSubShown = document.getElementById("settingsHeroPlateSub").style.display === "";

      setActiveCarFuelType("전기차");
      const plateEvHtml = slot.innerHTML;
      const evHintText = document.getElementById("settingsPlateColorHint").textContent;

      document.getElementById("settingsPlateNumberInput").value = "123가 4567";
      saveActiveCarPlateNumber();
      const plateSavedHtml = slot.innerHTML;

      // 백업 복원 시 homeHeroStyle · plateNumber · customPhotoDataUrl 검증 + 악성 스킴 차단 확인
      mergeSnapshotData({
        appSettings: { homeHeroStyle: "plate" },
        myCars: [{
          id: "car-hero-test",
          name: "기아 K5 (2023년형)",
          presetKey: "kia_k5",
          fuelType: "가솔린",
          plateNumber: "45나 8899",
          customPhotoDataUrl: "javascript:alert(1)"
        }]
      });

      const restoredHeroStyle = store.appSettings.homeHeroStyle;
      const restoredCar = store.myCars.find(c => c.id === "car-hero-test");

      // 클린 상태 복원
      store.myCars = [];
      store.activeCarId = "";
      store.appSettings.homeHeroStyle = "photo";
      return {
        defHeroStyle,
        emblemHtml,
        photoHtml,
        resetHtml,
        platePlaceholderHtml,
        photoSubHidden,
        plateSubShown,
        plateEvHtml,
        evHintText,
        plateSavedHtml,
        restoredHeroStyle,
        restoredPlate: restoredCar ? restoredCar.plateNumber : "",
        restoredPhotoSanitized: restoredCar ? restoredCar.customPhotoDataUrl : "ERR"
      };
    })()
  `, sandbox);

  assert.strictEqual(heroUiCheck.defHeroStyle, "photo", "홈 상단 기본 모드는 'photo'여야 합니다.");
  assert(
    heroUiCheck.emblemHtml.includes("hero-emblem-card") &&
    heroUiCheck.emblemHtml.includes("<svg") &&
    !heroUiCheck.emblemHtml.includes("hero-fuel-pill") &&
    !heroUiCheck.emblemHtml.includes("+ 사진"),
    "기본 상태는 외곽 라벨/배지 없이 브랜드 로고 SVG만 표시해야 합니다."
  );
  assert(
    heroUiCheck.photoHtml.includes("hero-photo-card") &&
    heroUiCheck.photoHtml.includes("data:image/jpeg;base64,AAAA") &&
    !heroUiCheck.photoHtml.includes("hero-fuel-pill"),
    "내 차 실차 사진 렌더링 누락 또는 불필요한 배지 잔존"
  );
  assert(heroUiCheck.resetHtml.includes("hero-emblem-card"), "기본 로고로 되돌리기 후 엠블럼 복귀 실패");
  assert(
    heroUiCheck.platePlaceholderHtml.includes("hero-kr-plate is-normal is-placeholder") &&
    !heroUiCheck.platePlaceholderHtml.includes("hero-plate-brand-row") &&
    !heroUiCheck.platePlaceholderHtml.includes("HYUNDAI"),
    "번호판 모드는 브랜드 이름/로고 없이 번호판만 표시해야 합니다."
  );
  assert(heroUiCheck.platePlaceholderHtml.includes("2008 · 가솔린"), `번호판 미입력 시 연식·연료 태그 누락: ${heroUiCheck.platePlaceholderHtml}`);
  assert.strictEqual(heroUiCheck.photoSubHidden, true, "번호판 모드 전환 시 사진 하위 옵션 숨김 실패");
  assert.strictEqual(heroUiCheck.plateSubShown, true, "번호판 모드 전환 시 번호판 하위 옵션 표시 실패");
  assert(heroUiCheck.plateEvHtml.includes("hero-kr-plate is-ev"), "전기차 변경 시 하늘색 번호판(.is-ev) 전환 실패");
  assert(heroUiCheck.evHintText.includes("하늘색"), `전기차 번호판 안내 문구 누락: ${heroUiCheck.evHintText}`);
  assert(heroUiCheck.plateSavedHtml.includes("123가 4567") && !heroUiCheck.plateSavedHtml.includes("is-placeholder"), "차량 번호 저장 후 번호판 표시 갱신 실패");
  assert.strictEqual(heroUiCheck.restoredHeroStyle, "plate", "백업 복원 시 homeHeroStyle 반영 실패");
  assert.strictEqual(heroUiCheck.restoredPlate, "45나 8899", "백업 복원 시 plateNumber 반영 실패");
  assert.strictEqual(heroUiCheck.restoredPhotoSanitized, "", "백업 복원 시 악성 customPhotoDataUrl 스킴 차단 실패");

  const brandStepMatch = indexHtml.match(/<div id="addCarStep1"[\s\S]*?<div id="addCarStep2"/);
  assert(brandStepMatch, "#addCarStep1 영역을 찾을 수 없습니다.");
  assert(
    brandStepMatch[0].includes("HYUNDAI") && brandStepMatch[0].includes("KIA") && brandStepMatch[0].includes("GENESIS"),
    "#addCarStep1 영문 워드마크(HYUNDAI/KIA/GENESIS) 누락"
  );
  assert(
    !brandStepMatch[0].includes("brand-logo-box") && !brandStepMatch[0].includes("mpc-brand-badge-sub"),
    "#addCarStep1에 기존 로고 박스 또는 한글 부제가 남아 있습니다."
  );

  const tabsCss = read("app/src/main/assets/css/tabs.css");
  const darkCss = read("app/src/main/assets/css/theme_dark.css");
  assert(
    tabsCss.includes(".mpc-vin-summary-bar") && tabsCss.includes("background: transparent;") && tabsCss.includes("font-size: var(--text-subhead);"),
    "tabs.css VIN 해석 바 무테두리·폰트 확대 규칙 누락"
  );
  assert(
    tabsCss.includes("min-width: 126px;") && tabsCss.includes("font-size: var(--text-body);"),
    "tabs.css 확대된 번호판 크기/폰트 규칙 누락"
  );
  assert(
    darkCss.includes("html[data-theme=\"dark\"] .mpc-vin-sum-text") &&
    darkCss.includes("html[data-theme=\"dark\"] .brand-wm-hyundai") &&
    darkCss.includes("html[data-theme=\"dark\"] .hero-kr-plate.is-ev"),
    "theme_dark.css 다크모드 규칙(VIN 해석 바/영문 워드마크/전기차 번호판) 누락"
  );

  // 11) 임시 알림 테스트(주행거리 입력 / 정비 임박) 브리지 호출 및 폴백 검증
  const testNotifCheck = vm.runInContext(`
    (() => {
      const sentKinds = [];
      const prevFn = window.AndroidBridge ? window.AndroidBridge.triggerTestNotification : undefined;
      window.AndroidBridge = window.AndroidBridge || {};
      window.AndroidBridge.triggerTestNotification = (k) => sentKinds.push(k);
      triggerTestNotification("mileage");
      const toastMileage = document.getElementById("toastMsg").textContent;
      triggerTestNotification("maint");
      const toastMaint = document.getElementById("toastMsg").textContent;
      delete window.AndroidBridge.triggerTestNotification;
      triggerTestNotification("mileage");
      const toastFallback = document.getElementById("toastMsg").textContent;
      if (prevFn !== undefined) window.AndroidBridge.triggerTestNotification = prevFn;
      return { sentKinds, toastMileage, toastMaint, toastFallback };
    })()
  `, sandbox);
  assert.strictEqual(JSON.stringify(testNotifCheck.sentKinds), JSON.stringify(["mileage", "maint"]), "임시 테스트 알림 브리지 인자 전달 오류");
  assert(testNotifCheck.toastMileage.includes("주행거리"), `주행거리 테스트 알림 토스트 이상: ${testNotifCheck.toastMileage}`);
  assert(testNotifCheck.toastMaint.includes("정비 임박"), `정비 임박 테스트 알림 토스트 이상: ${testNotifCheck.toastMaint}`);
  assert(testNotifCheck.toastFallback.includes("안드로이드 앱"), `웹 폴백 토스트 이상: ${testNotifCheck.toastFallback}`);

  // 12) 1차 디자인 패치(WCAG AA 명암비 토큰 · #vinClearBtn 숨김 연동 · 미등록 CTA 단일화 · WPC/대리점 동선 정리) 검증
  const tokensCss = read("app/src/main/assets/css/tokens.css");
  const compCssForUi = read("app/src/main/assets/css/components.css");
  const baseCssForUi = read("app/src/main/assets/css/base_layout.css");
  assert(
    tokensCss.includes("--p-blue-600: #1E5EFF;") &&
    tokensCss.includes("--p-emerald-700: #047857;") &&
    tokensCss.includes("--p-amber-700: #B45309;") &&
    tokensCss.includes("--mp-green: var(--accent-success);") &&
    tokensCss.includes("--radius-sm: 10px;") &&
    tokensCss.includes("--radius-xl: 28px;"),
    "tokens.css Bento Pulse v3.1 명암비 및 4단계 둥근 반경 토큰 미적용"
  );
  assert(compCssForUi.includes("background: #047857 !important;") && compCssForUi.includes(".vin-clear-btn::after"), "components.css 스캔 초록 버튼 고정색 또는 44px 터치 확장 규칙 누락");
  assert(baseCssForUi.includes("color: var(--mp-grey-500) !important;"), "base_layout.css 비활성 탭 명암비 규칙 누락");
  // v3.1.19: 안드로이드 48dp 최소 누름 영역 · 본문 이하 글자 크기 4단계 토큰
  assert(
    compCssForUi.includes(".nav-menu-icon-btn::after") &&
    compCssForUi.includes(".pass-btn::after") &&
    compCssForUi.includes("width: max(100%, 48px);") &&
    compCssForUi.includes("height: max(100%, 48px);"),
    "components.css 48dp 최소 누름 영역 공통 규칙 누락"
  );
  assert(
    tokensCss.includes("--text-caption: 0.706rem;") &&
    tokensCss.includes("--text-footnote: 0.824rem;") &&
    tokensCss.includes("--text-subhead: 0.882rem;") &&
    tokensCss.includes("--text-body: 1rem;"),
    "tokens.css 글자 크기 4단계(12/14/15/17px) 토큰 누락"
  );
  {
    const typeSources = [
      ...fs.readdirSync(P("app/src/main/assets/css")).map((f) => `app/src/main/assets/css/${f}`),
      ...fs.readdirSync(P("app/src/main/assets/js")).filter((f) => f.endsWith(".js")).map((f) => `app/src/main/assets/js/${f}`),
      "app/src/main/assets/index.html"
    ];
    const strayRem = [];
    for (const rel of typeSources) {
      const src = read(rel);
      for (const m of src.matchAll(/font-size:\s*(0\.\d+)rem/g)) strayRem.push(`${rel}: ${m[0]}`);
    }
    assert.strictEqual(strayRem.length, 0, `본문 이하 글자 크기는 --text-caption/footnote/subhead/body 토큰을 사용해야 합니다: ${strayRem.slice(0, 5).join(", ")}`);
  }
  assert(!indexHtml.includes('class="counter-bottom-action-grid"'), "대리점 제시 탭 하단 중복 브리핑 버튼이 제거되지 않았습니다.");
  assert(indexHtml.includes("VIN 복사 후 공식 WPC 열기 ↗") && !indexHtml.includes("현대모비스 공식 WPC 바로가기 (외부 브라우저 열기)"), "WPC 탭 버튼 한 줄 문구 또는 중복 바로가기 정리 누락");

  const homeCleanCheck = vm.runInContext(`
    (() => {
      store.myCars = [];
      store.activeCarId = "";
      document.getElementById("vinInput").value = "";
      updateAllViews({ forceAll: true });
      const emptyQuickBar = document.getElementById("myCarsQuickBar").innerHTML;
      const emptyAlertHtml = document.getElementById("homeMaintAlertContainer").innerHTML;
      const emptyClearDisplay = document.getElementById("vinClearBtn").style.display;

      document.getElementById("vinInput").value = "KMHE341C0FA123456";
      syncActiveVehicleHeaderAndVin();
      const filledClearDisplay = document.getElementById("vinClearBtn").style.display;
      document.getElementById("vinInput").value = "";
      syncActiveVehicleHeaderAndVin();
      return { emptyQuickBar, emptyAlertHtml, emptyClearDisplay, filledClearDisplay };
    })()
  `, sandbox);
  assert(homeCleanCheck.emptyQuickBar.includes("mpc-hero-addcar-cta"), "차량 0대 상태에서 홈 Primary 등록 CTA 미렌더링");
  assert.strictEqual(homeCleanCheck.emptyAlertHtml, "", "차량 0대 상태에서 중복 등록 안내 카드가 제거되지 않았습니다.");
  assert.strictEqual(homeCleanCheck.emptyClearDisplay, "none", "빈 차대번호 상태에서 #vinClearBtn 숨김 실패");
  assert.strictEqual(homeCleanCheck.filledClearDisplay, "inline-flex", "차대번호 입력 상태에서 #vinClearBtn 표시 동기화 실패");

  // 13) 2차 디자인 패치(접근성 라벨·ARIA·포커스 링·플로팅 Elevation·토스트 이모지 0건) 검증
  assert(!/user-scalable=no|maximum-scale=1/.test(indexHtml), "viewport 메타 태그가 핀치 줌을 차단하고 있습니다.");
  const visibleInputs = (indexHtml.match(/<(input|textarea|select)\b[^>]*>/gi) || []).filter(t => !t.includes('type="hidden"') && !t.includes('type="file"'));
  const labelForIds = [...indexHtml.matchAll(/<label\b[^>]*for="([^"]+)"/gi)].map(m => m[1]);
  const unlabeled = visibleInputs.filter(t => {
    const idM = t.match(/\bid="([^"]+)"/);
    return !/aria-label=/.test(t) && (!idM || !labelForIds.includes(idM[1]));
  });
  assert.strictEqual(unlabeled.length, 0, `라벨/aria-label 누락 입력창 잔존: ${unlabeled.join(", ")}`);
  const svgsNoAria = (indexHtml.match(/<svg\b[^>]*>/gi) || []).filter(t => !t.includes("aria-hidden"));
  assert.strictEqual(svgsNoAria.length, 0, `aria-hidden 누락 장식용 SVG 잔존: ${svgsNoAria.length}건`);
  assert(indexHtml.includes('id="toastMsg" role="status" aria-live="polite"'), "#toastMsg live region ARIA 누락");
  const modalsShellSrc = read("app/src/main/assets/js/modals_shell.js");
  assert(modalsShellSrc.includes('role="dialog" aria-modal="true"'), "modals_shell.js 모달 ARIA dialog 속성 누락");
  assert(
    baseCssForUi.includes(":focus-visible") &&
    baseCssForUi.includes("box-shadow: var(--shadow-overlay) !important;") &&
    tokensCss.includes("--shadow-overlay: 0 18px 40px"),
    "base_layout.css 포커스 링 또는 시맨틱 플로팅 Elevation 복원 누락"
  );

  const switchAriaCheck = vm.runInContext(`
    (() => {
      store.appSettings.scanSound = false;
      syncSettingsSwitches();
      const offAttr = document.getElementById("sw-scanSound").getAttribute("aria-checked");
      store.appSettings.scanSound = true;
      syncSettingsSwitches();
      const onAttr = document.getElementById("sw-scanSound").getAttribute("aria-checked");
      return { offAttr, onAttr };
    })()
  `, sandbox);
  assert.strictEqual(switchAriaCheck.offAttr, "false", "토글 스위치 OFF 시 aria-checked=false 동기화 실패");
  assert.strictEqual(switchAriaCheck.onAttr, "true", "토글 스위치 ON 시 aria-checked=true 동기화 실패");

  const toastEmojiRe = /showToast\([^)]*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  fs.readdirSync(P("app/src/main/assets/js")).filter(f => f.endsWith(".js")).forEach(f => {
    const src = read("app/src/main/assets/js/" + f);
    assert(!toastEmojiRe.test(src), `${f}의 showToast() 문구에 이모지가 남아 있습니다.`);
  });

  // 14) 3차 디자인 패치(3계층 시맨틱 토큰 · 모서리 반경 4단계 표준화 · 다크모드 !important 축소) 검증
  const darkImpCount = (darkCss.match(/!important/g) || []).length;
  assert(darkImpCount <= 180, `theme_dark.css !important 축소 기준 초과 (${darkImpCount}건)`);
  assert(
    darkCss.includes("--surface-canvas: #0B0D12;") &&
    darkCss.includes("--surface-card: #16181F;") &&
    darkCss.includes("var(--surface-card)"),
    "theme_dark.css Layer 2 Bento Pulse 다크 시맨틱 토큰 매핑 누락"
  );
  assert(
    indexHtml.includes('class="pass-topband"') &&
    compCssForUi.includes(".pn-plate") &&
    compCssForUi.includes(".bento-head"),
    "v3.1 Bento Pulse 카운터 패스(.pass-topband)·품번 플레이트(.pn-plate)·머리글(.bento-head) 구조 누락"
  );
  ["base_layout.css", "components.css", "modals_overlays.css", "tabs.css", "theme_dark.css"].forEach(f => {
    const cssSrc = read("app/src/main/assets/css/" + f);
    const badRadii = cssSrc.match(/border-radius:\s*(?:[6-9]|1[0-9]|2[0-9])px\b/g) || [];
    assert.strictEqual(badRadii.length, 0, `${f}에 미표준화 픽셀 border-radius 잔존: ${badRadii.join(", ")}`);
  });
});

runSuite("13. v3.1.12 정비 알림 90%·딥링크·전화 브리핑·정비사 요약·부품 상세 드롭다운·천단위 콤마·검수 연동·스캐너 검증", () => {
  const v3112Check = vm.runInContext(`(() => {
    bootstrapPartsNoteApp();
    store.myCars = [];
    store.activeCarId = "";
    store.cart = [];
    store.partsData = [];
    store.activeMaintDetailKey = null;

    document.getElementById("newCarNameInput").value = "현대 아반떼 CN7 (2024년형)";
    document.getElementById("newCarVinInput").value = "KMHL341EBRA012345";
    registerNewVehicle();
    const car = store.myCars[0];
    car.currentKm = 19000;
    car.maintRecords.ENGINE_OIL = {
      recorded: true,
      lastKm: 10000,
      lastDate: getLocalTodayIso(),
      intervalKm: 10000,
      intervalMonths: 12,
      logs: [{ id: "eo-90", date: getLocalTodayIso(), km: 10000, place: "정비소", cost: 90000, memo: "" }]
    };
    syncHomeMaintAlertAndNativeSummary();

    let deepLinkOpenedKey = "";
    window.onNativeOpenMaintDetail("ENGINE_OIL");
    deepLinkOpenedKey = store.activeMaintDetailKey;

    addOrUpdateCounterCartItem({
      partNo: "2630035505",
      name: "순정 오일필터",
      qty: 2,
      price: 12500,
      memo: "드레인 와셔 포함",
      source: "사용자 직접입력",
      targetCar: "현대 아반떼 CN7"
    });
    updateAllViews({ forceAll: true });
    const badgeBeforePurchase = document.getElementById("cartVerifiedStatusBadge").textContent;
    const counterHtmlCollapsed = document.getElementById("counterItemsContainer").innerHTML;
    toggleCounterCardExpand("part-2630035505");
    const counterHtmlExpanded = document.getElementById("counterItemsContainer").innerHTML;
    toggleCounterCardExpand("part-2630035505");
    const counterHtmlAfterToggleClose = document.getElementById("counterItemsContainer").innerHTML;

    addOrUpdateCounterCartItem({
      partNo: "97133L1000",
      name: "에어컨 필터",
      qty: 1,
      price: 18000
    });
    enterCartSelectionWithItem("part-2630035505");
    const selectBarShown = document.getElementById("counterItemsContainer").innerHTML.includes("cartSelectionActionBar");
    deleteSelectedCartItems();
    const remainCountAfterSelectDelete = store.cart.length;
    const remainPnAfterSelectDelete = store.cart[0] ? store.cart[0].partNo : "";

    addOrUpdateCounterCartItem({
      partNo: "2630035505",
      name: "순정 오일필터",
      qty: 2,
      price: 12500,
      memo: "드레인 와셔 포함",
      source: "사용자 직접입력",
      targetCar: "현대 아반떼 CN7"
    });
    store.cart = store.cart.filter(c => normalizePn(c.partNo) === "2630035505");
    updateAllViews({ forceAll: true });

    toggleCounterPurchased(0);
    const badgeAfterPurchase = document.getElementById("cartVerifiedStatusBadge").textContent;

    openPhoneBriefModal();
    const briefBefore = document.getElementById("phoneBriefModalBody").innerHTML;
    togglePhoneBriefCalled(0);
    const briefAfter = document.getElementById("phoneBriefModalBody").innerHTML;

    openMechanicSummaryModal();
    const mechHtml = document.getElementById("mechanicSummaryModalBody").innerHTML;

    openDetailModal("part-2630035505");
    const detailHeaderHtml = document.getElementById("detailModalFixedHeader").innerHTML;
    const detailBodyHtml = document.getElementById("detailModalScrollBody").innerHTML;

    const commaTestEl = { value: "12500" };
    formatCommaInputElement(commaTestEl);
    const formattedPriceInput = commaTestEl.value;
    const parsedCost = clampCostValue("12,500");

    store.cameraStream = { getTracks: () => [{ stop: () => {} }] };
    handleScannerViewfinderClick();
    const stopPromptShown = document.getElementById("scannerStopConfirmBox").style.display;
    confirmStopCameraScan();
    const streamAfterStop = store.cameraStream;

    store.myCars = [];
    store.activeCarId = "";
    store.cart = [];
    store.partsData = [];

    return {
      deepLinkOpenedKey,
      badgeBeforePurchase,
      badgeAfterPurchase,
      counterHtmlCollapsed,
      counterHtmlExpanded,
      counterHtmlAfterToggleClose,
      selectBarShown,
      remainCountAfterSelectDelete,
      remainPnAfterSelectDelete,
      briefBefore,
      briefAfter,
      mechHtml,
      detailHeaderHtml,
      detailBodyHtml,
      formattedPriceInput,
      parsedCost,
      stopPromptShown,
      streamAfterStop
    };
  })()`, sandbox);

  const lastAlert = bridgeCalls.maintAlertDetail[bridgeCalls.maintAlertDetail.length - 1];
  assert(lastAlert && lastAlert.itemKey === "ENGINE_OIL", "90% 정비 알림 syncMaintAlertDetail 항목 키 누락");
  assert.strictEqual(lastAlert.currentPct, 90, "90% 도달 비율 전달 오류");
  assert.strictEqual(lastAlert.remainPct, 10, "남은 비율(10%) 전달 오류");
  assert.strictEqual(lastAlert.metricText, "1,000km", "남은 거리 텍스트(1,000km) 전달 오류");
  assert.strictEqual(v3112Check.deepLinkOpenedKey, "ENGINE_OIL", "알림 딥링크 상세 화면 진입 실패");

  assert.strictEqual(v3112Check.badgeBeforePurchase, "검수 0/1 완료", "구매 전 검수 카운트 오류");
  assert.strictEqual(v3112Check.badgeAfterPurchase, "검수 1/1 완료", "구매 완료 시 상단 검수 카운트 미연동");
  assert(v3112Check.counterHtmlCollapsed.includes('data-action="toggleCounterCardExpand"'), "대리점 장바구니 카드 상단 토글 누락");
  assert(v3112Check.counterHtmlCollapsed.includes('aria-expanded="false"'), "대리점 장바구니 카드 기본 접힘 상태 오류");
  assert(v3112Check.counterHtmlExpanded.includes('aria-expanded="true"'), "대리점 장바구니 카드 펼침 상태 오류");
  assert(v3112Check.counterHtmlExpanded.includes('value="12,500"'), "대리점 단가 입력 천 단위 콤마 포맷 누락");
  assert(!v3112Check.counterHtmlExpanded.includes('data-action="collapseCounterCard"'), "드롭다운 내부 닫기 버튼 제거 누락");
  assert(v3112Check.counterHtmlExpanded.includes('class="btn-mp-light mpc-cart-detail-btn"'), "드롭다운 하단 상세 버튼 배치 누락");
  assert(v3112Check.counterHtmlAfterToggleClose.includes('aria-expanded="false"'), "대리점 장바구니 카드 토글 접힘 동작 실패");

  assert.strictEqual(v3112Check.selectBarShown, true, "장바구니 선택 모드 액션 바 미표시");
  assert.strictEqual(v3112Check.remainCountAfterSelectDelete, 1, "장바구니 선택 항목 삭제 후 잔여 품목 수 오류");
  assert.strictEqual(v3112Check.remainPnAfterSelectDelete, "97133-L1000", "미선택 품목 보존 실패");

  assert(!v3112Check.briefBefore.includes("mpc-brief-called-badge"), "전화 브리핑 초기 상태 오표시");
  assert(v3112Check.briefAfter.includes("mpc-brief-called-badge"), "전화 브리핑 항목 탭 시 연락 완료 배지 미표시");

  assert(v3112Check.mechHtml.includes("수량 2개"), "정비사 요약 이전 버전 롤백 검증 실패");
  assert(v3112Check.mechHtml.includes("품번: 26300-35505"), "정비사 요약 품번 포맷 롤백 검증 실패");

  assert(!v3112Check.detailBodyHtml.includes("mpc-blueprint-frame"), "부품 상세 카드 SVG 이미지 영역 잔존");
  assert(!v3112Check.detailHeaderHtml.includes("detailCardToggleBtn"), "부품 상세 모달 내 중복 드롭다운 잔존");
  assert(v3112Check.detailBodyHtml.includes("mpc-detail-immediate-body"), "부품 상세 모달 즉시 노출 구조 누락");

  assert.strictEqual(v3112Check.formattedPriceInput, "12,500", "단가 입력 천 단위 콤마 포맷 실패");
  assert.strictEqual(v3112Check.parsedCost, 12500, "콤마 포함 단가 파싱 실패");

  assert.strictEqual(v3112Check.stopPromptShown, "flex", "카메라 활성 클릭 시 끄기 확인 메뉴 미표시");
  assert.strictEqual(v3112Check.streamAfterStop, null, "카메라 끄기 확인 시 스트림 종료 실패");

  const modalsSrc = read("app/src/main/assets/js/modals_shell.js");
  assert(!modalsSrc.includes("scanner-laser"), "바코드 스캔 레이저 애니메이션 잔존");
  assert(!modalsSrc.includes("mpc-counter-pill-green"), "라벨 사진 스캔 뿌연 버튼 클래스 잔존");
});

runSuite("14. PartNoteC 기준 P0-1~P0-4 회귀 검증 (ES2019 · 구형 CSS · 미등록 상시안내 · 위저드 잠금 · 큰 글꼴)", () => {
  const jsDir = P("app/src/main/assets/js");
  const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith(".js"));
  const es2020Hits = [];
  jsFiles.forEach(file => {
    const src = fs.readFileSync(path.join(jsDir, file), "utf8");
    src.split(/\r?\n/).forEach((line, idx) => {
      if (/\?\.|\?\?|\.replaceAll\s*\(|\.at\s*\(|structuredClone|replaceChildren/.test(line)) {
        es2020Hits.push(`${file}:${idx + 1}`);
      }
    });
  });
  assert.strictEqual(es2020Hits.length, 0, `Android 10(Chromium 74) 비호환 ES2020+ 문법 잔존: ${es2020Hits.join(", ")}`);

  const baseCss = read("app/src/main/assets/css/base_layout.css");
  const compCss = read("app/src/main/assets/css/components.css");
  const tabsCss = read("app/src/main/assets/css/tabs.css");
  const modalsCss = read("app/src/main/assets/css/modals_overlays.css");
  const darkCss = read("app/src/main/assets/css/theme_dark.css");
  const respCss = read("app/src/main/assets/css/responsive.css");
  const indexHtml = read("app/src/main/assets/index.html");
  const mainKt = read("app/src/main/java/com/cosmo/partsnote/MainActivity.kt");
  const bridgeKt = read("app/src/main/java/com/cosmo/partsnote/WebAppBridge.kt");
  const webCfg = read("app/src/main/java/com/cosmo/partsnote/WebViewConfigurator.kt");
  const eventSrc = read("app/src/main/assets/js/event_delegation.js");
  const navSrc = read("app/src/main/assets/js/navigation.js");
  const vinSrc = read("app/src/main/assets/js/vin_and_garage.js");

  assert(!tabsCss.includes("100dvh"), "tabs.css 구형 WebView 미지원 100dvh 잔존");
  assert(!tabsCss.includes("overflow-x: clip"), "tabs.css 구형 WebView 미지원 overflow-x: clip 잔존");
  assert(!baseCss.includes("min(calc("), "base_layout.css min() 잔존");
  assert(!compCss.includes("min(90vw"), "components.css min() 잔존");
  assert(!modalsCss.includes("min(92vw"), "modals_overlays.css min() 잔존");
  assert(!respCss.includes("clamp("), "responsive.css clamp() 잔존");
  assert(compCss.includes("min-width: 48px;") && compCss.includes("min-height: 48px;"), "components.css 48dp 구형 폴백 누락");
  assert(baseCss.includes("top: 64px;") && baseCss.includes("pointer-events: none;"), "base_layout.css 상단 토스트 규칙 누락");
  assert(baseCss.includes("padding-bottom: calc(96px + var(--ime-inset, 0px))"), "base_layout.css IME 하단 여백 누락");
  assert(baseCss.includes("text-overflow: clip;"), "base_layout.css 하단 탭 라벨 말줄임 해제 누락");
  assert(compCss.includes("flex-wrap: wrap;") && compCss.includes("repeat(2, minmax(0, 1fr))"), "components.css 큰 글꼴 wrap / 2x2 규칙 누락");
  assert(darkCss.includes("html[data-theme=\"dark\"] .km-chip-btn,") && darkCss.includes("color: #E2E8F0 !important;"), "다크모드 기본 km-chip 대비 규칙 손상");
  assert(darkCss.includes(".km-chip-btn.is-unreg-chip"), "다크모드 미등록 칩 스타일 누락");
  assert(indexHtml.includes("home-car-required-banner") && indexHtml.includes("mpc-hero-addcar-cta"), "index.html 초기 미등록 CTA/안내 배너 누락");
  assert(mainKt.includes("setupLegacyKeyboardInsetFallback") && mainKt.includes("fun hideSoftKeyboard()"), "MainActivity.kt API 29 IME 폴백 또는 hideSoftKeyboard 누락");
  assert(mainKt.includes("handleRenderProcessGone") && webCfg.includes("RendererRecoveryPolicy"), "PartNoteC 렌더러 종료 복구 회귀");
  assert(bridgeKt.includes("fun hideSoftKeyboard()"), "WebAppBridge hideSoftKeyboard 브리지 누락");
  assert(eventSrc.includes('console.error("Action error:"'), "event_delegation.js 클릭 핸들러 예외 격리 누락");
  assert(navSrc.includes('.mp-bottom-bar, .mp-navbar') && navSrc.includes('switchTab error:'), "navigation.js 하단바 스와이프 차단 또는 switchTab 예외 격리 누락");

  const regFnMatch = vinSrc.match(/export function registerNewVehicle\(\)\s*\{[\s\S]*?\n\s{4}\}\r?\n/);
  assert(
    regFnMatch && !regFnMatch[0].includes("resetAddCarWizard(") && regFnMatch[0].includes("차량 등록 중..."),
    "vin_and_garage.js registerNewVehicle 완료 전 조기 리셋 제거 또는 로딩 문구 누락"
  );

  const p0Check = vm.runInContext(`(() => {
    store.myCars = [];
    store.activeCarId = "";
    store.pendingHomeKm = 0;
    renderHomeSpecsAndKm();
    const bannerInitial = document.getElementById("homeKmDeltaBadgeWrap").innerHTML;
    const kmInp = document.getElementById("homeCurrentKmInput");
    kmInp.value = "52000";
    const kmRes = saveHomeKmValue();
    const toastAfterSave = document.getElementById("toastMsg").textContent;
    const pendingKm = store.pendingHomeKm;
    const bannerAfterSave = document.getElementById("homeKmDeltaBadgeWrap").innerHTML;

    switchTab("catalog");
    const tCatalog = store.currentTabName;
    switchTab("counter");
    const tCounter = store.currentTabName;
    switchTab("maint");
    const tMaint = store.currentTabName;
    switchTab("wpc");
    const tWpc = store.currentTabName;
    switchTab("home");

    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    document.getElementById("newCarNameInput").value = "P0 테스트 차량";
    registerNewVehicle();
    const step1WhileOpen = document.getElementById("addCarStep1").style.display;
    const modalOpen = document.getElementById("postAddCarSetupModal").classList.contains("open");
    const prefilled = document.getElementById("postAddCarKmInput").value;
    const homeKmWhileOpen = document.getElementById("homeCurrentKmInput").value;
    finishPostAddCarSetup(false);
    const step1AfterClose = document.getElementById("addCarStep1").style.display;
    const savedKm = store.myCars[0] ? store.myCars[0].currentKm : -1;
    const maintKm = document.getElementById("maintCurrentKmLabel").textContent;

    kmInp.value = "";
    store.myCars = [];
    store.activeCarId = "";
    store.pendingHomeKm = 0;
    return { bannerInitial, kmRes, toastAfterSave, pendingKm, bannerAfterSave, tCatalog, tCounter, tMaint, tWpc, step1WhileOpen, modalOpen, prefilled, homeKmWhileOpen, step1AfterClose, savedKm, maintKm };
  })()`, sandbox);

  assert(p0Check.bannerInitial.includes("차량을 먼저 등록해 주세요"), "미등록 초기 정적 배너 누락");
  assert.strictEqual(p0Check.kmRes, false, "미등록 주행거리 저장 차단 실패");
  assert.strictEqual(p0Check.toastAfterSave, "먼저 차량을 등록해 주세요", "미등록 토스트 불일치");
  assert.strictEqual(p0Check.pendingKm, 52000, "pendingHomeKm 보존 실패");
  assert.strictEqual(p0Check.bannerAfterSave, p0Check.bannerInitial, "미등록 저장 후 배너 DOM 변경(밀림) 발생");
  assert.strictEqual(p0Check.tCatalog, "catalog");
  assert.strictEqual(p0Check.tCounter, "counter");
  assert.strictEqual(p0Check.tMaint, "maint");
  assert.strictEqual(p0Check.tWpc, "wpc");
  assert.strictEqual(p0Check.step1WhileOpen, "none", "완료 창 오픈 중 1단계 조기 회귀 발생");
  assert.strictEqual(p0Check.modalOpen, true, "등록 완료 창 미오픈");
  assert.strictEqual(p0Check.prefilled, "52000", "미등록 주행거리 완료 창 이어받기 실패");
  assert.strictEqual(p0Check.homeKmWhileOpen, "52000", "완료 창 뒤 홈 주행거리 즉시 선반영 실패");
  assert.strictEqual(p0Check.step1AfterClose, "flex", "완료 창 종료 후 1단계 초기화 실패");
  assert.strictEqual(p0Check.savedKm, 52000, "저장 차량 주행거리 불일치");
  assert.strictEqual(p0Check.maintKm, "52,000 km", "정비 탭 주행거리 즉시 동기화 실패");
});

runSuite("15. PartNote P0 5차 수정 (P0-A~P0-E) 종합 검증", () => {
  const html = read("app/src/main/assets/index.html");
  const baseCss = read("app/src/main/assets/css/base_layout.css");
  const compCss = read("app/src/main/assets/css/components.css");
  const tabsCss = read("app/src/main/assets/css/tabs.css");
  const modalsCss = read("app/src/main/assets/css/modals_overlays.css");
  const respCss = read("app/src/main/assets/css/responsive.css");
  const tokensCss = read("app/src/main/assets/css/tokens.css");
  const mainKt = read("app/src/main/java/com/cosmo/partsnote/MainActivity.kt");
  const bridgeKt = read("app/src/main/java/com/cosmo/partsnote/WebAppBridge.kt");
  const modalsJs = read("app/src/main/assets/js/modals_shell.js");

  // P0-A HTML 영문 자판 속성 및 10~17자리 라벨 통일 확인 + 네이티브 ASCII IME 힌트 확인
  const vinTagMatch = html.match(/<input[^>]*id="vinInput"[^>]*>/);
  const wizVinTagMatch = html.match(/<input[^>]*id="newCarVinInput"[^>]*>/);
  assert(vinTagMatch && vinTagMatch[0].includes('inputmode="url"') && vinTagMatch[0].includes('autocapitalize="characters"') && vinTagMatch[0].includes('lang="en"'), "#vinInput 영문 자판 속성 누락");
  assert(wizVinTagMatch && wizVinTagMatch[0].includes('inputmode="url"') && wizVinTagMatch[0].includes('autocapitalize="characters"') && wizVinTagMatch[0].includes('lang="en"'), "#newCarVinInput 영문 자판 속성 누락");
  assert(mainKt.includes("onCreateInputConnection") && mainKt.includes("IME_FLAG_FORCE_ASCII") && bridgeKt.includes("fun setPreferAsciiIme"), "네이티브 VIN 영문 자판 힌트(onCreateInputConnection / setPreferAsciiIme) 누락");
  assert(html.includes('id="homeVinInlineMsg"') && !html.includes("17자리 차대번호 (VIN) 입력"), "홈 VIN 인라인 오류 영역 또는 10~17자리 통일 라벨 누락");

  // P0-C/P0-D/P0-E 구조/네이티브 검증
  assert(modalsJs.includes('id="mpcOdometerConfirmModal"'), "주행거리 상향 확인 모달 누락");
  ["maintEditModal", "maintLogAddModal", "ledgerAddModal", "ledgerEntryDetailModal", "partCaptureOcrModal"].forEach(id => {
    const idx = modalsJs.indexOf(`id: "${id}"`);
    assert(idx >= 0, `${id} 모달 누락`);
    const nextIdx = modalsJs.indexOf("buildBottomSheetModal({", idx + 20);
    const slice = modalsJs.slice(idx, nextIdx >= 0 ? nextIdx : modalsJs.length);
    assert(slice.includes("footerHtml:"), `${id} .sheet-fixed-footer 슬롯 누락`);
  });
  assert(modalsJs.includes("sheet-fixed-footer") && modalsCss.includes(".sheet-fixed-footer"), ".sheet-fixed-footer 구조/스타일 누락");
  assert(
    /\.addcar-step4-footer\s*\{[^}]*position:\s*static;/.test(tabsCss) &&
    /html\.ime-open\s+\.addcar-step4-footer\s*\{[^}]*position:\s*sticky;/.test(tabsCss) &&
    modalsCss.includes("fp-screen-addcar"),
    "등록 4단계 키보드 활성 시 조건부 sticky 또는 하단 틈 제거 규칙 누락"
  );
  assert(tabsCss.includes(".year-pick-grid") && respCss.includes("flex-wrap: wrap;") && compCss.includes(".fuel-type-row") && tokensCss.includes("--bottom-tab-font-size") && baseCss.includes("--bottom-tab-font-size"), "P0-D 200% 글꼴 flex-wrap 또는 하단 탭 상한 토큰 누락");
  assert(mainKt.includes("syncCurrentKeyboardInset") && mainKt.includes("syncWebSystemFontScale") && mainKt.includes("syncCurrentKeyboardInset(force = true)"), "MainActivity onResume IME 재동기화 또는 시스템 글꼴 브리지 누락");

  const p05Res = vm.runInContext(`(() => {
    store.myCars = [];
    store.activeCarId = "";
    store.pendingHomeKm = 0;

    // P0-A: 공용 VIN 검증 (한글·붙여넣기·9/10/17자리·I/O/Q·10번째 금지문자·조합 중 보호)
    const vKo = validateVinValue("뮻123");
    const vPaste = validateVinValue("현대KMHE341C0FA123456");
    const v9 = validateVinValue("KMHE341C0");
    const v10 = validateVinValue("KMHE341C0F");
    const v17 = validateVinValue("KMHE341C0FA123456");
    const vIOQ = validateVinValue("KMHL341E0OZ123456");
    const vYearBad17 = validateVinValue("KMHL341E0UZ123456");

    const homeVinInp = document.getElementById("vinInput");
    homeVinInp.value = "뮻123";
    onVinInputChange("뮻123", { isComposing: true }); // IME 조합 중에는 문자열 보존
    const valueDuringComposition = homeVinInp.value;
    const hintDuringComposition = document.getElementById("homeVinInlineMsg").textContent;
    onVinInputChange("뮻123", { isComposing: false }); // 조합 완료 후 즉시 정리 + 경고
    const valueAfterComposition = homeVinInp.value;
    const hintAfterComposition = document.getElementById("homeVinInlineMsg").textContent;

    homeVinInp.value = "KMH가나다12345";
    handleVinSearch();
    const mixBlockedSegWmi = document.getElementById("segWmiDesc").textContent;
    const mixBlockedSummary = document.getElementById("vinSummaryLineText").textContent;

    // 등록 4단계: 빈칸 허용 / 한글만 입력 차단
    const wizName = document.getElementById("newCarNameInput");
    const wizVin = document.getElementById("newCarVinInput");
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    wizName.value = "VIN 차단 테스트";
    wizVin.value = "현대자동차";
    const beforeBlockedCount = store.myCars.length;
    registerNewVehicle();
    const countAfterBadVinReg = store.myCars.length;
    const wizBadVinHint = document.getElementById("wizardVinLiveHint").textContent;

    wizVin.value = "";
    registerNewVehicle();
    const countAfterEmptyVinReg = store.myCars.length;
    finishPostAddCarSetup(false, true);

    const car = store.myCars[0];
    car.currentKm = 45000;
    const prevCarId = car.id;
    store.activeCarId = prevCarId;

    // P0-B: 주행거리 상향 확인(취소/확인), -999... / 999... / 주기 0 / +5,000 상한 / 타이어 검증
    document.getElementById("postAddCarKmInput").value = "-99999999999999999999";
    document.getElementById("postAddCarSetupModal").classList.add("open");
    finishPostAddCarSetup(true);
    const postAddBlockedStillOpen = document.getElementById("postAddCarSetupModal").classList.contains("open");
    const postAddNegErr = document.getElementById("postAddCarKmInputError").textContent;
    document.getElementById("postAddCarSetupModal").classList.remove("open");

    document.getElementById("homeCurrentKmInput").value = "1998000";
    saveHomeKmValue();
    addQuickKm(5000);
    const kmAfterOverCapQuickAdd = car.currentKm;
    const homeKmOverErr = document.getElementById("homeKmErrorWrap").textContent;
    car.currentKm = 45000;
    document.getElementById("homeCurrentKmInput").value = "45000";

    // 비용 과다 & 주기 0 차단
    openMaintEditModal("ENGINE_OIL");
    document.getElementById("maintEditLastKm").value = "45000";
    document.getElementById("maintEditIntervalKm").value = "0";
    document.getElementById("maintEditCostInput").value = "999999999999999999";
    saveMaintEditModal();
    const badIntervalKmErr = document.getElementById("maintEditIntervalKmError").textContent;
    const badEditCostErr = document.getElementById("maintEditCostInputError").textContent;
    const editModalStillOpen = document.getElementById("maintEditModal").classList.contains("open");

    // 45,000km 차량에 90,000km 정비 기록 -> 확인 모달 취소/확인 검증
    document.getElementById("maintEditIntervalKm").value = "10000";
    document.getElementById("maintEditIntervalMonths").value = "12";
    document.getElementById("maintEditCostInput").value = "85000";
    document.getElementById("maintEditLastKm").value = "90000";
    document.getElementById("maintEditLastDate").value = getLocalTodayIso();
    saveMaintEditModal();
    const odoConfirmText = document.getElementById("mpcOdometerConfirmBody").innerHTML;
    const odoConfirmOpenForEdit = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    const kmBeforeConfirm = car.currentKm;
    cancelOdometerConfirmModal();
    const kmAfterCancel = car.currentKm;
    const recordedAfterCancel = Boolean(car.maintRecords.ENGINE_OIL && car.maintRecords.ENGINE_OIL.recorded);

    saveMaintEditModal();
    confirmOdometerUpdateAndSave();
    const kmAfterConfirm = car.currentKm;
    const oilLastKmAfterConfirm = car.maintRecords.ENGINE_OIL ? car.maintRecords.ENGINE_OIL.lastKm : -1;

    // 타이어 규격/공기압 검증 및 빈칸 허용
    document.getElementById("homeTireSizeInput").value = "한글한글999999/99ㄲ";
    document.getElementById("homeTirePsiInput").value = "9999999999ㅏㄴ글";
    const badTireSaved = saveHomeTireSpec();
    const badTireSizeErr = document.getElementById("homeTireErrorWrap").textContent;

    document.getElementById("homeTireSizeInput").value = "215/55R17";
    document.getElementById("homeTirePsiInput").value = "9999999999ㅏㄴ글";
    const badPsiSaved = saveHomeTireSpec();
    const badTirePsiErr = document.getElementById("homeTireErrorWrap").textContent;

    document.getElementById("homeTireSizeInput").value = "215/55R17";
    document.getElementById("homeTirePsiInput").value = "34";
    const goodTireSaved = saveHomeTireSpec();
    const savedTireSize = car.tireSize;
    const savedTirePsi = car.tirePsi;

    document.getElementById("homeTireSizeInput").value = "";
    document.getElementById("homeTirePsiInput").value = "";
    const emptyTireSaved = saveHomeTireSpec();
    const clearedTireSize = car.tireSize;

    // P0-C: 품번 등록 기본값 · scrollTop=0 · 삭제 확인 모달 · 기존 저장 데이터 보존
    const ocrModalEl = document.getElementById("partCaptureOcrModal");
    const mockScrollBody = { scrollTop: 320 };
    const prevQuerySel = ocrModalEl.querySelector;
    ocrModalEl.querySelector = s => (s === ".sheet-scroll-body" ? mockScrollBody : null);
    document.getElementById("regUserVerifiedCheckbox").checked = true;
    document.getElementById("regPartSourceSelect").value = "공식 WPC 직접 조회";
    openPartCaptureOcrModal();
    ocrModalEl.querySelector = prevQuerySel;
    const defaultChecked = document.getElementById("regUserVerifiedCheckbox").checked;
    const defaultSource = document.getElementById("regPartSourceSelect").value;
    const resetScrollTop = mockScrollBody.scrollTop;

    const prevSourceVal = "기존 사용자 메모 출처";
    store.myMaintSets = [{
      id: "set-p0c",
      carId: prevCarId,
      title: "P0C 테스트 세트",
      category: "테스트",
      memo: "",
      items: [
        { partNo: "26300-35505", name: "오일필터", qty: 1, price: 8000, source: prevSourceVal, userVerified: true },
        { partNo: "28113-L1000", name: "에어필터", qty: 1, price: 12000, source: "사용자 직접입력", userVerified: false }
      ]
    }];
    requestDeleteSetItem("set-p0c", 1);
    const itemsBeforeConfirmDelete = store.myMaintSets[0].items.length;
    const deleteConfirmOpen = document.getElementById("mpcDeleteConfirmModal").classList.contains("open");
    executePendingDeleteAction();
    const itemsAfterConfirmDelete = store.myMaintSets[0].items.length;
    const preservedExistingSource = store.myMaintSets[0].items[0] ? store.myMaintSets[0].items[0].source : "";

    mergeSnapshotData({
      myMaintSets: [{
        id: "set-p0c-legacy",
        carId: prevCarId,
        title: "출처누락 백업",
        items: [{ partNo: "97133-L1000", name: "에어컨필터", qty: 1, price: 15000 }]
      }]
    });
    const legacySet = store.myMaintSets.find(s => s.id === "set-p0c-legacy");
    const legacyMissingSource = legacySet && legacySet.items[0] ? legacySet.items[0].source : "";

    // P0-D: 시스템 글꼴 200% 하단 탭 상한(--bottom-tab-font-size) 검증
    applySystemFontScale(2.0);
    const htmlEl = document.documentElement;
    const sysXlargeClass = htmlEl.classList.contains("sys-font-xlarge");
    const bottomCap200 = htmlEl.style.getPropertyValue("--bottom-tab-font-size");
    applySystemFontScale(1.0);
    const bottomCap100 = htmlEl.style.getPropertyValue("--bottom-tab-font-size");

    return {
      vKoOk: vKo.ok, vKoReason: vKo.reason,
      vPasteOk: vPaste.ok, vPasteReason: vPaste.reason,
      v9Ok: v9.ok, v9Reason: v9.reason,
      v10Ok: v10.ok, v10Val: v10.value,
      v17Ok: v17.ok, v17Val: v17.value,
      vIOQOk: vIOQ.ok, vIOQReason: vIOQ.reason,
      vYearBad17Ok: vYearBad17.ok, vYearBad17Reason: vYearBad17.reason,
      valueDuringComposition, hintDuringComposition,
      valueAfterComposition, hintAfterComposition,
      mixBlockedSegWmi, mixBlockedSummary,
      beforeBlockedCount, countAfterBadVinReg, wizBadVinHint, countAfterEmptyVinReg,
      postAddBlockedStillOpen, postAddNegErr,
      kmAfterOverCapQuickAdd, homeKmOverErr,
      badIntervalKmErr, badEditCostErr, editModalStillOpen,
      odoConfirmText, odoConfirmOpenForEdit,
      kmBeforeConfirm, kmAfterCancel, recordedAfterCancel,
      kmAfterConfirm, oilLastKmAfterConfirm,
      badTireSaved, badPsiSaved, badTireSizeErr, badTirePsiErr,
      goodTireSaved, savedTireSize, savedTirePsi,
      emptyTireSaved, clearedTireSize,
      defaultChecked, defaultSource, resetScrollTop,
      itemsBeforeConfirmDelete, deleteConfirmOpen, itemsAfterConfirmDelete,
      preservedExistingSource, legacyMissingSource,
      sysXlargeClass, bottomCap200, bottomCap100
    };
  })()`, sandbox);

  assert.strictEqual(p05Res.vKoOk, false);
  assert.strictEqual(p05Res.vKoReason, "INVALID_CHAR");
  assert.strictEqual(p05Res.vPasteOk, false);
  assert.strictEqual(p05Res.v9Ok, false);
  assert.strictEqual(p05Res.v9Reason, "LENGTH");
  assert.strictEqual(p05Res.v10Ok, true);
  assert.strictEqual(p05Res.v10Val, "KMHE341C0F");
  assert.strictEqual(p05Res.v17Ok, true);
  assert.strictEqual(p05Res.vIOQOk, false);
  assert.strictEqual(p05Res.vIOQReason, "FORBIDDEN_IOQ");
  assert.strictEqual(p05Res.vYearBad17Ok, false);
  assert.strictEqual(p05Res.vYearBad17Reason, "INVALID_YEAR_CHAR");
  assert.strictEqual(p05Res.valueDuringComposition, "뮻123", "한글 조합 중 입력칸 조기 변조 발생");
  assert(p05Res.hintDuringComposition.includes("영문"), "한글 조합 중 안내 문구 미표시");
  assert.strictEqual(p05Res.valueAfterComposition, "123", "조합 종료 후 허용되지 않은 문자 제거 실패");
  assert(p05Res.hintAfterComposition.includes("영문"), "조합 종료 후 인라인 경고 누락");
  assert.strictEqual(p05Res.mixBlockedSegWmi, "", "잘못된 VIN 혼합 입력 시 제작사 추측 차단 실패");
  assert(!p05Res.mixBlockedSummary.includes("완성차"), "잘못된 VIN 추측 요약 표시됨");
  assert.strictEqual(p05Res.countAfterBadVinReg, p05Res.beforeBlockedCount, "등록 화면 잘못된 VIN 저장 차단 실패");
  assert(p05Res.wizBadVinHint.includes("영문"), "등록 화면 VIN 오류 안내 누락");
  assert.strictEqual(p05Res.countAfterEmptyVinReg, p05Res.beforeBlockedCount + 1, "등록 화면 VIN 미입력(빈칸) 등록 실패");

  assert.strictEqual(p05Res.postAddBlockedStillOpen, true, "등록 완료 창 음수 주행거리 저장 차단 실패");
  assert(p05Res.postAddNegErr.includes("2,000,000"), "등록 완료 창 주행거리 허용 범위 안내 누락");
  assert.strictEqual(p05Res.kmAfterOverCapQuickAdd, 1998000, "+5,000km 상한 초과 시 기존 값 유지 실패");
  assert(p05Res.homeKmOverErr.includes("2,000,000"), "홈 주행거리 상한 초과 안내 누락");
  assert(p05Res.badIntervalKmErr.includes("1,000"), "교환 주기 0 차단·안내 실패");
  assert(p05Res.badEditCostErr.includes("100,000,000"), "정비 비용 초과 차단·안내 실패");
  assert.strictEqual(p05Res.editModalStillOpen, true, "검증 오류 시 주기·수정 모달 유지 실패");
  assert.strictEqual(p05Res.odoConfirmOpenForEdit, true, "상향 주행거리 확인 모달 미오픈");
  assert(p05Res.odoConfirmText.includes("45,000") && p05Res.odoConfirmText.includes("90,000"), "주행거리 확인 모달 비교 문구 누락");
  assert.strictEqual(p05Res.kmBeforeConfirm, 45000);
  assert.strictEqual(p05Res.kmAfterCancel, 45000, "확인 모달 취소 시 차량 주행거리 변경됨");
  assert.strictEqual(p05Res.recordedAfterCancel, false, "확인 모달 취소 시 정비 기록이 저장됨");
  assert.strictEqual(p05Res.kmAfterConfirm, 90000, "확인 모달 승인 후 차량 주행거리 갱신 실패");
  assert.strictEqual(p05Res.oilLastKmAfterConfirm, 90000, "확인 모달 승인 후 정비 기록 저장 실패");
  assert.strictEqual(p05Res.badTireSaved, false, "잘못된 타이어 규격 저장 차단 실패");
  assert.strictEqual(p05Res.badPsiSaved, false, "잘못된 타이어 공기압 저장 차단 실패");
  assert(p05Res.badTireSizeErr.includes("215/55R17") && p05Res.badTirePsiErr.includes("20"), "타이어 규격·공기압 안내 문구 누락");
  assert.strictEqual(p05Res.goodTireSaved, true);
  assert.strictEqual(p05Res.savedTireSize, "215/55R17");
  assert.strictEqual(p05Res.savedTirePsi, "34psi");
  assert.strictEqual(p05Res.emptyTireSaved, true, "타이어 빈칸 지우기 허용 실패");
  assert.strictEqual(p05Res.clearedTireSize, "");

  assert.strictEqual(p05Res.defaultChecked, false, "품번 등록 기본 체크 해제 실패");
  assert.strictEqual(p05Res.defaultSource, "사용자 직접입력", "품번 등록 기본 출처 실패");
  assert.strictEqual(p05Res.resetScrollTop, 0, "품번 등록 모달 scrollTop=0 초기화 실패");
  assert.strictEqual(p05Res.itemsBeforeConfirmDelete, 2, "품번 삭제 버튼 1회 탭에 즉시 삭제됨");
  assert.strictEqual(p05Res.deleteConfirmOpen, true, "품번 삭제 확인 모달 미오픈");
  assert.strictEqual(p05Res.itemsAfterConfirmDelete, 1, "삭제 확인 후 품번 삭제 실패");
  assert.strictEqual(p05Res.preservedExistingSource, "기존 사용자 메모 출처", "기존 저장 품번 출처가 임의 변경됨");
  assert.strictEqual(p05Res.legacyMissingSource, "출처 미확인", "출처 누락 백업 항목 fallback 실패");

  assert.strictEqual(p05Res.sysXlargeClass, true);
  assert.strictEqual(p05Res.bottomCap200, "7.00px");
  assert.strictEqual(p05Res.bottomCap100, "12.00px");
});

runSuite("16. PartNote P0 6차 수정 (P0-A~P0-E) 실제 동작 검증", () => {
  const p06Res = vm.runInContext(`(() => {
    // P0-A: ensureInputVisibleOnKeyboard가 sticky 푸터 높이 + 오류 줄 높이를 함께 반영하는지 검증
    const prevInnerH = window.innerHeight;
    const prevGetComputed = window.getComputedStyle;
    const prevActive = document.activeElement;
    window.innerHeight = 640;
    applyKeyboardInsetState(true, 260);
    window.getComputedStyle = el => ({ position: el && el.dataset && el.dataset.pos ? el.dataset.pos : "static" });

    let capturedScrollTop = -1;
    const mockFooter = {
      dataset: { pos: "sticky" },
      getBoundingClientRect: () => ({ top: 317, bottom: 380, height: 63 })
    };
    const mockScrollParent = {
      scrollTop: 100,
      classList: { contains: c => c === "fullpage-window-body" },
      getBoundingClientRect: () => ({ top: 56, bottom: 380, height: 324 }),
      querySelector: s => (s === ".addcar-step4-footer" ? mockFooter : null),
      scrollTo: o => { capturedScrollTop = o.top; }
    };
    const mockHelper = document.getElementById("wizardVinLiveHint");
    mockHelper.style.display = "block";
    mockHelper.textContent = "차대번호는 10~17자리로 입력해 주세요 (현재 4자리)";
    mockHelper.getBoundingClientRect = () => ({ top: 314, bottom: 338, height: 24 });
    const mockVinInp = {
      id: "newCarVinInput",
      closest: s => (s.includes("fullpage-window-body") ? mockScrollParent : null),
      getBoundingClientRect: () => ({ top: 260, bottom: 310, height: 50 })
    };
    document.activeElement = mockVinInp;
    ensureInputVisibleOnKeyboard(mockVinInp, { immediate: true, force: true });
    // visibleBottom = min(380, 640-260=380) - 16 = 364, sticky footer top-10 = 307 -> visibleBottom = 307
    // targetBottom = max(310, 338) = 338 -> delta = 338 - 307 = 31 -> scrollTop = 100 + 31 = 131
    const p0aTargetTop = capturedScrollTop;

    window.innerHeight = prevInnerH;
    window.getComputedStyle = prevGetComputed;
    document.activeElement = prevActive;
    applyKeyboardInsetState(false, 0);

    // P0-B: 45,500 -> 4,500 하향 확인 모달 (취소 / 확정) + 음수 누적 차단 + 기존 정비 기록 유지 + 상향/단축 즉시 저장
    store.myCars = [];
    store.activeCarId = "";
    store.myMaintSets = [];
    const curYm = getYmKeyFromDate();
    const prevYm = getPrevYmKeyFromDate();
    const testCar = {
      id: "car-p06",
      presetKey: "AVANTE_CN7",
      name: "테스트 차량",
      vin: "",
      fuelType: "가솔린",
      currentKm: 45500,
      monthStartYm: curYm,
      monthStartKm: 45000,
      monthlyKmSnapshots: { [prevYm]: 46000, [curYm]: 45500 },
      maintRecords: {
        ENGINE_OIL: {
          recorded: true,
          lastKm: 45000,
          lastDate: getLocalTodayIso(),
          intervalKm: 10000,
          intervalMonths: 12,
          logs: [{ id: "eo-p06", date: getLocalTodayIso(), km: 45000, place: "정비소", cost: 90000, memo: "" }]
        }
      },
      nonPeriodicLogs: {}
    };
    store.myCars.push(testCar);
    store.activeCarId = testCar.id;
    store.currentPresetKey = testCar.presetKey;

    document.getElementById("homeCurrentKmInput").value = "4500";
    saveHomeKmValue();
    const decModalOpen = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    const decTitle = document.getElementById("mpcOdometerConfirmTitle").textContent;
    const decBody = document.getElementById("mpcOdometerConfirmBody").innerHTML;
    const decOkLabel = document.getElementById("mpcOdometerConfirmOkBtn").textContent;

    cancelOdometerConfirmModal();
    const kmAfterDecCancel = testCar.currentKm;

    document.getElementById("homeCurrentKmInput").value = "4500";
    saveHomeKmValue();
    confirmOdometerUpdateAndSave();
    const kmAfterDecConfirm = testCar.currentKm;
    const monthStartAfterDec = testCar.monthStartKm;
    const maintRecordKmAfterDec = testCar.maintRecords.ENGINE_OIL.lastKm;
    const deltaAfterDec = computeKmMonthDelta(testCar, testCar.currentKm);
    const deltaBadgeAfterDec = document.getElementById("homeKmDeltaBadgeWrap").innerHTML;
    const prevSnapPreserved = testCar.monthlyKmSnapshots[prevYm];

    document.getElementById("homeCurrentKmInput").value = "46000";
    saveHomeKmValue();
    const incModalOpenedOnHome = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    const kmAfterInc = testCar.currentKm;
    addQuickKm(500);
    const kmAfterQuick = testCar.currentKm;

    // P0-C: 세트 0개 / 결과 있음 / 검색 결과 0개(<b> 이스케이프) / 저장 시 검색어 자동 초기화
    switchTab("catalog");
    store.myMaintSets = [];
    document.getElementById("partKeyword").value = "";
    renderMyMaintSetsView();
    const emptyNoSetsHtml = document.getElementById("myMaintSetsContainer").innerHTML;

    ensureDefaultSetsForCurrentCar();
    renderMyMaintSetsView();
    const headerNormal = document.getElementById("maintSetsHeaderBar").innerHTML;

    document.getElementById("partKeyword").value = "<b>";
    renderMyMaintSetsView();
    const headerFiltered0 = document.getElementById("maintSetsHeaderBar").innerHTML;
    const emptySearchHtml = document.getElementById("myMaintSetsContainer").innerHTML;

    document.getElementById("regTargetSetSelect").value = store.myMaintSets[0].id;
    document.getElementById("regPartNoInput").value = "26300-35505";
    document.getElementById("regPartNameInput").value = "오일필터";
    document.getElementById("regPartPriceInput").value = "9000";
    saveVerifiedPartToSet(false);
    const kwAfterSave = document.getElementById("partKeyword").value;
    const headerAfterSave = document.getElementById("maintSetsHeaderBar").innerHTML;
    const setsHtmlAfterSave = document.getElementById("myMaintSetsContainer").innerHTML;
    const toastAfterSave = document.getElementById("toastMsg").textContent;

    // P0-D: VIN 제외 안내 유지 및 해제 + VIN 없는 등록 시 홈 오류 제거
    const wizVin = document.getElementById("newCarVinInput");
    const wizHint = document.getElementById("wizardVinLiveHint");
    wizVin.value = "ㅁㅠㅊ123";
    onWizardVinInput("ㅁㅠㅊ123", { isComposing: false });
    const hintAfterKo = wizHint.textContent;
    wizVin.value = "1234";
    onWizardVinInput("1234", { isComposing: false });
    const hintAfterDigit = wizHint.textContent;
    wizVin.value = "KMHE341C0F";
    onWizardVinInput("KMHE341C0F", { isComposing: false });
    const hintAfterValid10 = wizHint.textContent;

    wizVin.value = "KMHL123";
    onWizardVinInput("KMHL123", { isComposing: false });
    wizVin.value = "KMHLO123";
    onWizardVinInput("KMHLO123", { isComposing: false });
    wizVin.value = "KMHL1234";
    onWizardVinInput("KMHL1234", { isComposing: false });
    const hintAfterIOQPersist = wizHint.textContent;
    wizVin.value = "";
    onWizardVinInput("", { isComposing: false });
    const hintAfterEmpty = wizHint.textContent;

    // 홈 VIN 오류 후 VIN 없이 새 차량 등록 시 홈 오류 초기화 확인
    const homeVin = document.getElementById("vinInput");
    homeVin.value = "123";
    onVinInputChange("123", { isComposing: false });
    const homeErrBeforeReg = document.getElementById("homeVinInlineMsg").textContent;
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    document.getElementById("newCarNameInput").value = "P0D 무VIN 테스트";
    wizVin.value = "";
    registerNewVehicle();
    const homeErrAfterRegNoVin = document.getElementById("homeVinInlineMsg").textContent;
    finishPostAddCarSetup(false, true);

    // P0-E: 70자 차량 이름 차단 + 말없이 자르지 않음 + 기존 70자 저장 데이터 보존
    const long70 = "가".repeat(70);
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    const nameInp = document.getElementById("newCarNameInput");
    nameInp.value = long70;
    onWizardCarNameInput(long70);
    const nameErrLive = document.getElementById("newCarNameInputError").textContent;
    const carsBeforeLong = store.myCars.length;
    registerNewVehicle();
    const carsAfterLong = store.myCars.length;
    const nameLenUntruncated = nameInp.value.length;

    const legacyLongCar = {
      id: "car-legacy-70",
      presetKey: "AVANTE_CN7",
      name: long70,
      vin: "",
      currentKm: 1000,
      maintRecords: {},
      nonPeriodicLogs: {}
    };
    store.myCars.push(legacyLongCar);
    selectMyCar(legacyLongCar.id);
    const keptLegacyNameLen = store.myCars.find(c => c.id === "car-legacy-70").name.length;

    return {
      p0aTargetTop,
      decModalOpen, decTitle, decBody, decOkLabel,
      kmAfterDecCancel, kmAfterDecConfirm, monthStartAfterDec,
      maintRecordKmAfterDec, deltaAfterDec, deltaBadgeAfterDec, prevSnapPreserved,
      incModalOpenedOnHome, kmAfterInc, kmAfterQuick,
      emptyNoSetsHtml, headerNormal, headerFiltered0, emptySearchHtml,
      kwAfterSave, headerAfterSave, setsHtmlAfterSave, toastAfterSave,
      hintAfterKo, hintAfterDigit, hintAfterValid10, hintAfterIOQPersist, hintAfterEmpty,
      homeErrBeforeReg, homeErrAfterRegNoVin,
      nameErrLive, carsBeforeLong, carsAfterLong, nameLenUntruncated, keptLegacyNameLen
    };
  })()`, sandbox);

  assert.strictEqual(p06Res.p0aTargetTop, 131, `P0-A sticky 푸터+오류 줄 반영 스크롤 계산 불일치: ${p06Res.p0aTargetTop}`);

  assert.strictEqual(p06Res.decModalOpen, true, "P0-B 하향 주행거리 확인 모달 미오픈");
  assert.strictEqual(p06Res.decTitle, "주행거리를 낮춰서 바꿀까요?");
  assert.strictEqual(p06Res.decOkLabel, "바꾸기");
  assert(p06Res.decBody.includes("45,500") && p06Res.decBody.includes("4,500") && p06Res.decBody.includes("정비 기록은 그대로 남아요"), "P0-B 하향 확인 안내 문구 누락");
  assert.strictEqual(p06Res.kmAfterDecCancel, 45500, "P0-B 다시 입력 시 주행거리 유지 실패");
  assert.strictEqual(p06Res.kmAfterDecConfirm, 4500, "P0-B 바꾸기 확정 실패");
  assert.strictEqual(p06Res.monthStartAfterDec, 4500, "P0-B 이번 달 기준값 재설정 실패");
  assert.strictEqual(p06Res.maintRecordKmAfterDec, 45000, "P0-B 기존 정비 기록이 임의 변경됨");
  assert.strictEqual(p06Res.deltaAfterDec, null, "P0-B 하향 정정 후 음수 누적/전달 대비가 표시됨");
  assert(!p06Res.deltaBadgeAfterDec.includes("-"), "P0-B 홈 누적 배지에 음수 표시 잔존");
  assert.strictEqual(p06Res.prevSnapPreserved, 46000, "P0-B 과거 월 스냅샷 원본이 훼손됨");
  assert.strictEqual(p06Res.incModalOpenedOnHome, false, "P0-B 상향 저장은 확인 없이 즉시 저장되어야 함");
  assert.strictEqual(p06Res.kmAfterInc, 46000);
  assert.strictEqual(p06Res.kmAfterQuick, 46500);

  assert(p06Res.emptyNoSetsHtml.includes("저장된 내 정비 세트가 없습니다"), "P0-C 세트 0개 기본 화면 훼손");
  assert(p06Res.headerNormal.includes("4개"), "P0-C 전체 세트 배지 오류");
  assert(p06Res.headerFiltered0.includes("4개 중 0개"), "P0-C 검색 중 전체/결과 배지 누락");
  assert(p06Res.emptySearchHtml.includes("&lt;b&gt;") && !p06Res.emptySearchHtml.includes("'<b>'"), "P0-C 검색어 XSS 이스케이프 누락");
  assert(p06Res.emptySearchHtml.includes("검색 결과가 없어요") && p06Res.emptySearchHtml.includes("clearPartKeywordInput"), "P0-C 검색 결과 없음 안내·버튼 누락");
  assert.strictEqual(p06Res.kwAfterSave, "", "P0-C 품번 저장 시 검색어 자동 초기화 실패");
  assert(p06Res.setsHtmlAfterSave.includes("26300-35505") && p06Res.toastAfterSave.includes("검색어를 지우고"), "P0-C 저장 후 품번 노출/토스트 안내 실패");

  assert(p06Res.hintAfterKo.includes("제외했어요"), "P0-D 한글 제외 안내 누락");
  assert(p06Res.hintAfterDigit.includes("제외했어요") && p06Res.hintAfterDigit.includes("4 / 10~17자리"), "P0-D 숫자 추가 입력 후 제외 안내 조기 소실");
  assert(!p06Res.hintAfterValid10.includes("확인됨") && p06Res.hintAfterValid10.includes("제외했어요") && p06Res.hintAfterValid10.includes("10자리 입력됨"), "P0-D/7차 P0-A 10자리 시 확인됨 미노출 및 제외 안내 유지 실패");
  assert(p06Res.hintAfterIOQPersist.includes("I·O·Q"), "P0-D I·O·Q 제외 안내 유지 실패");
  assert(p06Res.hintAfterEmpty.includes("비워두고 등록"), "P0-D 빈칸 시 기본 안내 복귀 실패");
  assert(p06Res.homeErrBeforeReg.length > 0 && p06Res.homeErrAfterRegNoVin === "", "P0-D VIN 없는 차량 등록 후 홈 오류 초기화 실패");

  assert(p06Res.nameErrLive.includes("40자 이하") && p06Res.nameErrLive.includes("70자"), "P0-E 40자 초과 인라인 안내 누락");
  assert.strictEqual(p06Res.carsAfterLong, p06Res.carsBeforeLong, "P0-E 70자 이름 저장 차단 실패");
  assert.strictEqual(p06Res.nameLenUntruncated, 70, "P0-E 입력값이 말없이 잘려나감");
  assert.strictEqual(p06Res.keptLegacyNameLen, 70, "P0-E 기존 저장 긴 이름 데이터 훼손");
});

runSuite("17. PartNote P0 7차 수정 (P0-A~P0-E) 실제 동작 검증", () => {
  const res = vm.runInContext(`(() => {
    resetAddCarWizard();
    store.myCars = [];
    store.activeCarId = "";
    store.currentPresetKey = "ALL";
    store.pendingHomeVin = "";

    const homeVin = document.getElementById("vinInput");
    const homeMsg = document.getElementById("homeVinInlineMsg");
    const vehNameEl = document.getElementById("vehName");
    vehNameEl.textContent = "내 차량을 등록해 주세요";

    // P0-A: 표 3종 + 정상 17자리
    homeVin.value = "45678901234";
    onVinInputChange("45678901234", { isComposing: false });
    const msgNum11 = homeMsg.textContent;
    const segYrNum11 = document.getElementById("segYearDesc").textContent;
    handleVinSearch();
    const presetAfterUnknown = store.currentPresetKey;
    const vehNameAfterUnknown = vehNameEl.textContent;
    const pendingVinAfterHome = store.pendingHomeVin;

    homeVin.value = "KMHIOQ1234567890";
    onVinInputChange("KMHIOQ1234567890", { isComposing: false });
    const msgIOQ13 = homeMsg.textContent;

    homeVin.value = "abc1234567890가나다!xyzx";
    onVinInputChange("abc1234567890가나다!xyzx", { isComposing: false });
    const msgMixed17 = homeMsg.textContent;

    clearVinInput();
    const pendingAfterClear = store.pendingHomeVin;

    homeVin.value = "KMHD841CBNU123456";
    onVinInputChange("KMHD841CBNU123456", { isComposing: false });
    const msgValid17 = homeMsg.textContent;
    const segYrValid17 = document.getElementById("segYearDesc").textContent;
    handleVinSearch();
    const pendingValid17 = store.pendingHomeVin;

    // P0-A2: 홈 적용 VIN -> 등록 4단계 자동 채움 & 불일치 경고
    selectWizardBrand("기아");
    selectWizardModel("기아", 0);
    selectWizardYear(2024);
    const prefilledVin = document.getElementById("newCarVinInput").value;
    const prefilledHint = document.getElementById("wizardVinLiveHint").textContent;
    // 브랜드·연식 불일치 상태에서도 저장 허용 확인
    const carsBeforeMismatch = store.myCars.length;
    registerNewVehicle();
    const carsAfterMismatch = store.myCars.length;
    finishPostAddCarSetup(false, true);

    // 이미 등록된 차량 VIN은 다음 등록 4단계에 자동 채우지 않음
    store.pendingHomeVin = "KMHD841CBNU123456";
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    const vinWhenAlreadySaved = document.getElementById("newCarVinInput").value;

    // P0-A3: 조합 중(isComposing) 자릿수 안내 실시간 갱신 및 빈칸 복귀
    const wizVin = document.getElementById("newCarVinInput");
    const wizHint = document.getElementById("wizardVinLiveHint");
    wizVin.value = "AB";
    onWizardVinInput("AB", { isComposing: true });
    const hintComp2 = wizHint.textContent;
    wizVin.value = "";
    onWizardVinInput("", { isComposing: true });
    const hintCompEmpty = wizHint.textContent;

    // P0-B: 단계별 뒤로가기 (4->3->2->1->닫기) 및 드래프트 보존
    resetAddCarWizard();
    openFullPageWindow("mycars");
    openFullPageWindow("addcar");
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    document.getElementById("newCarNameInput").value = "내 아반떼 튜닝카";
    onWizardCarNameInput("내 아반떼 튜닝카");
    selectWizardFuelType("하이브리드");
    document.getElementById("newCarVinInput").value = "KMHD841CBNU999999";
    onWizardVinInput("KMHD841CBNU999999");

    handleFullPageBack(); // 4 -> 3
    const stepAfterBack1 = getAddCarWizardStep();
    selectWizardYear(2024); // 같은 연식 재선택 -> 이름·연료·VIN 유지
    const sameYearName = document.getElementById("newCarNameInput").value;
    const sameYearVin = document.getElementById("newCarVinInput").value;

    handleFullPageBack(); // 4 -> 3
    selectWizardYear(2023); // 다른 연식 선택 -> 이름 새로, VIN 유지
    const diffYearName = document.getElementById("newCarNameInput").value;
    const diffYearVin = document.getElementById("newCarVinInput").value;

    handleFullPageBack(); // 4 -> 3
    handleFullPageBack(); // 3 -> 2
    const stepAfterBack2 = getAddCarWizardStep();
    handleFullPageBack(); // 2 -> 1
    const stepAfterBack3 = getAddCarWizardStep();
    handleFullPageBack(); // 1 -> mycars
    const fpAfterBack4 = store.currentFullPageKey;

    // 같은 연식 재선택 시 실제 저장된 fuelType으로 연료 유지 검증
    resetAddCarWizard();
    selectWizardBrand("현대");
    selectWizardModel("현대", 0);
    selectWizardYear(2024);
    selectWizardFuelType("하이브리드");
    handleFullPageBack();
    selectWizardYear(2024);
    registerNewVehicle();
    const sameYearFuel = store.myCars[0].fuelType;
    finishPostAddCarSetup(false, true);

    // P0-B: 입력 모달 dirty 확인 (변경 없음 즉시 닫기 vs 변경 후 버리기 확인)
    const activeCar = store.myCars[0];
    openMaintEditModal("ENGINE_OIL");
    closeMaintEditModal();
    const editOpenWhenClean = document.getElementById("maintEditModal").classList.contains("open");

    openMaintEditModal("ENGINE_OIL");
    document.getElementById("maintEditCostInput").value = "55000";
    closeMaintEditModal();
    const editStillOpenWhenDirty = document.getElementById("maintEditModal").classList.contains("open");
    const discardModalOpen = document.getElementById("mpcOdometerConfirmModal").classList.contains("open");
    const discardTitle = document.getElementById("mpcOdometerConfirmTitle").textContent;
    cancelOdometerConfirmModal(); // 계속 입력
    const editAfterKeep = document.getElementById("maintEditModal").classList.contains("open");
    closeMaintEditModal();
    confirmOdometerUpdateAndSave(); // 버리기
    const editAfterDiscard = document.getElementById("maintEditModal").classList.contains("open");

    // P0-C: 품번 5곳 한글/특수문자 차단 + 하이픈/공백 정리 + 5자리 이상 통일
    const pnBadKo = validatePartNoInput("97133ㄹ2100", { allowEmpty: false });
    const pnHyphen = validatePartNoInput("97133-F2100", { allowEmpty: false });
    const pnSpace = validatePartNoInput("97133 F2100", { allowEmpty: false });
    const pnShort = validatePartNoInput("1234", { allowEmpty: false });
    const pnEmpty = validatePartNoInput("", { allowEmpty: false });
    const pnNormUnchanged = normalizePn("97133ㄹ2100");

    // 실제 품번 등록 모달 차단 검증
    openPartCaptureOcrModal();
    const regPnInp = document.getElementById("regPartNoInput");
    regPnInp.value = "97133ㄹ2100";
    const regSaveRes = saveVerifiedPartToSet(false);
    const regErrText = document.getElementById("regPartNoInputError").textContent;
    const regKeptVal = regPnInp.value;
    closePartCaptureOcrModal(true);

    // 대리점 직접 입력 / WPC / 바코드 수동 검증
    document.getElementById("counterQuickPartNo").value = "97133ㄹ2100";
    const cRes = addQuickPartFromCounterTab();
    const cErr = document.getElementById("counterQuickPartNoError").textContent;

    document.getElementById("wpcBridgePartNo").value = "97133ㄹ2100";
    const wRes = addFromWpcBridge();
    const wErr = document.getElementById("wpcBridgePartNoError").textContent;

    document.getElementById("barcodeManualInput").value = "97133ㄹ2100";
    const bRes = processScannedBarcode("97133ㄹ2100", { fromManual: true });
    const bErr = document.getElementById("barcodeManualInputError").textContent;

    return {
      msgNum11, segYrNum11, presetAfterUnknown, vehNameAfterUnknown, pendingVinAfterHome,
      msgIOQ13, msgMixed17, pendingAfterClear, msgValid17, segYrValid17, pendingValid17,
      prefilledVin, prefilledHint, carsBeforeMismatch, carsAfterMismatch, vinWhenAlreadySaved,
      hintComp2, hintCompEmpty,
      stepAfterBack1, sameYearName, sameYearFuel, sameYearVin, diffYearName, diffYearVin,
      stepAfterBack2, stepAfterBack3, fpAfterBack4,
      editOpenWhenClean, editStillOpenWhenDirty, discardModalOpen, discardTitle, editAfterKeep, editAfterDiscard,
      pnBadKo, pnHyphen, pnSpace, pnShort, pnEmpty, pnNormUnchanged,
      regSaveRes, regErrText, regKeptVal,
      cRes, cErr, wRes, wErr, bRes, bErr
    };
  })()`, sandbox);

  // P0-A assertions
  assert(!res.msgNum11.includes("확인됨") && res.msgNum11.includes("11자리 입력됨") && res.segYrNum11 === "17자리 미만", `P0-A 11자리 숫자 오해독: ${res.msgNum11} / ${res.segYrNum11}`);
  assert.strictEqual(res.presetAfterUnknown, "ALL", "P0-A 미인식 VIN이 presetKey를 변경함");
  assert.strictEqual(res.vehNameAfterUnknown, "내 차량을 등록해 주세요", "P0-A 미인식 VIN이 차량명을 변경함");
  assert.strictEqual(res.pendingVinAfterHome, "45678901234", "P0-A 홈 적용 VIN 미보관");
  assert(!res.msgIOQ13.includes("확인됨") && res.msgIOQ13.includes("제외했어요") && res.msgIOQ13.includes("13자리 입력됨"), `P0-A IOQ13 안내 오류: ${res.msgIOQ13}`);
  assert(!res.msgMixed17.includes("확인됨") && res.msgMixed17.includes("제외했어요") && res.msgMixed17.includes("알 수 없는"), `P0-A 혼합17 안내 오류: ${res.msgMixed17}`);
  assert.strictEqual(res.pendingAfterClear, "", "P0-A 홈 VIN 지우기 시 pendingHomeVin 미초기화");
  assert(!res.msgValid17.includes("확인됨") && res.msgValid17.includes("현대 승용") && res.msgValid17.includes("2022년형") && res.segYrValid17 === "2022년형", `P0-A 정상 17자리 해석 오류: ${res.msgValid17}`);
  assert.strictEqual(res.prefilledVin, "KMHD841CBNU123456", "P0-A2 홈 VIN 등록 4단계 자동 채움 실패");
  assert(res.prefilledHint.includes("홈에서 입력한 차대번호예요") && res.prefilledHint.includes("달라요"), `P0-A2 연계/불일치 안내 누락: ${res.prefilledHint}`);
  assert.strictEqual(res.carsAfterMismatch, res.carsBeforeMismatch + 1, "P0-A 브랜드/연식 불일치 시 저장이 차단됨");
  assert.strictEqual(res.vinWhenAlreadySaved, "", "P0-A2 이미 등록된 차량 VIN이 중복 채워짐");
  assert(res.hintComp2.includes("2 / 10~17자리"), `P0-A3 조합 중 자릿수 안내 미갱신: ${res.hintComp2}`);
  assert(res.hintCompEmpty.includes("비워두고 등록"), `P0-A3 조합 중 빈칸 기본 안내 미복귀: ${res.hintCompEmpty}`);

  // P0-B assertions
  assert.strictEqual(res.stepAfterBack1, 3, "P0-B 4->3 단계 뒤로가기 실패");
  assert.strictEqual(res.sameYearName, "내 아반떼 튜닝카", "P0-B 같은 연식 재선택 시 이름 유지 실패");
  assert.strictEqual(res.sameYearFuel, "하이브리드", "P0-B 같은 연식 재선택 시 연료 유지 실패");
  assert.strictEqual(res.sameYearVin, "KMHD841CBNU999999", "P0-B 같은 연식 재선택 시 VIN 유지 실패");
  assert(res.diffYearName.includes("2023년형") && res.diffYearName !== "내 아반떼 튜닝카", "P0-B 다른 연식 선택 시 이름 갱신 실패");
  assert.strictEqual(res.diffYearVin, "KMHD841CBNU999999", "P0-B 다른 연식 선택 시 VIN 유지 실패");
  assert.strictEqual(res.stepAfterBack2, 2, "P0-B 3->2 단계 뒤로가기 실패");
  assert.strictEqual(res.stepAfterBack3, 1, "P0-B 2->1 단계 뒤로가기 실패");
  assert.strictEqual(res.fpAfterBack4, "mycars", "P0-B 1단계에서 진입 전 화면(mycars) 복귀 실패");
  assert.strictEqual(res.editOpenWhenClean, false, "P0-B 미수정 모달은 즉시 닫혀야 함");
  assert.strictEqual(res.editStillOpenWhenDirty, true, "P0-B 수정된 모달이 확인 없이 닫힘");
  assert.strictEqual(res.discardModalOpen, true);
  assert.strictEqual(res.discardTitle, "입력한 내용을 버릴까요?");
  assert.strictEqual(res.editAfterKeep, true, "P0-B 계속 입력 시 모달 유지 실패");
  assert.strictEqual(res.editAfterDiscard, false, "P0-B 버리기 시 모달 닫힘 실패");

  // P0-C assertions
  assert.strictEqual(res.pnBadKo.ok, false);
  assert(res.pnBadKo.message.includes("한글 'ㄹ'"), `P0-C 한글 검출 문구 오류: ${res.pnBadKo.message}`);
  assert.strictEqual(res.pnHyphen.ok, true);
  assert.strictEqual(res.pnHyphen.clean, "97133F2100");
  assert.strictEqual(res.pnSpace.ok, true);
  assert.strictEqual(res.pnSpace.clean, "97133F2100");
  assert.strictEqual(res.pnShort.ok, false);
  assert(res.pnShort.message.includes("5자리 이상"), "P0-C 5자리 이상 문구 불일치");
  assert.strictEqual(res.pnEmpty.ok, false);
  assert.strictEqual(res.pnNormUnchanged, "971332100", "P0-C normalizePn() 기존 동작 훼손");
  assert.strictEqual(res.regSaveRes, false);
  assert(res.regErrText.includes("한글 'ㄹ'") && res.regKeptVal === "97133ㄹ2100", "P0-C 품번 등록 모달 차단/값 유지 실패");
  assert.strictEqual(res.cRes, false);
  assert(res.cErr.includes("한글 'ㄹ'"), "P0-C 대리점 직접 입력 차단 실패");
  assert.strictEqual(res.wRes, false);
  assert(res.wErr.includes("한글 'ㄹ'"), "P0-C WPC 직접 입력 차단 실패");
  assert.strictEqual(res.bRes, false);
  assert(res.bErr.includes("한글 'ㄹ'"), "P0-C 바코드 수동 입력 차단 실패");

  // P0-D & P0-E structural checks on real assets
  const modalsShellSrc = read("app/src/main/assets/js/modals_shell.js");
  const popupBodyIdx = modalsShellSrc.indexOf('<div class="mpc-center-popup-body">');
  const popupFooterIdx = modalsShellSrc.indexOf('<div class="mpc-center-popup-footer">');
  const scrollCueIdx = modalsShellSrc.indexOf('id="postAddCarScrollCue"');
  assert(popupBodyIdx > 0 && popupFooterIdx > popupBodyIdx && scrollCueIdx > popupFooterIdx, "P0-D 초기 설정 버튼이 단일 스크롤 영역 내부에 있지 않음");
  assert(modalsShellSrc.includes("word-break:keep-all; overflow-wrap:anywhere;"), "P0-D 초기 설정 제목 줄바꿈 규칙 누락");
  const respCss = read("app/src/main/assets/css/responsive.css");
  assert(respCss.includes(".ledger-type-grid") && respCss.includes(".ledger-form-row-2col"), "P0-D 차계부 큰 글꼴 규칙 누락");

  const htmlSrc = read("app/src/main/assets/index.html");
  const chipsPos = htmlSrc.indexOf('class="km-quick-chips"');
  const badgePos = htmlSrc.indexOf('id="homeKmDeltaBadgeWrap"');
  assert(chipsPos > 0 && badgePos > chipsPos, "P0-E 누적 주행거리 줄이 단축 버튼 아래로 이동되지 않음");
});

console.log("--------------------------------------------------------------");
if (failed > 0) {
  console.error(`결과: ${passed}개 통과, ${failed}개 실패`);
  process.exit(1);
}
console.log(`결과: 총 ${passed}개 스위트 전원 통과 (0 실패)`);
console.log("==============================================================");
