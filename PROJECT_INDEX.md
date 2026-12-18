# 파츠노트 (PartsNote) v2.6.1 프로젝트 코드 인덱스

> **실제 프로젝트 구성 동기화 완료 (`v2.6.1`, Build 2601 · 패키지 `com.cosmo.partsnote`)**:
> Android 네이티브 5개 코디네이터·워커 클래스, 7개 CSS 레이어, 21개 표준 ES Modules(`<script type="module">`), 단일 상태 스토어(`store.js`), 활성 탭 부분 렌더링(`view_sync.js`) 구성을 기준으로 최신화했습니다.

## 1. Android 네이티브 계층 (`com.cosmo.partsnote`)
| 파일 경로 | 역할 |
|---|---|
| `app/src/main/java/com/cosmo/partsnote/MainActivity.kt` | 액티비티 생명주기, `SplashScreen`, 부모 `FrameLayout` 기반 `WindowInsetsCompat` 상태바/키보드 여백, 120Hz 하드웨어 가속, 2회 뒤로가기 종료, 다크모드 시스템바 연동 |
| `app/src/main/java/com/cosmo/partsnote/WebViewConfigurator.kt` | `WebViewAssetLoader` 가상 HTTPS 호스트(`appassets.androidplatform.net`), `ExternalUrlPolicy` 외부 도메인 화이트리스트, 카메라 런타임 권한 코디네이터 |
| `app/src/main/java/com/cosmo/partsnote/WebAppBridge.kt` | JS ↔ Android `@JavascriptInterface` 브리지 (비동기 클립보드·공유·메일·외부 브라우저·알림 동기화·화면 켜짐·다크모드·JSON 백업) |
| `app/src/main/java/com/cosmo/partsnote/NativeDocumentCoordinator.kt` | SAF 기반 JSON 백업 내보내기/가져오기 (5MB 상한 및 `ExecutorService` 비동기 I/O) 및 웹 파일 선택기 |
| `app/src/main/java/com/cosmo/partsnote/NotificationWorkers.kt` | `WorkManager` 기반 주간 주행거리 알림(7일 주기 고정) 및 소모품 교체 임박 일일 점검 알림 워커 |
| `app/src/main/AndroidManifest.xml` | `INTERNET`, `CAMERA`, `VIBRATE`, `POST_NOTIFICATIONS` 권한, `allowBackup=false`, `dataExtractionRules`, `usesCleartextTraffic=false`, `resizeableActivity=true` |
| `app/src/main/res/xml/data_extraction_rules.xml` | Android 12+(API 31+) 클라우드 백업 및 기기 간 전송(D2D) 데이터 추출 전면 차단 규칙 |
| `app/build.gradle.kts` | `compileSdk=35`, `minSdk=26`, `targetSdk=35`, `versionCode=2601`, `versionName="2.6.1"`, R8 난독화·JUnit4·`verifyWebRegression` |
| `app/proguard-rules.pro` | `@JavascriptInterface` 및 WorkManager `Worker` 클래스 보존 규칙 |

## 2. 웹 앱 프론트엔드 계층 (`app/src/main/assets/` · 7개 CSS 레이어 + 21개 ES Modules)
| 파일 경로 | 담당 기능 |
|---|---|
| `app/src/main/assets/index.html` | 경량 앱 셸(1,108줄), 엄격 CSP(`script-src` 내 `'unsafe-inline'` 제거), `#mpcSvgSprite` 심볼 스프라이트, 5개 메인 탭 ViewPager 쉘, `#appModalsRoot` |
| `app/src/main/assets/css/tokens.css` ~ `responsive.css` | Light Precision Cockpit 7개 레이어(`tokens`·`base_layout`·`components`·`tabs`·`modals_overlays`·`theme_dark`·`responsive`) |
| `app/src/main/assets/js/store.js` | [1/21] 단일 중앙 상태 저장소(`store`, 29개 공유 가변 상태) 및 `Dirty-Tab` 부분 렌더링 상태·계측기 |
| `app/src/main/assets/js/core_store.js` | [2/21] 버전 상수(`v2.6.1`), 오프라인 차량 실루엣·37종 부품 도면 SVG, 전 차종 라인업 |
| `app/src/main/assets/js/utils_common.js` | [3/21] XSS 이스케이프, 이미지 스킴 검증, 포맷터, 클립보드 복사, 로컬 스토리지(`mp_prod_v2_`) |
| `app/src/main/assets/js/icons.js` | [4/21] Precision Line 2.0 중앙 SVG 아이콘 레지스트리 (`MPC_ICON_DEFS`, `svgSpriteIcon`, `mpcIcon`) |
| `app/src/main/assets/js/data_static_docs.js` | [5/21] 공지사항 아카이브·앱 사용법·개인정보 처리방침/이용약관 전문·타이어 규격 지연 마운트 |
| `app/src/main/assets/js/modals_shell.js` | [6/21] 공통 바텀시트(`buildBottomSheetModal`)·확인 다이얼로그(`buildCenterDialogModal`) 빌더 및 16개 모달 마운트 |
| `app/src/main/assets/js/view_sync.js` | [7/21] `Dirty-Tab` 활성 탭 우선 부분 렌더러(`updateAllViews` / `flushDirtyTabIfNeeded`) · 전역 크롬 동기화 |
| `app/src/main/assets/js/vin_and_garage.js` | [8/21] 17자리 VIN 해독기, 4단계 차량 등록 마법사, 차고 및 카탈로그 관리 |
| `app/src/main/assets/js/navigation.js` | [9/21] 사이드 드로어, 풀페이지 창, 120Hz 피크 스와이프 ViewPager(인접 탭 프리플러시), 화면 켜짐 유지, 2회 뒤로가기 |
| `app/src/main/assets/js/maint_catalog.js` | [10/21] 25종 주기·6종 비주기 정비 카탈로그, 듀오톤 SVG 배지, 소모율 계산 엔진 |
| `app/src/main/assets/js/maint_tab.js` | [11/21] 홈 주행거리·제원, 차량 유지비 자동 합산, 정비 탭 그룹 아코디언, 주기 설정 모달 |
| `app/src/main/assets/js/maint_detail.js` | [12/21] 정비 상세 원형 계기판, 통합 타임라인, 삭제 확인 모달, 커스텀 날짜 선택기 |
| `app/src/main/assets/js/tab_sets.js` | [13/21] 내 정비 세트 아코디언, 비동기 클립보드 10~11자리 품번 자동 인식, 구형↔개선품 사전 매칭 |
| `app/src/main/assets/js/tab_counter.js` | [14/21] 대리점 제시·장바구니 통합 탭 (수량·단가·공유·정비사 요약·전화 브리핑·부품 상세) |
| `app/src/main/assets/js/offline_barcode_engine.js` | [15/21] 100% 오프라인 Pure-JS 1D 바코드 엔진 (Code 128 / Code 39) |
| `app/src/main/assets/js/scanner.js` | [16/21] 부품 포장지 수량별 바코드 스캔 검수, 실시간 카메라(중복 스트림 방어·복구) 및 라벨 사진 디코딩 |
| `app/src/main/assets/js/ledger_calendar.js` | [17/21] 통합 차계부 달력(월간/1년 보기), 다차량 범위 필터, 지출 추가 및 재호출/삭제 |
| `app/src/main/assets/js/backup_manager.js` | [18/21] JSON 백업 내보내기 및 중첩 스키마 심층 새니타이징 병합 복원 |
| `app/src/main/assets/js/drawer_settings.js` | [19/21] 공식 WPC 외부 브라우저 열기, 다크모드(네이티브 바 캐싱)/글자크기/알림 설정, 전체 초기화, 오픈소스/문의 |
| `app/src/main/assets/js/event_delegation.js` | [20/21] 전역 `data-*` 선언형 이벤트 위임 라우터 (`click`·`input`·`change`·`keydown`·`focusin`·`error`) |
| `app/src/main/assets/js/app_init.js` | [21/21] 순수 ES Module 엔트리포인트(역참조 0), 초기 부트스트랩 및 네이티브 공식 콜백 6개 바인딩 |

## 3. 문서 및 개발 전용 도구 (APK 미포함)
| 파일 경로 | 설명 |
|---|---|
| `AGENTS.md` | 에이전트 작업 규칙, 클린 스타트 정책, 버전·보안 기준서 |
| `DESIGN_SYSTEM.md` | Light Precision Cockpit 디자인 시스템 & Precision Line 2.0 아이콘 규격 정의서 |
| `PRIVACY_POLICY_AND_TERMS.md` | 개인정보 처리방침 · 서비스 이용약관 · 비공식 독립 앱 고지문 |
| `dev_tools/demo_seed.js` | 개발·테스트 전용 분리 데모 데이터 (정식 APK 미포함) |
| `dev_tools/tests/run_regression.js` | 무의존성 Node.js 정식 자동 회귀 테스트 스위트 (12개 스위트 · ES Modules 정적 링커 · Dirty-Tab 검증) |
| `app/src/test/java/com/cosmo/partsnote/PartsNoteNativePolicyTest.kt` | Android 네이티브 보안·백업·알림 정책 JUnit 4 단위 테스트 |
