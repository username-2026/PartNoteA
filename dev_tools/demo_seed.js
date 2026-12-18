/*
 * 파츠노트 (PartsNote) — 개발/테스트 전용 분리 데모 데이터 (dev_tools/demo_seed.js)
 * - 정식 출시 APK(app/src/main/assets/)에는 포함되지 않습니다.
 * - 필요 시 개발 환경 콘솔이나 테스트 빌드에서만 별도로 주입해 사용하세요.
 */
window.PARTSNOTE_DEV_DEMO_SEED = {
  cars: [
    {
      id: "dev-car-lf",
      presetKey: "LF_SONATA",
      fuelType: "가솔린",
      name: "현대 LF 쏘나타 2.0 CVVL",
      vin: "",
      carImageUrl: "",
      isSuv: false,
      currentKm: 124500,
      tireSize: "215/55R17",
      tirePsi: "34 psi",
      specs: "2015년형 · 테스트 전용 차량",
      maintRecords: {
        ENGINE_OIL: { recorded: true, lastKm: 115600, lastDate: "2026-01-15", intervalKm: 10000, intervalMonths: 12, logs: [{ id: "dev-eo1", date: "2026-01-15", km: 115600, place: "테스트 정비소", cost: 48000, memo: "엔진오일 교환" }] },
        DRIVE_BELT: { recorded: true, lastKm: 123044, lastDate: "2026-09-17", intervalKm: 100000, intervalMonths: 72, logs: [{ id: "dev-db1", date: "2026-09-17", km: 123044, place: "테스트 정비소", cost: 145000, memo: "외부벨트 세트 교체" }] }
      },
      nonPeriodicLogs: {
        NP_CARWASH: [
          { id: "dev-cw1", date: "2026-11-15", km: 124200, place: "테스트 셀프세차장", washType: "셀프세차", cost: 12000, memo: "폼건 + 하부세차" }
        ]
      }
    }
  ]
};
