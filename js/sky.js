// 적도의 계산: 시간각 H·적위 δ ↔ 방위각 az(북=0°, 동=90°)·고도 alt. 위도는 서울.
export const LAT = 37.54;
const R = Math.PI / 180;
const sin = d => Math.sin(d * R), cos = d => Math.cos(d * R);

// 관측 대상 (방위각·고도, 도)
export const TOWER_TIP = { az: 0, alt: 9.85 };          // 남산타워 안테나 끝 (창밖 북쪽)
export const SUN = { az: 186.5, alt: 28.4 };            // 12월 낮 태양 (남쪽)
export const FOV = { main: 1.25, finder: 7 };           // 25 mm 접안렌즈(40배) · 6×30 파인더
export const BEST_FOCUS = { room: 58, sun: 61 };

export function hdToAltAz(H, D) {
  const U = sin(LAT) * sin(D) + cos(LAT) * cos(D) * cos(H);
  const N = cos(LAT) * sin(D) - sin(LAT) * cos(D) * cos(H);
  const E = -cos(D) * sin(H);
  return { az: (Math.atan2(E, N) / R + 360) % 360, alt: Math.asin(Math.max(-1, Math.min(1, U))) / R };
}
export function altAzToHD(az, alt) {
  const sD = sin(LAT) * sin(alt) + cos(LAT) * cos(alt) * cos(az);
  const D = Math.asin(Math.max(-1, Math.min(1, sD))) / R;
  const cH = (sin(alt) - sin(LAT) * sD) / (cos(LAT) * cos(D) || 1e-9);
  const sH = -sin(az) * cos(alt) / (cos(D) || 1e-9);
  return { H: Math.atan2(sH, cH) / R, D };
}
// 방향 벡터 (동 E, 북 N, 위 U)
export const vec = (az, alt) => [sin(az) * cos(alt), cos(az) * cos(alt), sin(alt)];
export function sep(a, b) {
  const p = vec(a.az, a.alt), q = vec(b.az, b.alt);
  return Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) / R;
}
// 시야 가운데(c)에서 본 점(t)의 위치 (도, 오른쪽=동쪽 방향 +, 위 +)
export function offset(c, t) {
  let da = t.az - c.az; da = ((da + 540) % 360) - 180;
  return { x: da * cos(c.alt), y: t.alt - c.alt };
}
export const wrapAz = a => (a % 360 + 360) % 360;

// ---- 적도의 가대의 실제 회전각 → 방향 ----
// ra: 적경축(극축) 회전각, dec: 적위축 회전각 (둘 다 도, 끊김 없이 연속).
// ra=0, dec=90 이 기본 자세(경통이 북극 쪽, 균형추가 아래).
// 세계 좌표: X 북, Y 위, Z 동. u 극축, d 적위축(경통 쪽 +, 균형추 쪽 −), p 경통 방향.
export function mount(ra, dec) {
  const L = LAT * R, t = ra * R, s = dec * R;
  const u = [Math.cos(L), Math.sin(L), 0];
  const d = [-Math.sin(L) * Math.cos(t), Math.cos(L) * Math.cos(t), Math.sin(t)];
  const w = [-Math.sin(t) * Math.sin(L), Math.sin(t) * Math.cos(L), -Math.cos(t)];
  const p = [0, 1, 2].map(i => Math.sin(s) * u[i] + Math.cos(s) * w[i]);
  const alt = Math.asin(Math.max(-1, Math.min(1, p[1]))) / R;
  const az = (Math.atan2(p[2], p[0]) / R + 360) % 360;
  return { u, d, p, az, alt };
}
// 원하는 방향(az, alt)을 가리키는 두 가대 자세 (같은 방향, 자오선 양쪽) — [{ra, dec}, {ra, dec}]
export function mountFor(az, alt) {
  const L = LAT * R, v = vec(az, alt), g = [v[1], v[2], v[0]];          // 세계 좌표 [N, U, E]
  const u = [Math.cos(L), Math.sin(L), 0];
  const t1 = Math.atan2(-(Math.cos(L) * g[1] - Math.sin(L) * g[0]), g[2]);
  return [t1, t1 + Math.PI].map(t => {
    const w = [-Math.sin(t) * Math.sin(L), Math.sin(t) * Math.cos(L), -Math.cos(t)];
    const gu = g[0] * u[0] + g[1] * u[1], gw = g[0] * w[0] + g[1] * w[1] + g[2] * w[2];
    return { ra: t / R, dec: Math.atan2(gu, gw) / R };
  });
}
