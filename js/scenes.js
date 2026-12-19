// 배경 그림 (viewBox 800×720): 지구과학실 창가(남산타워가 보임) / 운동장(태양 관측)
const tower = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
  <path d="M-4 0 L-3 -70 L3 -70 L4 0 Z" fill="#e9ecef"/>
  <path d="M-11 -70 Q-12 -82 0 -84 Q12 -82 11 -70 Z" fill="#f4f5f6" stroke="#b9c0c9" stroke-width="1"/>
  <rect x="-11" y="-78" width="22" height="3" fill="#6b7f99"/>
  <rect x="-2" y="-112" width="4" height="28" fill="#f4f5f6"/>
  <rect x="-2" y="-106" width="4" height="4" fill="#d23c3c"/><rect x="-2" y="-98" width="4" height="4" fill="#d23c3c"/>
  <rect x="-1" y="-124" width="2" height="12" fill="#d23c3c"/></g>`;

export function roomBG() {
  let s = `<defs>
    <linearGradient id="skyR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d6ea"/><stop offset="1" stop-color="#e8eef2"/></linearGradient>
    <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3c6ca"/><stop offset="1" stop-color="#d6d8db"/></linearGradient>
  </defs>`;
  s += `<rect width="800" height="470" fill="#ecebe6"/>`;
  s += `<rect y="470" width="800" height="250" fill="url(#floorG)"/>`;
  for (let i = -6; i <= 14; i++) s += `<line x1="${400 + i * 40}" y1="470" x2="${400 + i * 120}" y2="720" stroke="#b8bbbf" stroke-width="1"/>`;
  for (const y of [490, 516, 548, 588, 638, 700]) s += `<line x1="0" y1="${y}" x2="800" y2="${y}" stroke="#b8bbbf" stroke-width="1"/>`;
  s += `<rect y="462" width="800" height="10" fill="#9aa0a7"/>`;
  // 창문 (밖에 남산)
  s += `<rect x="18" y="48" width="372" height="360" fill="#a5672f"/>`;
  s += `<g><clipPath id="winClip"><rect x="34" y="62" width="160" height="330"/><rect x="214" y="62" width="160" height="330"/></clipPath>
    <g clip-path="url(#winClip)">
      <rect x="0" y="40" width="400" height="380" fill="url(#skyR)"/>
      <path d="M0 330 Q60 300 110 250 Q150 222 190 250 Q260 300 400 300 L400 420 L0 420 Z" fill="#7d9a6a"/>
      <path d="M0 345 Q80 320 150 290 Q230 320 400 318 L400 420 L0 420 Z" fill="#6c8a5c"/>
      ${tower(150, 238, 1.15)}
      ${[[0, 352, 60, 70], [52, 340, 40, 80], [92, 360, 50, 60], [150, 348, 46, 72], [200, 336, 58, 84], [262, 356, 44, 64], [308, 344, 66, 76], [360, 352, 50, 68]].map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${['#c9cdd2', '#b6bcc4', '#d8dbdf', '#aeb5be'][i % 4]}"/>`).join('')}
    </g></g>`;
  s += `<rect x="194" y="48" width="20" height="360" fill="#a5672f"/><rect x="18" y="220" width="372" height="12" fill="#a5672f"/>`;
  s += `<path d="M60 100 L110 60 M240 120 L300 66" stroke="#fff" stroke-width="7" opacity=".3" stroke-linecap="round"/>`;
  s += `<rect x="10" y="404" width="388" height="16" fill="#fbfcfd"/><rect x="10" y="420" width="388" height="42" fill="#e6e9ed"/>`;
  s += `<g class="label" transform="translate(98 168)"><rect width="104" height="24" rx="12"/><text x="52" y="17" text-anchor="middle">남산타워 ↓</text></g>`;
  // 오른쪽: 흰 수납장
  s += `<rect x="560" y="110" width="240" height="352" fill="#f2f4f5" stroke="#d9dce1" stroke-width="2"/>`;
  for (const x of [560, 640, 720]) s += `<rect x="${x + 6}" y="118" width="68" height="180" fill="#e3ecef" stroke="#c9d1d6" stroke-width="2"/><rect x="${x + 6}" y="306" width="68" height="150" fill="#fafbfb" stroke="#d9dce1" stroke-width="2"/><rect x="${x + 36}" y="370" width="8" height="18" fill="#aab1ba"/>`;
  s += `<text x="680" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="#8a929d">N ← 북쪽 · 남쪽 →</text>`;
  return s;
}

export function yardBG() {
  let s = `<defs>
    <linearGradient id="skyY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fa8dc"/><stop offset="1" stop-color="#cfe3f3"/></linearGradient>
    <radialGradient id="sunG"><stop offset="0" stop-color="#fffef2"/><stop offset=".25" stop-color="#fff6c4"/><stop offset=".5" stop-color="#ffe680" stop-opacity=".45"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
  </defs>`;
  s += `<rect width="800" height="470" fill="url(#skyY)"/>`;
  s += `<circle cx="740" cy="128" r="90" fill="url(#sunG)"/><circle cx="740" cy="128" r="22" fill="#fffef2"/>`;
  // 학교 건물
  s += `<rect x="0" y="250" width="430" height="220" fill="#efe6d4"/><rect x="0" y="240" width="430" height="14" fill="#c9b99a"/>`;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) s += `<rect x="${18 + c * 52}" y="${270 + r * 48}" width="34" height="28" fill="#9fc3d8" stroke="#8e6a43" stroke-width="2"/>`;
  s += `<path d="M430 470 L430 330 L560 330 L560 470 Z" fill="#7f9e6c"/><circle cx="470" cy="318" r="34" fill="#6c8a5c"/><circle cx="520" cy="324" r="28" fill="#7d9a6a"/>`;
  // 운동장
  s += `<rect y="462" width="800" height="258" fill="#d6b98b"/><rect y="462" width="800" height="8" fill="#c4a678"/>`;
  for (let i = 0; i < 40; i++) s += `<circle cx="${(i * 197) % 800}" cy="${490 + (i * 53) % 220}" r="${1 + i % 3}" fill="#c4a678"/>`;
  s += `<g class="label" transform="translate(640 220)"><rect width="140" height="24" rx="12"/><text x="70" y="17" text-anchor="middle">⛔ 맨눈으로 보지 않기</text></g>`;
  s += `<text x="20" y="500" font-size="15" font-weight="700" fill="#8a6a3a">N ← 북쪽 · 남쪽 →</text>`;
  return s;
}
