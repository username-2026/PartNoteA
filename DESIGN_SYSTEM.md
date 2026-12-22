# 파츠노트 UI 기준서 — Bento Pulse v3.1

> 토큰과 상세 근거는 [`DESIGN.md`](DESIGN.md)를 기준으로 합니다. 이 문서는 구현 시 지켜야 할 요약 규칙입니다.

## 1. 토큰 (css/tokens.css 단일 :root)
| 구분 | 라이트 | 다크 |
|---|---|---|
| 캔버스 `--surface-canvas` | `#F2F4F7` | `#0B0D12` |
| 타일 `--surface-card` | `#FFFFFF` | `#16181F` |
| 보조 타일 `--surface-tile` | `#EEF1F5` | `#1E212A` |
| 포인트 `--accent-primary` | `#1E5EFF` | 버튼 `#1E5EFF` / 텍스트 `#8AB0FF` |
| 반경 | `10 / 14 / 20 / 28px` + `999px` | 동일 |

## 2. 레이아웃
- 상단바: 캔버스와 같은 밝은 배경 + 큰 앱 이름. 안드로이드 상태바도 캔버스 색으로 이어지고 아이콘은 라이트=어두운 색, 다크=밝은 색.
- 하단 탭바: 좌우 10px 띄운 플로팅 알약 바(`--radius-xl`), 활성 탭은 블루 소프트 배경.
- 화면 여백 12px · 타일 간격 10px · 타일 패딩 16px.

## 3. 컴포넌트 클래스
| 클래스 | 용도 |
|---|---|
| `.bento-head` / `.bento-head-left` / `.bento-title` | 타일 머리글 |
| `.bento-chip` (`.is-solid`, `.is-success`, `.is-soft`) | eyebrow 칩 |
| `.bento-grid-2` / `.bento-span-2` | 2열 벤토 배치 |
| `.pass-hero`, `.pass-topband`, `.pass-vinzone`, `.pass-footer`, `.pass-btn` | 대리점 제시 블루 강조 타일 |
| `.pn-plate` / `.pn-code-lg` | 품번 강조 인셋 |
| `.part-tile-top` / `.part-tile-sep` | 장바구니 품목 타일 구획 |

## 4. 불변 규칙
- 숫자·금액·날짜 `tabular-nums`, VIN·품번 `.mpc-code-num` 슬래시 제로.
- WCAG AA(본문 4.5:1), 터치 48dp · 버튼 간격 8px 이상, 글자 12/14/15/17px 4단계 토큰, `prefers-reduced-motion` 대응.
- 비표준 픽셀 `border-radius` 금지(반드시 `var(--radius-*)`).
- `backdrop-filter` 블러·무한 셰이머 금지(120Hz 유지).
- 움직임은 한 번만 재생하고 `transform`·`opacity`만 움직입니다: 바코드 검수 결과 0.3초 강조(일치 `scanResultPop` · 경고/불일치 `scanResultShake` + 테두리 빛남), 차량 등록 단계 0.28초 옆 밀림(다음 오른쪽 · 이전 왼쪽), 라이트↔다크 0.36초 겹침 전환(View Transitions).
