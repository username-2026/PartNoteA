# 파츠노트 (PartsNote) 정식 회귀 테스트 가이드

이 디렉터리의 테스트 코드는 **출시용 APK(`app/src/main/assets/`)에 포함되지 않으며**, 코드 수정 및 단계별 리팩토링(CSS/JS 분할, 이벤트 위임 전환 등) 중 기능 퇴행과 보안 누수를 즉시 잡아내기 위한 정식 검증 스위트입니다.

---

## 1. 웹 · 도메인 · 브리지 회귀 테스트 (Node.js)

외부 패키지 설치 없이 프로젝트 루트에서 바로 실행합니다:

```bash
node dev_tools/tests/run_regression.js
```

### 검증 범위 (총 12개 스위트)
1. `app/package.json`(`"type": "module"`) 기반 Node 18+ ESM `node --check` 문법 검사, `index.html` `<script type="module">`·`<link>` 매핑 무결성, 고아 JS 파일 탐지, 정적 import/export 링커 검증
2. `app/build.gradle.kts` ↔ `core_store.js` ↔ `index.html` ↔ `AGENTS.md` 동적 SemVer 일치 검사
3. `AndroidManifest.xml` 보안·폴더블 설정, `dataExtractionRules`, CSP 메타 정책(`'unsafe-inline'` 제거), `WebViewConfigurator`·`MainActivity`·`WebAppBridge` 불변 규칙 검사
4. 정식 출시판 클린 스타트(차량·부품·구매기록·세트·장바구니·개선품 사전 초기 데이터 `0건`) 검사
5. `escapeJsArg`·`sanitizeImageSrc`·`getPartBlueprintSvg`·`renderPartThumbnail` XSS 및 스킴 차단 검사
6. 17자리 차대번호(VIN) 해독기(`decodeVinLive`) 및 차종 프리셋 매핑(`inferPresetKeyFromVin`) 검사
7. 주행거리/기간 선도래 소모율 계산(`computeMaintItemEval`), 오늘 교체 완료, 단일 차량 삭제 확인 흐름 검사
8. 개선품 사전 등록, 대리점 제시 장바구니 수량/전환, 장바구니 전체 비우기 확인 모달 검사
9. 오프라인 1D 바코드 엔진(`Code 128B` 합성 픽셀 디코딩) 및 구형 오수령 경고·정품 검수 완료 검사
10. JSON 백업 병합 복원(`mergeSnapshotData`) 중첩 객체 심층 새니타이징 및 다차량 달력 필터(`ALL`/`ACTIVE`) 검사
11. `AndroidBridge` 알림 권한 요청·화면 켜짐 유지(`FLAG_KEEP_SCREEN_ON`) 수명주기, `index.html` 인라인 핸들러 전수 매핑, SVG 스프라이트 `viewBox` 영점 검증
12. `AppStore`·`Dirty-Tab` 부분 렌더링, 비동기 클립보드, 지연 마운트(공지/사용법/약관), 네이티브 시스템바 캐싱, 카메라 스캐너 복구, 신규 차량 기본 제원 빈값 초기화·토스트 문구·오픈소스 라이선스 전문 검증

---

## 2. 안드로이드 네이티브 단위 테스트 (JUnit 4 / Gradle)

Android Studio(JDK 17 또는 21) 터미널에서 아래 명령으로 Kotlin 단위 테스트와 웹 회귀 테스트를 함께 실행할 수 있습니다:

```bash
./gradlew testDebugUnitTest verifyWebRegression
```

- 테스트 파일: `app/src/test/java/com/cosmo/partsnote/PartsNoteNativePolicyTest.kt`
- 검증 항목:
  - `ExternalUrlPolicy.isAllowedExternalUrl`: 허용 HTTPS 도메인 통과 및 `http://`·`javascript:`·`file://`·서브도메인 위장 차단
  - `WebViewConfigurator.APP_ENTRY_URL`: 가상 HTTPS 오리진 검증
  - `NativeDocumentCoordinator`: 백업 파일명 경로 이탈 문자 치환 및 `5MB` 초과 스트림 즉시 차단(OOM 방지)
  - `AppNotificationHelper`: 주간 주행거리 알림 `7일` 고정 주기 및 소모품 임박 알림 발송 게이트 검증
