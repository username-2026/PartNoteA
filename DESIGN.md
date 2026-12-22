---
version: "3.1.3"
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
  line: "#DCE1E9"
  line-strong: "#D3D8E0"
  success-700: "#047857"
  success-50: "#E9F9F1"
  warning-700: "#B45309"
  warning-50: "#FFF6E5"
  danger-600: "#BE123C"
  danger-50: "#FFEFF2"
  dark-canvas: "#0B0D12"
  dark-tile: "#16181F"
  dark-tile-sub: "#1E212A"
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
  footnote:
    fontFamily: Pretendard Variable
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.45
  caption:
    fontFamily: Pretendard Variable
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.3
  eyebrow:
    fontFamily: Pretendard Variable
    fontSize: 12px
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
- 다크모드는 `#0B0D12` 캔버스 + `#16181F` 타일. 강조 텍스트는 `#8AB0FF`, 버튼 배경은 라이트와 동일한 `#1E5EFF`을 유지해 대비를 지킵니다.

## 3. Typography
- 핵심 수치(주행거리·합계 금액·소모율)는 `display-num`(34px · 900 · tnum)으로 크게.
- 타일 상단에는 작은 eyebrow 라벨(12px · 800)로 맥락만 짧게 표시합니다.
- 본문 이하 글자는 `tokens.css`의 4단계 토큰만 씁니다: `--text-caption` 12px(배지·라벨) · `--text-footnote` 14px(보조 설명·버튼 글자) · `--text-subhead` 15px(목록·카드 본문) · `--text-body` 17px(본문·타일 제목). `rem`이라 글자 크기 설정에 따라 함께 커집니다.
- 글자를 크게 설정해도 말줄임(…) 대신 줄바꿈·2열 배치로 모든 글자를 보여 줍니다. 한글은 `word-break: keep-all`로 단어 중간에서 끊지 않습니다.
- 제목 옆에 상태 배지·화살표가 붙는 카드(정비 그룹 머리 등)는 배지를 제목 아래 줄로 내려, 제목과 설명 글이 카드 전체 폭을 쓰게 합니다.
- VIN·품번은 슬래시 제로(`.mpc-code-num`, `"tnum" 1, "zero" 1`)를 유지합니다.

## 4. Layout
- 화면 좌우 여백 12px, 타일 간격 10px.
- 홈은 `내 차량` 대형 타일 → 정비 알림 타일 → 2열 `주행거리 / 타이어` → 2열 제원 미니 타일 순서의 벤토 그리드.
- 대리점 제시 탭은 VIN을 크게 보여주는 블루 강조 타일을 최상단에 둬 카운터 직원이 바로 읽을 수 있게 합니다.
- 600px 이상 화면에서는 기존 2열 반응형 규칙을 유지합니다.

## 5. Elevation & Depth
- 타일: 테두리 `#E5E8EE` 1px + `0 1px 2px / 0 6px 18px` 아주 옅은 그림자.
- 플로팅 하단 탭바·바텀시트·다이얼로그만 진한 그림자를 사용합니다.
- 120Hz 성능 규칙에 따라 `backdrop-filter` 블러는 사용하지 않습니다.

## 6. Shapes
- 반경 4단계: `10px`(칩·작은 버튼) · `14px`(버튼·입력) · `20px`(타일) · `28px`(시트·탭바) + `999px`(알약 칩·스위치).

## 7. Components
- **bento-head**: eyebrow 칩 + 타일 제목 + 우측 보조 액션.
- **bento-chip**: 블루 소프트 알약 칩. 강조형(`is-solid`)·검수형(`is-success`) 변형.
- **pass-hero**: 대리점 제시용 블루 강조 타일(흰색 대형 VIN + 흰 버튼).
- **pn-plate**: 품번 강조 인셋 박스(큰 슬래시 제로 품번 + 복사 버튼).
- **floating-tab-bar**: 화면 하단에서 떠 있는 둥근 탭바, 활성 탭은 블루 소프트 알약.
- **선택 칩**(차량·연료·정비 필터·차계부 분류): 선택 상태는 주 버튼과 같은 채움 파랑을 쓰지 않고 연한 파랑 바탕(`#EAF0FF`) + 파란 테두리·글자(`#0F45D9`)로 표시해, 한 색이 한 의미(누르면 실행)만 갖게 합니다.

## 8. Do's and Don'ts
- Do: 한 타일에는 하나의 핵심 정보만. 숫자는 크게, 설명은 짧게.
- Do: 모든 터치 영역 48dp(안드로이드 기준) 이상, 인접 버튼 간격 8px 이상, 본문 대비 4.5:1 이상.
- Don't: 좌측 컬러 스파인·점선 절취선·실선 표제란 같은 장식 테두리.
- Don't: 포인트 색 2개 이상 혼용, 무한 반복 애니메이션, 과도한 블러.
- Do: 움직임은 결과·방향을 알려 줄 때만 한 번 재생(바코드 검수 결과 0.3초 강조 + 결과별 진동, 차량 등록 단계 옆 밀림, 테마 겹침 전환).
