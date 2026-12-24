/* 파츠노트 v3.1.0 - 공통 SVG 아이콘 · 차종 카탈로그 · 전역 상태 */
import { store } from "./store.js";
import { escapeHtmlSafe, sanitizeImageSrc } from "./utils_common.js";
import { clearVinFilterNotice, handleVinFieldInput, renderCatalog, syncPostAddCarScrollCue } from "./vin_and_garage.js";

    export function resolvePartIconKey(iconType, nameKo) {
      const n = String(nameKo || "").toLowerCase();
      if (iconType && iconType !== "auto" && iconType !== "bracket" && iconType !== "filter") {
        return iconType;
      }
      if (n.includes("에어컨") || n.includes("캐빈") || n.includes("항균")) return "cabinfilter";
      if (n.includes("오일필터") || n.includes("오일 필터")) return "oilfilter";
      if (n.includes("에어크리너") || n.includes("흡기")) return "aircleaner";
      if (n.includes("연료필터") || n.includes("연료 필터") || n.includes("수분분리")) return "fuelfilter";
      if (n.includes("디스크") || n.includes("로터")) return "brakedisc";
      if (n.includes("캘리퍼") || n.includes("휠실린더") || n.includes("브레이크호스")) return "caliper";
      if (n.includes("브레이크") || n.includes("라이닝")) return "brakepad";
      if (n.includes("와이퍼") || n.includes("블레이드")) return "wiper";
      if (n.includes("코일")) return "ignitioncoil";
      if (n.includes("플러그") || n.includes("점화")) return "sparkplug";
      if (n.includes("워터펌프") || n.includes("냉각수 펌프")) return "waterpump";
      if (n.includes("썸머스타트") || n.includes("수온조절")) return "thermostat";
      if (n.includes("라디에이터") || n.includes("인터쿨러") || n.includes("냉각호스")) return "radiator";
      if (n.includes("텐셔너") || n.includes("아이들")) return "tensioner";
      if (n.includes("벨트") || n.includes("댐퍼풀리")) return "belt";
      if (n.includes("미미") || n.includes("마운트") || n.includes("롤로드")) return "mount";
      if (n.includes("가스켓") || n.includes("잠바") || n.includes("오일씰") || n.includes("리데나")) return "gasket";
      if (n.includes("인젝터") || n.includes("고압펌프")) return "injector";
      if (n.includes("스로틀") || n.includes("egr") || n.includes("퍼지")) return "throttle";
      if (n.includes("알터네이터") || n.includes("제네레다") || n.includes("발전기")) return "alternator";
      if (n.includes("스타터") || n.includes("세루모터")) return "starter";
      if (n.includes("배터리") || n.includes("릴레이") || n.includes("퓨즈")) return "battery";
      if (n.includes("센서") || n.includes("스위치")) return "sensor";
      if (n.includes("로어암") || n.includes("어퍼암") || n.includes("트레일링") || n.includes("어시스트암")) return "arm";
      if (n.includes("쇼바") || n.includes("쇽업소버") || n.includes("쇼크")) return "shock";
      if (n.includes("스프링") && !n.includes("패드") && !n.includes("와셔")) return "spring";
      if (n.includes("활대") || n.includes("스태빌") || n.includes("링크")) return "stabilizer";
      if (n.includes("타이로드") || n.includes("랙엔드") || n.includes("피니언")) return "tierod";
      if (n.includes("등속") || n.includes("조인트") || n.includes("샤프트")) return "cvjoint";
      if (n.includes("베어링") || n.includes("허브")) return "bearing";
      if (n.includes("액추에이터") || n.includes("윈도우") || n.includes("모터")) return "actuator";
      if (n.includes("캐치") || n.includes("핸들") || n.includes("도어")) return "handle";
      if (n.includes("램프") || n.includes("전구") || n.includes("라이트") || n.includes("데루등")) return "lamp";
      if (n.includes("머플러") || n.includes("촉매") || n.includes("배기") || n.includes("자바라")) return "muffler";
      if (n.includes("볼트") || n.includes("너트") || n.includes("와셔") || n.includes("클립")) return "bolt";
      if (n.includes("패드") || n.includes("부싱") || n.includes("러버")) return "pad";
      if (iconType === "filter") return "cabinfilter";
      return iconType || "bracket";
    }

    // 1번 요청사항: 37종 전체 부품별 전용 벡터 아이콘 제작
    export function getMobisCategoryIconSvg(iconType, nameKo) {
      const key = resolvePartIconKey(iconType, nameKo);
      const icons = {
        cabinfilter: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><rect x="22" y="26" width="76" height="48" rx="8" fill="#FFFFFF" stroke="#3182F6" stroke-width="2.5"/><polyline points="28,68 36,32 44,68 52,32 60,68 68,32 76,68 84,32 92,68" fill="none" stroke="#3182F6" stroke-width="2.6" stroke-linejoin="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">에어컨 필터</text></svg>`,
        filter: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><rect x="22" y="26" width="76" height="48" rx="8" fill="#FFFFFF" stroke="#3182F6" stroke-width="2.5"/><polyline points="28,68 36,32 44,68 52,32 60,68 68,32 76,68 84,32 92,68" fill="none" stroke="#3182F6" stroke-width="2.6" stroke-linejoin="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">에어컨 필터</text></svg>`,
        oilfilter: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><rect x="34" y="26" width="52" height="52" rx="10" fill="#3182F6"/><rect x="40" y="21" width="40" height="6" rx="3" fill="#191F28"/><circle cx="60" cy="52" r="11" fill="#E8F3FF"/><path d="M60 45 C56 51, 55 56, 60 58 C65 56, 64 51, 60 45 Z" fill="#F59E0B"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">오일 필터</text></svg>`,
        aircleaner: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#ECFDF5"/><rect x="22" y="26" width="76" height="48" rx="7" fill="#10B981"/><rect x="28" y="32" width="64" height="36" rx="4" fill="#FFFFFF"/><line x1="36" y1="32" x2="36" y2="68" stroke="#059669" stroke-width="2.5"/><line x1="46" y1="32" x2="46" y2="68" stroke="#059669" stroke-width="2.5"/><line x1="56" y1="32" x2="56" y2="68" stroke="#059669" stroke-width="2.5"/><line x1="66" y1="32" x2="66" y2="68" stroke="#059669" stroke-width="2.5"/><line x1="76" y1="32" x2="76" y2="68" stroke="#059669" stroke-width="2.5"/><line x1="84" y1="32" x2="84" y2="68" stroke="#059669" stroke-width="2.5"/><text x="60" y="98" font-size="11" font-weight="800" fill="#047857" text-anchor="middle">에어크리너</text></svg>`,
        fuelfilter: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEF3C7"/><rect x="38" y="28" width="44" height="46" rx="8" fill="#D97706"/><rect x="46" y="20" width="8" height="10" rx="2" fill="#191F28"/><rect x="66" y="20" width="8" height="10" rx="2" fill="#191F28"/><path d="M56 74 L64 74 L62 82 L58 82 Z" fill="#4E5968"/><circle cx="60" cy="51" r="9" fill="#FEF3C7"/><text x="60" y="98" font-size="11" font-weight="800" fill="#B45309" text-anchor="middle">연료 필터</text></svg>`,
        brakepad: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FFF5E5"/><path d="M22 58 C32 30, 88 30, 98 58 L86 72 C74 52, 46 52, 34 72 Z" fill="#F58220"/><line x1="60" y1="36" x2="60" y2="58" stroke="#FFFFFF" stroke-width="3.5"/><text x="60" y="98" font-size="11" font-weight="800" fill="#D96B0C" text-anchor="middle">브레이크 패드</text></svg>`,
        brakedisc: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F1F5F9"/><circle cx="60" cy="52" r="27" fill="#94A3B8" stroke="#475569" stroke-width="2.5"/><circle cx="60" cy="52" r="13" fill="#334155"/><circle cx="60" cy="52" r="5" fill="#F1F5F9"/><circle cx="44" cy="38" r="2" fill="#1E293B"/><circle cx="76" cy="38" r="2" fill="#1E293B"/><circle cx="44" cy="66" r="2" fill="#1E293B"/><circle cx="76" cy="66" r="2" fill="#1E293B"/><text x="60" y="98" font-size="11" font-weight="800" fill="#334155" text-anchor="middle">디스크 로터</text></svg>`,
        wiper: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8FAF0"/><path d="M20 66 Q60 32 100 66" fill="none" stroke="#029356" stroke-width="7" stroke-linecap="round"/><line x1="60" y1="48" x2="48" y2="76" stroke="#191F28" stroke-width="4" stroke-linecap="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#029356" text-anchor="middle">와이퍼 블레이드</text></svg>`,
        sparkplug: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEF3C7"/><rect x="52" y="20" width="16" height="24" rx="4" fill="#FFFFFF" stroke="#D97706" stroke-width="2.5"/><rect x="46" y="44" width="28" height="12" rx="3" fill="#6B7684"/><rect x="51" y="56" width="18" height="15" rx="2" fill="#9CA3AF"/><path d="M58 72 L54 81 L66 78 L61 87" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><text x="60" y="100" font-size="11" font-weight="800" fill="#B45309" text-anchor="middle">점화플러그</text></svg>`,
        ignitioncoil: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#EDE9FE"/><rect x="38" y="22" width="44" height="18" rx="5" fill="#5B21B6"/><rect x="53" y="40" width="14" height="38" rx="4" fill="#7C3AED"/><rect x="55" y="74" width="10" height="8" rx="2" fill="#191F28"/><text x="60" y="98" font-size="11" font-weight="800" fill="#5B21B6" text-anchor="middle">이그니션 코일</text></svg>`,
        waterpump: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E0F2FE"/><circle cx="60" cy="52" r="26" fill="#0284C7"/><circle cx="60" cy="52" r="17" fill="#E0F2FE"/><circle cx="60" cy="52" r="7" fill="#0369A1"/><line x1="60" y1="35" x2="60" y2="69" stroke="#0284C7" stroke-width="3.5"/><line x1="43" y1="52" x2="77" y2="52" stroke="#0284C7" stroke-width="3.5"/><line x1="48" y1="40" x2="72" y2="64" stroke="#0284C7" stroke-width="3"/><line x1="72" y1="40" x2="48" y2="64" stroke="#0284C7" stroke-width="3"/><rect x="78" y="34" width="16" height="11" rx="4" fill="#0369A1"/><text x="60" y="98" font-size="11" font-weight="800" fill="#0369A1" text-anchor="middle">워터펌프</text></svg>`,
        thermostat: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E0F2FE"/><ellipse cx="60" cy="52" rx="32" ry="9" fill="#0369A1"/><path d="M44 52 L52 28 L68 28 L76 52 Z" fill="#0284C7"/><path d="M48 52 L52 74 L68 74 L72 52 Z" fill="#38BDF8"/><line x1="50" y1="60" x2="70" y2="60" stroke="#0369A1" stroke-width="2.5"/><line x1="50" y1="67" x2="70" y2="67" stroke="#0369A1" stroke-width="2.5"/><text x="60" y="98" font-size="11" font-weight="800" fill="#0369A1" text-anchor="middle">썸머스타트</text></svg>`,
        radiator: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E0F2FE"/><rect x="24" y="26" width="72" height="50" rx="6" fill="#0284C7"/><rect x="30" y="32" width="60" height="38" fill="#E0F2FE"/><line x1="40" y1="32" x2="40" y2="70" stroke="#0284C7" stroke-width="2.5"/><line x1="50" y1="32" x2="50" y2="70" stroke="#0284C7" stroke-width="2.5"/><line x1="60" y1="32" x2="60" y2="70" stroke="#0284C7" stroke-width="2.5"/><line x1="70" y1="32" x2="70" y2="70" stroke="#0284C7" stroke-width="2.5"/><line x1="80" y1="32" x2="80" y2="70" stroke="#0284C7" stroke-width="2.5"/><text x="60" y="98" font-size="11" font-weight="800" fill="#0369A1" text-anchor="middle">라디에이터·호스</text></svg>`,
        belt: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F3E8FF"/><circle cx="42" cy="52" r="16" fill="none" stroke="#7E22CE" stroke-width="5"/><circle cx="78" cy="56" r="11" fill="none" stroke="#7E22CE" stroke-width="5"/><path d="M42 36 L78 45 M42 68 L78 67" stroke="#581C87" stroke-width="4" stroke-linecap="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#6B21A8" text-anchor="middle">구동 외벨트</text></svg>`,
        tensioner: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F3E8FF"/><path d="M32 64 L64 36 L84 52 L52 76 Z" fill="#9333EA"/><circle cx="44" cy="64" r="14" fill="#581C87"/><circle cx="44" cy="64" r="6" fill="#F3E8FF"/><circle cx="74" cy="44" r="10" fill="#7E22CE"/><circle cx="74" cy="44" r="4" fill="#FFFFFF"/><text x="60" y="98" font-size="11" font-weight="800" fill="#6B21A8" text-anchor="middle">텐셔너·베어링</text></svg>`,
        mount: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FCE7F3"/><rect x="30" y="58" width="60" height="14" rx="5" fill="#4E5968"/><path d="M38 58 L46 34 L74 34 L82 58 Z" fill="#DB2777"/><circle cx="60" cy="47" r="8" fill="#FFFFFF"/><text x="60" y="98" font-size="11" font-weight="800" fill="#BE185D" text-anchor="middle">엔진·미션 마운트</text></svg>`,
        gasket: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F1F5F9"/><rect x="22" y="34" width="76" height="36" rx="12" fill="none" stroke="#334155" stroke-width="5"/><circle cx="40" cy="52" r="7" fill="none" stroke="#0284C7" stroke-width="3"/><circle cx="60" cy="52" r="7" fill="none" stroke="#0284C7" stroke-width="3"/><circle cx="80" cy="52" r="7" fill="none" stroke="#0284C7" stroke-width="3"/><text x="60" y="98" font-size="11" font-weight="800" fill="#334155" text-anchor="middle">가스켓·오일씰</text></svg>`,
        injector: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEF3C7"/><rect x="50" y="24" width="20" height="22" rx="4" fill="#D97706"/><rect x="54" y="46" width="12" height="20" fill="#475569"/><path d="M54 66 L46 80 M60 66 L60 82 M66 66 L74 80" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#B45309" text-anchor="middle">인젝터·연료계</text></svg>`,
        throttle: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E0E7FF"/><rect x="30" y="28" width="60" height="48" rx="10" fill="#4F46E5"/><circle cx="60" cy="52" r="16" fill="#E0E7FF"/><ellipse cx="60" cy="52" rx="14" ry="5" transform="rotate(-30 60 52)" fill="#F59E0B"/><text x="60" y="98" font-size="11" font-weight="800" fill="#3730A3" text-anchor="middle">스로틀·EGR밸브</text></svg>`,
        alternator: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEF9C3"/><circle cx="56" cy="52" r="24" fill="#CA8A04"/><circle cx="56" cy="52" r="16" fill="#FEF08A"/><path d="M54 42 L48 53 L56 53 L52 63 L64 50 L56 50 Z" fill="#B45309"/><rect x="80" y="40" width="12" height="24" rx="3" fill="#334155"/><text x="60" y="98" font-size="11" font-weight="800" fill="#854D0E" text-anchor="middle">알터네이터</text></svg>`,
        starter: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FFEDD5"/><rect x="26" y="40" width="52" height="28" rx="8" fill="#EA580C"/><rect x="34" y="28" width="32" height="12" rx="4" fill="#9A3412"/><circle cx="86" cy="54" r="9" fill="#334155"/><text x="60" y="98" font-size="11" font-weight="800" fill="#C2410C" text-anchor="middle">스타터 모터</text></svg>`,
        battery: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#ECFDF5"/><rect x="26" y="34" width="68" height="42" rx="7" fill="#059669"/><rect x="36" y="27" width="12" height="7" rx="2" fill="#EF4444"/><rect x="72" y="27" width="12" height="7" rx="2" fill="#1E293B"/><path d="M58 43 L52 55 L60 55 L56 67 L68 53 L60 53 Z" fill="#FEF08A"/><text x="60" y="98" font-size="11" font-weight="800" fill="#047857" text-anchor="middle">배터리·전장</text></svg>`,
        sensor: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#ECFDF5"/><rect x="38" y="32" width="44" height="36" rx="8" fill="#059669"/><rect x="48" y="42" width="24" height="16" rx="3" fill="#A7F3D0"/><line x1="46" y1="68" x2="46" y2="78" stroke="#047857" stroke-width="4"/><line x1="60" y1="68" x2="60" y2="78" stroke="#047857" stroke-width="4"/><line x1="74" y1="68" x2="74" y2="78" stroke="#047857" stroke-width="4"/><text x="60" y="98" font-size="11" font-weight="800" fill="#047857" text-anchor="middle">센서·스위치</text></svg>`,
        arm: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><path d="M22 64 L52 38 L96 44 L98 58 L56 66 L26 74 Z" fill="#3182F6"/><circle cx="25" cy="68" r="8" fill="#191F28"/><circle cx="96" cy="51" r="8" fill="#029356"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">로어암·어퍼암</text></svg>`,
        shock: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><line x1="34" y1="74" x2="88" y2="26" stroke="#8B95A1" stroke-width="6" stroke-linecap="round"/><path d="M28 66 L66 34 L76 46 L38 78 Z" fill="#3182F6"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">쇼크 업소버</text></svg>`,
        spring: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><path d="M40 28 L80 34 L40 44 L80 52 L40 62 L80 70 L44 76" fill="none" stroke="#2563EB" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">코일 스프링</text></svg>`,
        stabilizer: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FFF5E5"/><path d="M22 70 L36 40 L84 40 L98 70" fill="none" stroke="#F58220" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><rect x="45" y="33" width="10" height="14" rx="3" fill="#191F28"/><rect x="65" y="33" width="10" height="14" rx="3" fill="#191F28"/><text x="60" y="98" font-size="11" font-weight="800" fill="#D96B0C" text-anchor="middle">활대링크·부싱</text></svg>`,
        tierod: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E0F2FE"/><line x1="22" y1="56" x2="76" y2="56" stroke="#334155" stroke-width="7" stroke-linecap="round"/><circle cx="84" cy="56" r="13" fill="#0284C7"/><rect x="80" y="34" width="8" height="12" rx="2" fill="#191F28"/><text x="60" y="98" font-size="11" font-weight="800" fill="#0369A1" text-anchor="middle">타이로드·랙엔드</text></svg>`,
        bearing: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><circle cx="60" cy="52" r="24" fill="none" stroke="#3182F6" stroke-width="7"/><circle cx="60" cy="52" r="10" fill="none" stroke="#191F28" stroke-width="5"/><circle cx="60" cy="35" r="3" fill="#1B64DA"/><circle cx="60" cy="69" r="3" fill="#1B64DA"/><circle cx="43" cy="52" r="3" fill="#1B64DA"/><circle cx="77" cy="52" r="3" fill="#1B64DA"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">허브베어링</text></svg>`,
        cvjoint: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F1F5F9"/><line x1="20" y1="54" x2="96" y2="54" stroke="#0284C7" stroke-width="7" stroke-linecap="round"/><polygon points="30,38 50,44 50,64 30,70" fill="#1E293B"/><polygon points="90,38 72,44 72,64 90,70" fill="#1E293B"/><text x="60" y="98" font-size="11" font-weight="800" fill="#334155" text-anchor="middle">등속조인트</text></svg>`,
        caliper: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEE2E2"/><circle cx="64" cy="54" r="22" fill="#CBD5E1"/><path d="M32 36 C46 24, 72 28, 76 46 L56 58 L34 54 Z" fill="#EF4444"/><circle cx="52" cy="44" r="5" fill="#FFFFFF"/><text x="60" y="98" font-size="11" font-weight="800" fill="#B91C1C" text-anchor="middle">브레이크 캘리퍼</text></svg>`,
        bracket: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8FAF0"/><path d="M24 68 L42 34 L78 34 L96 68 L82 74 L70 50 L50 50 L38 74 Z" fill="#029356" stroke="#029356" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="48" r="11" fill="#FFFFFF"/><circle cx="60" cy="48" r="5" fill="#3182F6"/><text x="60" y="98" font-size="11" font-weight="800" fill="#029356" text-anchor="middle">방진 브라켓</text></svg>`,
        pad: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#E8F3FF"/><ellipse cx="60" cy="64" rx="36" ry="18" fill="#90C2FF"/><ellipse cx="60" cy="56" rx="34" ry="17" fill="#3182F6"/><ellipse cx="60" cy="55" rx="16" ry="7" fill="#E8F3FF"/><text x="60" y="98" font-size="11" font-weight="800" fill="#1B64DA" text-anchor="middle">스프링 패드</text></svg>`,
        bolt: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F2F4F6"/><polygon points="34,36 52,36 61,52 52,68 34,68 25,52" fill="#6B7684"/><circle cx="43" cy="52" r="8" fill="#E8F3FF" stroke="#3182F6" stroke-width="3"/><rect x="68" y="30" width="24" height="10" rx="4" fill="#4E5968"/><rect x="74" y="40" width="12" height="34" rx="3" fill="#8B95A1"/><text x="60" y="98" font-size="11" font-weight="800" fill="#333D4B" text-anchor="middle">볼트 · 너트</text></svg>`,
        handle: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F2F4F6"/><rect x="20" y="42" width="80" height="24" rx="12" fill="#333D4B"/><rect x="64" y="48" width="18" height="12" rx="4" fill="#3182F6"/><text x="60" y="98" font-size="11" font-weight="800" fill="#333D4B" text-anchor="middle">도어 외캐치</text></svg>`,
        actuator: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#EDE9FE"/><rect x="30" y="34" width="44" height="38" rx="8" fill="#6D28D9"/><circle cx="52" cy="53" r="10" fill="#DDD6FE"/><rect x="74" y="44" width="18" height="18" rx="4" fill="#191F28"/><text x="60" y="98" font-size="11" font-weight="800" fill="#5B21B6" text-anchor="middle">도어·윈도우모터</text></svg>`,
        lamp: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#FEF9C3"/><path d="M26 52 C26 34, 58 30, 68 38 L68 66 C58 74, 26 70, 26 52 Z" fill="#F59E0B"/><line x1="76" y1="40" x2="96" y2="34" stroke="#D97706" stroke-width="3.5" stroke-linecap="round"/><line x1="76" y1="52" x2="98" y2="52" stroke="#D97706" stroke-width="3.5" stroke-linecap="round"/><line x1="76" y1="64" x2="96" y2="70" stroke="#D97706" stroke-width="3.5" stroke-linecap="round"/><text x="60" y="98" font-size="11" font-weight="800" fill="#B45309" text-anchor="middle">헤드·리어 램프</text></svg>`,
        muffler: `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><rect width="120" height="120" fill="#F1F5F9"/><rect x="30" y="38" width="52" height="28" rx="12" fill="#64748B"/><line x1="16" y1="52" x2="30" y2="52" stroke="#334155" stroke-width="6" stroke-linecap="round"/><path d="M82 48 L98 48 L102 56 L82 56 Z" fill="#334155"/><text x="60" y="98" font-size="11" font-weight="800" fill="#334155" text-anchor="middle">머플러·배기계</text></svg>`
      };
      return icons[key] || icons.bracket;
    }

    // 14번: 개선 도면 내부의 배지 박스 폭을 넉넉히 넓혀 텍스트가 절대 잘리지 않도록 수정
    export function getPartBlueprintSvg(iconType, wpcCode, hasImproved, nameKo) {
      const key = resolvePartIconKey(iconType, nameKo);
      // v2.3.8: SVG <text> 내부 보간값 HTML 이스케이프 (Stored XSS 차단)
      const safeWpcCode = escapeHtmlSafe(String(wpcCode || "").slice(0, 24));
      const safeNameKo = escapeHtmlSafe(String(nameKo || "").slice(0, 40));
      const impBadge = hasImproved
        ? `<rect x="96" y="7" width="76" height="20" rx="6" fill="#3182F6"/><text x="134" y="20" font-size="9" font-weight="bold" fill="#FFFFFF" text-anchor="middle">개선 설계 적용</text>`
        : "";
      const diagrams = {
        arm: `<svg viewBox="0 0 180 110" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="110" fill="#F9FAFB"/><path d="M24 68 L68 40 L138 46 L142 64 L72 72 L26 80 Z" fill="#E5E8EB" stroke="#191F28" stroke-width="2.2" stroke-linejoin="round"/><circle cx="28" cy="73" r="9" fill="#8B95A1" stroke="#191F28" stroke-width="2"/><circle cx="138" cy="55" r="9" fill="#029356" stroke="#191F28" stroke-width="2"/><ellipse cx="82" cy="56" rx="16" ry="9" fill="#D1D6DB" stroke="#333D4B" stroke-width="1.5"/><rect x="92" y="14" width="78" height="20" rx="6" fill="#3182F6"/><text x="131" y="27" font-size="9" font-weight="bold" fill="#FFFFFF" text-anchor="middle">매스댐퍼 추 보강</text><text x="10" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#191F28">WPC ${safeWpcCode || 'ARM'}</text></svg>`,
        shock: `<svg viewBox="0 0 180 110" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="110" fill="#F9FAFB"/><line x1="38" y1="84" x2="132" y2="26" stroke="#8B95A1" stroke-width="5" stroke-linecap="round"/><path d="M32 74 L92 36 L104 52 L44 90 Z" fill="#333D4B" stroke="#191F28" stroke-width="2"/><circle cx="72" cy="60" r="14" fill="#3182F6" fill-opacity="0.25" stroke="#3182F6" stroke-width="2" stroke-dasharray="3,2"/>${impBadge}<text x="90" y="101" font-size="9" font-weight="bold" fill="#1B64DA" text-anchor="middle">감쇠력 밸브 및 부싱 내구성 개선</text><text x="10" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#191F28">WPC ${safeWpcCode || 'SHOCK'}</text></svg>`,
        waterpump: `<svg viewBox="0 0 180 110" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="110" fill="#F9FAFB"/><circle cx="86" cy="56" r="26" fill="#E0F2FE" stroke="#0284C7" stroke-width="2.5"/><circle cx="86" cy="56" r="10" fill="#0284C7"/>${impBadge}<text x="90" y="101" font-size="9" font-weight="bold" fill="#0369A1" text-anchor="middle">임펠러 유량 및 리데나 씰 방수 개선</text><text x="10" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#191F28">WPC ${safeWpcCode || 'PUMP'}</text></svg>`,
        bracket: `<svg viewBox="0 0 180 110" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="110" fill="#F9FAFB"/><path d="M34 72 L58 36 L122 36 L146 72 L130 80 L110 54 L70 54 L50 80 Z" fill="#D1D6DB" stroke="#191F28" stroke-width="2.2" stroke-linejoin="round"/><circle cx="90" cy="50" r="15" fill="#3182F6"/><circle cx="90" cy="50" r="6" fill="#FFFFFF"/>${impBadge}<text x="90" y="100" font-size="9" font-weight="bold" fill="#1B64DA" text-anchor="middle">방진 고무부싱 강성 보강 설계</text><text x="10" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#191F28">WPC ${safeWpcCode || 'BRACKET'}</text></svg>`
      };
      if (diagrams[key]) return diagrams[key];
      return `<svg viewBox="0 0 180 110" xmlns="http://www.w3.org/2000/svg"><rect width="180" height="110" fill="#F9FAFB"/><rect x="42" y="34" width="96" height="44" rx="10" fill="#E8F3FF" stroke="#3182F6" stroke-width="2"/>${impBadge}<text x="90" y="60" font-size="10" font-weight="bold" fill="#1B64DA" text-anchor="middle">${safeNameKo || '순정 개선 부품 구조'}</text><text x="90" y="98" font-size="8.5" font-weight="bold" fill="#4E5968" text-anchor="middle">내구성 및 소재 개선 품번 적용</text><text x="10" y="20" font-family="monospace" font-size="10" font-weight="bold" fill="#191F28">PART ${safeWpcCode || 'NOTE'}</text></svg>`;
    }

    export function renderPartThumbnail(part, showCaption = false) {
      // v2.3.8: src 허용 스킴 검증 + alt 속성 이스케이프 (속성 탈출형 XSS 차단)
      const imgSrc = sanitizeImageSrc(part.customImageUrl || part.photoUrl);
      const fallbackSvg = getMobisCategoryIconSvg(part.iconType, part.nameKo);
      if (imgSrc) {
        return `
          <img
            src="${escapeHtmlSafe(imgSrc)}"
            alt="${escapeHtmlSafe(part.nameKo)}"
            class="real-part-img"
            loading="lazy"
            data-img-fallback="flex"
          />
          <div class="fallback-icon-wrap" style="display:none;">${fallbackSvg}</div>
        `;
      }
      return `<div class="fallback-icon-wrap">${fallbackSvg}</div>`;
    }



    export const VEHICLE_LINEUPS_2005_2026 = [
      { key: "LF_SONATA", label: "현대 LF 쏘나타 (2014~2019)", code: "C1", engCode: "2E", isDiesel: false, body: "sedan", photo: "", keywords: ["LF", "쏘나타 뉴라이즈", "KMHE3"] },
      { key: "YF_SONATA", label: "현대 YF 쏘나타 (2009~2014)", code: "3S", engCode: "2G", isDiesel: false, body: "sedan", photo: "", keywords: ["YF", "KMHEC"] },
      { key: "NF_SONATA", label: "현대 NF 쏘나타·트랜스폼 (2005~2008)", code: "3K", engCode: "25", isDiesel: false, body: "sedan", photo: "", keywords: ["NF", "트랜스폼", "2005 쏘나타", "2006 쏘나타", "2007 쏘나타", "2008 쏘나타"] },
      { key: "DN8_SONATA", label: "현대 쏘나타 DN8·디엣지 (2019~2026)", code: "L1", engCode: "2M", isDiesel: false, body: "sedan", photo: "", keywords: ["DN8", "디엣지"] },
      { key: "AVANTE_HD", label: "현대 아반떼 HD (2006~2010)", code: "2H", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["아반떼 HD", "아반떼HD", "2006 아반떼", "2007 아반떼", "2008 아반떼", "2009 아반떼", "KMHD2"] },
      { key: "AVANTE_MD", label: "현대 아반떼 MD·더뉴 (2010~2015)", code: "3X", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["아반떼 MD", "아반떼MD", "더뉴아반떼", "KMHD3"] },
      { key: "AVANTE", label: "현대 아반떼 AD (2015~2019)", code: "F2", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["아반떼 AD", "아반떼AD", "KMHD8"] },
      { key: "AVANTE_CN7", label: "현대 올뉴 아반떼 CN7 (2020~2026)", code: "AA", engCode: "2M", isDiesel: false, body: "sedan", photo: "", keywords: ["CN7", "아반떼 CN7", "올뉴아반떼"] },
      { key: "GRANDEUR_TG", label: "현대 그랜저 TG·뉴럭셔리 (2005~2010)", code: "3L", engCode: "3C", isDiesel: false, body: "sedan", photo: "", keywords: ["그랜저 TG", "그랜저TG", "뉴럭셔리", "KMHF2"] },
      { key: "GRANDEUR_HG", label: "현대 그랜저 HG·아슬란 (2011~2017)", code: "3V", engCode: "2G", isDiesel: false, body: "sedan", photo: "", keywords: ["그랜저 HG", "그랜저HG", "아슬란", "KMHF3"] },
      { key: "GRANDEUR", label: "현대 그랜저 IG·더뉴 (2017~2022)", code: "G8", engCode: "2G", isDiesel: false, body: "sedan", photo: "", keywords: ["그랜저 IG", "그랜저IG", "더뉴그랜저", "KMHF4"] },
      { key: "GRANDEUR_GN7", label: "현대 디올뉴 그랜저 GN7 (2023~2026)", code: "GN", engCode: "2T", isDiesel: false, body: "sedan", photo: "", keywords: ["GN7", "그랜저 GN7", "디올뉴그랜저"] },
      { key: "SANTAFE_CM", label: "현대 싼타페 CM·더스타일 (2005~2011)", code: "2B", engCode: "27", isDiesel: true, body: "suv", photo: "", keywords: ["싼타페 CM", "싼타페CM", "더스타일", "KMHS2"] },
      { key: "SANTAFE_DM", label: "현대 싼타페 DM·더프라임 (2012~2017)", code: "2W", engCode: "2F", isDiesel: true, body: "suv", photo: "", keywords: ["싼타페 DM", "싼타페DM", "더프라임"] },
      { key: "HYUNDAI_SUV", label: "현대 싼타페 TM·MX5 (2018~2026)", code: "S1", engCode: "2F", isDiesel: false, body: "suv", photo: "", keywords: ["싼타페", "싼타페 TM", "MX5", "KMHS8"] },
      { key: "TUCSON_JM_IX", label: "현대 투싼 JM·투싼ix (2005~2014)", code: "2S", engCode: "2F", isDiesel: true, body: "suv", photo: "", keywords: ["투싼 JM", "투싼ix", "투싼IX", "2005 투싼", "2006 투싼"] },
      { key: "TUCSON_TL_NX4", label: "현대 올뉴 투싼 TL·NX4 (2015~2026)", code: "D3", engCode: "2F", isDiesel: false, body: "suv", photo: "", keywords: ["투싼", "투싼 TL", "투싼 NX4", "NX4", "KMHJ"] },
      { key: "PALISADE_VERACRUZ", label: "현대 베라크루즈·맥스크루즈·팰리세이드 (2006~2026)", code: "S8", engCode: "3A", isDiesel: false, body: "suv", photo: "", keywords: ["베라크루즈", "팰리세이드", "맥스크루즈", "KMHR"] },
      { key: "STAREX_STARIA", label: "현대 그랜드스타렉스·스타리아 (2007~2026)", code: "4H", engCode: "4A", isDiesel: true, body: "mpv", photo: "", keywords: ["스타렉스", "그랜드스타렉스", "스타리아", "KMJ"] },
      { key: "PORTER2", label: "현대 포터2·봉고3 상용 (2005~2026)", code: "4F", engCode: "4A", isDiesel: false, body: "truck", photo: "", keywords: ["포터", "포터2", "봉고", "봉고3", "KMF", "KNC"] },
      { key: "EQUUS", label: "현대 에쿠스 VI (2009~2015)", code: "VI", engCode: "3C", isDiesel: false, body: "sedan", photo: "", keywords: ["에쿠스", "EQUUS"] },
      { key: "MORNING_RAY", label: "기아 모닝 SA/TA/JA (2005~2026)", code: "1Y", engCode: "04", isDiesel: false, body: "keicar", photo: "", keywords: ["모닝", "올뉴모닝", "뉴모닝", "KNAB", "KNAK"] },
      { key: "FORTE_SPORTAGE", label: "기아 포르테·프라이드·쎄라토 (2005~2017)", code: "1M", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["포르테", "프라이드", "쎄라토", "KNAF"] },
      { key: "K3_BD", label: "기아 K3 YD·BD (2012~2024)", code: "A7", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["K3", "올뉴K3", "더뉴K3"] },
      { key: "KIA_SEDAN", label: "기아 로체·K5·스팅어 (2005~2026)", code: "2T", engCode: "2G", isDiesel: false, body: "sedan", photo: "", keywords: ["로체", "K5", "TF", "JF", "DL3", "스팅어", "KNAE"] },
      { key: "K7_K8", label: "기아 오피러스·K7·K8·K9 (2005~2026)", code: "3R", engCode: "2G", isDiesel: false, body: "sedan", photo: "", keywords: ["오피러스", "K7", "올뉴K7", "K8", "K9"] },
      { key: "SPORTAGE_ALL", label: "기아 스포티지 KM·R·QL·NQ5 (2005~2026)", code: "3W", engCode: "2F", isDiesel: false, body: "suv", photo: "", keywords: ["스포티지", "뉴스포티지", "스포티지R", "스포티지QL", "NQ5", "KNAP"] },
      { key: "KIA_SUV", label: "기아 쏘렌토 BL·R·UM·MQ4 (2005~2026)", code: "2P", engCode: "2F", isDiesel: false, body: "suv", photo: "", keywords: ["쏘렌토", "쏘렌토R", "올뉴쏘렌토", "MQ4", "KND"] },
      { key: "YP_CARNIVAL", label: "기아 카니발 VQ·YP·KA4 (2005~2026)", code: "A9", engCode: "2F", isDiesel: false, body: "mpv", photo: "", keywords: ["카니발", "그랜드카니발", "카니발R", "올뉴카니발", "더뉴카니발", "KA4", "KNAMC"] },
      { key: "CARENS", label: "기아 카렌스 UN·RP (2006~2018)", code: "RP", engCode: "2E", isDiesel: false, body: "mpv", photo: "", keywords: ["카렌스"] },
      { key: "SOUL", label: "기아 쏘울 AM·PS·SK3 (2008~2021)", code: "SK", engCode: "2B", isDiesel: false, body: "suv", photo: "", keywords: ["쏘울", "소울"] },
      { key: "TASMAN", label: "기아 타스만 (2025~2026)", code: "TK", engCode: "2T", isDiesel: false, body: "truck", photo: "", keywords: ["타스만", "TASMAN"] },
      { key: "PV5", label: "기아 PV5 (2025~2026)", code: "PV", engCode: "EV", isDiesel: false, body: "mpv", photo: "", keywords: ["PV5"] },
      { key: "KONA", label: "현대 코나 OS·SX2 (2017~2026)", code: "OS", engCode: "2B", isDiesel: false, body: "suv", photo: "", keywords: ["코나", "KONA"] },
      { key: "VENUE", label: "현대 베뉴 QX (2019~2026)", code: "QX", engCode: "2B", isDiesel: false, body: "suv", photo: "", keywords: ["베뉴", "VENUE"] },
      { key: "CASPER_EV", label: "현대 캐스퍼 일렉트릭 (2024~2026)", code: "AX", engCode: "EV", isDiesel: false, body: "keicar", photo: "", keywords: ["캐스퍼 일렉트릭", "캐스퍼 EV", "CASPER EV"] },
      { key: "CASPER", label: "현대 캐스퍼 (2021~2026)", code: "AX", engCode: "04", isDiesel: false, body: "keicar", photo: "", keywords: ["캐스퍼", "CASPER"] },
      { key: "IONIQ5", label: "현대 아이오닉 5·아이오닉 (2016~2026)", code: "NE", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["아이오닉 5", "아이오닉5", "아이오닉"] },
      { key: "IONIQ6", label: "현대 아이오닉 6 (2022~2026)", code: "CE", engCode: "EV", isDiesel: false, body: "sedan", photo: "", keywords: ["아이오닉 6", "아이오닉6"] },
      { key: "IONIQ9", label: "현대 아이오닉 9 (2025~2026)", code: "ME", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["아이오닉 9", "아이오닉9"] },
      { key: "ST1", label: "현대 ST1 (2024~2026)", code: "ST", engCode: "EV", isDiesel: false, body: "truck", photo: "", keywords: ["ST1"] },
      { key: "I30", label: "현대 i30·i40 (2007~2020)", code: "PD", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["i30", "i40"] },
      { key: "VELOSTER", label: "현대 벨로스터 (2011~2022)", code: "JS", engCode: "2B", isDiesel: false, body: "sedan", photo: "", keywords: ["벨로스터"] },
      { key: "NEXO", label: "현대 넥쏘 (2018~2026)", code: "FE", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["넥쏘"] },
      { key: "RAY", label: "기아 레이·레이 EV (2011~2026)", code: "TA", engCode: "04", isDiesel: false, body: "keicar", photo: "", keywords: ["레이 EV", "레이EV", "레이"] },
      { key: "SELTOS", label: "기아 셀토스 (2019~2026)", code: "SP", engCode: "2B", isDiesel: false, body: "suv", photo: "", keywords: ["셀토스"] },
      { key: "NIRO", label: "기아 니로 DE·SG2 (2016~2026)", code: "DE", engCode: "HEV", isDiesel: false, body: "suv", photo: "", keywords: ["니로"] },
      { key: "MOHAVE", label: "기아 모하비 HM (2008~2024)", code: "HM", engCode: "3A", isDiesel: true, body: "suv", photo: "", keywords: ["모하비"] },
      { key: "EV3", label: "기아 EV3 (2024~2026)", code: "SV", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["EV3"] },
      { key: "EV4", label: "기아 EV4 (2025~2026)", code: "CT", engCode: "EV", isDiesel: false, body: "sedan", photo: "", keywords: ["EV4"] },
      { key: "EV5", label: "기아 EV5 (2025~2026)", code: "OV", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["EV5"] },
      { key: "EV6", label: "기아 EV6 (2021~2026)", code: "CV", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["EV6"] },
      { key: "EV9", label: "기아 EV9 (2023~2026)", code: "MV", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["EV9"] },
      { key: "GENESIS_G70", label: "제네시스 G70 (2017~2026)", code: "IK", engCode: "2T", isDiesel: false, body: "sedan", photo: "", keywords: ["G70"] },
      { key: "GENESIS_G90", label: "제네시스 G90·EQ900 (2015~2026)", code: "HI", engCode: "3C", isDiesel: false, body: "sedan", photo: "", keywords: ["G90", "EQ900"] },
      { key: "GENESIS_GV60", label: "제네시스 GV60 (2021~2026)", code: "JW", engCode: "EV", isDiesel: false, body: "suv", photo: "", keywords: ["GV60"] },
      { key: "GENESIS_GV70", label: "제네시스 GV70 (2020~2026)", code: "JK", engCode: "2T", isDiesel: false, body: "suv", photo: "", keywords: ["GV70"] },
      { key: "GENESIS_GV80", label: "제네시스 GV80 (2020~2026)", code: "JX", engCode: "2T", isDiesel: false, body: "suv", photo: "", keywords: ["GV80"] },
      { key: "GENESIS_G80", label: "제네시스 BH·DH·G80 (2008~2026)", code: "B1", engCode: "3C", isDiesel: false, body: "sedan", photo: "", keywords: ["제네시스", "G80", "BH", "DH", "KMT", "KMU"] }
    ];


    export const APP_VERSION_SHORT = "3.1.25";
    export const APP_VERSION_FULL = "3.1.25 (Build 3125)";
    export const APP_VERSION_STRING = "3.1.25";

    export function getLocalTodayIso(dateObj) {
      const d = dateObj instanceof Date ? dateObj : new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }

    export function getLocalYmIso(dateObj) {
      const d = dateObj instanceof Date ? dateObj : new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    }




    export function formatPrice(num) {
      const n = Number(num);
      return (Number.isFinite(n) ? n : 0).toLocaleString("ko-KR") + "원";
    }

    export function normalizePn(str) {
      return String(str || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    }

    let _toastHideTimer = null;
    export function showToast(msg) {
      const el = document.getElementById("toastMsg");
      if (!el) return;
      el.textContent = msg;
      el.classList.remove("toast-visible");
      el.style.animation = "none";
      el.style.display = "block";
      void el.offsetWidth;
      el.style.animation = "";
      el.classList.add("toast-visible");
      clearTimeout(_toastHideTimer);
      _toastHideTimer = setTimeout(() => {
        el.classList.remove("toast-visible");
        el.style.display = "none";
      }, 2300);
    }

    let _beepAudioCtx = null;

    // 바코드 검수 결과별 소리·진동: 결과마다 횟수와 길이를 달리해 화면을 보지 않아도 구분됩니다.
    //  - ok   (품번 일치)      : 높은 음 1번 + 짧은 진동 1번
    //  - warn (구형 품번 수령) : 중간 음 2번 + 짧은 진동 2번
    //  - err  (목록에 없음)    : 낮은 음 1번(길게) + 긴 진동 1번
    const SCAN_FEEDBACK = {
      ok:   { tones: [{ hz: 1046.5, at: 0, dur: 0.12 }], vibrate: 40 },
      warn: { tones: [{ hz: 784, at: 0, dur: 0.09 }, { hz: 784, at: 0.15, dur: 0.09 }], vibrate: [40, 80, 40] },
      err:  { tones: [{ hz: 330, at: 0, dur: 0.26 }], vibrate: 220 }
    };

    function vibrateSafe(pattern) {
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(pattern);
      } catch (e) {}
    }

    export function playScanFeedback(kind = "ok") {
      if (!store.appSettings.scanSound) return;
      const fx = SCAN_FEEDBACK[kind] || SCAN_FEEDBACK.ok;
      vibrateSafe(fx.vibrate);
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!_beepAudioCtx || _beepAudioCtx.state === "closed") {
          _beepAudioCtx = new AudioCtx();
        }
        if (_beepAudioCtx.state === "suspended" && typeof _beepAudioCtx.resume === "function") {
          _beepAudioCtx.resume().catch(() => {});
        }
        const t0 = _beepAudioCtx.currentTime;
        fx.tones.forEach(tone => {
          const osc = _beepAudioCtx.createOscillator();
          const gain = _beepAudioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(tone.hz, t0 + tone.at);
          gain.gain.setValueAtTime(0.12, t0 + tone.at);
          osc.connect(gain);
          gain.connect(_beepAudioCtx.destination);
          osc.start(t0 + tone.at);
          osc.stop(t0 + tone.at + tone.dur);
        });
      } catch (e) {}
    }

    // =========================================================================
    // 홈 상단 우측 표시 스타일(브랜드 엠블럼+실차 사진 / 한국 번호판 미니 카드)
    // =========================================================================
    export function detectCarBrandMeta(carObj) {
      const key = String((carObj && carObj.presetKey) || "").toLowerCase();
      const name = String((carObj && carObj.name) || "").toUpperCase();
      const vin = String((carObj && carObj.vin) || "").toUpperCase();

      if (key.startsWith("genesis_") || key.startsWith("gen_") || name.includes("제네시스") || name.includes("GENESIS") || /\bGV[6789]0\b|\bG[789]0\b/.test(name) || vin.startsWith("KMT") || vin.startsWith("KMU")) {
        return { key: "genesis", code: "GENESIS", label: "제네시스" };
      }
      if (
        key.startsWith("kia_") ||
        name.includes("기아") ||
        name.includes("KIA") ||
        /\bK[35789]\b|\bEV[34569]\b|\bPV5\b/.test(name) ||
        ["모닝", "레이", "셀토스", "니로", "스포티지", "쏘렌토", "카니발", "모하비", "카렌스", "포르테", "프라이드", "스팅어", "타스만", "쏘울", "로체", "오피러스", "봉고"].some(m => name.includes(m)) ||
        vin.startsWith("KNA") || vin.startsWith("KNC") || vin.startsWith("KND")
      ) {
        return { key: "kia", code: "KIA", label: "기아" };
      }
      return { key: "hyundai", code: "HYUNDAI", label: "현대" };
    }

    export function extractCarYearShort(carObj) {
      const src = `${(carObj && carObj.specs) || ""} ${(carObj && carObj.name) || ""}`;
      const match = src.match(/\b((?:19|20)\d{2})\b/);
      return match ? match[1] : "";
    }

    export function getFuelBadgeMeta(fuelType) {
      const f = String(fuelType || "").trim();
      if (f.includes("디젤")) return { label: "디젤", cls: "fuel-diesel" };
      if (f.includes("하이브리드") || f.toUpperCase() === "HEV") return { label: "HEV", cls: "fuel-hev" };
      if (f.includes("전기") || f.toUpperCase() === "EV") return { label: "EV", cls: "fuel-ev" };
      return { label: "가솔린", cls: "fuel-gas" };
    }

    export function renderBrandEmblemSvg(brandKey) {
      if (brandKey === "genesis") {
        return `<svg viewBox="0 0 92 28" width="84" height="26" fill="none" aria-hidden="true"><path d="M18 6.5h20l3 2.3M74 6.5H54l-3 2.3" stroke="#9A7648" stroke-width="1.6" stroke-linecap="round"/><polygon points="46,4.5 50.5,7.8 46,11.1 41.5,7.8" fill="#9A7648"/><text x="46" y="23.5" text-anchor="middle" fill="currentColor" font-family="var(--font-sans)" font-size="10.5" font-weight="800" letter-spacing="2.4">GENESIS</text></svg>`;
      }
      if (brandKey === "kia") {
        return `<svg viewBox="0 0 68 28" width="62" height="26" fill="none" aria-hidden="true"><text x="34" y="18.5" text-anchor="middle" fill="currentColor" font-family="var(--font-sans)" font-size="15.5" font-weight="900" letter-spacing="3.5">KIA</text><rect x="20" y="22.5" width="28" height="2.2" rx="1.1" fill="var(--accent-primary)"/></svg>`;
      }
      return `<svg viewBox="0 0 92 28" width="84" height="26" fill="none" aria-hidden="true"><text x="46" y="17.5" text-anchor="middle" fill="currentColor" font-family="var(--font-sans)" font-size="11.5" font-weight="800" letter-spacing="2">HYUNDAI</text><rect x="33" y="22" width="26" height="2.4" rx="1.2" fill="var(--accent-primary)"/></svg>`;
    }

    export function renderHomeHeroVisualSlot(carObj) {
      const slot = document.getElementById("homeHeroVisualSlot");
      if (!slot) return;
      if (!carObj) {
        slot.innerHTML = "";
        slot.style.display = "none";
        return;
      }
      slot.style.display = "";

      const mode = (store.appSettings && store.appSettings.homeHeroStyle === "plate") ? "plate" : "photo";
      const brandMeta = detectCarBrandMeta(carObj);
      const fuelMeta = getFuelBadgeMeta(carObj.fuelType);
      const yearShort = extractCarYearShort(carObj);
      const brandSvg = renderBrandEmblemSvg(brandMeta.key);

      if (mode === "plate") {
        const plateRaw = String(carObj.plateNumber || "").trim();
        const isEv = String(carObj.fuelType || "").includes("전기");
        const fallbackTag = [yearShort, fuelMeta.label].filter(Boolean).join(" · ") || "번호 미입력";
        const plateText = escapeHtmlSafe(plateRaw || fallbackTag);
        slot.innerHTML = `
          <button type="button" class="hero-plate-card" data-action="openSettingsForPlate" aria-label="차량 번호 설정 열기">
            <div class="hero-kr-plate ${isEv ? "is-ev" : "is-normal"}${plateRaw ? "" : " is-placeholder"}">
              <span class="hero-plate-bolt left" aria-hidden="true"></span>
              <span class="hero-plate-num">${plateText}</span>
              <span class="hero-plate-bolt right" aria-hidden="true"></span>
            </div>
          </button>
        `;
        return;
      }

      const safePhoto = sanitizeImageSrc(carObj.customPhotoDataUrl || "");
      if (safePhoto) {
        slot.innerHTML = `
          <button type="button" class="hero-photo-card" data-action="openSettingsForHeroStyle" aria-label="홈 차량 표시 설정 열기">
            <img src="${escapeHtmlSafe(safePhoto)}" alt="${escapeHtmlSafe(carObj.name || "내 차량")} 사진" />
            <span class="hero-cam-chip" aria-hidden="true">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </span>
          </button>
        `;
      } else {
        slot.innerHTML = `
          <button type="button" class="hero-emblem-card is-${brandMeta.key}" data-action="openSettingsForHeroStyle" aria-label="${brandMeta.label} 로고 · 홈 차량 표시 설정 열기">${brandSvg}</button>
        `;
      }
    }

    export function onVinInputChange(val, opts) {
      const inp = (typeof document !== "undefined") ? document.getElementById("vinInput") : null;
      const hint = (typeof document !== "undefined") ? document.getElementById("homeVinInlineMsg") : null;
      const isComposing = Boolean(opts && opts.isComposing);
      if (inp && val !== undefined && !isComposing && inp.value !== String(val)) {
        inp.value = String(val);
      }
      return handleVinFieldInput(inp, hint, {
        isHome: true,
        isComposing,
        skipMutate: Boolean(opts && opts.skipMutate),
        fallbackVal: val
      });
    }

    export function clearVinInput() {
      const inp = document.getElementById("vinInput");
      if (!inp) return;
      if (inp.dataset) inp.dataset.composing = "0";
      inp.value = "";
      store.pendingHomeVin = "";
      clearVinFilterNotice("home");
      onVinInputChange("", { isComposing: false });
      if (!Array.isArray(store.myCars) || store.myCars.length === 0) {
        store.currentPresetKey = "ALL";
        const vehName = document.getElementById("vehName");
        const vehSpecs = document.getElementById("vehSpecs");
        const counterCar = document.getElementById("counterCarText");
        const counterVin = document.getElementById("counterVinText");
        if (vehName) vehName.textContent = "내 차량을 등록해 주세요";
        if (vehSpecs) vehSpecs.textContent = "브랜드·차종·연식을 선택하면 정비 주기와 순정 부품 관리가 시작돼요";
        if (counterCar) counterCar.textContent = "등록된 차량 없음";
        if (counterVin) counterVin.textContent = "차대번호 미입력";
      }
      if (typeof inp.focus === "function") inp.focus();
    }

    export function onPartKeywordInput(el) {
      const btn = document.getElementById("partKeywordClearBtn");
      if (btn) btn.style.display = el.value && el.value.length > 0 ? "inline-flex" : "none";
      renderCatalog();
    }

    export function clearPartKeywordInput(opts) {
      const inp = document.getElementById("partKeyword");
      const btn = document.getElementById("partKeywordClearBtn");
      if (inp) inp.value = "";
      if (btn) btn.style.display = "none";
      if (opts && opts.skipRender) return;
      renderCatalog();
    }

    let _nativeImeManaged = false;
    let _currentImeOpen = false;
    let _currentImeInsetPx = 0;
    let _kbScrollTimer = null;
    let _kbScrollTimer2 = null;
    let _kbScrollTimer3 = null;
    let _lastFocusedInput = null;
    let _baselineViewportHeight = (typeof window !== "undefined" ? (window.innerHeight || 0) : 0);

    export function isKeyboardTextInput(el) {
      if (!el) return false;
      if (el.readOnly) return false;
      if (el.dataset && el.dataset.noFocus === "1") return false;
      if (el.tagName === "TEXTAREA") return true;
      if (el.tagName === "INPUT") {
        const tp = String(el.type || "").toLowerCase();
        return !["checkbox", "radio", "file", "hidden", "button", "submit"].includes(tp);
      }
      return false;
    }

    export function applyKeyboardInsetState(isOpen, imeInsetPx = 0) {
      const open = Boolean(isOpen);
      const safePx = open ? Math.max(0, Math.round(Number(imeInsetPx) || 0)) : 0;
      _currentImeOpen = open;
      _currentImeInsetPx = safePx;

      if (typeof document !== "undefined" && document.documentElement) {
        const root = document.documentElement;
        if (root.classList && typeof root.classList.toggle === "function") {
          root.classList.toggle("ime-open", open);
        }
        if (root.style && typeof root.style.setProperty === "function") {
          root.style.setProperty("--ime-inset", safePx + "px");
        }
      }

      if (!open) {
        if (_kbScrollTimer) {
          clearTimeout(_kbScrollTimer);
          _kbScrollTimer = null;
        }
        if (_kbScrollTimer2) {
          clearTimeout(_kbScrollTimer2);
          _kbScrollTimer2 = null;
        }
        if (_kbScrollTimer3) {
          clearTimeout(_kbScrollTimer3);
          _kbScrollTimer3 = null;
        }
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(syncPostAddCarScrollCue);
        } else {
          syncPostAddCarScrollCue();
        }
        return;
      }

      const targetEl = (typeof document !== "undefined" && isKeyboardTextInput(document.activeElement))
        ? document.activeElement
        : (_lastFocusedInput && _lastFocusedInput.isConnected !== false ? _lastFocusedInput : null);
      if (targetEl) {
        ensureInputVisibleOnKeyboard(targetEl, { immediate: true, force: true });
        ensureInputVisibleOnKeyboard(targetEl, { immediate: false, force: true });
      }
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(syncPostAddCarScrollCue);
      } else {
        syncPostAddCarScrollCue();
      }
    }

    export function onNativeKeyboardInset(isOpen, imeCssPx) {
      _nativeImeManaged = true;
      applyKeyboardInsetState(Boolean(isOpen), Number(imeCssPx) || 0);
    }

    export function isKeyboardOpen() {
      return _currentImeOpen;
    }

    function resolveAssociatedHelperEl(el) {
      if (!el || typeof document === "undefined") return null;
      let helper = null;
      if (el.id === "newCarVinInput") helper = document.getElementById("wizardVinLiveHint");
      else if (el.id === "vinInput") helper = document.getElementById("homeVinInlineMsg");
      else if (el.id === "homeCurrentKmInput") helper = document.getElementById("homeKmErrorWrap");
      else if (el.id === "homeTireSizeInput" || el.id === "homeTirePsiInput") helper = document.getElementById("homeTireErrorWrap");
      else if (el.id) helper = document.getElementById(el.id + "Error");
      if (!helper) return null;
      if (helper.style && helper.style.display === "none") return null;
      if (!String(helper.textContent || "").trim()) return null;
      return helper;
    }

    function computeStickyFooterTop(scrollParent) {
      if (!scrollParent || typeof scrollParent.querySelector !== "function") return null;
      const footer = scrollParent.querySelector(".addcar-step4-footer");
      if (!footer || typeof footer.getBoundingClientRect !== "function") return null;
      const pos = (typeof window !== "undefined" && typeof window.getComputedStyle === "function")
        ? window.getComputedStyle(footer).position
        : ((footer.style && footer.style.position) || "");
      if (pos !== "sticky" && pos !== "fixed") return null;
      const fr = footer.getBoundingClientRect();
      if (!fr || fr.height <= 0) return null;
      return fr.top;
    }

    export function ensureInputVisibleOnKeyboard(el, optsOrImmediate = false) {
      if (!el || typeof el.getBoundingClientRect !== "function") return;
      if (isKeyboardTextInput(el)) _lastFocusedInput = el;
      const opts = (typeof optsOrImmediate === "object" && optsOrImmediate !== null)
        ? optsOrImmediate
        : { immediate: Boolean(optsOrImmediate), force: false };
      const immediate = Boolean(opts.immediate);
      const force = Boolean(opts.force);
      const scrollParent = typeof el.closest === "function"
        ? el.closest(".sheet-scroll-body, .mpc-center-popup-body, .fullpage-window-body, .tab-view")
        : null;
      if (!scrollParent || typeof scrollParent.getBoundingClientRect !== "function") return;

      const adjustScroll = () => {
        try {
          if (!force && typeof document !== "undefined" && document.activeElement && document.activeElement !== el) return;
          const elRect = el.getBoundingClientRect();
          const parentRect = scrollParent.getBoundingClientRect();
          const isPopupBody = Boolean(scrollParent.classList && scrollParent.classList.contains("mpc-center-popup-body"));
          const isSheetBody = Boolean(isPopupBody || (scrollParent.classList && scrollParent.classList.contains("sheet-scroll-body")));
          const visibleTop = parentRect.top + (isPopupBody ? 36 : 12);
          const winH = (typeof window !== "undefined" && window.innerHeight) ? window.innerHeight : parentRect.bottom;
          const vvH = (typeof window !== "undefined" && window.visualViewport && window.visualViewport.height)
            ? window.visualViewport.height
            : winH;
          let visibleBottom = isSheetBody
            ? (parentRect.bottom - 16)
            : immediate
              ? (Math.min(parentRect.bottom, winH - _currentImeInsetPx) - 20)
              : (Math.min(parentRect.bottom, winH - _currentImeInsetPx, vvH) - 16);

          const stickyFooterTop = computeStickyFooterTop(scrollParent);
          if (stickyFooterTop !== null) {
            visibleBottom = Math.min(visibleBottom, stickyFooterTop - 10);
          }

          const helperEl = resolveAssociatedHelperEl(el);
          let targetBottom = elRect.bottom;
          if (helperEl && typeof helperEl.getBoundingClientRect === "function") {
            const hr = helperEl.getBoundingClientRect();
            if (hr && hr.height > 0) {
              targetBottom = Math.max(elRect.bottom, hr.bottom);
            }
          }

          if (visibleBottom <= visibleTop) return;
          if (elRect.top >= visibleTop && targetBottom <= visibleBottom) return;

          if (targetBottom > visibleBottom) {
            const needDelta = targetBottom - visibleBottom;
            const inputNeedDelta = Math.max(0, elRect.bottom - visibleBottom);
            const maxHeadroom = Math.max(0, elRect.top - visibleTop);
            const safeDelta = needDelta <= maxHeadroom ? needDelta : Math.max(maxHeadroom, inputNeedDelta);
            if (safeDelta <= 0) return;
            const targetTop = Math.max(0, (scrollParent.scrollTop || 0) + safeDelta);
            if (typeof scrollParent.scrollTo === "function") {
              scrollParent.scrollTo({ top: targetTop, behavior: immediate ? "auto" : "auto" });
            }
          } else if (elRect.top < visibleTop) {
            const delta = visibleTop - elRect.top;
            const targetTop = Math.max(0, (scrollParent.scrollTop || 0) - delta);
            if (typeof scrollParent.scrollTo === "function") {
              scrollParent.scrollTo({ top: targetTop, behavior: "auto" });
            }
          }
        } catch (e) {}
      };

      if (immediate) {
        adjustScroll();
        return;
      }
      if (_kbScrollTimer) clearTimeout(_kbScrollTimer);
      if (_kbScrollTimer2) clearTimeout(_kbScrollTimer2);
      if (_kbScrollTimer3) clearTimeout(_kbScrollTimer3);
      _kbScrollTimer = setTimeout(adjustScroll, 80);
      _kbScrollTimer2 = setTimeout(adjustScroll, 220);
      _kbScrollTimer3 = setTimeout(adjustScroll, 360);
    }

    function syncViewportKeyboardFallback() {
      if (_nativeImeManaged) {
        if (_currentImeOpen && typeof document !== "undefined" && isKeyboardTextInput(document.activeElement)) {
          ensureInputVisibleOnKeyboard(document.activeElement);
        }
        return;
      }
      if (typeof window === "undefined" || !window.visualViewport) return;
      const vv = window.visualViewport;
      const winH = window.innerHeight || 0;
      if (winH > _baselineViewportHeight) _baselineViewportHeight = winH;
      const vvGap = Math.max(0, Math.round(winH - vv.height - (vv.offsetTop || 0)));
      const winDrop = Math.max(0, Math.round(_baselineViewportHeight - winH));
      if (vvGap > 80) {
        applyKeyboardInsetState(true, vvGap);
      } else if (winDrop > 120) {
        applyKeyboardInsetState(true, 0);
      } else {
        applyKeyboardInsetState(false, 0);
      }
    }

    if (typeof window !== "undefined" && window.visualViewport && typeof window.visualViewport.addEventListener === "function") {
      window.visualViewport.addEventListener("resize", syncViewportKeyboardFallback);
    }

    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          syncViewportKeyboardFallback();
        }
      });
    }
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("focus", syncViewportKeyboardFallback);
    }

    // 3번: 차대번호 17자리 정밀 해독기 (차종코드·연식코드·공장코드 누락 없이 전체 해독)
