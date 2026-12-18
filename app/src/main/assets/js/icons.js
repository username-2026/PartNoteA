/* 파츠노트 - Precision Line 2.0 중앙 SVG 아이콘 레지스트리 */
    // =========================================================================
    // 공통 UI 벡터 아이콘 단일 정의소 (index.html 스프라이트 및 전 JS 모듈 공용)
    // =========================================================================
    export const MPC_ICON_DEFS = {
      "car-glyph": {
        viewBox: "0 0 64 64",
        filled: true,
        body: '<path fill="currentColor" stroke="none" fill-rule="evenodd" transform="translate(-112 -114)" d="M121.5,146 l5.2,-14.5 c1.1,-3.1 4.1,-5.2 7.4,-5.2 h19.8 c3.3,0 6.3,2.1 7.4,5.2 l5.2,14.5 c2.5,0.9 4.5,3.3 4.5,6.2 v10.8 c0,1.7 -1.3,3 -3,3 h-4 c-1.7,0 -3,-1.3 -3,-3 v-3 h-34 v3 c0,1.7 -1.3,3 -3,3 h-4 c-1.7,0 -3,-1.3 -3,-3 v-10.8 c0,-2.9 2,-5.3 4.5,-6.2 z M133.5,131.8 c-1.1,0 -2.1,0.7 -2.5,1.8 l-3.3,9.4 h32.6 l-3.3,-9.4 c-0.4,-1.1 -1.4,-1.8 -2.5,-1.8 h-21 z M128,153.5 a3.5,3.5 0 1,0 0,-7 a3.5,3.5 0 1,0 0,7 z M160,153.5 a3.5,3.5 0 1,0 0,-7 a3.5,3.5 0 1,0 0,7 z"/>'
      },
      "wrench": { body: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>' },
      "droplet": { body: '<path d="M12 3.5C12 3.5 6.5 10 6.5 14a5.5 5.5 0 1 0 11 0C17.5 10 12 3.5 12 3.5z"/>' },
      "fuel": { body: '<path d="M4 20V5.5A1.5 1.5 0 0 1 5.5 4h7A1.5 1.5 0 0 1 14 5.5V20M2.5 20h13M6.5 8h5v4h-5z"/><path d="M14 9h1.5a2 2 0 0 1 2 2v4a1.5 1.5 0 0 0 3 0V8.5L18.5 6"/>' },
      "box": { body: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3.3 8.2L12 13l8.7-4.8M12 13v8.5"/>' },
      "shield": { body: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/>' },
      "parking": { body: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 16V8h3.2a2.6 2.6 0 0 1 0 5.2H9.5"/>' },
      "cart": { body: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L21.5 7H6.2"/>' },
      "copy": { body: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' },
      "clipboard": { body: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V2.5h6V4"/><path d="M9 11h6"/><path d="M9 15h4"/>' },
      "clipboard-list": { body: '<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V2.5h6V4"/><path d="M9 10h6"/><path d="M9 14h6"/><path d="M9 18h4"/>' },
      "note": { body: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>' },
      "check": { body: '<polyline points="20 6 9 17 4 12"/>' },
      "check-circle": { body: '<circle cx="12" cy="12" r="9"/><polyline points="8.5 12.5 11 15 15.5 9.5"/>' },
      "warn": { body: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>' },
      "x-circle": { body: '<circle cx="12" cy="12" r="9"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>' },
      "chev-down": { body: '<polyline points="6 9 12 15 18 9"/>' },
      "chev-right": { body: '<polyline points="9 18 15 12 9 6"/>' },
      "chart-bar": { body: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>' },
      "calendar": { body: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18"/>' },
      "bolt": { body: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>' },
      "share": { body: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>' },
      "briefcase": { body: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>' },
      "barcode": { body: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 9h10"/><path d="M7 13v3"/><path d="M10.5 13v3"/><path d="M14 13v3"/><path d="M17 13v3"/>' },
      "phone": { body: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>' },
      "info": { body: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>' },
      "bell": { body: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>' },
      "image": { body: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-5-5L5 19"/>' },
      "camera": { body: '<path d="M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><circle cx="12" cy="14" r="3.2"/>' },
      "mail": { body: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>' },
      "device": { body: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/>' },
      "save": { body: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>' },
      "folder-plus": { body: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/><path d="M12 11v6M9 14h6"/>' },
      "edit": { body: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>' },
      "globe": { body: '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>' },
      "trend-up": { body: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>' },
      "wallet-card": { body: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16 14h2"/>' }
    };

    export function svgSpriteIcon(name, size = 14, strokeWidth = 2) {
      const def = MPC_ICON_DEFS[name];
      if (!def) return "";
      const vb = def.viewBox || "0 0 24 24";
      if (def.filled) {
        return `<svg width="${size}" height="${size}" viewBox="${vb}" style="fill:currentColor; stroke:none; display:block;" aria-hidden="true">${def.body}</svg>`;
      }
      return `<svg width="${size}" height="${size}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.body}</svg>`;
    }

    export function mpcIcon(name, size = 14, styleStr = "color:currentColor;") {
      const st = styleStr ? ` style="${styleStr}"` : "";
      return `<span class="mpc-ic"${st}>${svgSpriteIcon(name, size)}</span>`;
    }
