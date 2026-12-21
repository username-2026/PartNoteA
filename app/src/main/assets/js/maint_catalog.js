/* 파츠노트 - 정비 25종/6종 카탈로그 · 듀오톤 SVG 아이콘 · 소모율 순수 계산 */
import { getLocalTodayIso } from "./core_store.js";
import { store } from "./store.js";

    export const DEFAULT_CAR_SPECS = {
      engine: "",
      oil: "",
      trans: "",
      coolant: "",
      brake: "",
      battery: ""
    };

    // =========================================================================
    // v1.13.1 정비 탭: v1.12.0 그룹 아코디언 확장 방식 + 참고 화면 25종/진행률/기록필요 UI 통합
    // =========================================================================

    // =========================================================================
    // PARTSNOTE DESIGN SYSTEM: Custom Duotone Automotive SVG Icon Library
    // =========================================================================
    export const MAINT_ICON_CATEGORY_MAP = {
      GRP_OIL_FILTER: "cat-oil", ENGINE_OIL: "cat-oil", AIR_CLEANER: "cat-oil", FUEL_FILTER: "cat-oil", TRANS_OIL: "cat-oil",
      GRP_CABIN_ELEC: "cat-cabin", CABIN_FILTER: "cat-cabin", WIPER_BLADE: "cat-cabin", BATTERY_12V: "cat-ignition", AC_REFRIGERANT: "cat-cabin",
      GRP_BRAKE: "cat-brake", BRAKE_FLUID: "cat-brake", BRAKE_PAD_FR: "cat-brake", BRAKE_PAD_RR: "cat-brake", BRAKE_DISC: "cat-brake",
      GRP_BELT_COOL: "cat-belt", DRIVE_BELT: "cat-belt", COOLANT: "cat-belt", TIMING_BELT: "cat-belt",
      GRP_EV_FLUID: "cat-ev", EV_REDUCER_OIL: "cat-ev", EV_COOLANT: "cat-ev",
      GRP_IGNITION: "cat-ignition", SPARK_PLUG: "cat-ignition", IGNITION_COIL: "cat-ignition", GLOW_PLUG: "cat-ignition",
      GRP_TIRE_SUSP: "cat-tire", TIRE_ROTATE: "cat-tire", TIRE_REPLACE: "cat-tire", WHEEL_ALIGN: "cat-tire", ENGINE_MOUNT: "cat-tire", SUSP_BUSHING: "cat-tire",
      GRP_NON_PERIODIC: "cat-repair", NP_CARWASH: "cat-wash", NP_PUNCTURE: "cat-tire", NP_WARRANTY: "cat-oil", NP_BODYWORK: "cat-belt", NP_ACCIDENT: "cat-brake", NP_GENERAL: "cat-repair"
    };

    export function getMaintSvgPath(key) {
      switch (key) {
        case "GRP_OIL_FILTER":
        case "ENGINE_OIL":
          // Motor Oil Drop (Precision Line 2.0 - pure stroke-width="2", fill="none")
          return `<path d="M12 3.2C12 3.2 6.2 9.6 6.2 14a5.8 5.8 0 1 0 11.6 0C17.8 9.6 12 3.2 12 3.2z"/><path d="M9.6 14.3a2.6 2.6 0 0 0 2.6 2.5"/><path d="M17.5 4.8l1.2-1.2M19.2 7.5h1.6"/>`;
        case "AIR_CLEANER":
          // Pleated Air Filter Frame
          return `<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M8 5.5v13M12 5.5v13M16 5.5v13"/>`;
        case "FUEL_FILTER":
          // Fuel Filter Canister
          return `<rect x="6" y="4.5" width="12" height="15.5" rx="2.5"/><path d="M9.5 4.5V2.5M14.5 4.5V2.5M6 9.5h12"/><path d="M12 12.5c0 0-2 2-2 3a2 2 0 1 0 4 0c0-1-2-3-2-3z"/>`;
        case "TRANS_OIL":
          // Transmission Gear
          return `<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9l-1.5 1.5"/>`;
        case "GRP_CABIN_ELEC":
        case "CABIN_FILTER":
          // Cabin Airflow
          return `<path d="M3.5 9h10.5a2.5 2.5 0 1 0-2.5-2.5"/><path d="M3.5 13h14a2.5 2.5 0 1 1-2.5 2.5"/><path d="M3.5 17h7.5"/>`;
        case "WIPER_BLADE":
          // Windshield & Wiper Arm
          return `<path d="M3 16.5C5.2 10.2 8.4 7.5 12 7.5s6.8 2.7 9 9"/><path d="M12 18l5.5-8.5"/><circle cx="12" cy="18" r="1.5"/>`;
        case "BATTERY_12V":
          // 12V Car Battery
          return `<rect x="3" y="7" width="18" height="12" rx="2.5"/><path d="M7 7V5h2.5v2M14.5 7V5H17v2"/><path d="M12.5 10l-2 3h2.2l-1.2 3"/>`;
        case "AC_REFRIGERANT":
          // AC Snowflake
          return `<path d="M12 3.5v17M4.6 7.8l14.8 8.4M19.4 7.8L4.6 16.2"/><circle cx="12" cy="12" r="2.5"/>`;
        case "GRP_BRAKE":
        case "BRAKE_PAD_FR":
        case "BRAKE_PAD_RR":
          // Brake Rotor + Caliper
          return `<circle cx="11" cy="12" r="7"/><circle cx="11" cy="12" r="2.5"/><path d="M16.5 6.5a7.5 7.5 0 0 1 0 11"/>`;
        case "BRAKE_FLUID":
          // Hydraulic Brake Fluid Drop
          return `<path d="M12 3.5C12 3.5 6 10.4 6 14.5a6 6 0 1 0 12 0C18 10.4 12 3.5 12 3.5z"/><path d="M9.5 14.8a2.5 2.5 0 0 0 2.5 2.5"/>`;
        case "BRAKE_DISC":
          // Ventilated Brake Disc
          return `<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3"/><path d="M12 6.5v1.5M12 16v1.5M6.5 12H8M16 12h1.5"/>`;
        case "GRP_BELT_COOL":
        case "DRIVE_BELT":
          // Serpentine Belt & Pulleys
          return `<circle cx="7.5" cy="15.5" r="3.5"/><circle cx="16.8" cy="8.2" r="2.7"/><path d="M5.5 12.6L14.8 6.2M9.8 18.2L18.8 10.2"/>`;
        case "COOLANT":
        case "EV_COOLANT":
          // Coolant Thermometer
          return `<path d="M10 4.5a2 2 0 0 1 4 0v7.7a3.6 3.6 0 1 1-4 0V4.5z"/><path d="M17 8h3M17 11.5h2"/>`;
        case "TIMING_BELT":
          // Timing Belt & Cam Gears
          return `<circle cx="8" cy="8.5" r="3"/><circle cx="16" cy="8.5" r="3"/><circle cx="12" cy="17" r="2.5"/><path d="M5.3 10.2l4.4 7.3M18.7 10.2l-4.4 7.3M8 5.5h8"/>`;
        case "GRP_EV_FLUID":
        case "EV_REDUCER_OIL":
          // EV Lightning Ring
          return `<circle cx="12" cy="12" r="8.2"/><path d="M13 6.5L8.8 12.5h3.2L11 17.5l4.2-6h-3.2L13 6.5z"/>`;
        case "GRP_IGNITION":
        case "SPARK_PLUG":
          // Spark Plug
          return `<path d="M14.5 4.5l5 5"/><path d="M12.5 6.5l5 5-5.5 5.5-5-5 5.5-5.5z"/><path d="M7 17l-2.5 2.5M9.5 19.5l-2.5-2.5"/>`;
        case "IGNITION_COIL":
          // Ignition Coil Boot
          return `<rect x="7" y="4.5" width="10" height="4.5" rx="1.5"/><path d="M10 9v8.5l2 2 2-2V9"/>`;
        case "GLOW_PLUG":
          // Diesel Glow Plug
          return `<path d="M12 3.5v4"/><rect x="9.5" y="7.5" width="5" height="5" rx="1"/><path d="M11 12.5v5a1 1 0 0 0 2 0v-5"/><path d="M8.5 19.8c1 .7 2.2 1 3.5 1s2.5-.3 3.5-1"/>`;
        case "TIRE_ROTATE":
          // 4-Wheel Cross Rotation
          return `<rect x="4" y="4" width="4.5" height="6.5" rx="1.5"/><rect x="15.5" y="4" width="4.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="4.5" height="6.5" rx="1.5"/><rect x="15.5" y="13.5" width="4.5" height="6.5" rx="1.5"/><path d="M9.5 8.5l5 7M14.5 8.5l-5 7"/>`;
        case "GRP_TIRE_SUSP":
        case "TIRE_REPLACE":
          // Alloy Wheel & Tire
          return `<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="4"/><path d="M12 8v4M8.6 14l3.4-2M15.4 14L12 12"/>`;
        case "WHEEL_ALIGN":
          // Wheel Alignment
          return `<rect x="4.5" y="5.5" width="4" height="13" rx="1.5"/><rect x="15.5" y="5.5" width="4" height="13" rx="1.5"/><path d="M8.5 12h7M12 4.5v15"/>`;
        case "ENGINE_MOUNT":
          // Engine Mount Block
          return `<path d="M5 17.5h14"/><path d="M7 17.5l1.8-6.5h6.4l1.8 6.5"/><circle cx="12" cy="7" r="2.2"/>`;
        case "SUSP_BUSHING":
          // Coilover Suspension Spring
          return `<path d="M9 4h6M9 20h6M12 4v3M12 17v3"/><path d="M8.5 8l7 2-7 2.5 7 2-7 2"/>`;
        case "NP_CARWASH":
          // Car Wash + Water Spray
          return `<path d="M4.5 14.5l1.5-4.2A2 2 0 0 1 7.9 9h8.2a2 2 0 0 1 1.9 1.3l1.5 4.2v3.5h-2v-1.2h-11V18h-2v-3.5z"/><path d="M8 4.5v2M12 3.5v2.5M16 4.5v2"/>`;
        case "NP_PUNCTURE":
          // Tire Patch Repair
          return `<circle cx="11.5" cy="12.5" r="7"/><circle cx="11.5" cy="12.5" r="2.5"/><path d="M16.5 4.5l3 3-3.2 3.2-3-3 3.2-3.2z"/>`;
        case "NP_WARRANTY":
          // Warranty Shield Check
          return `<path d="M12 3.5l7 2.8v5.2c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6.3l7-2.8z"/><path d="M9.2 12l2 2 3.8-4"/>`;
        case "NP_BODYWORK":
          // Bodywork Paint / Shine
          return `<path d="M5 13.5l6.5-6.5 5.5 5.5-6.5 6.5H5v-5.5z"/><path d="M17.5 4.5l2 2M15.5 4l.8 1.5M19.5 8l-1.5.8"/>`;
        case "NP_ACCIDENT":
          // Warning Triangle
          return `<path d="M12 4L3.5 19h17L12 4z"/><path d="M12 9.5v4.2"/><path d="M12 16.5h.01"/>`;
        default:
          // Precision Wrench (matches 정비 tab icon)
          return `<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>`;
      }
    }

    export function renderMaintIconBadge(key, size = "sm", dark = false) {
      const catClass = dark ? "dark-glass" : (MAINT_ICON_CATEGORY_MAP[key] || "cat-repair");
      const px = size === "lg" ? 22 : (size === "md" ? 19 : 17);
      return `<span class="mpc-svg-badge sz-${size} ${catClass}" aria-hidden="true"><svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${getMaintSvgPath(key)}</svg></span>`;
    }

    export const MAINT_GROUPED_CATALOG = [
      {
        groupKey: "GRP_OIL_FILTER",
        icon: "🛢️",
        title: "엔진오일 · 필터 · 미션",
        fuels: ["가솔린", "디젤", "하이브리드"],
        items: [
          { key: "ENGINE_OIL", icon: "🛢️", name: "엔진오일 및 오일필터", defaultKm: 10000, defaultMonths: 12, fuels: ["가솔린", "디젤", "하이브리드"] },
          { key: "AIR_CLEANER", icon: "🌬️", name: "에어크리너 필터", defaultKm: 20000, defaultMonths: 24, fuels: ["가솔린", "디젤", "하이브리드"] },
          { key: "FUEL_FILTER", icon: "⛽", name: "연료 필터 (수분분리기)", defaultKm: 60000, defaultMonths: 36, fuels: ["디젤"] },
          { key: "TRANS_OIL", icon: "⚙️", name: "변속기(미션) 오일", defaultKm: 60000, defaultMonths: 60, fuels: ["가솔린", "디젤", "하이브리드"] }
        ]
      },
      {
        groupKey: "GRP_CABIN_ELEC",
        icon: "🌬️",
        title: "실내 공조 · 와이퍼 · 배터리",
        fuels: ["가솔린", "디젤", "하이브리드", "전기차"],
        items: [
          { key: "CABIN_FILTER", icon: "🍃", name: "에어컨 필터 (항균필터)", defaultKm: 10000, defaultMonths: 6, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "WIPER_BLADE", icon: "🌧️", name: "와이퍼 블레이드", defaultKm: 10000, defaultMonths: 12, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "BATTERY_12V", icon: "🔋", name: "배터리 (12V)", defaultKm: 60000, defaultMonths: 36, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "AC_REFRIGERANT", icon: "🧊", name: "에어컨 냉매 점검", defaultKm: 40000, defaultMonths: 24, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] }
        ]
      },
      {
        groupKey: "GRP_BRAKE",
        icon: "🛑",
        title: "제동 · 브레이크 계통",
        fuels: ["가솔린", "디젤", "하이브리드", "전기차"],
        items: [
          { key: "BRAKE_FLUID", icon: "💧", name: "브레이크 오일 (DOT-4)", defaultKm: 40000, defaultMonths: 24, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "BRAKE_PAD_FR", icon: "🛑", name: "브레이크 패드/라이닝 (앞)", defaultKm: 40000, defaultMonths: 36, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "BRAKE_PAD_RR", icon: "🛑", name: "브레이크 패드/라이닝 (뒤)", defaultKm: 60000, defaultMonths: 48, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "BRAKE_DISC", icon: "💿", name: "브레이크 디스크 / 로터", defaultKm: 100000, defaultMonths: 84, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] }
        ]
      },
      {
        groupKey: "GRP_BELT_COOL",
        icon: "❄️",
        title: "냉각 · 구동 · 타이밍 벨트",
        fuels: ["가솔린", "디젤", "하이브리드"],
        items: [
          { key: "DRIVE_BELT", icon: "🔄", name: "외부벨트 (구동벨트)", defaultKm: 60000, defaultMonths: 48, fuels: ["가솔린", "디젤", "하이브리드"] },
          { key: "COOLANT", icon: "❄️", name: "엔진 부동액 (냉각수)", defaultKm: 100000, defaultMonths: 60, fuels: ["가솔린", "디젤", "하이브리드"] },
          { key: "TIMING_BELT", icon: "⏱️", name: "타이밍 벨트 / 체인 점검", defaultKm: 120000, defaultMonths: 72, fuels: ["가솔린", "디젤", "하이브리드"] }
        ]
      },
      {
        groupKey: "GRP_EV_FLUID",
        icon: "⚡",
        title: "전기차 전용 오일 · 냉각수",
        fuels: ["전기차"],
        items: [
          { key: "EV_REDUCER_OIL", icon: "⚡", name: "전기차 감속기 오일", defaultKm: 60000, defaultMonths: 48, fuels: ["전기차"] },
          { key: "EV_COOLANT", icon: "❄️", name: "저전도성 배터리 냉각수", defaultKm: 60000, defaultMonths: 36, fuels: ["전기차"] }
        ]
      },
      {
        groupKey: "GRP_IGNITION",
        icon: "⚡",
        title: "점화 · 예열 계통",
        fuels: ["가솔린", "하이브리드", "디젤"],
        items: [
          { key: "SPARK_PLUG", icon: "⚡", name: "점화 플러그", defaultKm: 100000, defaultMonths: 60, fuels: ["가솔린", "하이브리드"] },
          { key: "IGNITION_COIL", icon: "🔌", name: "이그니션 코일 / 케이블", defaultKm: 100000, defaultMonths: 60, fuels: ["가솔린", "하이브리드"] },
          { key: "GLOW_PLUG", icon: "🔥", name: "가열(예열) 플러그", defaultKm: 60000, defaultMonths: 48, fuels: ["디젤"] }
        ]
      },
      {
        groupKey: "GRP_TIRE_SUSP",
        icon: "🛞",
        title: "타이어 · 휠 · 하체 마운트",
        fuels: ["가솔린", "디젤", "하이브리드", "전기차"],
        items: [
          { key: "TIRE_ROTATE", icon: "🔁", name: "타이어 위치 교환", defaultKm: 10000, defaultMonths: 12, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "TIRE_REPLACE", icon: "🛞", name: "타이어 교체", defaultKm: 50000, defaultMonths: 36, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "WHEEL_ALIGN", icon: "📐", name: "휠 얼라인먼트", defaultKm: 50000, defaultMonths: 36, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] },
          { key: "ENGINE_MOUNT", icon: "🔩", name: "엔진 / 미션 마운트", defaultKm: 100000, defaultMonths: 72, fuels: ["가솔린", "디젤", "하이브리드"] },
          { key: "SUSP_BUSHING", icon: "🛠️", name: "하부 부싱 · 로어암 · 스태빌라이저", defaultKm: 100000, defaultMonths: 84, fuels: ["가솔린", "디젤", "하이브리드", "전기차"] }
        ]
      }
    ];

    export const MAINT_CATALOG_ITEMS = MAINT_GROUPED_CATALOG.flatMap(g => g.items);

    export const MAINT_NON_PERIODIC_ITEMS = [
      { key: "NP_CARWASH", icon: "🧼", name: "세차 · 광택 / 코팅" },
      { key: "NP_PUNCTURE", icon: "🩹", name: "타이어 펑크 수리" },
      { key: "NP_WARRANTY", icon: "🛡️", name: "보증수리" },
      { key: "NP_BODYWORK", icon: "🎨", name: "외장수리복원 (판금 / 도색 / 덴트)" },
      { key: "NP_ACCIDENT", icon: "🚨", name: "사고수리" },
      { key: "NP_GENERAL", icon: "🔧", name: "일반수리" }
    ];


    export function getActiveCarObj() {
      return store.myCars.find(c => c.id === store.activeCarId) || store.myCars[0];
    }

    export function inferFuelTypeForCar(car) {
      if (car && car.fuelType) return car.fuelType;
      const n = String(car && car.name || "");
      if (/하이브리드|HEV|니로|아이오닉\s*\(하이브리드/i.test(n)) return "하이브리드";
      if (/아이오닉\s*[569]?|EV3|EV4|EV5|EV6|EV9|GV60|일렉트릭|레이\s*EV|전동화|ST1|PV5|넥쏘|전기/i.test(n)) return "전기차";
      if (/디젤|R2\.2|2\.0D|2\.2D|카니발|포터|봉고|스타렉스|모하비|베라크루즈|맥스크루즈/i.test(n)) return "디젤";
      return "가솔린";
    }


    export function ensureCarMaintAndSpecs(car) {
      if (!car) return;
      if (!car.fuelType) car.fuelType = inferFuelTypeForCar(car);
      if (typeof car.currentKm !== "number" || isNaN(car.currentKm)) car.currentKm = 0;
      if (typeof car.tireSize !== "string") car.tireSize = "";
      if (typeof car.tirePsi !== "string") car.tirePsi = "";
      if (!car.detailSpecs || typeof car.detailSpecs !== "object") {
        car.detailSpecs = Object.assign({}, DEFAULT_CAR_SPECS);
      }
      if (!car.maintRecords || typeof car.maintRecords !== "object") {
        car.maintRecords = {};
      }
      if (!Array.isArray(car.hiddenMaintKeys)) {
        car.hiddenMaintKeys = [];
      }
      if (!car.nonPeriodicLogs || typeof car.nonPeriodicLogs !== "object") {
        car.nonPeriodicLogs = {};
      }
      // 과거 버전에서 logs 배열 없이 recorded=true만 남은 항목을 실제 logs 배열로 정규화
      Object.entries(car.maintRecords).forEach(([mk, rec]) => {
        if (!rec || typeof rec !== "object") return;
        if (rec.recorded && !Array.isArray(rec.logs)) {
          rec.logs = [{
            id: "lg-mig-" + mk + "-" + (rec.lastDate || "0"),
            date: rec.lastDate || getLocalTodayIso(),
            km: Number(rec.lastKm) || 0,
            place: "최근 교체 기록",
            cost: 0,
            memo: ""
          }];
        }
        if (Array.isArray(rec.logs)) {
          rec.logs.forEach((lg, i) => {
            if (lg && !lg.id) lg.id = `lg-${mk}-${i}-${lg.date || "0"}`;
          });
        }
      });
      Object.entries(car.nonPeriodicLogs).forEach(([nk, arr]) => {
        if (Array.isArray(arr)) {
          arr.forEach((lg, i) => {
            if (lg && !lg.id) lg.id = `np-${nk}-${i}-${lg.date || "0"}`;
          });
        }
      });
    }


    function parseIsoDateParts(isoStr) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoStr || "").trim());
      if (!m) return null;
      const y = parseInt(m[1], 10);
      const mon = parseInt(m[2], 10);
      const d = parseInt(m[3], 10);
      const dt = new Date(y, mon - 1, d);
      if (dt.getFullYear() !== y || dt.getMonth() + 1 !== mon || dt.getDate() !== d) return null;
      return { y, m: mon, d };
    }

    function getLocalTodayParts() {
      const now = new Date();
      return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
    }

    function getDaysInMonth(year, month) {
      return new Date(year, month, 0).getDate();
    }

    function addCalendarMonths(parts, monthsToAdd) {
      const totalMonths = parts.y * 12 + (parts.m - 1) + Number(monthsToAdd || 0);
      const targetY = Math.floor(totalMonths / 12);
      const targetM = (totalMonths % 12) + 1;
      const targetD = Math.min(parts.d, getDaysInMonth(targetY, targetM));
      return { y: targetY, m: targetM, d: targetD };
    }

    function diffCalendarDays(fromParts, toParts) {
      const fromUtc = Date.UTC(fromParts.y, fromParts.m - 1, fromParts.d);
      const toUtc = Date.UTC(toParts.y, toParts.m - 1, toParts.d);
      return Math.round((toUtc - fromUtc) / 86400000);
    }

    export function shiftCalendarDays(parts, deltaDays) {
      const dt = new Date(parts.y, parts.m - 1, parts.d + Math.round(Number(deltaDays) || 0));
      return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
    }

    export function diffCalendarYmd(fromParts, toParts) {
      if (!fromParts || !toParts || diffCalendarDays(fromParts, toParts) <= 0) {
        return { years: 0, months: 0, days: 0 };
      }
      let totalMonths = (toParts.y - fromParts.y) * 12 + (toParts.m - fromParts.m);
      let anchor = addCalendarMonths(fromParts, totalMonths);
      if (diffCalendarDays(anchor, toParts) < 0) {
        totalMonths -= 1;
        anchor = addCalendarMonths(fromParts, totalMonths);
      }
      const days = Math.max(0, diffCalendarDays(anchor, toParts));
      return {
        years: Math.floor(totalMonths / 12),
        months: totalMonths % 12,
        days
      };
    }

    export function formatCalendarYmdSpanKo(ymd) {
      const years = Math.max(0, Number(ymd && ymd.years) || 0);
      const months = Math.max(0, Number(ymd && ymd.months) || 0);
      const days = Math.max(0, Number(ymd && ymd.days) || 0);
      const parts = [];
      if (years > 0) parts.push(`${years}년`);
      if (months > 0) parts.push(`${months}개월`);
      if (days > 0 || parts.length === 0) parts.push(`${days}일`);
      return parts.join(" ");
    }

    export function formatElapsedPeriodKo(daysOrYmd) {
      if (daysOrYmd && typeof daysOrYmd === "object") {
        const years = Number(daysOrYmd.years) || 0;
        const months = Number(daysOrYmd.months) || 0;
        const days = Number(daysOrYmd.days) || 0;
        if (years <= 0 && months <= 0 && days <= 0) return "오늘 교체";
        return `${formatCalendarYmdSpanKo({ years, months, days })} 경과`;
      }
      const total = Math.floor(Number(daysOrYmd) || 0);
      if (total <= 0) return "오늘 교체";
      const today = getLocalTodayParts();
      const past = shiftCalendarDays(today, -total);
      return `${formatCalendarYmdSpanKo(diffCalendarYmd(past, today))} 경과`;
    }

    export function computeMaintItemEval(car, def) {
      const rec = car.maintRecords[def.key];
      if (!rec || !rec.recorded) {
        return { def, recorded: false, effectiveRatio: -1 };
      }
      const curKm = Number(car.currentKm) || 0;
      const lastKm = Number(rec.lastKm) || 0;
      const intervalKm = Math.max(1000, Number(rec.intervalKm) || def.defaultKm);
      const intervalMonths = Math.max(1, Number(rec.intervalMonths) || def.defaultMonths);

      const drivenKm = Math.max(0, curKm - lastKm);
      const remainKm = intervalKm - drivenKm;
      const kmRatio = drivenKm / intervalKm;

      const todayParts = getLocalTodayParts();
      const lastParts = parseIsoDateParts(rec.lastDate);
      let totalDays = 1;
      let elapsedDays = 0;
      let remainDays = 0;
      let dateRatio = 0;
      let nextDateLabel = "";
      let nextDueIso = "";
      let elapsedYmd = { years: 0, months: 0, days: 0 };
      let remainYmd = { years: 0, months: 0, days: 0 };
      let overdueYmd = { years: 0, months: 0, days: 0 };

      if (lastParts) {
        // 말일 클램핑을 적용해 실제 달력 기준 교체 예정일과 일수를 계산합니다.
        const dueParts = addCalendarMonths(lastParts, intervalMonths);
        totalDays = Math.max(1, diffCalendarDays(lastParts, dueParts));
        elapsedDays = Math.max(0, diffCalendarDays(lastParts, todayParts));
        remainDays = diffCalendarDays(todayParts, dueParts);
        dateRatio = elapsedDays / totalDays;
        elapsedYmd = diffCalendarYmd(lastParts, todayParts);
        remainYmd = remainDays > 0 ? diffCalendarYmd(todayParts, dueParts) : { years: 0, months: 0, days: 0 };
        overdueYmd = remainDays < 0 ? diffCalendarYmd(dueParts, todayParts) : { years: 0, months: 0, days: 0 };
        nextDueIso = `${dueParts.y}-${String(dueParts.m).padStart(2, "0")}-${String(dueParts.d).padStart(2, "0")}`;
        nextDateLabel = `${String(dueParts.y).slice(2)}년 ${dueParts.m}월`;
      } else {
        const dueParts = addCalendarMonths(todayParts, intervalMonths);
        totalDays = Math.max(1, diffCalendarDays(todayParts, dueParts));
        remainDays = totalDays;
        remainYmd = { years: Math.floor(intervalMonths / 12), months: intervalMonths % 12, days: 0 };
      }

      const datePct = Math.min(100, Math.max(1, Math.round(dateRatio * 100)));
      const kmPct = Math.min(100, Math.max(1, Math.round(kmRatio * 100)));
      const dateTone = (remainDays <= 0 || datePct >= 95) ? "urgent" : (datePct >= 80 || remainDays <= 30 ? "soon" : "normal");
      const kmTone = (remainKm <= 0 || kmPct >= 95) ? "urgent" : (kmPct >= 80 || remainKm <= 1500 ? "soon" : "normal");

      const byDate = dateRatio >= kmRatio;
      const effectiveRatio = Math.max(kmRatio, dateRatio);
      const rawPct = Math.max(1, Math.round(effectiveRatio * 100));
      const barWidth = Math.min(100, rawPct);

      let tone = "normal";
      if (rawPct >= 95 || remainKm <= 0 || remainDays <= 0) tone = "urgent";
      else if (rawPct >= 80 || remainKm <= 1500 || remainDays <= 30) tone = "soon";

      const elapsedLabel = byDate ? formatElapsedPeriodKo(elapsedYmd) : `${drivenKm.toLocaleString()}km 경과`;
      const cycleLabel = byDate ? `${intervalMonths}개월` : `${intervalKm.toLocaleString()}km`;
      const nextDueLabel = tone === "urgent"
        ? "정비 필요"
        : (byDate ? (nextDateLabel || `${remainDays}일 남음`) : `${(lastKm + intervalKm).toLocaleString()}km`);

      return {
        def,
        rec,
        recorded: true,
        intervalKm,
        intervalMonths,
        totalDays,
        elapsedDays,
        drivenKm,
        remainKm,
        remainDays,
        dateRatio,
        elapsedYmd,
        remainYmd,
        overdueYmd,
        nextDueIso,
        datePct,
        kmPct,
        dateTone,
        kmTone,
        nextDateLabel,
        effectiveRatio,
        rawPct,
        barWidth,
        tone,
        elapsedLabel,
        cycleLabel,
        nextDueLabel
      };
    }
