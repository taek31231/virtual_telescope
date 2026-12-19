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
