---
version: "3.1.24"
name: Bento Pulse
description: 토스·애플 위젯에서 영감을 얻은 벤토 그리드 기반 모바일 디자인 시스템. 크기가 다른 둥근 타일, 큰 숫자 타이포, 일렉트릭 블루 단일 포인트 색으로 내 차 정보·정비 주기·대리점 제시 품번을 한눈에 보여줍니다.
colors:
  electric-600: "#1E5EFF"
  electric-700: "#0F45D9"
  electric-50: "#EAF0FF"
  electric-100: "#D6E2FF"
  ink-900: "#111827"
  ink-700: "#374151"
  ink-600: "#4B5563"
  ink-500: "#566070"
  canvas: "#F2F4F7"
  tile: "#FFFFFF"
  tile-sub: "#F6F7F9"
  tile-inset: "#EEF1F5"
  line: "#CFD6E1"
  line-strong: "#D3D8E0"
  success-700: "#047857"
  success-50: "#E9F9F1"
  warning-700: "#B45309"
  warning-50: "#FFF6E5"
  danger-600: "#BE123C"
  danger-50: "#FFEFF2"
  dark-canvas: "#090B10"
  dark-tile: "#181B24"
  dark-tile-sub: "#232734"
  dark-elevated: "#212531"
  dark-accent: "#2E6BFF"
  dark-accent-text: "#8AB0FF"
typography:
  display-num:
    fontFamily: Pretendard Variable
    fontSize: 34px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: -0.035em
    fontFeature: "'tnum' 1"
  headline-lg:
    fontFamily: Pretendard Variable
    fontSize: 24px
    fontWeight: 900
    lineHeight: 1.25
    letterSpacing: -0.03em
  headline-md:
    fontFamily: Pretendard Variable
    fontSize: 17px
    fontWeight: 800
    lineHeight: 1.3
    letterSpacing: -0.025em
  body-md:
    fontFamily: Pretendard Variable
    fontSize: 15px
    fontWeight: 600
    lineHeight: 1.45
  eyebrow:
    fontFamily: Pretendard Variable
    fontSize: 13px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: -0.01em
  code-partno:
    fontFamily: Pretendard Variable
    fontSize: 20px
    fontWeight: 900
    letterSpacing: 0.03em
    fontFeature: "'tnum' 1, 'zero' 1"
rounded:
  sm: 10px
  md: 14px
  lg: 20px
  xl: 28px
  pill: 999px
spacing:
  tile-gap: 12px
  tile-pad: 16px
  screen-pad: 16px
components:
  bento-tile:
    backgroundColor: "{colors.tile}"
    rounded: "{rounded.lg}"
    padding: "{spacing.tile-pad}"
  bento-accent-tile:
    backgroundColor: "{colors.electric-600}"
    textColor: "#FFFFFF"
    rounded: "{rounded.lg}"
  button-primary:
    backgroundColor: "{colors.electric-600}"
    textColor: "#FFFFFF"
    rounded: "{rounded.md}"
  chip:
    backgroundColor: "{colors.electric-50}"
    textColor: "{colors.electric-700}"
    rounded: "{rounded.pill}"
  floating-tab-bar:
    backgroundColor: "{colors.tile}"
    rounded: "{rounded.xl}"
---

# Bento Pulse v3.1

## 1. Overview
파츠노트는 "내 차 정보를 한눈에, 필요한 품번을 바로"가 핵심입니다. Bento Pulse는 정보를 크기가 다른 둥근 타일로 묶어 시선이 숫자(주행거리·금액·소모율)와 품번에 먼저 닿도록 설계합니다. 테두리 대신 여백과 아주 옅은 그림자로 타일을 구분하고, 강조는 일렉트릭 블루 한 가지 색만 사용합니다.

## 2. Colors
- 캔버스 `#F2F4F7` 위에 순백 타일 `#FFFFFF`을 올리는 2단 표면 구조.
- 포인트 색은 `#1E5EFF` 하나. 흰 글자 대비 5.1:1로 버튼·강조 타일에 사용합니다.
- 상태 색: 정상(블루) · 임박(앰버 `#B45309`) · 초과(레드 `#BE123C`) · 검수 완료(그린 `#047857`).
- 다크모드는 `#090B10` 캔버스 + `#181B24` 카드 + `#232734` 보조 타일 + `#212531` Elevated 시트 구조. 강조 텍스트는 `#8AB0FF`, 다크 버튼·포인트는 `#2E6BFF`(라이트 `#1E5EFF`)을 사용해 대비와 야간 눈부심을 함께 지킵니다.

## 3. Typography
- 4단계 시맨틱 글꼴 토큰(`tokens.css` 기준 17px 루트): `--text-xs`(0.765rem·13px 보조 배지/라벨/Footnote), `--text-sm`(14px·소형 버튼 최소), `--text-md`(15px·본문/설명), `--text-base`(17px·입력창/제목/헤더). 모든 `<input>`·`<select>`·`<textarea>`는 17px(`var(--text-base)`) 이상을 유지합니다.
- 핵심 수치(주행거리·합계 금액·소모율)는 `display-num`(34px · 900 · tnum)으로 크게.
- 타일 상단에는 eyebrow 라벨(12~13px)로 맥락만 짧게 표시합니다.
- VIN·품번은 슬래시 제로(`.mpc-code-num`, `"tnum" 1, "zero" 1`)를 유지합니다.

## 4. Layout
- 화면 좌우 여백 12px, 타일 간격 10px.
- 홈은 `내 차량` 대형 타일 → 정비 알림 타일 → 2열 `주행거리 / 타이어` → 2열 제원 미니 타일 순서의 벤토 그리드.
- 대리점 제시 탭은 VIN을 크게 보여주는 블루 강조 타일을 최상단에 둬 카운터 직원이 바로 읽을 수 있게 합니다.
- 600px 이상 화면에서는 기존 2열 반응형 규칙을 유지합니다.

## 5. Elevation & Depth
- 타일: 테두리 `#E5E8EE` 1px + `0 1px 2px / 0 6px 18px` 아주 옅은 그림자.
- 플로팅 하단 탭바·바텀시트·다이얼로그만 진한 그림자를 사용합니다.
- 120Hz 성능 규칙에 따라 `backdrop-filter` 블러와 무한 반복 애니메이션은 금지하며, 스캔 피드백·위저드 단계 이동·테마 View Transition(`0.36s`) 등 1회성 GPU 전환만 허용합니다.

## 6. Shapes
- 반경 4단계: `10px`(칩·작은 버튼) · `14px`(버튼·입력) · `20px`(타일) · `28px`(시트·탭바) + `999px`(알약 칩·스위치).

## 7. Components
- **bento-head**: eyebrow 칩 + 타일 제목 + 우측 보조 액션.
- **bento-chip**: 블루 소프트 알약 칩. 강조형(`is-solid`)·검수형(`is-success`) 변형.
- **pass-hero**: 대리점 제시용 블루 강조 타일(흰색 대형 VIN + 흰 버튼).
- **pn-plate**: 품번 강조 인셋 박스(큰 슬래시 제로 품번 + 복사 버튼).
- **floating-tab-bar**: 화면 하단에서 떠 있는 둥근 탭바, 활성 탭은 블루 소프트 알약.

## 8. Do's and Don'ts
- Do: 한 타일에는 하나의 핵심 정보만. 숫자는 크게, 설명은 짧게.
- Do: 모든 터치 영역 48dp(`48px`) 이상(`::after` 히트 확장 포함), 본문 대비 4.5:1 이상.
- Do: 차명·금액·버튼·정비 항목명은 말줄임(`...`) 대신 자연스러운 줄바꿈(`word-break: keep-all`)으로 전체 내용을 보여줍니다.
- Don't: 좌측 컬러 스파인·점선 절취선·실선 표제란 같은 장식 테두리.
- Don't: 포인트 색 2개 이상 혼용, 무한 반복 애니메이션, 과도한 블러.
