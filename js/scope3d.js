// 적도의식 굴절망원경 그림 (CG-4 가대 + 4인치 굴절 경통). 3차원 좌표를 비스듬히 투영해 그린다.
// 세계 좌표 (m): X 북쪽(화면 왼쪽), Y 위, Z 동쪽(보는 사람 쪽)
import { LAT, vec } from './sky.js';

export const VIEW = { OX: 440, OY: 352, S: 300 };
const R = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]);
const norm = a => { const l = len(a) || 1; return mul(a, 1 / l); };
export function P(w) { const { OX, OY, S } = VIEW; return [OX - w[0] * S + w[2] * S * 0.32, OY - (w[1] - 1) * S + w[2] * S * 0.22]; }
const f = v => v.toFixed(1);
const pts = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');

// (az, alt) → 세계 좌표 방향
export const dirW = (az, alt) => { const [E, N, U] = vec(az, alt); return [N, U, E]; };

function cyl(a, b, r, color, extra = '') {
  const A = P(a), B = P(b), w = 2 * r * VIEW.S;
  return `<line x1="${f(A[0])}" y1="${f(A[1])}" x2="${f(B[0])}" y2="${f(B[1])}" stroke="${color}" stroke-width="${f(w)}" ${extra}/>`;
}
function hl(a, b, r, color = '#fff', op = .35) {
  const A = P(a), B = P(b);
  return `<line x1="${f(A[0])}" y1="${f(A[1] - r * VIEW.S * .45)}" x2="${f(B[0])}" y2="${f(B[1] - r * VIEW.S * .45)}" stroke="${color}" stroke-opacity="${op}" stroke-width="${f(r * VIEW.S * .35)}" stroke-linecap="round"/>`;
}
function disk(c, axis, r, fill, stroke = 'none', sw = 0) {
  const a = norm(axis);
  const e1 = norm(cross(a, Math.abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), e2 = cross(a, e1);
  const ps = [];
  for (let i = 0; i < 24; i++) { const t = i / 24 * 2 * Math.PI; ps.push(P(add(c, add(mul(e1, r * Math.cos(t)), mul(e2, r * Math.sin(t)))))); }
  return `<polygon points="${pts(ps)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

/**
 * s: { asm:{legs,tray,head,polar,cw,tube,diag,ep,finder}, az, alt, cwPos, slide, filter, finderCap, clampRA, clampDEC }
 */
export function telescopeSVG(s) {
  const A = s.asm, items = [];
  const put = (z, svg) => items.push([z, svg]);
  const apex = [0, 1.0, 0];
  // ---- 삼각대 ----
  if (A.legs) {
    for (const ang of [0, 120, 240]) {
      const rd = [Math.cos(ang * R), 0, Math.sin(ang * R)];
      const top = add(apex, add([0, -0.03, 0], mul(rd, 0.07)));
      const foot = mul(rd, 0.46);
      const mid = add(top, mul(add(foot, mul(top, -1)), .55));
      const z = foot[2];
      put(z - .001, cyl(top, mid, .024, '#b8bec6') + hl(top, mid, .024) + cyl(mid, foot, .017, '#d9dde2') + hl(mid, foot, .017, '#fff', .5)
        + cyl(add(mid, [0, .03, 0]), add(mid, [0, -.01, 0]), .03, '#e9ecef')
        + cyl(foot, add(foot, [0, -0.012, 0]), .022, '#2f3640'));
      // 다리 고정 나사
      const k = P(add(mid, mul(rd, .03)));
      put(z, `<circle cx="${f(k[0])}" cy="${f(k[1])}" r="5" fill="#2f3640"/>`);
    }
    // 다리 위 머리 (흰 받침)
    put(-.2, cyl(add(apex, [0, -.06, 0]), add(apex, [0, .0, 0]), .085, '#f4f5f6') + disk(apex, [0, 1, 0], .085, '#ffffff', '#c9ced6', 1));
    if (A.tray) {
      const tr = [0, 120, 240].map(a => add([0, .48, 0], mul([Math.cos(a * R), 0, Math.sin(a * R)], .2)));
      const pp = tr.map(P);
      put(-.05, `<polygon points="${pts(pp)}" fill="#f4f5f6" stroke="#c9ced6" stroke-width="2"/>`
        + [0, 1, 2].map(i => { const c = mul(tr[i], .55); c[1] = .485; const q = P(c); return `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="7" fill="#d9dde2" stroke="#9aa2ad"/>`; }).join(''));
      put(-.06, cyl([0, .48, 0], add(apex, [0, -.05, 0]), .008, '#c0c6cd'));
    }
  }
  if (!A.head) return draw(items);

  // ---- 적도의 헤드 ----
  const u = [Math.cos(LAT * R), Math.sin(LAT * R), 0];       // 극축 (북쪽 하늘을 향함)
  const p = dirW(s.az, s.alt);                                 // 경통 방향
  let d = cross(u, p);
  if (len(d) < .08) d = [-Math.sin(LAT * R), Math.cos(LAT * R), 0];
  d = norm(d); if (d[1] < 0) d = mul(d, -1);                   // 경통은 위쪽, 균형추는 아래쪽
  const P0 = add(apex, [0, .1, 0]);
  const C = add(P0, mul(u, .14));
  put(.0, cyl(add(apex, [0, .0, 0]), add(apex, [0, .07, 0]), .07, '#f4f5f6')
    + cyl(add(P0, mul(u, -.11)), add(P0, mul(u, .14)), .058, '#f7f8f9') + hl(add(P0, mul(u, -.11)), add(P0, mul(u, .14)), .058)
    + disk(add(P0, mul(u, -.11)), u, .05, '#2f3640'));
  // 클램프 손잡이 (초록: 잠김 / 주황: 풀림)
  { const q = P(add(P0, [0, .0, .075])); put(.08, `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="8" fill="${s.clampRA ? '#2e7d4f' : '#f08c00'}" stroke="#1f2933" stroke-width="2"/><text x="${f(q[0])}" y="${f(q[1] + 3)}" font-size="8" text-anchor="middle" fill="#fff" font-weight="800">R</text>`); }
  // 적위축
  const decDepth = add(C, mul(d, .05))[2];
  put(decDepth, cyl(add(C, mul(d, -.05)), add(C, mul(d, .13)), .048, '#f7f8f9') + hl(add(C, mul(d, -.05)), add(C, mul(d, .13)), .048)
    + (() => { const q = P(add(C, add(mul(d, .02), [0, 0, .06]))); return `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="8" fill="${s.clampDEC ? '#2e7d4f' : '#f08c00'}" stroke="#1f2933" stroke-width="2"/><text x="${f(q[0])}" y="${f(q[1] + 3)}" font-size="8" text-anchor="middle" fill="#fff" font-weight="800">D</text>`; })());
  // 균형추
  if (A.cw) {
    const end = add(C, mul(d, -.44));
    put(add(C, mul(d, -.2))[2], cyl(add(C, mul(d, -.05)), end, .009, '#c0c6cd') + disk(end, d, .014, '#2f3640'));
    const wc = add(C, mul(d, -s.cwPos));
    put(wc[2] + .001, cyl(add(wc, mul(d, .035)), add(wc, mul(d, -.035)), .068, '#3a414b') + hl(add(wc, mul(d, .035)), add(wc, mul(d, -.035)), .068, '#fff', .2));
  }
  if (!A.tube) return draw(items);

  // ---- 경통 ----
  const Sd = add(C, mul(d, .15));
  const T = add(add(Sd, mul(d, .078)), mul(p, s.slide));
  const B = add(T, mul(p, -.5)), F = add(T, mul(p, .42)), Fd = add(F, mul(p, .2));
  let q = add([0, 1, 0], mul(p, -p[1])); q = len(q) < .1 ? d : norm(q);
  const w = norm(cross(p, q));
  const tz = T[2];
  let tube = cyl(add(Sd, mul(p, -.16)), add(Sd, mul(p, .16)), .02, '#4a525e');              // 도브테일
  tube += cyl(B, F, .057, '#f3f4f6') + hl(B, F, .057);
  tube += cyl(F, Fd, .067, '#2b3a67') + hl(F, Fd, .067, '#fff', .2);                       // 이슬막이
  for (const k of [-.12, .12]) tube += cyl(add(T, mul(p, k - .015)), add(T, mul(p, k + .015)), .066, '#2f3640');
  tube += cyl(B, add(B, mul(p, -.1)), .033, '#2f3640');                                     // 초점 조절부
  { const kn = add(add(B, mul(p, -.05)), mul(w, .05)); const kp = P(kn); tube += `<circle cx="${f(kp[0])}" cy="${f(kp[1])}" r="9" fill="#9aa2ad" stroke="#2f3640" stroke-width="2"/>`; }
  // 앞면: 태양필터 또는 대물렌즈
  tube += s.filter ? disk(add(Fd, mul(p, .012)), p, .074, '#c9ced6', '#f4f5f6', 4) + disk(add(Fd, mul(p, .014)), p, .06, '#8e9aa6')
    : disk(Fd, p, .064, '#1c2a4a', '#2b3a67', 2);
  put(tz, `<g class="tubeHit">${tube}</g>`);
  // 천정미러·접안렌즈
  if (A.diag) {
    const Db = add(B, mul(p, -.12));
    put(tz + .002, cyl(add(B, mul(p, -.1)), Db, .026, '#1f2328') + cyl(Db, add(Db, mul(q, .06)), .026, '#1f2328'));
    if (A.ep) put(tz + .003, cyl(add(Db, mul(q, .06)), add(Db, mul(q, .13)), .021, '#2a2e34') + cyl(add(Db, mul(q, .085)), add(Db, mul(q, .095)), .022, '#9aa2ad'));
  } else if (A.ep) put(tz + .002, cyl(add(B, mul(p, -.1)), add(B, mul(p, -.17)), .021, '#2a2e34'));
  // 파인더
  if (A.finder) {
    const off = add(mul(q, .085), mul(w, .055));
    const Fc = add(add(T, mul(p, -.26)), off);
    let fd = cyl(add(add(T, mul(p, -.24)), mul(off, .5)), add(add(T, mul(p, -.24)), mul(off, .85)), .012, '#2f3640');
    fd += cyl(add(Fc, mul(p, -.11)), add(Fc, mul(p, .1)), .019, '#2f3640') + hl(add(Fc, mul(p, -.11)), add(Fc, mul(p, .1)), .019, '#fff', .25);
    fd += cyl(add(Fc, mul(p, .1)), add(Fc, mul(p, .13)), .023, s.finderCap ? '#d32f2f' : '#2f3640');
    put(Fc[2] + .004, fd);
  }
  return draw(items);
}
function draw(items) { return items.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(''); }
