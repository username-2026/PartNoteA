/* 파츠노트 v2.3.7 - 100% 오프라인 Pure-JS 1D 바코드 엔진 */
    // [OFFLINE-ENGINE] 100% 오프라인 Pure-JS 1D 바코드 디코더 (Code 128 & Code 39)
    // 인터넷 연결 없이 지하 주차장·대리점 실내에서도 모비스 라벨 바코드를 직접 해독
    // =========================================================================
    export const OFFLINE_CODE128_PATTERNS = [
      "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
      "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
      "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
      "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
      "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
      "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
      "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
      "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
      "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
      "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
      "114131","311141","411131","211412","211214","211232"
    ];
    export const OFFLINE_CODE39_MAP = {
      "101000111011101":"0","111010001010111":"1","101110001010111":"2","111011100010101":"3",
      "101000111010111":"4","111010001110101":"5","101110001110101":"6","101000101110111":"7",
      "111010001011101":"8","101110001011101":"9","111010100010111":"A","101110100010111":"B",
      "111011101000101":"C","101011100010111":"D","111010111000101":"E","101110111000101":"F",
      "101010001110111":"G","111010100011101":"H","101110100011101":"I","101011100011101":"J",
      "111010101000111":"K","101110101000111":"L","111011101010001":"M","101011101000111":"N",
      "111010111010001":"O","101110111010001":"P","101010111000111":"Q","111010101110001":"R",
      "101110101110001":"S","101011101110001":"T","111000101010111":"U","100011101010111":"V",
      "111000111010101":"W","100010111010111":"X","111000101110101":"Y","100011101110101":"Z",
      "100010101110111":"-","100010111011101":"*"
    };

    export function decodeOffline1DBarcodeFromImageData(imageData) {
      if (!imageData || !imageData.data) return null;
      const w = imageData.width;
      const h = imageData.height;
      if (!w || !h || w < 24 || h < 1) return null;
      const data = imageData.data;
      const sampleRatios = [0.5, 0.42, 0.58, 0.34, 0.66];

      for (const ratio of sampleRatios) {
        const y = Math.floor(h * ratio);
        if (y <= 0 || y >= h) continue;
        let sum = 0;
        const lum = new Uint8Array(w);
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const v = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
          lum[x] = v;
          sum += v;
        }
        const thresh = (sum / w) * 0.92;
        const runs = [];
        let curBit = lum[0] < thresh ? 1 : 0;
        let len = 1;
        for (let x = 1; x < w; x++) {
          const b = lum[x] < thresh ? 1 : 0;
          if (b === curBit) {
            len++;
          } else {
            runs.push({ bit: curBit, len });
            curBit = b;
            len = 1;
          }
        }
        runs.push({ bit: curBit, len });
        if (runs.length < 24) continue;

        // 1) Try Code 128 decode
        for (let start = 0; start < runs.length - 18; start++) {
          if (runs[start].bit !== 1) continue;
          const s6 = runs.slice(start, start + 6);
          const total6 = s6.reduce((a, b) => a + b.len, 0);
          if (total6 < 11) continue;
          const unit = total6 / 11;
          const pat = s6.map(r => Math.max(1, Math.min(4, Math.round(r.len / unit)))).join("");
          const startCode = OFFLINE_CODE128_PATTERNS.indexOf(pat);
          if (startCode === 103 || startCode === 104 || startCode === 105) {
            let mode = startCode === 105 ? "C" : "B";
            let out = "";
            let pos = start + 6;
            while (pos + 6 <= runs.length) {
              const g = runs.slice(pos, pos + 6);
              const t = g.reduce((a, b) => a + b.len, 0);
              const u = t / 11;
              const p = g.map(r => Math.max(1, Math.min(4, Math.round(r.len / u)))).join("");
              const sym = OFFLINE_CODE128_PATTERNS.indexOf(p);
              if (sym < 0) break;
              if (sym === 99) { mode = "C"; }
              else if (sym === 100) { mode = "B"; }
              else if (sym <= 94) {
                if (mode === "C") out += String(sym).padStart(2, "0");
                else out += String.fromCharCode(sym + 32);
              }
              pos += 6;
              if (out.length >= 24) break;
            }
            const cleanOut = out.replace(/[^A-Za-z0-9-]/g, "").trim();
            if (cleanOut.length >= 9) return cleanOut;
          }
        }

        // 2) Try Code 39 decode
        let c39 = "";
        for (let i = 0; i <= runs.length - 9; i += 10) {
          if (runs[i].bit !== 1) continue;
          const sl = runs.slice(i, i + 9);
          const avg = sl.reduce((a, b) => a + b.len, 0) / 9;
          let p = "";
          for (let j = 0; j < 9; j++) {
            p += String(sl[j].bit).repeat(sl[j].len > avg * 1.35 ? 3 : 1);
          }
          if (OFFLINE_CODE39_MAP[p]) c39 += OFFLINE_CODE39_MAP[p];
        }
        const clean39 = c39.replace(/\*/g, "").trim();
        if (clean39.length >= 9) return clean39;
      }
      return null;
    }

