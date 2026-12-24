# AGENTS.md — 파츠노트 (PartsNote / 모비스 파츠카트)

> **Antigravity 에이전트 작업 지침서**
> 이 파일은 **모비스 파츠카트** 안드로이드 하이브리드 앱 프로젝트를 이어서 개발·유지보수할 때 반드시 지켜야 하는 규칙, 아키텍처, 파일 구조, 그리고 지금까지 완료된 작업 이력을 정리한 기준 문서입니다.

---

## 1. 프로젝트 개요 & 빌드 환경

| 항목 | 값 |
|---|---|
| **앱 이름** | 파츠노트 (PartsNote · 패키지 `com.cosmo.partsnote`) |
| **현재 버전** | `v3.1.25` (`versionCode = 3125`, `versionName = "3.1.25"`) |
| **패키지명 (`applicationId`)** | `com.cosmo.partsnote` |
| **아키텍처** | Android Native Kotlin (`WebView` + `WebViewAssetLoader` + `WorkManager`) + 모듈형 HTML/CSS/JS |
| **Android SDK** | `compileSdk = 35`, `minSdk = 26`, `targetSdk = 35` |
| **Gradle / AGP / Kotlin** | Gradle `8.7` · AGP `8.5.2` · Kotlin `1.9.24` |
| **권장 JDK (Gradle JVM)** | **Java 17** 또는 **Java 21** (Gradle 8.7은 JVM 25 미지원) |
| **주요 네이티브 의존성** | `androidx.webkit:webkit:1.12.1`, `androidx.work:work-runtime-ktx:2.9.1`, `androidx.activity:activity-ktx:1.9.3`, `com.google.android.material:material:1.12.0` |

---

## 2. 필수 개발 규칙 & 제약사항 (Hard Rules)

1. **디자인 시스템 엄수 (`DESIGN.md` · `DESIGN_SYSTEM.md`)**
   - 기존의 `Light Precision Cockpit` / `OEM Engineering Manual v3.0` 규칙을 폐기하고, 토스·애플 위젯에서 영감을 얻은 **Bento Pulse v3.1** 디자인 시스템을 적용합니다.
   - 기본 톤: 라이트 `#F2F4F7` 캔버스 + 순백 둥근 타일(`#FFFFFF`, 테두리 `#DCE1E9`) / 다크 `#0B0D12` 캔버스 + `#16181F` 타일, 단일 포인트 일렉트릭 블루(`#1E5EFF` · 다크 텍스트 `#8AB0FF`).
   - 모서리 조형: 4단계 둥근 반경(`10px` 칩/작은 버튼 · `14px` 버튼/입력 · `20px` 타일 · `28px` 시트/탭바 · `999px` 알약 칩/스위치)과 좌우 16px 정렬 축에 맞춘 플로팅 알약 하단 탭바를 유지합니다.
   - 좌측 컬러 스파인·점선 절취선·실선 표제란 장식과 `backdrop-filter` 블러·무한 셰이머 애니메이션을 금지합니다.
   - 모든 주행거리(`km`), 비용(`원`), 소모율(`%`), 날짜는 `font-variant-numeric: tabular-nums`를 적용하고, VIN·품번은 슬래시 제로(`.mpc-code-num`)로 표기합니다.
   - 정비 항목 아이콘은 자체 제작 24×24 자동차 SVG 아이콘(`getMaintSvgPath` + `renderMaintIconBadge`)을 사용합니다.

2. **정식 출시판 클린 스타트 원칙 (Clean Slate Policy)**
   - `app/src/main/assets/` 본체에는 샘플 차량, 가짜 VIN, 가짜 구매기록, 가짜 정비/세차 이력, 하드코딩된 순정 품번(`INITIAL_PARTS`, `IMPROVED_RELATIONS_DB`, `myMaintSets`, `cart`)을 절대 포함하지 않습니다.
   - 최초 실행 시 차량 0대 상태로 시작하며, 홈·정비·내 정비 세트·대리점 제시·WPC 5개 탭 모두 차량 미등록 상태를 안전하게 렌더링해야 합니다.
   - 개발·테스트용 샘플 데이터는 release APK에 포함되지 않는 프로젝트 루트의 `dev_tools/demo_seed.js`에만 분리 보관합니다.
   - 정식판 로컬 스토리지 접두사는 `mp_prod_v2_`를 유지합니다.

3. **자동 SemVer 버전 동기화**
   - 기능 추가·버그 수정 시 `MAJOR.MINOR.PATCH` 규칙에 따라 버전을 올리고 아래 3곳을 항상 동기화합니다:
     - `app/build.gradle.kts` (`versionCode`, `versionName`)
     - `app/src/main/assets/js/core_store.js` (`APP_VERSION_SHORT`, `APP_VERSION_FULL`, `APP_VERSION_STRING`)
     - `app/src/main/assets/index.html` 내 공지사항(`#fpScreenNotice`) 최신 업데이트 카드

4. **안드로이드 네이티브 & 보안 불변 규칙**
   - **Edge-to-Edge 상단바 겹침 방지**: `WebView`는 자체 `setPadding()`을 무시하므로 반드시 부모 `FrameLayout`에 `ViewCompat.setOnApplyWindowInsetsListener`로 시스템 인셋 패딩을 적용합니다 (`MainActivity.kt` 유지).
   - **120Hz 렌더링 최적화**: `WebView.setLayerType(View.LAYER_TYPE_HARDWARE, null)` + `android:hardwareAccelerated="true"` 유지. 과도한 `backdrop-filter: blur()` 및 무한 셰이머 애니메이션 금지.
   - **보안 설정 유지**: `WebViewAssetLoader` 가상 HTTPS 호스트(`https://appassets.androidplatform.net/assets/index.html`), `allowFileAccess = false`, `allowBackup = false`, `usesCleartextTraffic = false`, `MIXED_CONTENT_NEVER_ALLOW`, `setWebContentsDebuggingEnabled(false)`, R8 난독화(`isMinifyEnabled = true`, `isShrinkResources = true`) + `app/proguard-rules.pro`의 `JavascriptInterface` / `*Worker` keep 규칙 유지.
   - **XSS & 백업 검증**: 사용자 입력 렌더링 시 `escapeHtmlSafe` / `escapeJsArg` 사용, JSON 백업 가져오기 시 스키마 검증 유지.
   - **뒤로가기 동작 규칙**: 팝업 모달·상세 풀스크린·사이드 메뉴가 열려 있을 때는 해당 창만 닫고, 5개 탭 중 어느 메인 화면에서든 뒤로가기 2회(2초 이내) 시 앱 종료(`MainActivity.kt` + `nav_and_vin.js`).
   - **주간 주행거리 알림 고정 규칙**: 주행거리 입력 알림은 설정에서 끄거나 주기를 바꿀 수 없으며 **7일(매주 1회) 고정**으로 `WorkManager`에 등록됩니다.

5. **브랜드 자산 & 명칭 유지**
   - 앱 이름(`모비스 파츠카트`), `app/src/main/assets/img/logo_{hyundai,kia,genesis}.png`, 그리고 `VEHICLE_LINEUPS_2005_2026`의 세대별 차량 이미지 매핑은 사용자가 변경을 요청하기 전까지 그대로 유지합니다.
   - 사용자 응대 및 앱 내 UI 문구는 친절하고 자연스러운 한국어(`존댓말`)를 사용합니다.

---

## 3. 프로젝트 파일 구조 (File & Module Map)

```text
.
├── AGENTS.md                           # (본 문서) 에이전트 작업 규칙·구조·이력 기준서
├── DESIGN.md                           # YAML 디자인 토큰 스키마 + Bento Pulse v3.1 디자인 명세
├── DESIGN_SYSTEM.md                    # Bento Pulse v3.1 UI 요약 기준서
├── PROJECT_INDEX.md                    # 코드 모듈 인덱스 및 레거시 주석 안내
├── PRIVACY_POLICY_AND_TERMS.md         # 개인정보 처리방침 · 이용약관 · 비공식 앱 고지
├── build.gradle.kts                    # 루트 Gradle 설정 (AGP 8.5.2, Kotlin 1.9.24)
├── settings.gradle.kts                 # 프로젝트 모듈 정의
├── gradle.properties                   # AndroidX / JVM 빌드 옵션
├── gradle/wrapper/
│   └── gradle-wrapper.properties       # Gradle 8.7 래퍼 설정
├── dev_tools/
│   ├── demo_seed.js                    # APK 미포함 개발·테스트 전용 분리 데모 데이터
│   └── tests/
│       ├── README.md                   # 회귀 테스트 실행 가이드
│       └── run_regression.js           # 정식 자동 회귀 테스트 스위트 (11개 도메인·보안 검증)
└── app/
    ├── build.gradle.kts                # 앱 모듈 빌드 설정 (v3.1.0 / Build 3100, R8·JUnit4·verifyWebRegression)
    ├── package.json                    # Node 18 ESM node --check 호환 설정 ("type": "module", APK 미포함)
    ├── proguard-rules.pro              # AndroidBridge & WorkManager Worker R8 보존 규칙
    └── src/
        ├── test/java/com/cosmo/partsnote/
        │   └── PartsNoteNativePolicyTest.kt # Kotlin 보안·백업·알림 불변 정책 JUnit 4 단위 테스트
        └── main/
        ├── AndroidManifest.xml         # 권한(INTERNET, CAMERA, VIBRATE, POST_NOTIFICATIONS) · dataExtractionRules
        ├── java/com/cosmo/partsnote/
        │   ├── MainActivity.kt         # WebViewAssetLoader, Insets, 2회 뒤로가기, AndroidBridge
        │   └── NotificationWorkers.kt  # WorkManager(주간 주행거리 고정·소모품 임박·10초 테스트)
        ├── res/                        # 테마·아이콘, values-night(다크 스플래시) 및 xml/data_extraction_rules.xml(Android 12+ 백업 차단)
        └── assets/
            ├── index.html              # 경량 앱 셸(5개 메인 탭 + 드로어 + 풀페이지 프레임 + #appModalsRoot)
            ├── css/                    # Light Precision Cockpit 7개 레이어 CSS 모듈
            │   ├── tokens.css          # 단일 :root 디자인 토큰 & 키프레임
            │   ├── base_layout.css     # 리셋, 앱 셸, 내비게이션, 120Hz ViewPager, 토스트
            │   ├── components.css      # 버튼, 배지, 카드, 입력, 스위치, 시맨틱 상태 클래스
            │   ├── tabs.css            # 5개 탭, 정비 상세 계기판, 차량추가, 차계부 달력
            │   ├── modals_overlays.css # 스플래시, 드로어, 풀페이지, 바텀시트, 날짜선택기
            │   ├── theme_dark.css      # 다크모드(html[data-theme="dark"]) 오버라이드
            │   └── responsive.css      # 소형(380/400px) · 폴더블/태블릿(600px+ 2열)
            ├── img/                    # 브랜드 로고 PNG (logo_hyundai/kia/genesis.png)
            └── js/                     # 21개 표준 ES Modules (<script type="module">)
                ├── store.js                 # 단일 중앙 상태 저장소(AppStore) 및 Dirty-Tab 상태
                ├── core_store.js            # 버전 상수, 차종 카탈로그, 오프라인 도면/실루엣
                ├── utils_common.js          # XSS 이스케이프, 포맷터, 클립보드, 스토리지
                ├── icons.js                 # Precision Line 2.0 중앙 SVG 아이콘 레지스트리
                ├── data_static_docs.js      # 공지 이력·사용법·약관 전문·타이어 규격 지연 마운트
                ├── modals_shell.js          # 공통 바텀시트·확인 다이얼로그 빌더 및 마운트
                ├── view_sync.js             # Dirty-Tab 활성 탭 우선 부분 렌더러 · 전역 크롬 동기화
                ├── vin_and_garage.js        # VIN 해독기, 4단계 차량추가, 차고/카탈로그 관리
                ├── navigation.js            # 드로어, 풀페이지, ViewPager 피크 스와이프, 뒤로가기
                ├── maint_catalog.js         # 25종/6종 카탈로그, 듀오톤 SVG, 소모율 계산
                ├── maint_tab.js             # 홈 주행거리/제원, 유지비 합산, 정비 탭, 주기 모달
                ├── maint_detail.js          # 정비 상세 계기판, 타임라인, 삭제확인, 날짜선택기
                ├── tab_sets.js              # 내 정비 세트 탭 (아코디언, 비동기 클립보드 인식)
                ├── tab_counter.js           # 대리점 제시·장바구니 통합 탭, 통화 브리핑
                ├── offline_barcode_engine.js # 100% 오프라인 Pure-JS 1D 바코드 엔진
                ├── scanner.js               # 바코드 검수 UI, 실시간 카메라, 라벨 사진 디코딩
                ├── ledger_calendar.js       # 차계부 통합 달력 (월간/연간), 재호출/삭제
                ├── backup_manager.js        # JSON 백업 심층 검증, 내보내기/병합 복원
                ├── drawer_settings.js       # WPC 외부 열기, 설정/테마/초기화, 오픈소스/문의
                ├── event_delegation.js      # CSP-safe 전역 data-* 이벤트 위임 라우터
                └── app_init.js              # 순수 ES Module 엔트리포인트(역참조 0) · 부트스트랩 · 네이티브 콜백
```

---

## 4. 완료된 작업 이력 (Release History)

- **`v3.1.25` (Build 3125)**
  - **P0 QA 7차 수정 (P0-A ~ P0-E)**:
    - P0-A (`store.js`, `core_store.js`, `vin_and_garage.js`): 근거 없는 `"확인됨"`·임의 연식 추정 제거(17자리 + 아는 제조사일 때만 해석), 제외 문자 안내를 10자리 이상에서도 유지, 4단계 브랜드/연식 2년차 불일치 경고(저장 허용), 홈 미인식 VIN 시 부품 목록/차량명 불변, 홈 적용 VIN → 등록 4단계 연계, 조합 중(`isComposing`) 안내 실시간 갱신.
    - P0-B (`navigation.js`, `vin_and_garage.js`, `maint_tab.js`, `maint_detail.js`, `ledger_calendar.js`, `tab_sets.js`, `modals_shell.js`): 차량 등록 2~4단계 뒤로가기 시 앞 단계 복귀·1단계 진입 전 화면 복귀·드래프트 보존, 입력 모달 4종(정비 기록/차계부/품번 등록) 수정 후 닫기 시 공용 확인 창(`"입력한 내용을 버릴까요?"`).
    - P0-C (`utils_common.js`, `modals_shell.js`, `index.html`, `tab_sets.js`, `tab_counter.js`, `drawer_settings.js`, `scanner.js`, `event_delegation.js`): 품번 직접 입력 5곳에 `validatePartNoInput()` 차단(한글·특수문자 값 유지·인라인 오류)·`"5자리 이상"` 통일·영문 자판 힌트 적용(`normalizePn()` 불변).
    - P0-D (`modals_shell.js`, `components.css`, `responsive.css`, `vin_and_garage.js`, `core_store.js`, `MainActivity.kt`): `#postAddCarSetupModal` 단일 통합 스크롤 + 키보드 시 알림 설명 숨김 + `word-break: keep-all; overflow-wrap: anywhere`, `#ledgerAddModal` 큰 글꼴 2열/1열 규칙, Android 10 레거시 키보드 높이 지연 재동기화 보강.
    - P0-E (`index.html`, `tabs.css`): `#homeKmDeltaBadgeWrap`을 `.km-quick-chips` 아래로 이동해 첫 저장 전후·큰 글꼴에서 단축 버튼 위치 밀림 0px 보장.
- **`v3.1.24` (Build 3124)**
  - **P0 QA 1~6차 수정 통합 반영**:
    - P0-A (`navigation.js`, `tabs.css`, `modals_overlays.css`, `responsive.css`, `theme_dark.css`, `core_store.js`, `vin_and_garage.js`): `html.ime-open`일 때만 `차량 등록 완료` 버튼을 `sticky`로 고정하고 하단 틈을 0px로 제거, 스크롤 계산에 버튼 실제 높이·오류/안내 줄 높이를 반영해 입력/검증 실패 시에도 가려지지 않도록 수정.
    - P0-B (`maint_tab.js`): 홈 주행거리 하향 저장 및 정비 기록 주행거리 상향 시 `#mpcOdometerConfirmModal` 확인 창을 띄워 실수 방지, 하향 확정 시 이번 달 기준값(`monthStart*`, `monthlyKmSnapshots[curYm]`)을 리셋해 음수 누적 차단.
    - P0-C (`core_store.js`, `tab_sets.js`): 정비세트 검색 결과 없음 전용 안내·`검색어 지우기` 버튼(`escapeHtmlSafe` 적용)·`N개 중 M개` 배지 추가, 비일치 검색어 상태에서 품번 저장 시 자동 검색 해제·세트 펼침·토스트 안내.
    - P0-D (`MainActivity.kt`, `WebAppBridge.kt`, `event_delegation.js`, `vin_and_garage.js`): `PartsNoteWebView.onCreateInputConnection`에서 VIN 입력칸 포커스 시 영문 대문자 자판 힌트(`IME_FLAG_FORCE_ASCII`, `TYPE_TEXT_FLAG_CAP_CHARACTERS`, `Locale.US`, `restartInput`) 적용, `_vinFilterNotice` 1~9자리 유지, 등록 완료 후 홈 VIN 오류/안내 초기화.
    - P0-E (`index.html`, `vin_and_garage.js`, `event_delegation.js`, `modals_shell.js`, `tabs.css`): 차량명 40자 검증(`CAR_NAME_MAX_LENGTH = 40`, `maxlength` 미사용), `#newCarNameInputError`, 완료 창 줄바꿈 및 홈 제목 2줄 클램프 적용.
- **`v3.1.23` (Build 3123)**
  - **정비 그룹 카드 제목 3줄 구성 · 차량 유지비 타일 이름 단어 단위 줄바꿈**:
    - 원인: 그룹 카드 머리가 [아이콘·제목·관리 x/y + 미리보기] 왼쪽 칸과 [상태 알약·화살표] 오른쪽 칸 2열이라, 오른쪽 칸이 머리 전체 높이에서 폭을 차지해 제목과 미리보기(들어 있는 항목 이름)가 일찍 줄바꿈됨(360px 기본 글씨 미리보기 폭 약 180px · 3~4줄, 매우 크게 최대 6줄, 머리 높이 최대 226px).
    - `maint_tab.js`, `tabs.css`: 주기 그룹 · 기타 정비(`GRP_NON_PERIODIC`) · 숨긴 항목(`GRP_HIDDEN_BOTTOM`) 머리 3종을 `.maint-acc-head-top`(아이콘 · 제목 `flex: 1` · 화살표) → `.maint-acc-head-row`(왼쪽 `.maint-acc-head-meta` 관리 x/y · 항목 n종 · 숨긴 항목, 오른쪽 `.maint-acc-head-status` 상태 알약, `flex-wrap`) → `.maint-acc-head-desc`(카드 전체 폭 미리보기, `keep-all`) → 진행 막대 순서로 바꾸고 인라인 스타일을 클래스로 옮김. 360px 기본 글씨 미리보기 폭 180 → 294px · 1~3줄, 매우 크게 최대 6줄 → 3줄 이하, 머리 높이 최대 226 → 171px.
    - 차량 유지비 타일(`tabs.css` `.mpc-exp-tile-lbl`): `word-break: keep-all`을 더해 360px 매우 크게에서 "세차·외 / 장", "부품 구 / 매"처럼 단어 중간에서 끊기던 이름을 "세차· / 외장", "부품 / 구매"로 줄바꿈.
- **`v3.1.22` (Build 3122)**
  - **정비 항목 이름 말줄임 제거 · 정비세트 헤더 버튼 한 줄 정리 · 앱 사용법/알림 안내 최신화**:
    - 정비 항목 이름(`tabs.css`, `maint_tab.js`): `.maint-item-name`의 `white-space: nowrap` + `text-overflow: ellipsis`를 없애고 `word-break: keep-all` 줄바꿈으로 전환(390px 기본 글씨 9개, 360px 매우 크게 24개 잘림 → 0개). 기록 전·기타·숨김 줄을 `.maint-subitem-line`(flex-wrap) · `.maint-subitem-main`(`flex: 1 1 220px`) · `.maint-subitem-actions`로 바꿔, 이름 칸이 220px보다 좁으면 버튼이 이름 아래 오른쪽으로 내려가게 함(기록된 항목의 버튼 줄과 같은 배치). 보조 줄(`.maint-item-sub`)도 단어 중간에서 끊기지 않게 함.
    - 정비세트 헤더(`tab_sets.js`, `components.css`): v3.1.20의 별도 줄(`.set-sec-tools`)을 없애고 `.set-sec-actions` 한 묶음에 [불러오기] · [+ 새 세트] · [모두 펼치기 ⌄](세트 2개 이상) 순서로 배치. 제목과 한 줄에 안 들어가면 묶음째 제목 아래 오른쪽으로 내려가고(360·412px 기본 글씨는 한 줄), 360px 매우 크게처럼 그 줄에도 안 들어갈 때만 묶음 안에서 줄바꿈. 버튼 높이는 `align-items: stretch`로 통일.
    - 앱 사용법(`data_static_docs.js` `getAppTipsHtml`): 4단계 차량 등록·차종 검색, 세트 [모두 펼치기]·검색·JSON 공유/불러오기, 장바구니 0.5초 길게 누르기·[선택] 삭제, 바코드 결과별 소리·진동, 정비 [오늘 완료]·[주기·수정]·[숨김], 타임라인 → 달력 이동, 차계부 [상세보기] 수정, 글자 크기 4단계, 90% 알림·야간 회피·딥링크로 현행화.
    - 알림 안내(`index.html` 설정, `modals_shell.js` 차량 등록 후 안내): 실제 기준(`MAINT_ALERT_THRESHOLD_PCT = 90`)과 달리 "80%"로 적혀 있던 문구를 90%로 수정.
- **`v3.1.21` (Build 3121)**
  - **바코드 검수 결과 · 차량 등록 단계 · 라이트↔다크 전환 애니메이션 추가 & 정비 그룹 펼침 첫 항목 여백 수정**:
    - 바코드 검수 결과(`scanner.js`, `core_store.js`, `components.css`, `tokens.css`, `modals_shell.js`): 결과 상자를 스캔마다 새로 그려 0.3초 1회 강조(일치 `scanResultPop` 살짝 튀어나옴 · 구형 품번/목록 불일치 `scanResultShake` 좌우 흔들림 + `::after` 테두리 빛남, `transform`·`opacity`만 사용). `playBeepSound()`를 `playScanFeedback(kind)`로 바꿔 결과별 소리·진동을 구분(일치 높은 음 1번 + 40ms · 구형 품번 중간 음 2번 + `[40,80,40]` · 목록 불일치 낮은 음 길게 + 220ms, 기존에는 불일치 시 무음·무진동). `#barcodeMismatchAlertBox`에 `role="status"` `aria-live="polite"`를 추가해 TalkBack이 결과를 읽도록 함.
    - 차량 등록 단계(`vin_and_garage.js`, `tabs.css`, `tokens.css`): `goAddCarWizardStep`에서 새 단계만 0.28초 옆에서 들어오게(다음 `wiz-step-enter-fwd` 오른쪽 24px · 이전 `wiz-step-enter-back` 왼쪽 24px), 끝나면 클래스 제거(안쪽 요소의 `animationend`는 무시). 카드 밖으로 비치지 않게 `#fpScreenAddCar .add-car-form-card`에 `overflow-x: clip`.
    - 라이트↔다크(`drawer_settings.js`, `theme_dark.css`): 앱 시작 때 첫 적용을 뺀 실제 테마 변경(설정 · 앱을 보는 중 시스템 다크모드 변경 · 백업 복원)을 `document.startViewTransition` 0.36초 겹침 전환으로 처리(미지원 WebView는 즉시 전환). 네이티브 상태바·내비게이션바(`setSystemBarsDarkMode`)는 전환 중간(`THEME_FADE_MS / 2`)에 바꿔 화면과 어긋나 보이는 시간을 줄이고, 전환 중 다른 경로의 재적용은 적용할 테마만 갱신(`_themeFadeTarget`).
    - 정비 그룹 펼침 여백(`tabs.css`): 뒤쪽 `.maint-subitems-wrap { padding: 0 9px 9px !important }`가 앞쪽 `padding-top: 12px`를 덮어써 펼친 첫 정비 항목이 헤더 아래 구분선에 0px로 붙어 있었음 → `padding: 12px 9px 9px`. (v3.1.19 리뷰에서 "실제 12px, 측정 오류"로 본 것은 덮어쓰기 전 규칙 값을 본 잘못된 판단이었음.)
- **`v3.1.20` (Build 3120)**
  - **내 정비 세트 [모두 펼치기 / 모두 접기] 버튼 배치·동작 정리 & 세트 검색 즉시 반영**:
    - 원인: 헤더 오른쪽에 알약 버튼 3개([모두 펼치기]·[불러오기]·[+ 새 세트])를 한 줄에 넣어 360px에서 1+2, 412px에서 2+1로 들쭉날쭉 줄바꿈되고 높이(30px · 34px)가 달랐음. 버튼 글자는 검색 결과 세트 기준, 동작은 차량 전체 세트 기준이라 검색 중 "모두 접기"를 누르면 오히려 펼쳐지는 경우가 있었음.
    - `tab_sets.js`, `components.css`: [모두 펼치기]를 헤더 아래 오른쪽 정렬 텍스트 버튼 줄(`.set-sec-tools` · `.set-expand-all-btn`, 36px + 48dp 누름 영역, 펼침 시 화살표 180° 회전)로 분리하고, 헤더 버튼 묶음은 줄바꿈 시에도 오른쪽 정렬(`margin-left: auto`, 간격 8px). `getVisibleMaintSets()` · `areAllMaintSetsOpen()`으로 글자와 동작 기준을 화면에 보이는 세트로 통일하고, 검색 중에는 결과 세트가 모두 펼쳐지므로 버튼을 숨김.
    - `event_delegation.js`: 세트 검색창(`#partKeyword`) 입력·지우기 시 `renderMyMaintSetsView()`를 호출해 목록이 즉시 걸러지도록 수정(기존에는 상단 차량 배너만 갱신되고 목록이 바뀌지 않았음).
- **`v3.1.19` (Build 3119)**
  - **apple-hig · apple-design · mobile-design 리뷰 높음·중간 항목 일괄 수정 (버튼 · 여백 · 글자 크기 · 색)**:
    - 버튼(`components.css`, `base_layout.css`, `tabs.css`, `tab_sets.js`): 작은 버튼·칩 22종의 보이지 않는 누름 영역을 하나의 규칙(`::after` `width/height: max(100%, 48px)`)으로 모아 안드로이드 48dp를 확보하고, 홈 `.mpc-vin-summary-bar` 높이 40→48px, 정비 세트 품목 `[+ 담기]`를 연한 파랑(`btn-mp-soft-blue`)으로 바꿔 강조 버튼 수를 줄임.
    - 여백(`tab_sets.js`, `components.css`): 세트 품목 `[+ 담기]`–`[삭제]` 간격 5→12px, 홈 주행거리 빠른 추가 칩 간격 5→8px. 리뷰의 "정비 그룹 제목–첫 항목 0.3px"는 접힌 아코디언 안 요소를 잰 측정 오류로 확인(실제 12px)되어 수정하지 않음.
    - 글자 크기(`tokens.css` 외 CSS·JS·`index.html` 662곳): 1rem 미만 글자를 `--text-caption`(12px) · `--text-footnote`(14px) · `--text-subhead`(15px) · `--text-body`(17px) 4단계 토큰으로 일원화(본문·버튼 글자 14px 이상, `.cal-year-cnt` 10.9px→12px). 큰 글씨·좁은 화면·폴더블 말줄임 제거: WPC VIN·정비 탭 차량 배지·타일 제목 줄바꿈 허용, 연료 칩 `minmax(max-content, 1fr)`, 주행거리 칩 380px 이하 2열, 차계부 합계 폰 화면 2열, 대리점 검수 타일 버튼·설정 사진 버튼·차계부 하단 버튼 줄바꿈, 설정 테마 선택 아이콘 위 배치(48px), 정비 상세 제목·계기판 `keep-all`, 폴더블 장바구니 `[선택]` 안내 줄 전체 폭 배치.
    - 색(`tabs.css`, `components.css`, `theme_dark.css`, `index.html`): 선택된 차량·연료·정비 필터·차계부 칩을 주 버튼과 같은 채움 파랑 대신 연한 파랑(`#EAF0FF` + `#0F45D9`, 6.41:1)으로 바꾸고 다크모드 선택 칩이 기본 칩 `!important`에 가려지던 문제 수정, 누를 수 없는 "정비탭 연동"을 회색으로 변경.
    - `run_regression.js`: 48dp 누름 영역 규칙·4단계 글자 토큰·1rem 미만 하드코딩 글자 0건 검증 추가.
- **`v3.1.18` (Build 3118)**
  - **장바구니 롱프레스 0.5초 단축 & 누름·선택 표시가 실제로 보이도록 수정**:
    - 원인: 실기기에서 3초 이상 누르면 선택 모드가 정상 진입함을 확인. 2초 임계값이 안드로이드 표준(약 0.5초)보다 4배 길었고, `.mp-part-card`의 배경·테두리 `!important`(라이트 `components.css`, 다크 `theme_dark.css`)가 `.is-long-pressing`·`.is-selected` 표시를 덮어 누르는 동안 아무 피드백이 없어 사용자가 2초 전에 손을 떼고 있었음.
    - `tab_counter.js`: `CART_LONG_PRESS_MS` `2000` → `500`, 목록 안내 문구에서 "2초간" 제거.
    - `tabs.css`, `theme_dark.css`: `.mpc-cart-dropdown-card.is-long-pressing` / `.is-selected` 배경·테두리에 `!important`를 부여해 라이트·다크 모두 실제 표시되도록 하고, 누름 전환을 `0.45s ease-out`으로 단축.
- **`v3.1.17` (Build 3117)**
  - **장바구니 [선택] 버튼 다중 선택 삭제 진입 경로 추가**:
    - `tab_counter.js`, `event_delegation.js`, `tabs.css`: 장바구니 목록 상단에 안내 문구 + `[선택]` 버튼(`enterCartSelectionMode`)을 추가해 롱프레스 없이도 선택 모드 진입. `_cartSelectionModeOn` 플래그로 선택 0개 상태에서도 선택 모드를 유지하고(`isCartSelectionMode`), 선택 0개일 때 `[선택 삭제]` 비활성화, 취소·삭제·장바구니 비움 시 플래그 해제.
    - `event_delegation.js`: 롱프레스 후 손을 뗄 때 click이 발생하지 않는 경우(Android는 롱프레스 후 click을 보내지 않을 수 있음) 450ms 클릭 차단이 사용자의 다음 탭을 삼키던 문제를 `clearCartClickGuardOnNewGesture()`(새 `pointerdown`/`touchstart` 시 차단 해제)로 수정.
- **`v3.1.16` (Build 3116)**
  - **실기기(Android WebView) 장바구니 2초 롱프레스 미동작 수정**:
    - `WebViewConfigurator.kt`: `webView.setOnLongClickListener`로 입력창(`HitTestResult.EDIT_TEXT_TYPE`)을 제외한 영역의 WebView 기본 롱프레스(선택·컨텍스트 메뉴·햅틱)를 소비해, 약 0.5초 시점에 웹 터치가 취소되던 경로를 차단(입력창 길게 눌러 붙여넣기는 유지).
    - `event_delegation.js`: 롱프레스 진행 중 시스템 `touchcancel`이 와도 손가락 이동이 없으면 2초 타이머를 유지하고(`cartLongPressTouchCancelled`), 이 경우 `touchend`가 오지 않으므로 클릭 차단 가드를 즉시 짧게 마무리해 다음 탭(추가 선택)이 막히지 않도록 처리.
- **`v3.1.15` (Build 3115)**
  - **대리점 장바구니 2초 롱프레스 다중 선택 삭제 버그 수정**:
    - `event_delegation.js`: 롱프레스 발동 시 카드 위에 `#cartSelectionActionBar`가 삽입되며 레이아웃이 밀려, 손을 뗄 때의 click이 선택 바의 `[취소]`(선택 모드 즉시 해제)·`[선택 삭제]`(즉시 삭제)에 떨어지던 문제를 수정. 기존 "같은 카드 클릭만 차단" 방식을 손 뗌 직후 대상 무관 1회 click 차단(`markCartLongPressFired` / `releaseCartLongPressClickGuard`)으로 교체.
    - 터치 롱프레스 추적을 `pointer*` → `touchstart/touchmove/touchend/touchcancel`로 전환해 Android WebView 길게 누르기 제스처의 `pointercancel`에 타이머가 끊기지 않도록 하고, 이동 허용치 12px · 카드가 속한 `.tab-view`가 실제로 스크롤된 경우에만 취소하도록 정리(마우스/펜은 기존 `pointer*` 유지).
    - `tabs.css`, `theme_dark.css`: 누르는 동안 `.is-long-pressing` 1.8초 1회성 색 전환으로 진행 피드백 추가.
- **`v3.1.14` (Build 3114)**
  - **내 정비 세트 JSON 공유(내보내기 · 불러오기)**:
    - `backup_manager.js`: `type: "PartsNoteMaintSetShare"` 공유 포맷(`buildMaintSetSharePayload`, `exportMaintSetShareJson`, `triggerImportMaintSetShareJson`, `importSharedMaintSets`) 추가. 차량 ID·내부 부품 ID·`userVerified`는 제외하고, 불러올 때 `sanitizeMaintSetItems` 검증 → 새 세트 ID 발급 → 현재 차량에 추가(동명 세트는 `(2)` 접미사), 품번 카탈로그(`upsertPartDataCatalogRecord`) 등록.
    - 기존 네이티브 `exportJsonFile` / `importJsonFile` 브리지와 `onNativeJsonImportBase64`를 재사용하고 `pendingJsonExportKind` / `pendingJsonImportKind`로 세트 공유와 전체 백업을 분기(네이티브 코드 변경 없음, 전역 콜백 수 유지).
    - `tab_sets.js`, `event_delegation.js`: 세트 헤더 `[불러오기]`, 빈 상태 `[공유 세트 불러오기]`, 펼친 세트 하단 `[공유]` 버튼 추가.
- **`v3.1.13` (Build 3113)**
  - **장바구니 드롭다운 애니메이션·배치 · 상세 즉시 노출/드래그 제거 · 2초 롱프레스 다중 삭제 · 다크 드로어 색상 통일**:
    - 장바구니 드롭다운(`tab_counter.js`, `tabs.css`): CSS Grid(`0fr`→`1fr`)+`opacity` 부드러운 전환 애니메이션 및 DOM 제자리 토글, 단가·수량 1행 나란히 배치, 하단 닫기 버튼 제거 후 `'상세'` 버튼 배치.
    - 부품 상세 모달(`tab_counter.js`, `navigation.js`, `modals_overlays.css`): 추가 드롭다운 제거 후 상세 정보 즉시 노출, `#detailModal` 드래그 제스처 및 그랩바 완전 제거.
    - 장바구니 다중 선택 삭제(`tab_counter.js`, `event_delegation.js`, `tabs.css`, `theme_dark.css`): 2초 이상 롱프레스 시 다중 선택 모드 진입·복수 체크·선택 항목만 삭제(`deleteSelectedCartItems`) 구현.
    - 다크모드 슬라이딩 메뉴(`theme_dark.css`): `.side-drawer-panel`, `.drawer-fixed-header`, `.drawer-scroll-body` 배경색을 `var(--surface-canvas)`(`#0B0D12`)로 완전 통일.
- **`v3.1.12` (Build 3112)**
  - **정비 알림 정책 고도화 · 대리점/부품 상세/스캐너/정비 탭 UI·버그 전면 개선**:
    - 정비 항목 알림(`NotificationWorkers.kt`, `WebAppBridge.kt`, `MainActivity.kt`, `AndroidManifest.xml`, `strings.xml`, `maint_tab.js`, `app_init.js`): 90% 도달 발송 기준, 최초 1회 + 4일(3~5일) 리마인드, 확인 시 3일 쿨다운, 22:00~08:00 야간 회피(평일 09:00 · 주말 10:00 `MaintDelayedAlertWorker`), 이모지 없는 직관적 90%/100%+ 문구, `singleTop` + `EXTRA_MAINT_ITEM_KEY` → `window.onNativeOpenMaintDetail` 상세 화면 딥링크 구현.
    - 대리점 장바구니·전화 브리핑·부품 상세·검수 연동(`tab_counter.js`, `utils_common.js`, `modals_shell.js`, `tab_sets.js`, `event_delegation.js`, `tabs.css`, `theme_dark.css`): 대리점 장바구니 카드를 기본 접힘(품번·부품명 + 상단 `^`/`v` 토글) ↔ 펼침(부품명 상세·단가·수량·하단 닫기/삭제) 드롭다운 구조로 개편, 전화 브리핑 항목 탭 시 연락 완료 체크/배경 표시, 다크모드 `.purchase-check-btn.checked` 고대비 전환, 부품 상세 SVG 제거, 단가 천 단위 콤마 자동 포맷, `purchasedChecked` ↔ 상단 검수 완료 카운트 연동.
    - 바코드 스캐너·정비 탭(`scanner.js`, `modals_shell.js`, `modals_overlays.css`, `components.css`, `tokens.css`, `tabs.css`): `.scanner-laser` 제거, 안정적 카메라 비율/제약, 카메라 활성 중 클릭 시 재로딩 차단 및 `"카메라를 끌까요?"` 확인 메뉴 표시, 라이트모드 `'라벨 사진 스캔'` 선명한 색상 개선, 접힌 정비 헤더 `.maint-need-record-btn` 슬림화.
- **`v3.1.11` (Build 3111)**
  - **전체 코드베이스 버그 수정 · 데드코드 제거 · 리팩토링**:
    - 공용 유틸·스토어(`utils_common.js`, `store.js`, `core_store.js`): `sanitizeImageSrc` `blob:` 정규식 끝 앵커 강화 및 `escapeHtmlSafe` 보간, `isValidIsoDate`·`createUniqueId`·`compareLogsDesc`·`formatTargetCarLabel`·`isPurchaseRecordForCar`·`allocateBarPercents`·`copyVinToClipboard` 도입, `playBeepSound()` `AudioContext` 싱글톤 재사용, `formatPrice` `NaN` 방지, 미사용 변수/함수(`tabHistoryStack`, `getCarExteriorFallbackSvg`, `renderHeroCarPhoto` 등) 정리.
    - 정비·차계부(`maint_catalog.js`, `maint_tab.js`, `maint_detail.js`, `ledger_calendar.js`): `computeMaintItemEval` 월말 `setMonth` 오버플로 방지 및 목록↔상세 톤 통합, `updateCarOdometerIfHigher` 주행거리+월간스냅샷 일원화, `computeCarExpenseBreakdown` `FUEL`/`ETC` 부품 오합산 차단, `saveMaintEditModal` 날짜 역전 방지, 비주기 상세 KPI↔타임라인 수량 통일, 차계부 상세 수정 시 `#fullPageTitle` 덮어쓰기 및 다수량 단품(`qty > 1`) 단가 부풀림 버그 수정, 타임라인/달력 옵저버·스와이프 리스너 정리.
    - 백업·차량·세트·스캐너·내비·설정·네이티브(`backup_manager.js`, `view_sync.js`, `vin_and_garage.js`, `tab_counter.js`, `tab_sets.js`, `scanner.js`, `offline_barcode_engine.js`, `navigation.js`, `drawer_settings.js`, `event_delegation.js`, Kotlin 4개 파일, 잔여 CSS 4개 파일): `__proto__` 차단, `xlarge`/`carId` 백업 복원 및 `null` 아이템 방어, 차량 삭제/전환 영속화, 장바구니 수량·개선품 교체 시 바코드 검수 재계산, `NativeDocumentCoordinator` 스트림 null 거짓 성공 및 `ActivityNotFoundException` 방어, 미사용 CSS 규칙 제거.
- **`v3.1.10` (Build 3110)**
  - **코드 품질 · 다크모드 위계 · CSS 대규모 정비 (SUGGESTION Phase A + Phase B)**:
    - `utils_common.js`, `ledger_calendar.js`, `maint_detail.js`, `maint_tab.js`: `MAX_KM_VALUE(2,000,000)` / `MAX_COST_VALUE(100,000,000)` 및 `clampKmValue`·`clampCostValue` 공통 유틸을 도입해 홈·정비·차계부 추가/수정 전반의 입력 상한을 일관화하고, 일반 지출 수정 시 `WASH`로 전환하면 `NP_CARWASH`로 자동 이관하도록 개선.
    - `theme_dark.css`: 다크모드 세그먼트(`.mpc-exp-pill.active`, `.mpc-theme-seg-btn.active`, `.mpc-font-seg-btn.active`, `.cal-view-seg-btn.active`)를 엘레베이션 중립(`#262B38`)으로, 필터 칩(`.preset-pill.active`, `.fuel-chip-btn.active`, `.maint-filter-pill.active`, `.ledger-cat-chip.active`)을 소프트 블루 틴트로 분리해 Primary CTA 강조와 경쟁을 해소.
    - `components.css`, `tabs.css`, `theme_dark.css`: 구버전 사문화 규칙·동일 선택자 중복 속성·불필요 `!important`를 정리해 CSS 규모와 우선순위 충돌(`cal-view-seg-btn`·`ledger-cat-chip` 44px)을 해소.
- **`v3.1.9` (Build 3109)**
  - **전 화면(56개 상태) 애플 HIG(여백 · 글자 크기 · 색) 전면 패치**:
    - `tokens.css`, `theme_dark.css`, `components.css`, `tabs.css`, `modals_shell.js`: `--border-input` 3:1 입력창 경계선·포커스 링, 다크모드 장바구니 배지(`#E11D48`) 및 품번 인식 안내문(`var(--accent-primary-dark)`), 전화 브리핑 카드(`#FFFFFF`), 다크 계기판/드로어 아이콘 시맨틱 토큰 통일 및 WPC·차계부 Primary CTA 단일화.
    - `responsive.css`, `base_layout.css`, `drawer_settings.js`, `components.css`, `tabs.css`, `ledger_calendar.js`: 360px 하단 탭 `clamp(11px, 0.72rem, 13px)` 및 Dynamic Type 상대 `rem` 복구, 라이선스/모달 보조 텍스트 `0.75rem+`, 15px 이하 800/900 굵기를 `600/700`으로 완화.
    - `modals_overlays.css`, `components.css`, `tabs.css`, `index.html`, `maint_tab.js`, `tab_counter.js`, `tab_sets.js`: 드로어·헤더·시트 `16px` 정렬 축 통일, `+`·스텝 칩·입력·드롭다운·필터·`−`/`+` 44×44px 터치 영역 및 인접 컨트롤 간격 `8px` 확보.
- **`v3.1.8` (Build 3108)**
  - **정비 타임라인 → 해당 일자 달력 이동 & 차계부 기록 상세보기·수정 기능 추가**:
    - `maint_detail.js`: `renderMaintTimelineBatchItems`의 타임라인 아이템(`.mpc-tl-item`)을 클릭 시 `openHistoryCalendarForDate(date)`로 해당 날짜의 차계부 달력으로 바로 이동하도록 연결하고, `renderMaintDetailPeriodicHeroHtml`의 `다음 예정 · 163,172km · 163,172km` 중복 km 표기를 제거.
    - `modals_shell.js` + `ledger_calendar.js` + `navigation.js` + `event_delegation.js`: `#ledgerEntryDetailModal` 상세보기·수정 바텀시트 모달 및 `buildHistoryLedgerCardHtml` 내 `[상세보기]` 버튼(카드 본문 탭 포함)을 추가해 정비탭 연동(`MAINT_PERIODIC`), 비주기/세차(`MAINT_NP`), 차계부/구매기록(`PURCHASE_HISTORY`) 모두 삭제 없이 날짜·금액·장소·주행거리·메모·분류를 즉시 수정 가능하도록 구현.
- **`v3.1.7` (Build 3107)**
  - **폴더블 정비 탭 2열 독립 스택(공백 제로 메이슨리) 전환**:
    - `maint_tab.js`, `tabs.css`, `responsive.css`: 정비 아코디언 카드들을 `.maint-acc-masonry` 내 좌·우 2개의 독립 세로 스택(`.maint-acc-col`, 짝/홀수 분배 + `--m-ord`)으로 배치해 폴더블(`600px+`)에서는 2열 구성으로 한쪽을 펼쳐도 반대쪽 열에 빈 공백이 전혀 생기지 않고, 모바일(`< 600px`)에서는 `display: contents` + CSS `order`로 기존 1열 순서를 100% 유지.
- **`v3.1.6` (Build 3106)**
  - **차량 추가 '자주 찾는 차종' 제거 & 풀페이지 오른쪽→왼쪽 드래그 뒷배경 노출 차단**:
    - `index.html`, `vin_and_garage.js`, `tabs.css`, `theme_dark.css`: 차량 추가 1단계(`#addCarStep1`)에서 '자주 찾는 차종' 칩 섹션을 제거해 통합 검색창과 브랜드 카드로 화면을 단순화.
    - `navigation.js`: 풀페이지(`#fullPageWindow`)가 정위치에 열려 있을 때 오른쪽→왼쪽 드래그(`dx < 0`)를 차단하고 이동 범위를 `0 ~ fpW`로 클램핑해 뒷배경(메인 탭) 노출을 원천 차단(왼쪽→오른쪽 뒤로가기 제스처 및 드로어 `0px` 클램핑 포함).
- **`v3.1.5` (Build 3105)**
  - **폴더블 정비·세트 아코디언 공백 제거 & 홈 탭 왼쪽→오른쪽 드래그 사이드 메뉴 1:1 오픈**:
    - `responsive.css`: `#maintItemsContainer`와 `#myMaintSetsContainer`를 1열 스택(`display: flex; flex-direction: column; gap: 14px;`)으로 전환해 아코디언 펼침 시 반대쪽 열 공백을 제거하고, 펼쳐진 정비 아코디언 내부 `.maint-subitems-wrap`을 2열 벤토 그리드로 구성.
    - `navigation.js`: 홈 탭(`cIdx === 0`)에서 왼쪽→오른쪽 드래그 시 1:1 인터랙티브 드로어 열기(`drawerOpeningFromHome`)로 즉시 전환되도록 개선하고, `H_SCROLL_SEL`에서 불필요한 `.preset-scroll`/`.km-quick-chips` 무조건 차단을 제거해 실제 가로 스크롤 시에만 양보.
- **`v3.1.4` (Build 3104)**
  - **차계부 달력 확대 · 폴더블 여백 개선 · 차량 등록 UX 개편 · 등록 차량 실데이터 전수 검수**:
    - `responsive.css`: 폴더블(`600px+`) `.history-split-layout` 비율을 달력 우선(`1.42fr : 0.88fr`)으로 확장하고 날짜 셀 높이(`54px`) 및 폰트 크기를 키웠으며, 전 탭 외곽·카드 내부 패딩과 그리드 간격을 확장하고 필터 칩 잘림·페이드 제거(`flex-wrap: wrap`).
    - `index.html` + `vin_and_garage.js` + `event_delegation.js` + `tabs.css`: 1단계 전 브랜드 통합 차종 검색 + 자주 찾는 차종 1탭 선택, 2단계 차급 필터 칩, 3단계 연식별 세대 코드 표기, 4단계 실시간 VIN 검증 힌트 적용.
    - `vin_and_garage.js` + `core_store.js`: `resolvePresetKeyByModelAndYear()`의 다중 세대 목록 오매핑(`2026 아반떼 → HD` 등)과 연료 자동 추정 오류(`캐스퍼 → 전기차`, `2024+ 포터 2 → 디젤` 등)를 수정하고 2005~2026 국내 출시·단종 기준 66개 차종을 정비.
- **`v3.1.3` (Build 3103)**
  - **Apple Fluid Interface 기준 인터랙션(0ms 눌림 반응 · 중도 잡기/인터럽트) 전면 패치**:
    - `base_layout.css` + `event_delegation.js`: 모든 `<button>`, `[role="button"]`, 아코디언 헤더, 메뉴 행, 캘린더 셀 등에 `touch-action: manipulation`과 `pointerdown` 0ms `.mpc-pressed` 피드백 적용, `components.css` `.mp-switch`에 iOS UISwitch 노브 스트레치 애니메이션 적용.
    - `modals_overlays.css` + `navigation.js`: 바텀시트(`.mp-sheet`), 사이드 드로어(`#sideDrawerPanel`), 풀페이지(`#fullPageWindow`)를 `@keyframes`/`display: none` 대신 인터럽트 가능한 CSS transition 기반으로 전환하고, `readLiveTranslate`(`DOMMatrix.m41/m42`) 기반 **1:1 드래그·러버밴드·닫히는 도중 잡아서 되돌리기(Mid-Flight Catch)** 및 탭 ViewPager 점프 없는 중도 잡기 구현.
- **`v3.1.2` (Build 3102)**
  - **폴더블(600px+) 레이아웃 · 상단 햄버거 · 홈 브랜드 배지 · 차량 등록 마법사 전면 개편**:
    - `responsive.css` 폴더블/태블릿(`600px+`) 그리드 개편: `.mp-hero-card`/`.home-section-card`의 `contain: layout style paint` 및 `#tab-home { display: grid }`로 인한 카드 겹침을 제거하고 `.home-bento-pair`·`.counter-bento-top`·`.wpc-bento-layout`·`#noticeArchiveContainer` 2열 벤토 그리드로 재구성.
    - `.nav-menu-icon-btn`을 `40×40px` + `--radius-md`(`14px`) 둥근 사각형으로 개편해 풀페이지 `← 뒤로` 버튼과 조형 통일.
    - 홈 `renderBrandEmblemSvg`·`.hero-emblem-card`를 브랜드별 Bento Squircle 시그니처 배지(`HYUNDAI` · `KIA` · `GENESIS`)로 재설계.
    - `#fpScreenAddCar` 차량 등록 화면 전면 개편: `min-height: 100vh` 강제 늘림 제거, 진행률 바 + 일렉트릭 블루 스테퍼 + 모노그램 브랜드 카드 + 2단계 실시간 차종 검색(`wizardModelSearchInput`) + 4단계 선택 요약 배너(`.wizard-selected-summary`) 적용.
- **`v3.1.1` (Build 3101)**
  - **Apple HIG 기준 여백 · 타이포 · 터치 타겟 · 다크모드 품질 패치**:
    - 상단바·본문·플로팅 하단바 외곽 여백을 `16px` 수직 축으로 정렬하고 섹션 타일 호흡(`16px`) 및 2열 간격(`12px`)을 4/8pt 그리드로 통일.
    - 소형 버튼·입력창(`.mp-vin-input`, `.mpc-exp-pill`, `.btn-mp-blue`/`.btn-mp-light`, `.cal-month-nav-btn`, `.hero-emblem-card`) 유효 터치 영역 `44×44px` 보강 및 인접 버튼 간격 `8px` 확보.
    - Dynamic Type 4단계(`15/17/20/22px`, `매우 크게` 추가), 탭바 라벨 `clamp(11px, 0.72rem, 13px)` 가변 적용, 최소 폰트 `11px+` 보강, `400~800` 굵기 위계 정돈, VIN 요약 2줄 및 아코디언 제목 `keep-all` 줄바꿈 개선.
    - 다크모드 `.pass-hero` 저채도 `#142A5C`·반투명 다크 `.pass-btn` 전환, Layer 3 `--mp-grey-50/100/200` 중립 다크 스케일 통일, 대리점 제시 단일 블루 Primary CTA(`바코드 스캔 검수`) 위계 확립 및 `prefers-contrast: more` 고대비 대응 추가.
- **`v3.1.0` (Build 3100)**
  - **Bento Pulse v3.1 전면 디자인 재구성**: `DESIGN.md` · `DESIGN_SYSTEM.md`를 크기가 다른 둥근 벤토 타일(`#F2F4F7` 캔버스 + `#FFFFFF` 타일 + 일렉트릭 블루 `#1E5EFF` 단일 포인트 + `10/14/20/28px + 999px` 반경 + 굵은 숫자 타이포) 체계로 전면 재설계.
  - **플로팅 하단 탭바 & 5개 탭 벤토 위젯 개편**: 캔버스 일체형 밝은 상단바(안드로이드 상태바 `#F2F4F7`/`#0B0D12` 통합), 플로팅 알약 하단 탭바, 홈 독립 `주행거리 / 타이어` 2열 벤토 타일, 정비세트 2열 WPC·클립보드 위젯 타일, 대리점 제시 일렉트릭 블루 카운터 패스(`.pass-hero`) 및 품번 플레이트(`.pn-plate`) 전면 적용.
- **`v3.0.0` (Build 3000)**
  - **OEM Engineering Manual & Parts Ticket v3.0 전면 디자인 재구성**: 기존 금융앱형 `Light Precision Cockpit` 디자인 규칙을 폐기하고 `DESIGN.md` · `DESIGN_SYSTEM.md`를 순정 정비 지침서·부품 주문 전표 콘셉트(`#EDF1F5` 제도 캔버스 + `#FFFFFF` 실선 시트 `#C8D2DF` + 딥 헤리티지 네이비 `#002C5F` + 에메랄드 검수 `#047857`, 기계식 반경 `4/6/8/12px`)로 전면 재설계.
  - **상하단 크롬 · 5개 탭 · 동적 전표/바인더 레이아웃 재설계**: 딥 헤리티지 네이비 상단 마스트헤드(안드로이드 상태바 `#002C5F` 통합)와 상단 인디케이터형 직선 하단 탭 독을 적용하고, 홈 차량 제원 표제란(`SPEC 01~03`)·내 정비 세트 네이비 스파인 바인더·대리점 제시 절취선 주문 전표(`PARTS COUNTER PASS`) 및 부품 라벨 카드·정비 상태 스파인 점검표·GDS 진단 터미널 다크모드로 전면 개편.
- **`v2.7.8` (Build 2708)**
  - **VIN(차대번호) 해석기 ISO 3779/3780 공식 표준 기반 정비 (오해독 차단)**: `vin_and_garage.js`의 `VIN_WMI_MAP`에 현대 SUV(`KM8`)·트럭(`KME`)·KG모빌리티(`KPT`)를 보강하고, `VIN_YEAR_MAP`에서 ISO 3779 금지 문자(`I·O·Q·U·Z·0`)의 가짜 연식 매핑을 제거해 오타 입력 시 형식 오류 경고를 표시하도록 수정. 미등록 VDS 세부 배기량·공장 코드의 임의 추정(`engineHintMap`, `1/2/3 → 울산1/2/3공장` 등)을 제거해 공식 WPC 확인 안내로 정직하게 표기하도록 개선하고 `run_regression.js` 스위트 6에 검증 케이스 추가.
- **`v2.7.7` (Build 2707)**
  - **홈 상단 차량 사진·로고 설정 화면 연동 & 풀페이지 상단 자동 스크롤**: `core_store.js`의 `.hero-photo-card`/`.hero-emblem-card` 클릭 액션을 `triggerCarPhotoUpload`에서 `openSettingsForHeroStyle`로 변경해 번호판과 동일하게 설정 화면의 홈 상단 차량 표시 스타일 영역으로 이동하도록 개선. `navigation.js`의 `openFullPageWindow()`에서 `.fullpage-window-body`의 `scrollTop = 0`을 즉시·다음 프레임으로 초기화해 앱 사용법(`tips`) 등 풀페이지 재진입 시 항상 최상단에서 열리도록 수정.
- **`v2.7.6` (Build 2706)**
  - **안드로이드 라이트 모드 전환 시 상단 상태바 검게 고정되던 버그 수정**: OS가 다크모드(`values-night`)인 상태에서 앱 내 라이트 모드를 선택할 때 `MainActivity.applySystemBarsTheme(false)`가 `R.color.status_bar_bg`(`#0B1220`)를 읽어와 어두운 배경 위에 어두운 상태바 아이콘이 겹치던 문제를 명시적 라이트/다크 색상 상수(`#F4F7FB`/`#FFFFFF` ↔ `#0B1220`/`#0F172A`) 및 `WindowCompat.getInsetsController` 동기화로 해결(`res/values/colors.xml`도 `#F4F7FB`로 통일).
- **`v2.7.5` (Build 2705)**
  - **출시 직전 디테일 마감 — 세트 탭 위계·가로 칩 페이드·대리점 제시 톤 & 카드 호흡 정돈**: 내 정비 세트 `STEP 1 · WPC 조회` 문구 축약으로 말줄임을 제거하고 `+ 새 세트` 버튼을 소프트 블루(`.btn-mp-soft-blue`)로 분리해 Primary CTA 위계를 정리. 홈 차량 칩(`.preset-scroll:not(.is-single-cta)`)·정비 필터 바(`.maint-filter-bar`)·차계부 필터 행(`.ledger-filter-row`) 우측 끝에 라이트·다크 공용 알파 페이드 마스크를 적용하고, 대리점 제시 상단 유틸리티 칩(`.mpc-counter-pill-green`/`.mpc-counter-pill-blue`)을 소프트 톤으로 통일하며 홈·대리점 카드 세로 호흡 여백(`14px`)을 확보.
- **`v2.7.4` (Build 2704)**
  - **출시용 주간·야외 가시성 전면 보강 & 카드 경계·상단 액센트 마감 정돈**: 라이트 모드 카드의 흐릿한 흰색·저대비 테두리를 정밀 헤어라인(`--border-card: #D8E2F0`)과 1dp 미세 입체감(`--shadow-card-subtle`)으로 교체하고, 대리점 제시·정비 상세·약관 히어로 카드의 `border-top` 모서리 초승달 끼임 현상을 균일 `1.5px` 시맨틱 테두리로 깔끔히 제거. 라이트·다크 전 화면 보조 문구·상태 배지·지우기 버튼의 실렌더링 명암비를 WCAG AA 기준 이상으로 상향하고 라이트 활성 필터 칩을 브랜드 코발트(`#2563EB`)로 통일.
  - **슬래시 제로(Slashed Zero) 코드 타이포 · 한글 플레이스홀더 · 화면 동선 정돈**: 품번·VIN에 `0`과 `O`가 명확히 구분되는 고정폭 슬래시 제로(`.mpc-code-num`, `tnum`+`zero`)를 적용하고 빈 입력창 한글 플레이스홀더 자간 벌어짐을 해소. 내 정비 세트 중복 `+ 새 세트 만들기` 버튼 제거, VIN 요약 제조사 중복 생략, WPC 하단 빠른 메모 2열+전폭 버튼 정돈, 차계부 달력 무한 펄스 제거 및 `prefers-reduced-motion` 접근성 규칙 추가.
- **`v2.7.3` (Build 2703)**
  - **3계층 디자인 토큰 아키텍처 구축 & 모서리 반경 4단계 표준화**: `tokens.css` 단일 `:root`를 Primitive(`--p-*`, `--radius-sm/md/lg/xl`, `--space-1..6`, `--text-xs..xl`) → Semantic(`--surface-*`, `--text-*`, `--border-*`, `--accent-*`, `--shadow-*`) → Component(`--mp-*`, `--mpc-*`) 3계층으로 재정비하고, 캔버스 색상을 `#F4F7FB`로 단일화했으며 전 CSS 26종으로 흩어져 있던 픽셀 `border-radius`를 4단계 토큰(`8/12/18/22px` + `pill`)으로 일원화.
  - **다크모드 시맨틱 토큰화 & `!important` 53% 감축 + 플로팅 Elevation 캐스케이드 보정**: `theme_dark.css`에 Layer 2 다크 시맨틱 토큰을 매핑하고 베이스 CSS 4파일의 하드코딩 표면·텍스트·테두리 색상을 시맨틱 토큰으로 치환해 비토큰 Hex를 712 → 461건(-35.3%), `theme_dark.css` `!important`를 327 → 154건(-52.9%)으로 축소했으며, 후행 스타일시트(`components.css`·`modals_overlays.css`·`theme_dark.css`)의 잔존 `box-shadow: none !important` 충돌을 해소해 8개 플로팅/오버레이 계층의 라이트·다크 Elevation 분기를 실브라우저(Playwright Chromium)로 검증 완료.
- **`v2.7.2` (Build 2702)**
  - **웹/모바일 접근성(a11y) 전면 보강**: 미연결 입력창 11곳에 `<label for>` 또는 `aria-label` 완비, 토글 스위치 5종 `role="switch"` + `aria-checked` 동적 동기화, 19개 비시맨틱 클릭 행 `role="button" tabindex="0"` 및 `Enter`/`Space` 키보드 위임 지원, 장식용 `<svg>` 전체 `aria-hidden="true"`, 전 모달·바텀시트 `role="dialog" aria-modal="true"`, `#toastMsg` live region(`role="status"`), `:focus-visible` 포커스 링 추가 및 `viewport` 핀치 줌 차단 해제.
  - **플로팅 표면 계층(Elevation) 복원 & 토스트 이모지 0건 통일**: 바텀시트·드로어·다이얼로그·토스트·하단 탭바의 라이트/다크 Elevation 그림자를 선별 복원하고, 9개 JS 모듈 32곳의 `showToast()` 문구에서 앞머리 이모지를 일괄 제거.
- **`v2.7.1` (Build 2701)**
  - **WCAG 2.1 AA 명암비 전수 보강 & 44px+ 터치 타겟 확장**: 라이트 비활성 탭(`#64748B`), 초록 CTA 버튼(`#047857`), 그린/오렌지 상태 배지(`#047857`·`#B45309`), 캔버스 섹션 라벨(`#475569`) 및 다크모드 솔리드 버튼 명암비를 모두 AA(`4.5:1+`) 기준으로 상향하고, 소형 아이콘·칩 버튼(`.vin-clear-btn`, `.input-clear-x-btn`, `.nav-menu-icon-btn`, `.km-chip-btn`, `.wpc-tool-btn`)의 투명 히트 영역을 44px 이상으로 확장.
  - **홈 · 대리점 제시 · WPC UI 동선 정리 & 정식 런처 아이콘 적용**: 빈 차대번호 시 `#vinClearBtn` 기본 숨김 및 상태 동기화, 차량 0대일 때 홈 중복 등록 카드 제거 및 코발트 Primary CTA 집중, WPC 메인 버튼 한 줄 문구 정리 및 중복 바로가기 제거, 대리점 제시 하단 중복 브리핑 버튼 제거 및 파괴적 `전체 삭제` 상단 분리(긍정 액션 2열화), Adaptive Icon 벡터 + 전 해상도 mipmap PNG 런처 아이콘 적용.
- **`v2.7.0` (Build 2700)**
  - **홈 상단(`hero-top-flex`) 우측 디자인 선택 & 설정 실시간 연동**: 기본 모드(`homeHeroStyle: "photo"`)에서 브랜드 엠블럼(현대·기아·제네시스) + 연료 배지 + 갤러리 실차 사진 업로드·초기화(`compressCarPhotoFile`·`resetCarCustomPhoto`)를 제공하고, 선택 모드(`"plate"`)에서 연료 타입별 한국 자동차 번호판 미니 카드(일반 흰색 `.is-normal` / 전기차 하늘색 `.is-ev`, 미입력 시 `연식 · 연료` 태그)를 표시하며 설정 화면에서 즉시 전환·편집할 수 있도록 구현.
  - **차량 추가 브랜드 영문 워드마크 & 홈 VIN 해석 바 개편**: `#addCarStep1` 브랜드 로고 박스/한글 부제를 제거하고 `HYUNDAI`·`KIA`·`GENESIS` 영문 타이포그래피로 정리. 홈 `.mpc-vin-summary-bar` 외곽 박스를 제거해 글자 크기(`0.88rem`)를 키우고 `theme_dark.css` 다크모드 가독성을 보완.
- **`v2.6.4` (Build 2604)**
  - **소프트 키보드(IME) 인셋 · 하단 탭바 · 스마트 스크롤 근본 수정**: `MainActivity.kt`의 `rootContainer` 패딩을 시스템바(`bars`)에만 적용해 WebView 이중 리사이즈 및 하단 탭바 밀림을 제거하고 `window.onNativeKeyboardInset(visible, imeCssPx)` 단일 채널로 IME 높이를 전달하도록 개편. CSS는 고정 260px `.keyboard-active-scroll`을 삭제하고 `html.ime-open` + `--ime-inset` 기반으로 하단 탭바 숨김 및 실제 스크롤 컨테이너(`.tab-view`, `.fullpage-window-body`, `.modal-backdrop`)에만 동적 여백을 적용했으며, `core_store.js`의 `ensureInputVisibleOnKeyboard()`는 가시 영역 밖에 있는 하단/가려진 입력창만 최소 스크롤하도록 정리.
- **`v2.6.3` (Build 2603)**
  - **다크모드 스플래시 · 알림 권한 동기화 · 문의하기 UX 정비**: `values-night/colors.xml`·`themes.xml` 추가 및 `MainActivity.kt` 시스템 다크모드 기반 초기 Edge-to-Edge 스타일 적용으로 초기 실행 깜빡임을 제거하고, Android 13+ 알림 권한(`POST_NOTIFICATIONS`) 거절/영구거절 시 설정 이동 Snackbar 및 `window.onNativeNotificationPermissionResult`로 설정 스위치를 실제 OS 권한과 동기화. 문의보내기에서 실제 첨부가 불가하던 미첨부 파일 선택 UI를 제거하고 메일 앱 내 직접 첨부 안내로 일치화.
- **`v2.6.2` (Build 2602)**
  - **상단 앱 아이콘 · 홈 화면 · 차량 기본 제원 정리**: `<symbol id="ic-car-glyph">` 및 `<use>` `viewBox` 영점 정규화와 `fill/stroke` 정돈으로 상단 헤더 파츠노트 로고 아이콘 렌더링 오류를 수정하고, 메인 홈 카드 차량 SVG/이미지 영역을 제거. 새 차량 추가 시 `DEFAULT_CAR_SPECS`와 타이어 규격·공기압을 빈 값으로 초기화해 사용자가 직접 입력하도록 개선.
  - **토스트 가독성 · 공지/약관/오픈소스 문서 현행화 & Node 18 호환성**: 주행거리 저장 토스트 이모지 제거 및 연료 타입 변경 토스트 문구·스타일 한 줄 최적화, WPC 내부 개발 메모 삭제, 공지사항 사용자 친화 문구 순화, 앱 사용법·약관 제6조(`dataExtractionRules`·엄격 CSP) 현행화, `kotlin-stdlib` 추가·미사용 `androidx.browser` 제거·Apache 2.0/SIL OFL 1.1 전문 포함, `app/package.json`(`"type": "module"`) 추가로 Node 18 `node --check` 호환.
- **`v2.6.1` (Build 2601)**
  - **코드 리뷰 High 1~2 & Medium 3~6 일괄 패치**: `scanner.js` 중복 카메라 스트림 차단·오류 시 가이드 UI 자동 복구·`video.srcObject = null`·`ImageBitmap.close()` 및 파일 인풋 초기화, `ledger_calendar.js` `IntersectionObserver` 미해제 누수 정리, `drawer_settings.js` 네이티브 시스템바(`setSystemBarsDarkMode`) 변경 시에만 호출되도록 캐싱.
  - **엔트리포인트 역참조 해소 & Android 12+ 백업 차단·디버그 로그 가드**: `view_sync.js` 분리로 `app_init.js` 역참조를 0건으로 정리(21개 ES Modules), `res/xml/data_extraction_rules.xml` + `AndroidManifest.xml` `android:dataExtractionRules` 적용, `MainActivity.kt`·`WebAppBridge.kt`·`WebViewConfigurator.kt`의 `printStackTrace()`를 `BuildConfig.DEBUG` 조건으로 가드.
- **`v2.6.0` (Build 2600)**
  - **Phase 3 표준 ES Modules 전환 & 중앙 상태 저장소(`store.js`) 캡슐화**: 단일 `<script type="module" src="js/app_init.js">` 엔트리포인트 기반 20개 표준 ES Modules(`import`/`export`) 아키텍처로 전환하고, 29개 공유 가변 상태를 `js/store.js`(`store`)로 일원화. 전역 `window`에는 오직 Android 네이티브 공식 브리지 콜백 6개만 노출하여 전역 스코프 오염을 완전 제거.
  - **120Hz 활성 탭 우선 부분 렌더링(`Dirty-Tab Render`) & `index.html` 51% 경량화**: 일반 인터랙션 시 현재 활성 탭만 즉시 렌더링하고 비활성 4개 탭은 더티 플래그(`store.dirtyTabs`)로 지연시켰다가 탭 전환·ViewPager 피크 드래그 시점에 온디맨드로 갱신. 정적 장문 문서(`js/data_static_docs.js`)와 16개 모달 공통 빌더(`js/modals_shell.js`)를 분리해 `index.html`을 2,286줄 → 1,108줄로 경량화하고, 메인 스레드를 블로킹하던 `WebAppBridge.getClipboardText()`를 제거해 비동기 `requestClipboardTextAsync()`로 완전 일원화.
- **`v2.5.0` (Build 2500)**
  - **Phase 2 CSP 보안 고도화 & 인라인 핸들러 100% 이벤트 위임 전환**: `index.html` 및 전 JS 템플릿에 걸쳐 있던 325개 인라인 이벤트 핸들러(`onclick`·`onfocus`·`oninput`·`onchange`·`onkeydown`·`onload`·`onerror`)를 `js/event_delegation.js`(`MPC_DELEGATED_ACTIONS` + `data-*` 선언형 위임 + `data-self-only`/`data-stop-click`/`data-img-fallback`)로 100% 전환하고, `index.html` CSP `script-src`에서 `'unsafe-inline'`을 완전 제거하여 DOM XSS 실행 경로를 원천 차단.
  - **중앙 SVG 아이콘 레지스트리·스프라이트 & 시맨틱 테마 클래스 통합**: `js/icons.js`(`MPC_ICON_DEFS`, `svgSpriteIcon`, `mpcIcon`)와 `index.html` 상단 `<svg id="mpcSvgSprite">` 심볼 스프라이트를 구축해 70여 곳의 정적 중복 벡터 아이콘을 통합하고, 하드코딩 hex 인라인 스타일을 `components.css` + `theme_dark.css`의 시맨틱 클래스(`.mpc-alert-*`, `.mpc-verify-check-box`, `.mpc-legal-hero-card`, `.mpc-brand-badge-*` 등)로 전환. `run_regression.js`에 CSP 엄격 검증·인라인 `on*` 0건·전역 `data-action` 100% 매핑 검증 추가.
- **`v2.4.0` (Build 2400)**
  - **Phase 1 프론트엔드 모듈 분할 & 거대 함수 분해**: 미사용 빈 스텁 6개와 죽은 헬퍼(`syncNativeWpcWebViewBounds()` 32곳, `renderGoogleCloudCard()`, `renderDynamicSetPillsRow()` 등)를 완전 제거하고, 초대형 JS 3개 파일(`nav_and_vin.js`, `tab_home_maint.js`, `tab_wpc_and_drawer.js`)을 **15개 도메인 JS 모듈**로 분할. 4개 초대형 함수(`renderHomeMaintAlertsAndTab`, `renderMaintDetailScreen`, `renderHistoryCalendarAndList`, `mergeSnapshotData`)와 `decodeVinLive` 정적 맵을 서브 헬퍼로 분해.
  - **CSS 7개 레이어 분할 & 캐스케이드 동치 중복 제거**: 단일 `styles.css`(7,334줄)에서 7개 `:root` 토큰을 1개(`tokens.css`)로 통합하고 가려진 중복 선언 547개를 제거한 뒤 `tokens`·`base_layout`·`components`·`tabs`·`modals_overlays`·`theme_dark`·`responsive` **7개 CSS 파일**로 분리(4,676개 계산 규칙 100% 동치 검증 완료). `run_regression.js`에 CSS 1:1 매핑·밸런스·`:root` 1개 및 6개 네이티브 `window.*` 콜백 검증 추가.
- **`v2.3.9` (Build 2309)**
  - **정식 자동 회귀 테스트 스위트 구축 (`Phase 4-11`)**: `dev_tools/tests/run_regression.js`에 외부 의존성 0개의 11개 스위트(동적 JS/CSS 매핑·문법·SemVer 동기화·클린 스타트·XSS·VIN·정비 소모율·장바구니·오프라인 Code 128B 바코드·백업 심층 검증·네이티브 브리지·인라인 핸들러)를 구축하고 Gradle `verifyWebRegression` 태스크로 연동.
  - **Kotlin JUnit 4 네이티브 정책 테스트 편입**: `ExternalUrlPolicy.isAllowedExternalUrl`, `NativeDocumentCoordinator.sanitizeBackupFileName`·`readStreamWithLimit`(5MB 상한), `AppNotificationHelper` 주간 7일 고정 규칙을 순수 함수로 분리하고 `app/src/test/.../PartsNoteNativePolicyTest.kt` 단위 테스트 추가.
- **`v2.3.8` (Build 2308)**
  - **보안 XSS 패치 & 백업 중첩 검증**: `escapeJsArg` HTML/JS 이중 안전 이스케이프·`sanitizeImageSrc` 허용 스킴 검증을 도입하고, `tab_sets.js`·`core_store.js`·`tab_counter.js`·`scanner.js`의 미이스케이프/오용 핸들러를 전수 보완. `mergeSnapshotData()`에 `detailSpecs`·`maintRecords`·`nonPeriodicLogs` 중첩 객체 화이트리스트·범위 검증 적용.
  - **네이티브 알림 권한 · 화면 켜짐 유지 브리지**: 설정에서 알림 ON 시 Android 13+ `POST_NOTIFICATIONS` 요청을 연동하고, `WebAppBridge.setKeepScreenOn(Boolean)`(`FLAG_KEEP_SCREEN_ON`) 및 `syncKeepScreenAwake()`·`MutationObserver`·`visibilitychange`로 대리점 제시 탭/통화 브리핑 화면 꺼짐 방지 수명주기 완비.
  - **폴더블·태블릿 대화면 대응 & 레거시/SVG 마감**: `AndroidManifest.xml`에 `resizeableActivity="true"` 및 `screenLayout|smallestScreenSize` 추가, `styles.css` `@media (min-width: 600px)` 홈 2열 그리드 `!important` 충돌·`align-content: start`·바텀시트 600px·드로어 전체 딤 보정, `nav_and_vin.js` 스와이프 임계치 및 리사이즈 재정렬 적용. 미사용 `#addOptionsModal`·`#customPartModal` 및 레거시 클라우드 변수 제거, 잔여 이모지 `Precision Line 2.0` SVG 전환 완료.
- **`v2.3.7` (Build 2307)**
  - **Google Play 정식 출시 기준 약관·보안·명칭 정비**: `#fpScreenLegal` 및 `PRIVACY_POLICY_AND_TERMS.md`를 Google Play Data Safety·민감 권한·즉시 삭제·비공식 독립 앱 고지 기준으로 전면 개편하고, `strings.xml` 앱 명칭(`파츠노트`), CSP 보안 정책, 오픈소스 실제 의존성(AndroidX 8종 + Pretendard), 초기화 스레드 즉시 종료(`shutdown()`) 적용.
  - **백업 복원 무결성 & 삭제·다차량 UX 고도화**: `mergeSnapshotData`에 차계부 상세 필드·월간 주행거리 스냅샷·장바구니 병합 복원을 보완하고, 단일 차량 삭제 허용 및 차량·장바구니 삭제 확인 모달, 다차량 차계부 달력 집계 범위 필터(`전체 합산 ↔ 선택 차량`), 다크모드 달력 선택 셀렉터 및 레거시 DOM/CSS 정리를 완료.
- **`v2.3.6` (Build 2306)**
  - **장바구니·초기화 안정화**: 대리점 제시 탭 수량 조절(`changeCartQty`) 시 잘못 병합된 백업 복원 코드로 인한 런타임 크래시 수정, 단가 변경 리렌더링 정리, 데이터 초기화·병합 복원 시 `themeMode` 동기화 보완.
  - **Light Precision Cockpit & Precision Line 2.0 정합성 완성**: `renderMaintIconBadge`를 이모지 대신 24×24 단선(`stroke-width="2"`, `fill="none"`) SVG 아이콘으로 복원하고, 대리점 제시·전화 브리핑 카드 밝은 계기판 톤 통일, 전체 수치 고정폭 숫자(`tabular-nums`) 적용, 클린 스타트 초기 마크업 및 `PROJECT_INDEX.md` 최신화.
- **`v2.3.5` (Build 2305)**
  - **차량 유지비 자동 합산 카드**: 정비 탭 상단에 이번 달 / 올해 / 전체 누적 기준 정비비·세차비·부품 구매비 자동 합산 및 3색 비율 바 추가.
  - **안드로이드 WorkManager 로컬 푸시 알림**: 매주 1회 고정 주행거리 입력 알림(설정 변경 불가), 소모품 소모율 80%↑ 교체 임박 자동 알림(ON/OFF 가능), 설정 화면 `[🔔 10초 뒤 테스트 알림 보내기]` 버튼 탑재.
- **`v2.0.2` (Build 2002)**
  - **전 차종·세대·연식별 차량 이미지 1:1 정밀 동기화**: 아반떼(HD/MD/AD/CN7), 쏘나타(NF/YF/LF/DN8), 그랜저(TG/HG/IG/GN7), 싼타페(CM/DM/TM), 투싼(JM/ix/TL/NX4), K3/포르테 세대별 매칭 및 코나·베뉴·캐스퍼·아이오닉5/6·레이·셀토스·니로·모하비·EV6/9·제네시스 전 차종 전용 사진 분리.
- **`v2.0.1` (Build 2001)**
  - 홈 차대번호 4칸 해석기, 내 정비 세트 상단 차량 배너, 대리점 제시·정비·WPC 탭 차량 정보 100% 실시간 동기화 및 HTML 초기 고정 텍스트 제거. 공지사항에 전체 업데이트 이력 반영.
- **`v2.0.0` (Build 2000)**
  - 정식 출시판(Clean Slate) 전환: 차량·구매기록·정비/세차 이력 0건 시작, 신규 사용자 온보딩 빈 상태 UI 구축, 정식판 스토리지(`mp_prod_v2_`) 분리, 테스트 데모 데이터 `dev_tools/demo_seed.js`로 외부 분리.
- **`v1.15.0 ~ v1.15.3` (Build 1150~1153)**
  - `Light Precision Cockpit` 디자인 시스템(`DESIGN_SYSTEM.md`) 정립, 25종 주기·6종 비주기 정비 항목 커스텀 듀오톤 자동차 SVG 아이콘 적용, 상세 화면 원형 소모율 링 + 2열 텔레메트리 + 세로 연결선 타임라인 개편, 5개 탭 메인 화면 2회 뒤로가기 앱 종료 구현.
- **`v1.14.0` (Build 1140)**
  - 각 주기 정비 항목 및 세차(셀프/자동/손세차/디테일링)·타이어 펑크·보증/외장/사고/일반수리 상세 화면과 방문 장소·비용·주행거리·메모 기록 연동.
- **`v1.12.0 ~ v1.13.1`**
  - 연료 타입(`가솔린`/`디젤`/`하이브리드`/`전기차`) 자동 필터링, 25종 주기·6종 비주기 정비 그룹 아코디언 제자리 확장, 임박순/기본순 정렬 및 항목 숨김/복원.
- **`v1.10.0 ~ v1.11.1`**
  - Android 15/16 Edge-to-Edge 상단 알림바 겹침 해결(`FrameLayout` + `WindowInsetsCompat`), 120Hz 하드웨어 가속 및 5개 탭 손가락 추적 ViewPager 피크 스와이프, 현대·기아·제네시스 로고 적용 3단계 차량 추가 마법사.
- **`v1.8.0 ~ v1.9.4`**
  - `WebViewAssetLoader` HTTPS 전환, R8 난독화, XSS·JSON 스키마 검증, 9개 JS 모듈 분할, 100% 오프라인 Code 128/39 바코드 엔진, 개인정보 처리방침·이용약관·메일앱 문의, 플랫 ZIP 루트 + Gradle 8.7 래퍼 정비.
- **`v1.6.5 ~ v1.7.2`**
  - 대리점 제시·장바구니 통합, 클립보드 품번 자동 인식, Pretendard 폰트·SVG 하단 내비게이션 리디자인, 오픈소스 라이선스 추가.

---

## 5. 작업 후 필수 검증 체크리스트

코드 수정 후 패키징하거나 빌드하기 전에 아래 항목을 반드시 확인하세요:

1. **정식 웹·JS 자동 회귀 테스트 실행 (필수)**:
   ```bash
   node dev_tools/tests/run_regression.js
   ```
   - JS 문법(`node --check`), SemVer 4곳 동기화, 클린 스타트(초기 데이터 0건), XSS·SVG·백업 심층 검증, VIN·정비·바코드·네이티브 브리지·인라인 핸들러 매핑까지 11개 스위트를 일괄 검증합니다.
2. **Android Studio / Gradle 단위 테스트 & 빌드 확인**:
   - Gradle JVM을 **JDK 17 또는 21**로 설정한 뒤 `./gradlew testDebugUnitTest verifyWebRegression` 및 `Assemble Debug / Release`를 수행합니다.
3. **패키징 규칙**: ZIP 배포 시 프로젝트 루트 파일(`AGENTS.md`, `settings.gradle.kts`, `build.gradle.kts`, `gradle.properties`, `app/`, `gradle/`)이 최상위에 바로 위치하도록 플랫(Flat)하게 압축.

---

## 부록 — v2.3.5 Android 네이티브 클래스 구조 (`com.cosmo.partsnote`)
- `MainActivity.kt`: 액티비티 생명주기, Edge-to-Edge `WindowInsetsCompat`, 2회 뒤로가기 종료, 권한 요청
- `WebViewConfigurator.kt`: `WebViewAssetLoader` 가상 HTTPS 호스트 및 120Hz 하드웨어 가속 WebView 설정
- `WebAppBridge.kt`: JS ↔ Android `@JavascriptInterface` 브리지 (클립보드·공유·메일·외부 브라우저·알림·JSON 백업)
- `NativeDocumentCoordinator.kt`: 안드로이드 SAF 문서 내보내기/가져오기(JSON 백업) 처리
- `NotificationWorkers.kt`: `WorkManager` 주간 주행거리 고정 알림(7일) · 소모품 교체 임박 일일 알림
