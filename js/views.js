// 접안렌즈·파인더로 본 모습. 각도(도) 단위로 경치를 그때그때 그려서 배율이 커져도 또렷하다.
// 굴절망원경 + 천정미러: 위아래는 그대로, 좌우가 뒤집힘 / 직시형 파인더: 상하좌우가 모두 뒤집힘(180° 회전)
import { offset, SUN, TOWER_TIP } from './sky.js';

const SUN_R = 0.267;
export const SPOTS = [ // 태양 반지름 단위 위치 (x 동쪽+, y 위+), 크기
  { x: .38, y: -.18, r: .07, name: '흑점 무리 1' },
  { x: -.42, y: .3, r: .045, name: '흑점 무리 2' },
];

function ridge(a) { // 남산 능선 고도 (방위각 a)
  return Math.max(1.1, 4.3 - 0.03 * a * a - 0.16 * Math.abs(a)) + 0.06 * Math.sin(a * 7.3) + 0.04 * Math.sin(a * 17.1 + 1);
}
function city(ctx, X, Y, k) {
  for (let i = -60; i < 60; i++) {
    const a0 = i * 0.7, w = 0.45 + ((i * 37) % 5) * 0.06, h = 1.2 + ((i * 53) % 7) * 0.32;
    const x = X(a0), y = Y(h), ww = w * k, hh = Y(0) - y;
    if (x > 600 || x + ww < -600) continue;
    ctx.fillStyle = ['#c9cdd2', '#b6bcc4', '#d8dbdf', '#aeb5be', '#c2c6cc'][(i + 60) % 5];
    ctx.fillRect(x, y, ww, hh);
    if (k > 60) { ctx.fillStyle = 'rgba(80,100,120,.45)'; for (let r = .2; r < h - .15; r += .25) for (let c = .06; c < w - .08; c += .12) ctx.fillRect(X(a0 + c), Y(r + .1), .05 * k, .1 * k); }
  }
}
function towerDraw(ctx, X, Y, k) {
  const shaft = [[-.18, 4.2], [-.13, 7.6], [.13, 7.6], [.18, 4.2]];
  ctx.fillStyle = '#e9ecef'; ctx.beginPath(); shaft.forEach(([a, h], i) => i ? ctx.lineTo(X(a), Y(h)) : ctx.moveTo(X(a), Y(h))); ctx.fill();
  ctx.fillStyle = '#cfd4da'; ctx.fillRect(X(.05), Y(7.6), .06 * k, Y(4.2) - Y(7.6));
  // 전망대
  ctx.fillStyle = '#f4f5f6'; ctx.strokeStyle = '#9aa2ad'; ctx.lineWidth = Math.max(1, k * .01);
  ctx.beginPath(); ctx.moveTo(X(-.46), Y(7.7)); ctx.lineTo(X(-.5), Y(8.05)); ctx.quadraticCurveTo(X(0), Y(8.5), X(.5), Y(8.05)); ctx.lineTo(X(.46), Y(7.7)); ctx.quadraticCurveTo(X(0), Y(7.45), X(-.46), Y(7.7)); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#5d738f'; ctx.fillRect(X(-.47), Y(7.98), .94 * k, .1 * k);
  if (k > 100) { ctx.fillStyle = '#8fa6bf'; for (let a = -.44; a < .44; a += .05) ctx.fillRect(X(a), Y(7.96), .025 * k, .06 * k); }
  // 안테나
  ctx.fillStyle = '#f4f5f6'; ctx.beginPath(); ctx.moveTo(X(-.06), Y(8.35)); ctx.lineTo(X(-.03), Y(9.6)); ctx.lineTo(X(.03), Y(9.6)); ctx.lineTo(X(.06), Y(8.35)); ctx.fill();
  ctx.fillStyle = '#d23c3c';
  for (const [h0, h1] of [[8.85, 9.0], [9.25, 9.38]]) { const wa = .055 - (h0 - 8.35) * .02; ctx.fillRect(X(-wa), Y(h1), 2 * wa * k, (h1 - h0) * k); }
  ctx.fillRect(X(-.018), Y(TOWER_TIP.alt), .036 * k, (TOWER_TIP.alt - 9.6) * k);
  if (k > 150) { ctx.fillStyle = '#ff6b5a'; ctx.beginPath(); ctx.arc(X(0), Y(TOWER_TIP.alt + .01), .012 * k, 0, 7); ctx.fill(); }
}

/**
 * o: { center:{az,alt}, fov, kind:'main'|'finder', world:'room'|'sun', blur, filter, capped }
 * 반환: 화면 좌표 → 하늘 위치 변환 함수
 */
const OFF = {};
function offCtx(W, H) {
  const key = W + 'x' + H;
  if (!OFF[key]) { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; OFF[key] = cv.getContext('2d'); }
  return OFF[key];
}
export function drawView(ctx, W, H, o) {
  const k = W / o.fov, c = o.center;
  const toSky = (x, y) => {
    let dx = (x - W / 2) / k, dy = -(y - H / 2) / k;
    if (o.kind === 'main') dx = -dx; else { dx = -dx; dy = -dy; }
    return { x: dx, y: dy };
  };
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, 7); ctx.clip();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (o.capped) { ctx.restore(); ring(ctx, W, H); label(ctx, W, H, '덮개가 씌워져 있어요'); return toSky; }
  const near = o.world === 'sun' ? (() => { const d = offset(c, SUN); return Math.hypot(d.x, d.y); })() : 99;
  if (o.world === 'sun' && !o.filter && near < o.fov * .5 + 3) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.restore(); ring(ctx, W, H); label(ctx, W, H, '⛔ 눈부심 — 실명 위험!', '#b3261e'); return toSky;
  }
  // 장면은 오프스크린에 한 번 그리고, 흐림(초점)은 마지막에 한 번만 적용한다 (느린 기기 대비)
  const q = offCtx(W, H);
  q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, W, H);
  q.translate(W / 2, H / 2);
  if (o.kind === 'main') q.scale(-1, 1); else q.rotate(Math.PI);
  const X = a => offset(c, { az: a, alt: c.alt }).x * k;
  const Xa = (a, h) => offset(c, { az: a, alt: h }).x * k;
  const Y = h => -(h - c.alt) * k;
  if (o.world === 'room') {
    const g = q.createLinearGradient(0, Y(14), 0, Y(0)); g.addColorStop(0, '#a9cce4'); g.addColorStop(1, '#e3eaee');
    q.fillStyle = g; q.fillRect(-W, -H, W * 2, H * 2);
    // 먼 능선
    q.fillStyle = '#9fb3a0'; q.beginPath(); q.moveTo(X(-60), Y(-1));
    for (let a = -60; a <= 60; a += .25) q.lineTo(X(a), Y(2.2 + .5 * Math.sin(a * .21) + .2 * Math.sin(a * .9)));
    q.lineTo(X(60), Y(-1)); q.fill();
    // 남산
    q.fillStyle = '#6f8f5f'; q.beginPath(); const ca = ((c.az + 540) % 360) - 180, a0 = Math.max(-30, ca - o.fov - 1), a1 = Math.min(30, ca + o.fov + 1);
    q.moveTo(X(a0), Y(-1));
    const st = Math.max(.01, Math.min(.2, 2 / k));
    for (let a = a0; a <= a1; a += st) q.lineTo(X(a), Y(ridge(a)));
    q.lineTo(X(a1), Y(-1)); q.fill();
    if (k > 40) { q.fillStyle = '#5c7d4f'; for (let a = -8; a <= 8; a += .09) { if (Math.abs(a - ca) > o.fov + .5) continue; const h = ridge(a) - .05 - ((a * 31) % 1 + 1) % 1 * .25; q.beginPath(); q.arc(X(a), Y(h), .07 * k, 0, 7); q.fill(); } }
    towerDraw(q, a => Xa(a, 8), Y, k);
    city(q, a => Xa(a, 1.5), Y, k);
  } else {
    if (o.filter) {
      q.fillStyle = '#000'; q.fillRect(-W, -H, W * 2, H * 2);
      const d = offset(c, SUN), sx = d.x * k, sy = -d.y * k, r = SUN_R * k;
      const g = q.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, '#ffd27a'); g.addColorStop(.7, '#f6a93b'); g.addColorStop(.95, '#d9771f'); g.addColorStop(1, '#b85a12');
      q.fillStyle = g; q.beginPath(); q.arc(sx, sy, r, 0, 7); q.fill();
      for (const S of SPOTS) {
        const x = sx + S.x * r, y = sy - S.y * r;
        q.fillStyle = 'rgba(120,50,10,.75)'; q.beginPath(); q.ellipse(x, y, S.r * r * 1.9, S.r * r * 1.4, .4, 0, 7); q.fill();
        q.fillStyle = '#2a1206'; q.beginPath(); q.arc(x, y, S.r * r * .8, 0, 7); q.fill();
        q.beginPath(); q.arc(x + S.r * r * 1.6, y + S.r * r * .6, S.r * r * .35, 0, 7); q.fill();
      }
    } else {
      const g = q.createLinearGradient(0, -H, 0, H); g.addColorStop(0, '#5f9bd1'); g.addColorStop(1, '#a9cbe8');
      q.fillStyle = g; q.fillRect(-W, -H, W * 2, H * 2);
    }
  }
  ctx.filter = o.blur > .3 ? `blur(${o.blur.toFixed(1)}px)` : 'none';
  ctx.drawImage(q.canvas, 0, 0);
  ctx.filter = 'none';
  ctx.translate(W / 2, H / 2);
  if (o.kind === 'main') ctx.scale(-1, 1); else ctx.rotate(Math.PI);
  if (o.kind === 'finder') {
    ctx.strokeStyle = o.world === 'sun' && o.filter ? '#888' : 'rgba(20,20,20,.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-W, 0); ctx.lineTo(W, 0); ctx.moveTo(0, -H); ctx.lineTo(0, H); ctx.stroke();
  }
  ctx.restore();
  ring(ctx, W, H);
  return toSky;
}
function ring(ctx, W, H) {
  const g = ctx.createRadialGradient(W / 2, H / 2, W * .38, W / 2, H / 2, W / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
  ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H / 2, W / 2 - 2, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.restore();
}
function label(ctx, W, H, t, col = '#9aa2ad') {
  ctx.save(); ctx.fillStyle = col; ctx.font = `bold ${Math.round(W / 16)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(t, W / 2, H / 2 + W / 40); ctx.restore();
}
export { SUN_R };
