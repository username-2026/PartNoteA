/* 파츠노트 - 정적 문서(공지 이력 · 사용법 · 약관 전문) 및 옵션 지연 마운트 모듈 */
import { APP_VERSION_SHORT } from "./core_store.js";
import { syncOfficialSupportEmailBindings } from "./drawer_settings.js";

export const TIRE_QUICK_SPECS = [
  ["", "순정 규격 빠른 선택"],
  ["195/65R15", "195/65R15 (준중형/초기형)"],
  ["205/65R16", "205/65R16 (쏘나타/그랜저 16인치)"],
  ["205/55R16", "205/55R16 (아반떼/K3 16인치)"],
  ["215/55R17", "215/55R17 (쏘나타/K5/그랜저 17인치)"],
  ["225/45R17", "225/45R17 (아반떼/K3 17인치)"],
  ["235/45R18", "235/45R18 (쏘나타/K5/그랜저 18인치)"],
  ["235/60R18", "235/60R18 (싼타페/쏘렌토/카니발 18인치)"],
  ["235/55R19", "235/55R19 (싼타페/쏘렌토/카니발 19인치)"],
  ["245/45R19", "245/45R19 (그랜저/제네시스 19인치)"]
];

const _mountedStaticScreens = new Set();

export function mountTireQuickSelectOptions() {
  const sel = document.getElementById("homeTireQuickSelect");
  if (!sel || sel.options && sel.options.length > 1) return;
  sel.innerHTML = TIRE_QUICK_SPECS
    .map(([val, label]) => `<option value="${val}">${label}</option>`)
    .join("");
}

export function getNoticeArchiveHtml() {
  return `
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.24</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.24</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">차량 등록·주행거리·정비세트 입력과 검증을 더 정확하게 다듬었어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>차량 등록 화면</strong>: 키보드가 열렸을 때만 등록 완료 버튼을 고정해 차대번호 입력칸과 오류 안내가 가리지 않도록 고치고, 차량 이름은 최대 40자까지 안전하게 입력·표시되게 다듬었어요.<br/>
            • <strong>차대번호(VIN) 입력</strong>: 차대번호 칸을 누르면 영문 대문자 자판 힌트가 적용되며, 금지 문자(I·O·Q·한글 등) 안내가 입력 중에도 유지돼요.<br/>
            • <strong>주행거리·정비·품번 확인</strong>: 홈에서 주행거리를 낮추거나 정비 기록에 더 큰 주행거리를 입력할 때, 그리고 세트 품번을 삭제할 때 확인 창을 띄워 실수를 막고 음수 누적이 생기지 않게 했어요.<br/>
            • <strong>정비세트 검색</strong>: 검색 결과가 없을 때 세트 없음 화면 대신 검색 결과 없음 안내와 검색어 지우기 버튼을 보여 주고, 검색어가 남아 있는 상태에서 품번을 저장하면 자동으로 검색을 풀어 바로 확인할 수 있어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.23</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">정비 그룹 제목이 한눈에 읽히게 정리했어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비 그룹 제목</strong>: 그룹 이름과 펼치기 화살표를 첫 줄에, 관리 항목 수와 상태 표시를 둘째 줄에 두고, 들어 있는 항목 이름은 카드 폭을 모두 써서 보여 줘요. 오른쪽 상태 표시가 자리를 차지해 제목과 항목 이름이 일찍 줄바꿈되던 문제를 고쳐, 좁은 화면이나 매우 큰 글씨에서도 3줄 안에 읽혀요.<br/>
            • <strong>차량 유지비 타일</strong>: 큰 글씨에서 "세차·외 / 장", "부품 구 / 매"처럼 단어 중간에서 끊기던 타일 이름이 단어 단위로 줄바꿈돼요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.22</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">정비 항목 이름이 잘리지 않고, 앱 사용법을 새로 정리했어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비 항목 이름</strong>: 정비 그룹을 펼쳤을 때 '…'으로 잘리던 긴 항목 이름이 끝까지 보여요. 화면 폭이 좁으면 [기록필요]·[숨김] 버튼이 이름 아래 오른쪽으로 내려가 이름을 한 줄로 읽을 수 있어요.<br/>
            • <strong>정비세트 버튼 정리</strong>: [불러오기] · [+ 새 세트] · [모두 펼치기]를 제목 아래 한 줄에 나란히 놓아, [모두 펼치기]만 따로 떨어져 생기던 빈 공간을 없앴어요.<br/>
            • <strong>앱 사용법 최신화</strong>: 세트 공유, 장바구니 선택 삭제, 바코드 결과별 진동, 차계부 기록 수정, 매우 크게 글자 크기 등 지금 기능에 맞게 사용법을 다시 썼어요.<br/>
            • <strong>알림 안내 바로잡기</strong>: 소모품 알림 기준이 실제로는 소모율 90%인데 설정과 안내 문구에 80%로 적혀 있던 것을 고쳤어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.21</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">검수 결과와 화면 전환이 더 잘 보이게 움직임을 더했어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>바코드 검수 결과</strong>: 스캔할 때마다 결과 상자가 0.3초 동안 강조돼요. 품번이 맞으면 살짝 튀어나오고, 구형 품번이거나 목록에 없는 품번이면 좌우로 흔들려요. 소리와 진동도 결과마다 달라서 화면을 보지 않아도 알 수 있어요(일치: 짧게 1번 · 구형 품번: 짧게 2번 · 목록에 없음: 길게 1번).<br/>
            • <strong>차량 등록 단계</strong>: 다음 단계는 오른쪽에서, 이전 단계는 왼쪽에서 밀려 들어와 지금 어느 방향으로 가는지 알 수 있어요.<br/>
            • <strong>라이트·다크 전환</strong>: 화면이 한 번에 확 바뀌지 않고 부드럽게 겹치며 바뀌어요.<br/>
            • <strong>정비 목록 여백</strong>: 정비 그룹을 펼쳤을 때 맨 위 항목이 위쪽 구분선에 바로 붙던 문제를 고쳐 여유 공간을 뒀어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.20</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">내 정비 세트 [모두 펼치기] 버튼을 정리했어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>깔끔한 자리</strong>: 세트가 2개 이상일 때 보이는 [모두 펼치기]를 [불러오기]·[+ 새 세트] 아래 오른쪽 줄로 옮겼어요. 버튼 세 개가 들쭉날쭉 줄바꿈되거나 높이가 달라 보이던 문제가 사라졌어요.<br/>
            • <strong>정확한 동작</strong>: 버튼 글자(모두 펼치기 / 모두 접기)와 실제 동작이 항상 같은 세트를 기준으로 맞춰져요. 화살표가 펼침 상태에 따라 위아래로 돌아가요.<br/>
            • <strong>바로 되는 검색</strong>: 세트 검색창에 글자를 입력하면 바로 해당 세트만 걸러져 보여요. 검색 중에는 결과 세트가 모두 펼쳐져 있어 [모두 펼치기]를 숨겨요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.19</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">버튼·글자·색을 더 보기 편하게 다듬었어요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>누르기 쉬운 버튼</strong>: 작은 버튼과 칩도 손가락으로 누르는 영역을 48dp 이상으로 넓혔어요. 내 정비 세트의 [+ 담기]와 [삭제] 사이도 12px로 벌려 잘못 누르는 일을 줄였어요.<br/>
            • <strong>읽기 쉬운 글자</strong>: 글자 크기를 12·14·15·17px 4단계로 정리하고, 본문과 버튼 글자는 14px 이상으로 키웠어요.<br/>
            • <strong>잘리지 않는 글자</strong>: 글자를 크게 설정하거나 좁은 화면·폴더블에서도 차대번호, 연료·주행거리 칩, 차계부 금액, 버튼 글자가 '…'으로 잘리지 않고 모두 보여요.<br/>
            • <strong>헷갈리지 않는 색</strong>: 선택된 칩은 연한 파랑으로 바꿔 파란 버튼과 구분되게 했고, 누를 수 없는 '정비탭 연동' 글자는 회색으로 바꿨어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.18</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">장바구니 길게 누르기를 0.5초로 단축</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>0.5초 길게 누르기</strong>: 대리점 장바구니 품목을 0.5초만 길게 눌러도 선택 모드가 켜져요. 기존 2초는 너무 길어서 손을 먼저 떼게 되던 문제를 고쳤어요.<br/>
            • <strong>누르는 동안 표시</strong>: 누르고 있는 품목과 선택된 품목이 파란색으로 표시돼요. 라이트·다크 모드 모두 보여요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.17</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.19</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">장바구니 [선택] 버튼으로 여러 품목 한 번에 삭제</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>[선택] 버튼 추가</strong>: 대리점 장바구니 목록 위의 [선택]을 누르면 바로 선택 모드가 켜져요. 삭제할 품목을 눌러 체크한 뒤 [선택 삭제]를 누르면 돼요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.16</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.18</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">안드로이드 폰에서 장바구니 길게 눌러 선택 삭제 동작 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>길게 누르기 인식 보완</strong>: 안드로이드 기본 길게 누르기 동작 때문에 선택 모드가 켜지지 않던 문제를 보완했어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.15</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.18</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">장바구니 길게 눌러 선택 삭제 오류 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>선택 모드가 바로 꺼지던 문제 수정</strong>: 길게 누른 뒤 손을 뗄 때 선택 바의 [취소]·[선택 삭제]가 함께 눌리던 문제를 고쳤어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.14</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.18</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">내 정비 세트 공유 · JSON 파일로 주고받기</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비 세트 공유 파일 내보내기</strong>: 세트를 펼친 뒤 [공유]를 누르면 세트 이름·메모·품번·수량·단가가 담긴 JSON 파일로 저장돼요.<br/>
            • <strong>공유받은 세트 불러오기</strong>: 내 정비 세트 상단 [불러오기]로 전달받은 JSON 파일을 선택하면 현재 차량에 새 세트로 추가돼요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.13</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.18</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">장바구니 드롭다운 애니메이션 · 2초 롱프레스 다중 삭제 · 다크 드로어 통일</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>장바구니 드롭다운 인터랙션 개선</strong>: 부드러운 펼침·접힘 애니메이션, 단가·수량 한 줄 배치, 하단 상세 버튼을 적용했어요.<br/>
            • <strong>부품 상세 즉시 노출 · 롱프레스 다중 선택 삭제</strong>: 상세 모달이 바로 펼쳐지고, 장바구니 항목을 2초 이상 길게 눌러 여러 품목을 한 번에 삭제할 수 있어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.12</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.18</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">정비 알림 90% 정밀화 · 대리점 검수·브리핑·스캐너 전면 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비 알림 정책 고도화</strong>: 수명 90% 도달 1회 발송, 3~5일 리마인드, 확인 시 3일 쿨다운, 야간(22:00~08:00) 지연 발송 및 상세 화면 딥링크를 적용했어요.<br/>
            • <strong>대리점 · 스캐너 · 정비 탭 개선</strong>: 전화 브리핑 완료 체크, 다크모드 구매 체크 대비 강화, 단가 천 단위 콤마, 구매 완료↔검수 완료 카운트 연동, 스캔 바 제거 및 카메라 끄기 확인 메뉴를 반영했어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.11</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.15</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">전체 코드 버그 수정 · 보안 강화 · 안정성 리팩토링</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비·차계부·장바구니 정확도 개선</strong>: 정비 목록과 상세 화면의 소모율 상태 판정 기준을 통합하고, 월말 날짜 계산 오버플로·차계부 수정 시 제목/단품 단가 변경·유지비 주유/기타 항목 오합산·수량 변경 시 바코드 검수 상태를 바로잡았어요.<br/>
            • <strong>백업·보안·차량 관리 안정화</strong>: JSON 백업 복원의 프로토타입 보호 및 글자크기 4단계 복원을 보강하고, 차량 삭제·전환 즉시 저장 및 오디오·타임라인 옵저버·스캐너 리소스 누수를 제거했어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.10</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">입력 검증 강화 · 다크모드 위계 개선 · CSS 경량화 정비</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>주행거리·금액 입력 상한 보호</strong>: 홈·정비·차계부 추가/수정 전반에 최대 주행거리(2,000,000km)와 지출 금액(1억 원) 상한 보정을 적용해 오타로 인한 데이터 오염을 막았어요.<br/>
            • <strong>세차·외장 수정 시 정비탭 자동 이관</strong>: 차계부 상세 수정에서 지출 분류를 세차·외장으로 변경하면 정비 탭 세차 타임라인과 자동 연동돼요.<br/>
            • <strong>다크모드 위계 분리 & UI 스타일 경량화</strong>: 다크모드 세그먼트/필터 칩을 중립·소프트 톤으로 분리하고 구버전 중복 CSS 규칙을 정리했어요.
          </p>
        </div>
<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.9</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">애플 HIG 기준 전 화면 여백 · 글자 크기 · 명암비 일괄 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 다크모드 장바구니 배지·입력창 경계선(3:1)·전화 브리핑 카드 명암비를 개선하고, 360px 탭 가독 크기·Dynamic Type·44×44px 터치 영역·8px 간격·16px 여백 축을 전면 보강했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.8</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">정비 타임라인 달력 바로 이동 & 차계부 기록 상세 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 정비 타임라인 기록 터치 시 해당 일자 차계부 달력으로 바로 이동하고, 달력 내역 [상세보기]에서 삭제 없이 날짜·금액·장소·주행거리·메모·분류를 즉시 수정할 수 있게 개선했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.7</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">폴더블 정비 탭 2열 독립 스택(공백 제로) 전환</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 폴더블·태블릿 정비 탭을 좌·우 2열 독립 스택으로 구성해 아코디언 펼침 시 반대쪽 공백 없이 깔끔하게 보이도록 개선했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.6</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">차량 추가 화면 간소화 & 메뉴 상세 창 뒷배경 노출 차단</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 차량 추가 1단계의 자주 찾는 차종 섹션을 제거하고, 메뉴 상세 창을 오른쪽→왼쪽으로 당겨도 뒷배경이 보이지 않도록 고정했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.5</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">폴더블 아코디언 공백 제거 & 홈 왼쪽→오른쪽 드래그 메뉴 개편</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 폴더블 정비·세트 아코디언을 1열 스택 + 내부 2열 벤토 그리드로 개선해 공백을 없애고, 홈 탭에서 왼쪽→오른쪽 드래그 시 사이드 메뉴가 1:1로 열리도록 수정했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.4</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">차계부 달력 확대 · 폴더블 여백 · 차량 등록 개편 · 차종 실데이터 정비</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 폴더블 차계부 달력 비율 확대 및 필터 칩 잘림 제거, 1단계 통합 차종 검색·퀵칩·차급 필터·세대 배지를 추가하고 국내 66개 차종 세대·연료 데이터를 정비했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.3</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">Apple Fluid Interface · 0ms 버튼 반응 & 인터럽트 제스처 완성</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 전 화면 0ms 즉시 눌림 반응(<code>.mpc-pressed</code> + 스위치 스트레치)과 바텀시트·드로어·풀페이지·탭 중도 잡기(Interruptible) 제스처를 적용했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.2</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">폴더블 폰 2열 반응형 최적화 · 홈 브랜드 배지 · 차량 등록 화면 개편</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 폴더블/태블릿(600px+) 홈 겹침 해소 및 대리점·WPC·공지·차량 추가 그리드를 재구성하고, 상단 메뉴 둥근 사각 버튼과 홈 브랜드 배지를 적용했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.1</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:700; margin-bottom:6px;">Apple HIG 기준 여백 · 타이포 · 44px 터치영역 · 다크모드 품질 보강</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 상단바·본문·플로팅 하단바 외곽 여백을 16px 수직 축으로 맞추고, 소형 버튼·입력창 유효 터치 영역을 44×44px 이상으로 보강했어요.<br/>
            • 4단계 글꼴 크기 확대와 다크모드 대리점 패스 저채도(<code>#142A5C</code>) 전환을 반영했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.1.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.14</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">Bento Pulse v3.1 트렌디 벤토 그리드 & 굵은 타이포 디자인 개편</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 내 차량·주행거리·타이어·제원을 둥근 벤토 타일로 분리 배치하고, 상단바를 캔버스와 맞춘 뒤 플로팅 알약 하단 탭바를 적용했어요.<br/>
            • 대리점 제시 화면 상단을 선명한 일렉트릭 블루(<code>#1E5EFF</code>) VIN 카운터 패스로 개편했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v3.0.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.08</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">순정 정비 지침서 & 부품 주문 전표(OEM Manual v3.0) 디자인 개편</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>순정 OEM 매뉴얼 & 오더 티켓 조형 적용</strong>: 규격 표제란(<code>SPEC 01~03</code>)과 대리점 제시 주문 전표, 품번 라벨 카드 구조를 도입했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.8</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.08</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">VIN(차대번호) 해석기 국제 표준(ISO 3779) 기반 정확도 보강</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>공식 WMI·연식·공장 코드 정밀화</strong>: 현대 SUV(<code>KM8</code>)·트럭(<code>KME</code>) 등 누락된 공식 제조사 코드를 보강하고, ISO 3779 금지 문자(<code>I·O·Q·U·Z·0</code>) 오타 입력 시 형식 확인 안내가 표시되도록 개선했어요.<br/>
            • <strong>미확인 세부 사양 오해독 차단</strong>: 확인되지 않은 VDS 배기량이나 공장 코드를 임의로 추측해 보여주지 않고 공식 WPC 확인 안내로 정직하게 표기하도록 다듬었어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.7</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.08</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">홈 차량 이미지 설정 연동 및 앱 사용법 상단 자동 위치 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>홈 상단 차량 사진·로고 설정 연결</strong>: 홈 상단의 차량 사진이나 브랜드 로고를 눌렀을 때 바로 파일 창이 열리지 않고, 번호판과 동일하게 설정 화면의 차량 표시 스타일 메뉴로 이동하도록 개선했어요.<br/>
            • <strong>앱 사용법 등 전체화면 창 상단 자동 초기화</strong>: 앱 사용법이나 공지·설정 창을 닫았다가 다시 열어도 항상 맨 위(상단)부터 깔끔하게 보이도록 스크롤 위치를 자동 초기화했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.6</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.08</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">안드로이드 상단 상태바 라이트 모드 전환 오류 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>상단 상태바 색상·아이콘 동기화 수정</strong>: 휴대폰 시스템이 다크모드인 상태에서 앱 설정을 라이트 모드로 전환할 때 상단 알림바 배경이 검게 유지되어 시계·알림 아이콘이 보이지 않던 현상을 수정했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.5</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.08</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">출시 직전 디테일 마감 · 버튼 위계·가로 칩 페이드·카드 호흡 정돈</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>내 정비 세트 &amp; 대리점 제시 버튼 위계 정리</strong>: 좁은 화면에서 잘리던 <code>STEP 1</code> 안내 문구를 한눈에 보이게 다듬고, 보조 액션(<code>+ 새 세트</code> · 상단 요약 칩)을 소프트 톤으로 정돈해 핵심 실행 버튼과 VIN이 더욱 돋보이게 했어요.<br/>
            • <strong>가로 스크롤 칩 페이드 &amp; 카드 호흡 여백</strong>: 차량 선택·정비·차계부 필터 바 오른쪽 끝에 은은한 페이드 마스크를 적용하고, 홈·대리점 제시 카드 간 세로 여백을 여유 있게 조정했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.4</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">출시용 전 화면 가시성 향상 · 카드 구분감 및 코드/한글 타이포 완성도 보강</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>주간·야외 가시성 및 명암비 전면 향상</strong>: 밝은 배경에서 카드 경계가 흐릿해 보이던 부분을 정밀 헤어라인 테두리와 미세 입체감으로 보강하고, 전 화면 보조 문구·상태 배지의 명암비를 WCAG AA 기준으로 끌어올렸어요.<br/>
            • <strong>품번·VIN 및 한글 입력창 타이포 정돈</strong>: 품번·차대번호에 숫자 0과 영문 O가 명확히 구분되는 고정폭 슬래시 제로(Slashed Zero) 타이포를 적용하고, 빈 입력창 안내 문구가 벌어지지 않도록 다듬었어요.<br/>
            • <strong>중복 버튼 및 터치 영역 정리</strong>: 내 정비 세트·WPC·대리점 제시 화면의 버튼 배치와 터치 크기를 한 손 조작에 맞게 정돈했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.3</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">디자인 토큰 3계층 체계화 · 모서리 반경 통일 및 다크모드 경량화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>3계층 디자인 토큰 &amp; 모서리 4단계 표준화</strong>: 흩어져 있던 색상·간격·모서리 반경(8/12/18/22px)을 표준 디자인 토큰 체계로 일원화해 화면 마감 통일감을 높였어요.<br/>
            • <strong>다크모드 시맨틱 토큰화</strong>: 불필요한 다크모드 강제 덮어쓰기를 절반 이상 줄이고 시맨틱 변수 기반으로 재구성해 라이트·다크 테마 전환 품질과 유지보수성을 개선했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.2</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">접근성(ARIA·키보드) 전면 보강 · 시트 입체감 및 알림 문구 정비</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>스크린리더 · 키보드 접근성 고도화</strong>: 모든 입력창 라벨·스위치 상태(<code>aria-checked</code>)·모달 대화상자 역할(<code>role="dialog"</code>)·포커스 표시선(<code>:focus-visible</code>)을 완비하고 핀치 확대 제한을 해제했어요.<br/>
            • <strong>바텀시트·토스트 계층감 복원 &amp; 토스트 문구 통일</strong>: 바텀시트·드로어·토스트·하단 탭바의 은은한 입체 그림자를 복원하고, 전체 알림 토스트에서 이모지를 덜어내 깔끔하게 통일했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.1</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">화면 명암비 가독성 보강 · 버튼 동선 및 터치 편의성 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>라이트·다크 모드 명암비 상향</strong>: 하단 탭바, 스캔 초록 버튼, 상태 배지, 설정 안내 문구 색상을 WCAG 가독성 기준에 맞춰 더 또렷하게 다듬었어요.<br/>
            • <strong>홈·대리점·WPC 동선 정리 &amp; 터치 영역 확대</strong>: 차량 미등록 첫 화면 버튼 집중, WPC 버튼 한 줄 정돈, 대리점 제시 중복/전체삭제 버튼 분리 및 작은 버튼 터치 범위를 넓혔어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.7.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">홈 차량 표시 스타일 선택 · VIN 해석 가독성 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>홈 상단 디자인 선택 모드</strong>: 기본 브랜드 로고+내 차 실제 사진 등록 모드와 연료 타입별(일반 흰색·전기차 하늘색) 한국 번호판 모드를 설정에서 실시간으로 전환할 수 있어요.<br/>
            • <strong>차량 추가 &amp; VIN 해석 바 개편</strong>: 브랜드 선택 화면을 깔끔한 영문 워드마크로 다듬고, 홈 VIN 해석 바의 외곽 박스를 제거해 글자를 더 크고 선명하게 키웠으며 다크모드 가독성을 보완했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.6.4</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">키보드 올라올 때 화면 깨짐·하단 탭바 겹침 근본 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>하단 탭바 고정 · 이중 여백 해소</strong>: 입력창을 눌러 키보드가 열릴 때 하단 메뉴 탭바가 키보드 위로 따라 올라오지 않도록 개선하고, 키보드를 닫을 때 남아 있던 불필요한 빈 여백을 없앴어요.<br/>
            • <strong>입력 위치별 맞춤 스크롤</strong>: 화면 아래쪽 입력창·팝업 입력창은 키보드 바로 위로 자연스럽게 올라오며, 화면 위쪽 입력창을 누를 때는 화면이 불필요하게 튀지 않도록 다듬었어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.6.3</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.07</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">다크모드 시작 화면 개선 · 알림 권한 연동 &amp; 문의하기 안내 정비</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>다크모드 초기 실행 깜빡임 해소</strong>: 시스템 다크모드 사용 시 앱 첫 로딩 화면과 상태바가 어두운 톤으로 바로 시작되도록 개선했어요.<br/>
            • <strong>알림 권한 · 문의하기 UX 정비</strong>: 알림 권한 거부 시 설정 이동 안내 및 스위치 상태가 실제 권한과 자동 동기화되며, 문의하기는 메일 앱에서 캡처를 바로 첨부하도록 안내를 통일했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.6.2</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.06</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">상단 앱 아이콘 표시 수정 · 홈 화면 정리 및 안내 문서 현행화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>상단 아이콘 · 홈 화면 개선</strong>: 상단 파츠노트 로고 아이콘이 정상 표시되도록 수정하고, 홈 카드 레이아웃 정리 및 새 차량 등록 시 기본 제원값이 비워져 직접 입력할 수 있도록 개선했어요.<br/>
            • <strong>알림 문구 · 안내 문서 정비</strong>: 주행거리 저장 알림과 연료 타입 전환 알림을 한눈에 들어오도록 다듬고, 공지사항·앱 사용법·개인정보 처리방침·오픈소스 라이선스 고지를 최신 기능에 맞게 정비했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.6.1</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.04</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">바코드 스캐너·차계부 안정화 및 기기 백업 보안 강화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>바코드 스캐너 · 차계부 메모리 최적화</strong>: 실시간 카메라 중복 실행을 막고 오류 시 안내 버튼이 바로 복구되도록 개선했으며, 라벨 사진 판독과 차계부 달력 스크롤의 메모리 누수를 정리했어요.<br/>
            • <strong>보안 · 동작 안정성 보강</strong>: Android 12 이상 기기에서 클라우드 자동 백업 및 기기 간 자동 복사를 차단하고, 화면 테마 전환 속도를 개선했어요.
          </p>
        </div>

<div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.6.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.04</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">화면 반응 속도 개선 및 클립보드 품번 인식 응답성 향상</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>화면 전환 · 스크롤 부드러움 강화</strong>: 현재 보고 있는 탭만 우선 갱신하고 안내 문서와 팝업 창을 필요한 순간에 불러오도록 구조화해 앱 구동과 탭 전환 반응 속도를 높였어요.<br/>
            • <strong>비동기 클립보드 품번 인식</strong>: 복사된 품번을 읽어올 때 화면 멈춤 없이 자연스럽게 인식되도록 개선했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.5.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.04</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">앱 보안 정책 강화 및 라이트·다크 아이콘 통일</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>콘텐츠 보안 정책(CSP) 강화</strong>: 외부 입력으로 인한 스크립트 오작동 가능성을 원천 차단해 앱 내부 데이터 보호 수준을 한층 높였어요.<br/>
            • <strong>아이콘 · 색상 일관성 정비</strong>: 전체 버튼 아이콘과 알림 배지 색상을 라이트·다크 모드 모두에서 선명하게 보이도록 통일했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.4.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.03</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">기능별 화면 구조 정리 및 스타일 경량화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>기능별 구조 정돈</strong>: 차대번호 해독, 정비 관리, 차계부 달력, 바코드 스캔, 백업·설정 등 핵심 기능을 기능별로 깔끔하게 정리해 앱 용량과 로딩 효율을 개선했어요.<br/>
            • <strong>화면 스타일 통일</strong>: 중복된 디자인 규칙을 통합해 모든 탭과 팝업에서 일관된 여백과 글자 크기를 유지하도록 다듬었어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.9</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.03</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">외부 링크·백업 파일 안전성 및 품질 점검 체계 보강</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>품질 자동 검증 체계 구축</strong>: 차대번호 해독, 소모율 계산, 오프라인 바코드 인식, 백업 복원 등 주요 기능을 출시 전 자동으로 점검하는 품질 검증 체계를 갖췄어요.<br/>
            • <strong>외부 브라우저 · 백업 안정성 강화</strong>: 허용된 공식 사이트 주소 검증과 백업 JSON 파일 크기 상한(5MB) 및 파일명 안전 처리를 보강했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.8</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.03</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">보안 검증 강화 · 화면 켜짐 유지 &amp; 폴더블 대화면 최적화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>보안 · 백업 심층 검증</strong>: 부품 메모와 JSON 백업 가져오기 시 차량 제원·정비·세차 세부 기록까지 항목별로 안전하게 검증해 복원해요.<br/>
            • <strong>알림 권한 · 화면 켜짐 유지</strong>: 설정에서 소모품 알림을 켤 때 Android 13+ 알림 권한을 바로 요청하고, 대리점 제시 탭과 전화 브리핑 화면에서는 화면이 자동으로 꺼지지 않도록 보강했어요.<br/>
            • <strong>폴더블(접기/펼치기) · 태블릿 대화면 최적화</strong>: 화면을 접거나 펼칠 때 작업 상태가 유지되며, 넓은 화면에 맞는 2열 카드 배치와 단선 아이콘을 적용했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.7</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.02</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">Google Play 출시 기준 약관·보안 강화 &amp; 백업 복원·다차량 달력 고도화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>Google Play 출시 기준 약관·처리방침 개편</strong>: 데이터 보안(Data Safety) 무수집 원칙, 권한·즉시 삭제 안내, 비공식 앱 고지 및 공식 문의처 연동을 전면 고도화했어요.<br/>
            • <strong>JSON 백업 복원 무결성 보완</strong>: 백업 복원 시 차계부 분류·장소·주행거리·월간 스냅샷과 장바구니 품목까지 누락 없이 복원돼요.<br/>
            • <strong>UX · 보안 · 다크모드 마감</strong>: CSP 보안 정책 적용, 단일 차량·장바구니 전체 삭제 확인창 추가, 다차량 보유 시 차계부 선택 차량/전체 합산 전환 필터 및 다크모드 달력 하이라이트를 개선했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.6</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.12.01</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">장바구니 수량 조절 안정화 &amp; Light Precision Cockpit 디자인 정합성 완성</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>대리점 제시 수량·단가 및 테마 초기화 버그 수정</strong>: 장바구니 수량 증감 시 발생하던 스크립트 오류를 수정하고, 데이터 초기화·복원 시 화면 테마 설정이 정확히 유지되도록 보완했어요.<br/>
            • <strong>Precision Line 2.0 단선 아이콘 통일</strong>: 정비 항목 배지·빈 상태 안내·주요 탭 버튼을 24×24 단일 굵기(<code>stroke-width=2</code>) 벡터 아이콘으로 통일했어요.<br/>
            • <strong>밝은 계기판 카드 톤 &amp; 고정폭 숫자 적용</strong>: 대리점 제시·전화 브리핑 상단 카드를 라이트/다크 테마에 맞춰 정돈하고 모든 주행거리·비용·소모율에 고정폭 숫자(<code>tabular-nums</code>)를 적용했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.5</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.30</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">저작권·상표권 리스크 제거 &amp; 차대번호 1줄 요약 · 600px+ 2열 반응형</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>오프라인 벡터 실루엣 &amp; 브랜드 배지 적용</strong>: 외부 이미지 핫링크 없이 자체 오프라인 차량 실루엣과 브랜드 텍스트 배지로 안전하게 동작해요.<br/>
            • <strong>홈 차대번호 1줄 요약 바 &amp; 대화면 2열 레이아웃</strong>: 차대번호 4칸 해석 영역을 터치형 아코디언으로 정돈하고, 600px 이상 화면에서 2열 카드 그리드 및 달력·상세 2단 분할을 지원해요.<br/>
            • <strong>개인정보 처리방침·약관 설정 통합</strong>: 사용 권한 안내와 약관·비공식 앱 고지·오픈소스 라이선스를 [설정] 메뉴 안으로 통합했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.4</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.28</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">소형 화면(갤럭시 S23 등) 레이아웃 보정 &amp; 전체 여백 최적화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 하단 5개 탭 한 줄 고정 레이아웃을 적용하고, 소형 화면·큰 글꼴 환경에서도 입력창과 액션 버튼이 넘치거나 잘리지 않도록 카드 패딩과 여백을 최적화했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.3</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">정비달력·타임라인 완전 연동 & 무한 스크롤 · 정비세트 아코디언 개편</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • <strong>정비달력 ↔ 타임라인 완전 연동</strong>: 오늘 완료 기록이 달력·타임라인에 즉시 반영되며, 1건 제한 없이 무한 스크롤로 모든 기록을 탐색하고 삭제 확인 팝업을 거쳐 완전히 삭제할 수 있어요.<br/>
            • <strong>정비세트 아코디언 UI</strong>: 불필요한 리스트보기·카테고리 칩을 정리하고 깔끔한 펼침/접기 아코디언 카드로 개편했어요.<br/>
            • <strong>홈 차대번호 이중박스 제거 & 글씨크기 안내 간소화</strong>: 다크/라이트 모드 차대번호 영역을 단일 레이어로 정리하고 픽셀(px) 표기를 제거했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.3.2</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">초기 로딩 화면 멈춤(프리징) 긴급 수정 및 부팅 안전장치 강화</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 직전 버전(v2.2.47)에서 버전 표기를 정리하던 중 초기 시작 화면에서 간헐적으로 멈추던 오류를 완전히 수정했어요.<br/>
            • 앱 실행 시 시작 화면 해제 안전 타이머를 최우선으로 실행하도록 보강해 안정성을 높였어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.47</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">다크모드 UI 보정 · 드로어 정리 · 차량 선택 시 홈 이동</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 홈 화면 차대번호 4칸 해석기와 월 누적 주행거리 배지의 다크모드 시인성·대비를 개선하고 글자 잘림을 수정했어요.<br/>
            • 슬라이딩 메뉴의 흰색 테두리 줄과 하단 중복 앱 버전 표기를 제거하고, 상단 좌측 로고 아이콘을 선명하게 보정했어요.<br/>
            • 내차관리 목록에서 차량을 선택하면 내 정비 세트가 아닌 <strong>홈 탭</strong>으로 바로 이동하도록 수정했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.46</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">다크모드 전 화면 가독성 · 누락 영역 일괄 수정</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.55;">
            • 하단 탭 바, 사이드 메뉴, 풀페이지 상단 헤더, 모든 바텀시트·날짜 선택기 팝업의 흰 배경·흰 글자 겹침 문제를 전면 해결했어요.<br/>
            • 내 정비 세트 카드·필터, 대리점 제시 합계 카드, 정비 탭 아코디언, WPC 안내 박스, 차량 추가 브랜드 카드, 차계부 월간·1년 달력까지 다크모드 톤을 100% 통일했어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.45</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">앱 작동 최적화 & 차량 등록 흐름 개선</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 차량 등록 직후 뜨는 초기 설정 화면을 중앙 팝업 모달로 깔끔하게 개선했어요!<br/>
            • 다크모드·라이트·시스템 자동 테마 전환 오류를 수정하고 안드로이드 시스템 다크모드와 연동했어요!<br/>
            • 전체 코드 버그 점검 및 모달 뒤로가기·백업 복원 동기화를 리팩토링했어요!
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.41</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.27</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">다크모드 추가 & 화면 다듬기</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 다크모드를 추가했어요! (시스템 자동 / 라이트 / 다크)<br/>
            • 정비 목록 아이콘과 큰 글자 화면 배치를 깔끔하게 다듬었어요!
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.30 ~ v2.2.40</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.26</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">차계부 1년 보기 & 아이콘 통일</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 차계부 달력에 월별·연간 지출을 한눈에 보는 '1년 보기'를 추가했어요!<br/>
            • 앱 전체 아이콘 디자인을 깔끔하게 통일했어요!
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.2.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.26</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">통합 차계부 달력 추가</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 정비·세차·부품 구매·주유 지출을 한곳에 모으는 통합 차계부 달력을 추가했어요!<br/>
            • 날짜 선택기와 미래 날짜 자동 잠금 기능을 개선했어요!
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-blue">v2.1.3</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.24</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">유지비 자동 합산 & 정비 알림 추가</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 차량 유지비 자동 합산 카드를 추가했어요!<br/>
            • 주간 주행거리 알림과 소모품 교체 임박 알림을 추가했어요!
          </p>
        </div>

        <div class="mp-part-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <span class="mp-badge-green">v2.0.0</span>
            <span style="font-size:var(--text-footnote); color:var(--mp-grey-500);">2026.11.24</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:800; margin-bottom:6px;">파츠노트 정식 출시</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 현대·기아·제네시스 순정 부품 정리와 정비·세차 관리를 위한 정식 버전을 출시했어요!
          </p>
        </div>
  `;
}

export function getAppTipsHtml() {
  return `
<div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-blue">STEP 1 · 내 차량 등록 & 주행거리·알림 시작</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">브랜드 → 차종 → 연식 → 정보, 4단계로 등록</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • 홈 화면의 <strong>[+ 내 차량 등록하기]</strong>나 상단 <strong>[내차관리 ›]</strong>에서 차량을 등록해요. 차종명을 검색창에 바로 입력하거나 현대·기아·제네시스 브랜드를 골라 차종과 연식을 선택하면, 차종에 맞는 연료 타입이 자동으로 연결돼요.<br/>
            • 단계는 다음은 오른쪽에서, 이전은 왼쪽에서 넘어와요. 위쪽 단계 표시를 누르거나 <strong>[← 브랜드 변경]</strong> 같은 버튼으로 언제든 앞 단계로 돌아갈 수 있어요.<br/>
            • 마지막 단계의 17자리 차대번호(VIN)는 지금 모르시면 비워 두셔도 돼요. 등록 직후 안내 창에서 <strong>현재 주행거리(km)</strong>와 <strong>정비 알림 허용</strong>을 설정하고, 차대번호와 제원은 홈 화면에서 언제든 입력·수정할 수 있어요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-green">STEP 2 · WPC 조회 & 클립보드 품번 자동 인식</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">복사한 순정 품번을 원터치로 바로 저장</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58; margin-bottom:9px;">
            <strong>[WPC]</strong>나 <strong>[정비세트]</strong> 탭에서 내 차대번호를 복사해 현대모비스 WPC에서 품번을 확인한 뒤, 품번을 복사하고 돌아와 <strong>[클립보드 인식 · 품번 등록]</strong>을 누르면 10~11자리 순정 품번이 자동으로 입력돼요.
          </p>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" class="mp-pill-action" data-action="closeFullPageAndOpenOcr">클립보드 품번 등록 열기</button>
            <button type="button" class="mp-pill-action" data-action="openExternalUrl" data-url="https://www.mobis-as.com">현대모비스 WPC ↗</button>
          </div>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-blue">STEP 3 · 나만의 정비 세트 만들기 · 공유</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">자주 함께 주문하는 부품을 세트로 묶어 다시 쓰기</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • 엔진오일 교환(오일필터·에어크리너·드레인와셔)처럼 함께 주문하는 부품을 <strong>[정비세트]</strong> 탭의 <strong>[+ 새 세트]</strong>로 묶어 두고, 세트의 <strong>[담기]</strong> 한 번으로 <strong>[대리점]</strong> 제시 목록에 바로 담을 수 있어요.<br/>
            • 세트가 2개 이상이면 <strong>[모두 펼치기 / 모두 접기]</strong>로 한 번에 열고 닫을 수 있어요. 위쪽 검색창에 세트명·품번·부품명을 입력하면 해당 세트만 바로 걸러져요.<br/>
            • <strong>세트 공유</strong>: 펼친 세트 아래의 <strong>[공유]</strong>로 세트를 JSON 파일로 내보내 다른 분께 보낼 수 있고, 받은 파일은 <strong>[불러오기]</strong>로 내 차량에 추가할 수 있어요. 이름이 같은 세트가 있으면 '(2)'가 붙어 따로 저장돼요.
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-green">STEP 4 · 대리점 제시 · 장바구니 · 오프라인 바코드 검수</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">카운터 주문부터 포장지 바코드 대조까지 한 번에</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • <strong>[대리점]</strong> 탭에서 차대번호 패스 제시, 수량·단가 계산, 공유·전체 복사, 전화 중 브리핑, 정비사 전달 요약을 바로 사용할 수 있어요.<br/>
            • <strong>여러 품목 한 번에 지우기</strong>: 장바구니 품목을 <strong>0.5초 길게 누르거나</strong> 목록 위의 <strong>[선택]</strong>을 누른 뒤, 지울 품목을 골라 <strong>[선택 삭제]</strong>를 누르세요.<br/>
            • <strong>바코드 검수</strong>: 부품을 받을 때 <strong>[바코드 스캔 검수]</strong>로 포장지 라벨을 찍으면 인터넷이 없는 지하·창고에서도 주문한 품번·수량과 맞는지 바로 대조돼요. 결과마다 소리와 진동이 달라 화면을 보지 않아도 알 수 있어요(일치: 짧게 1번 · 구형 품번: 짧게 2번 · 목록에 없음: 길게 1번).
          </p>
        </div>

        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-blue">STEP 5 · 정비 기록 & 통합 차계부 달력</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">연료별 맞춤 25종 소모품과 월간·연간 지출 관리</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • <strong>[정비]</strong> 탭은 내 차 연료 타입(가솔린·디젤·하이브리드·전기차)에 맞지 않는 항목을 자동으로 숨겨요. 그룹을 펼쳐 <strong>[오늘 완료]</strong>로 바로 기록하거나, <strong>[주기·수정]</strong>으로 교체 주기와 날짜를 고칠 수 있어요. 쓰지 않는 항목은 <strong>[숨김]</strong>으로 정리하세요.<br/>
            • 항목을 누르면 소모율 링과 정비소·세차장 타임라인이 보이고, 타임라인 기록을 누르면 그날의 차계부 달력으로 이동해요.<br/>
            • 사이드 메뉴의 <strong>[차계부 · 구매/정비 달력]</strong>에서 정비·세차·부품 구매·주유 내역을 <strong>월간 달력</strong>과 <strong>1년 보기</strong>로 확인하고, 기록의 <strong>[상세보기]</strong>에서 날짜·금액·장소·주행거리·메모를 바로 고칠 수 있어요.
          </p>
        </div>

        <div class="mp-part-card">
          <span class="mp-badge-grey">STEP 6 · 다크모드 · 글자 크기 · 알림 · 백업 팁</span>
          <h3 style="font-size:var(--text-body); font-weight:800; margin:8px 0 5px;">내 사용 환경에 맞게 편하게 설정하세요</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • <strong>다크모드 & 글자 크기</strong>: [설정]에서 테마(시스템 자동 / 라이트 / 다크)와 글자 크기(작게 / 보통 / 크게 / 매우 크게)를 바로 바꿀 수 있어요. 테마는 화면이 부드럽게 겹치며 바뀌어요.<br/>
            • <strong>자동 알림</strong>: 주간 주행거리 입력 알림(매주 1회)과, 소모율이 90%에 도달하거나 교체 시기가 지난 항목을 알려 주는 소모품 알림을 지원해요. 밤 10시~아침 8시에는 알림을 보내지 않고, 알림을 누르면 해당 정비 항목 화면이 바로 열려요.<br/>
            • <strong>스와이프 & 뒤로가기</strong>: 5개 탭은 좌우로 밀어 전환할 수 있고, 각 탭 메인 화면에서 뒤로가기를 2초 안에 2번 누르면 앱이 종료돼요.<br/>
            • <strong>안전 백업</strong>: [설정]의 <strong>JSON 백업 파일 내보내기/가져오기</strong>로 기기를 바꿔도 내 차량·정비세트·차계부 기록을 그대로 복원할 수 있어요.
          </p>
        </div>
  `;
}

export function getLegalDocumentHtml() {
  return `
<!-- [Google Play Data Safety 핵심 요약 배너] -->
        <div class="mp-part-card mpc-legal-hero-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; flex-wrap:wrap;">
            <span class="mp-badge-blue">개정·시행일 · 2026.12.06</span>
            <span style="font-size:var(--text-footnote); font-weight:800; color:var(--mp-grey-500); font-variant-numeric:tabular-nums;">v${APP_VERSION_SHORT} · Google Play 출시 기준</span>
          </div>
          <h3 style="font-size:var(--text-body); font-weight:900; color:var(--mp-grey-900); margin-bottom:5px;">데이터 보안 요약 (Google Play Data Safety 기준)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.58;">
            • <strong>외부 서버 수집 0건</strong>: 회원가입·로그인·외부 DB·광고 SDK·제3자 추적기(Analytics)를 사용하지 않으며, 모든 데이터는 <strong>이용자 기기 내부에만 저장</strong>됩니다.<br/>
            • <strong>제3자 공유·판매 없음</strong>: 차량 정보·차대번호(VIN)·정비·지출 기록을 외부 서버로 전송하거나 제3자에게 제공·위탁하지 않습니다.<br/>
            • <strong>비공식 독립 유틸리티</strong>: 현대자동차·기아·제네시스·현대모비스(WPC)와 제휴·승인 관계가 없는 독립 개발 개인 정비 보조 앱입니다.
          </p>
        </div>

        <!-- [1] 개인정보 처리방침 -->
        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-blue">개인정보 처리방침 (Privacy Policy)</span>
          <h3 style="font-size:var(--text-body); font-weight:900; margin:8px 0 6px; color:var(--mp-grey-900);">제1조 (처리 목적 및 기기 내 로컬 저장 항목)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            <strong>파츠노트(PartsNote, 패키지명 <code>com.cosmo.partsnote</code>)</strong>는 별도의 회원가입 절차나 원격 서버 없이 운영됩니다. 이용자가 직접 입력한 아래 데이터는 차량 관리, 소모품 교체 주기 계산, 품번 메모·검수 및 유지비 합산 기능 제공을 위해 <strong>오직 이용자 기기 내부 앱 전용 저장소(WebStorage 및 SharedPreferences)에만 보관</strong>되며 개발자 서버로 수집·전송되지 않습니다.<br/>
            • <strong>로컬 저장 항목</strong>: 차량 기본정보(브랜드·차종·연식·연료타입·차량 별칭), 17자리 차대번호(VIN), 현재 주행거리 및 월간 주행거리 스냅샷, 타이어·오일·배터리 제원, 내 정비 세트(순정/개선 품번·단가·메모), 대리점 제시 목록, 부품 구매·차계부 지출 내역, 정비·세차 방문 이력(날짜·장소·비용·메모), 앱 환경설정 및 로컬 알림 요약 상태.
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제2조 (이용자 직접 실행 시의 정보 처리 — 문의하기 · 백업)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • <strong>이메일 문의 발송 시</strong>: [문의보내기]는 기기에 설치된 기본 이메일 앱(<code>mailto:</code> 인텐트)을 호출하여 이용자가 직접 메일을 전송하는 방식입니다. 이용자가 메일을 발송한 경우에 한하여 발신/회신 이메일 주소, 문의 제목·내용, 자동 기재된 기기·OS·앱 버전 정보 및 이용자가 직접 첨부한 이미지가 <strong>문의 확인 및 회신 목적</strong>으로만 처리됩니다.<br/>
            • <strong>JSON 백업 내보내기·가져오기 시</strong>: 안드로이드 표준 문서 선택기(SAF, Storage Access Framework)를 통해 이용자가 직접 지정한 단일 백업 파일(<code>.json</code>)에 대해서만 기기 내 읽기·쓰기를 수행하며, 기기 내 다른 사진·문서·미디어 저장소에 임의 접근하지 않습니다.
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제3조 (앱 접근 권한 안내 및 동의 철회)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • <strong>카메라 (<code>CAMERA</code> · 선택 권한)</strong>: 부품 포장지 1D 바코드(Code 128/39) 실시간 오프라인 스캔 검수 시에만 사용됩니다. 카메라 영상 프레임은 기기 메모리 내에서 즉시 해독 후 폐기되며 사진·영상으로 저장되거나 외부에 전송되지 않습니다.<br/>
            • <strong>알림 (<code>POST_NOTIFICATIONS</code> · 선택 권한, Android 13 이상)</strong>: 기기 내부 스케줄러(<code>WorkManager</code>)를 통한 주간 주행거리 입력 리마인더(7일 주기) 및 소모품 교체 임박 로컬 알림 표시에만 사용됩니다. 외부 푸시 서버(FCM 등)로 기기 토큰을 전송하지 않습니다.<br/>
            • <strong>인터넷 (<code>INTERNET</code> · 일반 권한)</strong>: 이용자가 [WPC] 탭 등에서 외부 공식 사이트 링크를 외부 브라우저로 직접 열거나 웹폰트를 로드할 때에만 사용됩니다(<code>connect-src 'none'</code> 정책으로 백그라운드 데이터 통신 차단).<br/>
            • <strong>진동 (<code>VIBRATE</code> · 일반 권한)</strong>: 바코드 인식 완료 시 촉각 피드백 제공에 사용됩니다.<br/>
            • <strong>클립보드 읽기 (이용자 실행 시)</strong>: 품번 등록 화면에서 클립보드 인식을 실행할 때에만 복사된 텍스트에서 품번 문자열을 추출하며 백그라운드에서 상시 수집하지 않습니다.<br/>
            ※ 선택 권한을 허용하지 않더라도 해당 기능을 제외한 모든 핵심 기능을 정상 이용할 수 있으며, 기기 <code>설정 &gt; 애플리케이션 &gt; 파츠노트 &gt; 권한</code>에서 언제든 변경·철회할 수 있습니다.
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제4조 (보유·이용 기간 및 데이터 삭제 방법)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • <strong>기기 내 로컬 데이터 삭제</strong>: 원격 서버 계정이 존재하지 않으므로, 이용자는 언제든지 ① 앱 내 개별 항목(차량·정비세트·장바구니·차계부·정비이력) 삭제, ② <code>[설정 &gt; 앱 데이터 전체 초기화]</code> 실행, 또는 ③ 기기 <code>설정 &gt; 애플리케이션 &gt; 저장공간 삭제</code> 및 <strong>앱 삭제(언인스톨)</strong>를 통해 모든 데이터를 즉시 영구 파기할 수 있습니다.<br/>
            • <strong>문의 이메일 보유·파기</strong>: 이메일로 접수된 문의 내역과 연락처는 문의 응대 완료 후 <strong>지체 없이(최대 30일 이내) 영구 파기</strong>합니다(단, 관련 법령에 따라 보존 의무가 있는 경우 해당 기간 동안 분리 보관 후 파기).
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제5조 (제3자 제공 · 처리위탁 · 국외 이전 및 아동의 개인정보 보호)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • 운영자는 이용자의 데이터를 제3자에게 판매·제공하거나 외부에 처리위탁·국외 이전하지 않습니다.<br/>
            • 본 앱은 차량 소유자·운전자를 위한 정비 관리 도구로서 만 14세 미만(및 Google Play 가족 정책상 만 13세 미만 아동)을 대상으로 하지 않으며, 아동의 개인정보를 고의로 수집하지 않습니다.
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제6조 (개인정보의 안전성 확보 조치)</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • Android 앱 전용 샌드박스 격리 저장, ADB 및 Android 12+ 클라우드·기기 간 자동 백업 차단(<code>allowBackup=false</code>, <code>dataExtractionRules</code>), 평문 HTTP 트래픽 전면 차단(<code>usesCleartextTraffic=false</code>), 혼합 콘텐츠 차단(<code>MIXED_CONTENT_NEVER_ALLOW</code>), 인라인 스크립트 실행을 차단하는 엄격한 Content-Security-Policy(CSP) 적용, 외부 이동 URL 도메인 화이트리스트 검증, R8 코드 난독화, 백업 JSON 파일 크기 제한(최대 5MB) 및 스키마 검증을 적용하고 있습니다.
          </p>

          <h3 style="font-size:var(--text-subhead); font-weight:800; margin:12px 0 6px; color:var(--mp-grey-900);">제7조 (개인정보 보호책임자 · 공식 문의처 및 권익침해 구제)</h3>
          <div style="background:var(--mpc-tile-bg); border:1px solid var(--mpc-border); border-radius:12px; padding:11px 13px; margin:6px 0 8px; font-size:var(--text-footnote); color:var(--mp-grey-800); line-height:1.6;">
            • <strong>운영 주체 / 개인정보 보호책임자</strong>: 파츠노트(PartsNote) 개발·운영팀<br/>
            • <strong>공식 고객지원 · 개인정보 문의 이메일</strong>: <code id="legalOfficialEmailCode" style="font-weight:900; color:var(--mp-blue-dark);">cosmointhehome@gmail.com</code><br/>
            • <strong>앱 내 문의 경로</strong>: <code>전체 메뉴(☰) &gt; 문의보내기</code>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:8px;">
              <button type="button" class="btn-mp-light" style="padding:6px 10px; font-size:var(--text-footnote); font-weight:800;" data-action="copyOfficialSupportEmail">문의 이메일 복사</button>
              <button type="button" class="btn-mp-blue" style="padding:6px 11px; font-size:var(--text-footnote); font-weight:800;" data-action="openFullPage" data-screen="inquiry">문의보내기 열기 ›</button>
            </div>
          </div>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-600); line-height:1.58;">
            • <strong>권익침해 구제기관</strong>: 개인정보침해신고센터(국번없이 118, privacy.kisa.or.kr) · 개인정보 분쟁조정위원회(1833-6972, kopico.go.kr) · 대검찰청 사이버수사과(1301) · 경찰청 사이버수사국(182).<br/>
            • <strong>처리방침 변경 고지</strong>: 법령·정책 또는 기능 변경으로 본 방침이 개정되는 경우 시행일 최소 7일 전(이용자 권리의 중대한 변경 시 30일 전) 앱 내 <code>[공지사항]</code>을 통해 고지합니다.
          </p>
        </div>

        <!-- [2] 서비스 이용약관 -->
        <div class="mp-part-card" style="margin-bottom:12px;">
          <span class="mp-badge-green">서비스 이용약관 (Terms of Service)</span>
          <h3 style="font-size:var(--text-body); font-weight:900; margin:7px 0 8px; color:var(--mp-grey-900);">제1조 ~ 제8조 이용 조건 및 책임 제한</h3>
          <p style="font-size:var(--text-footnote); color:var(--mp-grey-700); line-height:1.6;">
            • <strong>제1조 (목적)</strong>: 본 약관은 독립 개발 모바일 유틸리티 '파츠노트'(이하 '앱')가 제공하는 차량 제원·주행거리 기록, 소모품 교체 주기 참고, 순정 품번 메모·바코드 대조 검수 및 차계부 합산 기능의 이용 조건과 권리·의무를 규정합니다.<br/>
            • <strong>제2조 (서비스의 성격)</strong>: 본 앱은 이용자가 직접 확인한 차량·품번·지출 정보를 기기 내에 정리하고 재사용하도록 돕는 <strong>개인용 기록 보조 도구</strong>이며, 부품 판매·중개·정비 견적 계약이나 공식 부품 카탈로그 서비스를 제공하지 않습니다.<br/>
            • <strong>제3조 (외부 웹사이트 연결)</strong>: 앱 내 외부 브라우저 열기 기능은 이용자 편의를 위해 공식 웹사이트(현대모비스 WPC 등) 주소를 스마트폰 기본 브라우저로 호출할 뿐이며, 외부 사이트의 계정 관리·콘텐츠 정확성·이용약관은 전적으로 해당 사이트 운영사의 정책에 따릅니다.<br/>
            • <strong>제4조 (이용자의 의무)</strong>: 이용자는 타인의 차대번호(VIN)나 개인정보를 무단 도용해서는 안 되며, 앱의 바이너리·소스코드를 무단 역공학·위변조·불법 복제하거나 상업적으로 재배포해서는 안 됩니다.<br/>
            • <strong>제5조 (로컬 데이터 보관 및 백업 책임)</strong>: 모든 기록은 이용자 기기 내부에만 저장되므로 기기 분실·파손·초기화·OS 오류·앱 삭제 시 개발자가 데이터를 열람하거나 복구할 수 없습니다. 기기 변경 전 반드시 <code>[설정 &gt; 데이터 백업 파일 내보내기(JSON)]</code>를 이용해 직접 백업해 주시기 바랍니다.<br/>
            • <strong>제6조 (지식재산권 및 오픈소스)</strong>: 앱의 자체 UI 설계·커스텀 벡터 아이콘·소스코드에 대한 권리는 개발자에게 귀속되며, 앱에 포함된 오픈소스 소프트웨어는 <code>[설정 &gt; 오픈소스 라이선스]</code>에 고지된 라이선스 조건을 따릅니다.<br/>
            • <strong>제7조 (면책 및 책임의 제한)</strong>: ① 앱에 기본 제공되는 소모품 교체 주기(25종)와 알림은 일반적인 <strong>참고용 가이드라인</strong>이며, 차종·연식·가혹조건에 따라 상이하므로 반드시 제조사 취급설명서 및 전문 정비사의 진단을 최우선으로 확인해야 합니다. ② 이용자가 직접 입력·저장한 품번의 차량 호환성, 개선품 대체 정확성, 실제 대리점 재고 및 판매 단가에 대한 최종 확인 책임은 구매·장착 전 이용자 본인에게 있습니다. ③ 단말기 절전 정책·알림 권한 미허용·OS 제한 등으로 인한 로컬 알림 지연·미발송이나 무료로 제공되는 본 앱의 이용과 관련하여, 개발자의 고의 또는 중과실이 없는 한 관련 법령이 허용하는 범위 내에서 간접·특별·부수적 손해에 대한 책임을 지지 않습니다.<br/>
            • <strong>제8조 (약관 개정 및 준거법·관할)</strong>: 본 약관은 대한민국 법령을 준거법으로 하며, 서비스 이용과 관련한 분쟁은 민사소송법상 관할 법원을 제1심 관할 법원으로 합니다.
          </p>
        </div>

        <!-- [3] 비공식 앱 및 상표·저작권 고지 (Google Play 사칭 방지 정책 준수) -->
        <div class="mp-part-card mpc-warn-surface" style="margin-bottom:12px;">
          <span class="mp-badge-orange">비공식 독립 앱 및 상표·저작권 고지</span>
          <h3 class="mpc-warn-surface-title">제조사 비제휴 · 상표권 권리 귀속 안내</h3>
          <p class="mpc-warn-surface-body">
            • 본 애플리케이션(<strong>파츠노트 · PartsNote</strong>)은 <strong>현대자동차(주), 기아(주), 제네시스(GENESIS), 현대모비스(주)(WPC)의 공식 애플리케이션이 아니며</strong>, 해당 기업들과 어떠한 제휴·후원·승인·보증·대리 관계도 없는 독립 개발 유틸리티입니다.<br/>
            • 앱 내에서 차량 구분을 위해 언급되는 제조사명·브랜드명·차종명 및 외부 공식 웹사이트의 모든 카탈로그·도면·품번 체계에 관한 상표권과 저작권은 각 해당 권리자에게 귀속됩니다.<br/>
            • 공고일: 2026년 11월 28일 · 최종 개정일: <strong>2026년 12월 6일</strong>
          </p>
        </div>
  `;
}

export function mountStaticScreenIfNeeded(screenKey) {
  if (_mountedStaticScreens.has(screenKey)) {
    if (screenKey === "legal") syncOfficialSupportEmailBindings();
    return;
  }
  if (screenKey === "notice") {
    const box = document.getElementById("noticeArchiveContainer");
    if (box) {
      box.innerHTML = getNoticeArchiveHtml();
      _mountedStaticScreens.add("notice");
    }
  } else if (screenKey === "tips") {
    const box = document.getElementById("fpScreenTips");
    if (box) {
      box.innerHTML = getAppTipsHtml();
      _mountedStaticScreens.add("tips");
    }
  } else if (screenKey === "legal") {
    const box = document.getElementById("fpScreenLegal");
    if (box) {
      box.innerHTML = getLegalDocumentHtml();
      _mountedStaticScreens.add("legal");
      syncOfficialSupportEmailBindings();
    }
  }
}
