// 천체망원경: ① 조립 → ② 초점·파인더 맞추기(남산타워) → ③ 태양 관측(태양필터) → ④ 정리(분해)
import { LAT, TOWER_TIP, SUN, FOV, BEST_FOCUS, sep, offset, mount, mountFor } from './sky.js';
import { telescopeSVG } from './scope3d.js';
import { roomBG, yardBG } from './scenes.js';
import { drawView, SPOTS, SUN_R } from './views.js';
import { toast } from './toast.js';
import { phoneDock } from './phone.js';

phoneDock([]);   // 휴대폰: <html class="phone"> 만 붙이고, 배치는 CSS 가 그림 아래로 바꾼다

const $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEY = 'telescope.v1';
const HOME = { ra: 0, dec: 90 };                      // 경통이 북극 쪽, 균형추가 아래인 기본 자세
const PHASES = ['', '조립', '초점·파인더', '태양 관측', '정리'];

function fresh() {
  return { phase: 1, asm: { legs: 0, tray: 0, head: 0, polar: 0, cw: 0, tube: 0, diag: 0, ep: 0, finder: 0 },
    balRA: false, balDEC: false, cwPos: .34, slide: .08, clampRA: true, clampDEC: true, hold: false,
    ra: HOME.ra, dec: HOME.dec, az: 0, alt: LAT, focus: 30, fOff: { x: 2.1, y: -1.5 }, p2: false,
    filterChecked: false, filter: false, finderCap: false, spots: [], p3: false,
    dis: {}, mistakes: {}, finished: false, p1: false };
}
let st;
try { st = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { st = fresh(); }
if (typeof st.ra !== 'number' || typeof st.dec !== 'number') { st.ra = HOME.ra; st.dec = HOME.dec; }
{ const m = mount(st.ra, st.dec); st.az = m.az; st.alt = m.alt; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 무시 */ } };

/* ---------- 실수 ---------- */
const MISTAKE = {
  noTray: ['warn', '트레이 없이 헤드를 올렸어요. 다리가 접히며 넘어질 수 있어요.', '다리를 편 뒤 트레이를 먼저 끼워요.'],
  tubeNoCW: ['danger', '균형추 없이 경통을 올리려 했어요. 가대가 한쪽으로 확 돌아가 넘어질 수 있어요!', '균형추를 먼저 달고 경통을 올려요.'],
  tubeUnlocked: ['danger', '클램프가 풀린 채로 경통을 올리려 했어요. 경통이 돌아가며 떨어질 수 있어요!', '두 클램프를 잠근 뒤 올려요.'],
  swing: ['warn', '경통을 잡지 않고 클램프를 풀어서 경통이 확 돌아갔어요.', '클램프를 풀 때는 한 손으로 경통을 꼭 잡아요.'],
  forceLocked: ['warn', '클램프를 잠근 채 경통을 힘으로 돌리려 했어요. 기어가 상해요.', '크게 움직일 땐 클램프를 풀고, 잠근 뒤엔 미동 손잡이를 써요.'],
  sunNoFilter: ['danger', '태양필터 없이 경통을 태양 쪽으로 돌렸어요! 눈을 잃을 수 있고, 접안부가 타요.', '태양 쪽으로 돌리기 전에 대물렌즈 앞에 태양필터를 단단히 끼워요.'],
  finderSun: ['danger', '파인더 덮개를 벗긴 채 태양 쪽으로 돌렸어요! 파인더로 모인 햇빛이 눈과 피부를 태워요.', '태양을 볼 때는 파인더에 덮개를 씌워요(또는 떼어 내요).'],
  filterOff: ['danger', '태양을 향한 채로 태양필터를 빼려 했어요!', '먼저 경통을 태양에서 돌린 뒤 필터를 빼요.'],
  filterUnchecked: ['warn', '점검하지 않은 태양필터를 끼우려 했어요.', '끼우기 전에 필터에 흠집·바늘구멍이 없는지 확인해요.'],
  cwFirst: ['danger', '경통을 단 채로 균형추를 빼려 했어요. 경통 쪽으로 넘어갈 수 있어요!', '분해는 조립의 역순: 경통을 먼저 내리고 균형추를 빼요.'],
};
function mistake(k) {
  const [lv, text] = MISTAKE[k];
  toast(lv, text);
  const m = st.mistakes[k] || { count: 0 }; m.count++; st.mistakes[k] = m; save();
}

/* ---------- 균형 ---------- */
const cwBal = () => .22 + .02 * st.asm.diag + .01 * st.asm.ep + .015 * st.asm.finder;
const slideBal = () => -.025 * st.asm.diag - .015 * st.asm.ep + .01 * st.asm.finder;
const eRA = () => st.cwPos - cwBal(), eDEC = () => st.slide - slideBal();
const TOL = { ra: .012, dec: .01 };
const balanced = () => st.balRA && st.balDEC;

/* ---------- 장면 ---------- */
const svgEl = $('sceneSvg');
let pose = null;   // 경통이 확 돌아간 순간의 임시 자세
function drawScene() {
  const bgKey = st.phase <= 2 ? 'room' : 'yard';
  if (svgEl.dataset.bg !== bgKey) { $('bg').innerHTML = bgKey === 'room' ? roomBG() : yardBG(); svgEl.dataset.bg = bgKey; }
  const p = pose || st;
  $('scope').innerHTML = telescopeSVG({ asm: st.asm, ra: p.ra, dec: p.dec, cwPos: st.cwPos, slide: st.slide, filter: st.filter, finderCap: st.finderCap, clampRA: st.clampRA, clampDEC: st.clampDEC });
  let ex = '';
  if (st.phase === 3 && st.asm.tube) {
    // 경통 그림자: 태양을 정확히 향하면 가장 작은 원이 된다
    const d = offset(st, SUN), s = Math.hypot(d.x, d.y), L = Math.min(90, s * 6), ang = Math.atan2(-d.y, d.x) * 180 / Math.PI;
    ex += `<g transform="translate(640 600)"><rect x="-110" y="-70" width="220" height="130" rx="10" fill="#fff" stroke="#c9ced6"/>
      <text x="0" y="-48" text-anchor="middle" font-size="14" font-weight="700" fill="#1f2933">경통 그림자 (바닥의 흰 종이)</text>
      <g transform="rotate(${ang.toFixed(1)})"><ellipse cx="${(L / 2).toFixed(1)}" cy="0" rx="${(16 + L / 2).toFixed(1)}" ry="16" fill="#3a414b" opacity=".75"/></g>
      <text x="0" y="50" text-anchor="middle" font-size="12" fill="#4b5563">${s < .6 ? '✓ 그림자가 가장 작은 원 → 태양을 향함' : '그림자가 작고 동그래지게 맞춰요'}</text></g>`;
  }
  if (st.hold) ex += `<g transform="translate(610 112)"><rect width="170" height="40" rx="20" fill="#fff3bf" stroke="#c99700"/><text x="85" y="26" text-anchor="middle" font-size="15" font-weight="700">✋ 경통을 잡고 있음</text></g>`;
  $('extra').innerHTML = ex;
}

/* ---------- 단계 탭 ---------- */
const unlocked = i => i === 1 || (i === 2 && p1Done()) || (i === 3 && st.p2) || (i === 4 && st.p3);
function renderTabs() {
  $('tabs').innerHTML = [1, 2, 3, 4].map(i => `<button data-i="${i}" class="${st.phase === i ? 'cur' : ''} ${done(i) ? 'done' : ''}" ${unlocked(i) ? '' : 'disabled'}><b>${done(i) ? '✓' : i}</b><span>${PHASES[i]}</span></button>`).join('');
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) go(+b.dataset.i); });
const done = i => i === 1 ? p1Done() : i === 2 ? st.p2 : i === 3 ? st.p3 : st.finished;
function go(i) {
  st.phase = i; pose = null;
  if (i === 3 && !st.p3) setMount(HOME.ra, HOME.dec, true);
  save(); $('toasts').innerHTML = ''; renderTabs(); buildPanel(); update();
}

/* ---------- ① 조립 ---------- */
const STEPS1 = [
  { id: 'legs', ico: '🦵', t: '삼각대 다리 펴기 · 높이 맞추고 다리 나사 조이기' },
  { id: 'tray', ico: '🔺', t: '액세서리 트레이 끼우기 (다리 벌어짐 고정)' },
  { id: 'head', ico: '⚙️', t: '적도의 헤드를 올리고 고정 손잡이 조이기' },
  { id: 'polar', ico: '🧭', t: '위도 눈금을 37.5°에, N 표시를 북쪽으로' },
  { id: 'cw', ico: '⚖️', t: '균형추 봉 끼우고 균형추 달기 (봉 끝 멈춤 나사 확인)' },
  { id: 'tube', ico: '🔭', t: '경통을 안장에 올리고 고정 나사 조이기' },
  { id: 'diag', ico: '📐', t: '천정미러 끼우기' },
  { id: 'ep', ico: '👁️', t: '저배율 접안렌즈(25 mm) 끼우기' },
  { id: 'finder', ico: '🎯', t: '파인더 달기' },
];
const ORDER1 = ['cw', 'polar', 'tube', 'legs', 'finder', 'head', 'ep', 'tray', 'diag'];   // 카드는 섞어서 보여 준다
const p1Done = () => st.p1 || (st.p1 = STEPS1.every(s => st.asm[s.id]) && balanced());
function doStep1(id) {
  const a = st.asm;
  if (a[id]) return;
  const need = { tray: 'legs', head: 'legs', polar: 'head', cw: 'head', tube: 'head', diag: 'tube', finder: 'tube', ep: 'diag' }[id];
  if (need && !a[need]) {
    if (id === 'tube' && a.head && !a.cw) { mistake('tubeNoCW'); return; }
    const name = STEPS1.find(s => s.id === need).t.split(' ')[0];
    toast('tip', id === 'ep' ? '천정미러를 먼저 끼워야 접안렌즈를 꽂을 수 있어요.' : `먼저 「${STEPS1.find(s => s.id === need).t}」를 해요.`);
    return;
  }
  if (id === 'tube' && !a.cw) { mistake('tubeNoCW'); return; }
  if (id === 'tube' && (!st.clampRA || !st.clampDEC)) { mistake('tubeUnlocked'); return; }
  if (id === 'head' && !a.tray) mistake('noTray');
  a[id] = 1;
  if (['diag', 'ep', 'finder'].includes(id)) { st.balRA = st.balDEC = false; }
  save();
  toast('ok', { legs: '삼각대를 폈어요. 다리 길이를 같게 하고 나사를 꼭 조여요.', tray: '트레이로 다리가 벌어진 채 고정됐어요.', head: '헤드를 올렸어요.', polar: '극축이 북쪽 하늘(북극성 쪽)을 향해요. 별을 따라가려면 필요해요.', cw: '균형추를 달았어요. 봉 끝 멈춤 나사가 균형추가 빠지는 걸 막아요.', tube: '경통을 올렸어요. 안장 나사를 꼭 조였는지 손으로 흔들어 확인해요.', diag: '천정미러를 끼웠어요. 하늘 높은 곳도 편하게 볼 수 있어요.', ep: '저배율 접안렌즈부터! 시야가 넓어 대상을 찾기 쉬워요.', finder: '파인더를 달았어요. 다음 단계에서 경통과 방향을 맞춰요.' }[id]);
  update();
}

/* ---------- 클램프·잡기 ---------- */
function toggleClamp(which) {
  const k = which === 'ra' ? 'clampRA' : 'clampDEC';
  if (!st.asm.tube) { st[k] = !st[k]; save(); update(); return; }
  if (st[k]) { // 풀기
    const off = which === 'ra' ? Math.abs(eRA()) > TOL.ra : Math.abs(eDEC()) > TOL.dec;
    if (!st.hold && off) {
      mistake('swing');
      // 무거운 쪽으로 중력에 끌려 확 돌아갔다가(가속), 손으로 붙잡아 되돌린다
      const amt = which === 'ra' ? (eRA() > 0 ? 1 : -1) * 38 : (eDEC() > 0 ? -1 : 1) * 30;
      swingAnim(which, amt);
      return;
    }
    st[k] = false;
    if (st.phase === 1) toast('tip', which === 'ra' ? '경통을 잡은 채 RA 클램프를 풀었어요. 아래 막대가 가운데 오게 균형추를 옮겨요.' : 'DEC 클램프를 풀었어요. 막대가 가운데 오게 경통을 앞뒤로 밀어요.');
  } else {
    st[k] = true;
    if (st.phase === 1) {
      if (which === 'ra' && Math.abs(eRA()) <= TOL.ra && !st.balRA) { st.balRA = true; toast('ok', 'RA(적경) 균형 완료!'); }
      if (which === 'dec' && Math.abs(eDEC()) <= TOL.dec && !st.balDEC) { st.balDEC = true; toast('ok', 'DEC(적위) 균형 완료!'); }
    }
  }
  save(); update();
}

/* ---------- 경통 움직이기 (적경축·적위축 회전각으로, 끊김 없이) ---------- */
let lastSafe = { ra: st.ra, dec: st.dec };
function setMount(ra, dec, quiet) {
  st.ra = wrap180(ra); st.dec = wrap180(dec);
  const m = mount(st.ra, st.dec); st.az = m.az; st.alt = m.alt;
  if (!quiet) return safety();
  lastSafe = { ra: st.ra, dec: st.dec }; return true;
}
function moveHD(dRA, dDEC) { setMount(st.ra + dRA, st.dec + dDEC); }
const finderCenter = () => ({ az: st.az + st.fOff.x / Math.cos(st.alt * Math.PI / 180), alt: st.alt + st.fOff.y });
function safety() {
  if (st.phase === 3) {
    const near = Math.min(sep(st, SUN), sep(finderCenter(), SUN)) < 12;
    const bad = near && !st.filter ? 'sunNoFilter' : near && !st.finderCap && st.asm.finder ? 'finderSun' : null;
    if (bad) { mistake(bad); setMount(lastSafe.ra, lastSafe.dec, true); endDrag(); return false; }
  }
  lastSafe = { ra: st.ra, dec: st.dec }; return true;
}
function swingAnim(which, amt) {
  const k = which === 'ra' ? 'ra' : 'dec', base = { ra: st.ra, dec: st.dec }, t0 = performance.now();
  const step = now => {
    const t = (now - t0) / 1000;
    // 0~0.45초: 중력 가속으로 돌아감, 0.45~0.8초: 멈춰 흔들림, 0.8~1.4초: 붙잡아 되돌림
    let f = t < .45 ? (t / .45) ** 2 : t < .8 ? 1 + .06 * Math.sin((t - .45) * 30) * (1 - (t - .45) / .35) : t < 1.4 ? 1 - (1 - Math.cos((t - .8) / .6 * Math.PI)) / 2 : 0;
    pose = { ...base, [k]: base[k] + amt * f };
    drawScene();
    if (t < 1.4) requestAnimationFrame(step); else { pose = null; update(); }
  };
  requestAnimationFrame(step);
}
// 끌기: 손 방향(좌우=방위, 위아래=고도)으로 목표를 정하면, 가대가 실제 두 축을 돌려 부드럽게 따라간다.
let drag = null, dragRAF = 0;
const wrap180 = a => ((a % 360) + 540) % 360 - 180;
svgEl.addEventListener('pointerdown', e => {
  if (!st.asm.tube || st.phase === 1 || st.phase === 4) return;
  if (!e.target.closest('#scope')) return;
  if (st.clampRA || st.clampDEC) { mistake('forceLocked'); return; }
  drag = { x: e.clientX, y: e.clientY, az: st.az, alt: st.alt, goal: { az: st.az, alt: st.alt }, branch: null };
  svgEl.setPointerCapture(e.pointerId);
  if (!dragRAF) dragRAF = requestAnimationFrame(dragStep);
});
svgEl.addEventListener('pointermove', e => {
  if (!drag) return;
  const k = 800 / svgEl.getBoundingClientRect().width;
  drag.goal = { az: drag.az + (e.clientX - drag.x) * k * .25, alt: Math.max(-5, Math.min(88, drag.alt - (e.clientY - drag.y) * k * .25)) };
});
function dragStep() {
  dragRAF = 0;
  if (!drag) return;
  const sols = mountFor(drag.goal.az, drag.goal.alt);
  const dist = q => Math.abs(wrap180(q.ra - st.ra)) + Math.abs(wrap180(q.dec - st.dec));
  // 처음 고른 쪽(자오선 한쪽)을 유지 — 다른 쪽이 훨씬 가까울 때만 바꾼다
  let i = dist(sols[0]) <= dist(sols[1]) ? 0 : 1;
  if (drag.branch !== null && i !== drag.branch && dist(sols[i]) > dist(sols[drag.branch]) - 60) i = drag.branch;
  drag.branch = i;
  const q = sols[i], dRA = wrap180(q.ra - st.ra), dDEC = wrap180(q.dec - st.dec);
  if (Math.abs(dRA) + Math.abs(dDEC) > .01) {
    const lim = v => Math.max(-3, Math.min(3, v * .3));            // 한 프레임 최대 3° — 묵직하게 따라옴
    if (setMount(st.ra + lim(dRA), st.dec + lim(dDEC))) dirty();
  }
  if (drag) dragRAF = requestAnimationFrame(dragStep);
}
const endDrag = () => { if (drag) { drag = null; save(); update(); } };
svgEl.addEventListener('pointerup', endDrag);
svgEl.addEventListener('pointercancel', endDrag);

// 누르고 있는 동안 계속 (점점 빨라짐)
function holdBtn(el, fn) {
  let t = null, n = 0;
  const stop = () => { if (t) { clearInterval(t); t = null; save(); update(); } };
  el.addEventListener('pointerdown', e => { e.preventDefault(); n = 0; fn(1); dirty(); t = setInterval(() => { n++; fn(n > 30 ? 8 : n > 15 ? 4 : n > 6 ? 2 : 1); dirty(); }, 60); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, stop);
}

/* ---------- 패널 ---------- */
const clampBtns = () => `<div class="clamps">
  <button id="cRA" class="tog"></button><button id="cDEC" class="tog"></button>
  <button id="holdT" class="tog"></button></div>`;
const padHTML = () => `<div class="pad">
  <div class="padBox"><b>미동 손잡이</b>
    <div class="arrows"><button data-m="dec+">DEC ▲</button><button data-m="ra-">◀ RA</button><button data-m="ra+">RA ▶</button><button data-m="dec-">DEC ▼</button></div></div>
  <div class="padBox"><b>초점 손잡이</b><div class="arrows two"><button data-f="-">◀ 안으로</button><button data-f="+">밖으로 ▶</button></div><div class="meter"><i id="focusBar"></i></div></div>
</div>`;
function buildPanel() {
  const P = $('panel');
  if (st.phase === 1) {
    P.innerHTML = `<h2>① 조립하기</h2><p class="lead">카드를 <b>알맞은 순서</b>로 눌러 조립해요. 순서가 틀리면 위험해요!</p>
      <div class="cards">${ORDER1.map(id => { const s = STEPS1.find(x => x.id === id); return `<button class="card" data-s="${id}"><span>${s.ico}</span>${s.t}</button>`; }).join('')}</div>
      <div id="balBox" class="balBox"></div>
      <div id="p1Next" class="row"></div>`;
    P.querySelectorAll('[data-s]').forEach(b => b.onclick = () => doStep1(b.dataset.s));
  } else if (st.phase === 2) {
    P.innerHTML = `<h2>② 초점 · 파인더 맞추기</h2><p class="lead">창밖 <b>남산타워 안테나 끝</b>으로 초점을 맞추고, 파인더를 경통과 같은 곳을 보게 맞춰요.</p>
      <div class="views"><figure><canvas id="cvMain" width="360" height="360"></canvas><figcaption>접안렌즈 (40배)</figcaption></figure>
        <figure><canvas id="cvFinder" width="360" height="360"></canvas><figcaption>파인더 (6배)</figcaption></figure></div>
      ${clampBtns()}${padHTML()}
      <div class="padBox"><b>파인더 조정 나사</b> <small>(경통은 그대로 두고 파인더만 움직여요)</small>
        <div class="arrows"><button data-s2="up">위 나사 ▲</button><button data-s2="left">◀ 옆 나사</button><button data-s2="right">옆 나사 ▶</button><button data-s2="down">위 나사 ▼</button></div></div>
      <ol id="checks" class="checks"></ol><div id="p2Next" class="row"></div>`;
  } else if (st.phase === 3) {
    P.innerHTML = `<h2>③ 태양 관측</h2><p class="lead">운동장에 나왔어요. <b>태양필터 → 파인더 덮개 → 그림자로 겨냥</b> 순서를 꼭 지켜요.</p>
      <div class="sunBtns"><button id="chkFilter" class="tog"></button><button id="filterT" class="tog"></button><button id="capT" class="tog"></button></div>
      <div class="views"><figure><canvas id="cvMain" width="360" height="360"></canvas><figcaption>접안렌즈 (흑점을 눌러요)</figcaption></figure>
        <figure><canvas id="cvFinder" width="360" height="360"></canvas><figcaption>파인더</figcaption></figure></div>
      ${clampBtns()}${padHTML()}
      <ol id="checks" class="checks"></ol><div id="p3Next" class="row"></div>`;
    $('chkFilter').onclick = () => { st.filterChecked = true; save(); toast('ok', '필터를 빛에 비춰 봤어요: 흠집·바늘구멍 없음 ✓ 틀이 헐겁지 않음 ✓'); update(); };
    $('filterT').onclick = () => {
      if (st.filter) { if (sep(st, SUN) < 12) { mistake('filterOff'); return; } st.filter = false; }
      else { if (!st.filterChecked) { mistake('filterUnchecked'); return; } st.filter = true; toast('ok', '대물렌즈 앞에 태양필터를 단단히 끼웠어요. 바람에 빠지지 않는지 흔들어 확인해요.'); }
      save(); update();
    };
    $('capT').onclick = () => {
      if (st.finderCap && Math.min(sep(st, SUN), sep(finderCenter(), SUN)) < 12) { mistake('finderSun'); return; }
      st.finderCap = !st.finderCap; save(); update();
    };
  } else {
    P.innerHTML = `<h2>④ 정리하기</h2><p class="lead">분해는 <b>조립의 역순</b>이에요. 알맞은 순서로 카드를 눌러요.</p>
      <div class="cards">${ORDER4.map(id => { const s = STEPS4.find(x => x.id === id); return `<button class="card" data-d="${id}"><span>${s.ico}</span>${s.t}</button>`; }).join('')}</div>`;
    P.querySelectorAll('[data-d]').forEach(b => b.onclick = () => doStep4(b.dataset.d));
  }
  if (st.phase === 2 || st.phase === 3) {
    $('cRA').onclick = () => toggleClamp('ra'); $('cDEC').onclick = () => toggleClamp('dec');
    $('holdT').onclick = () => { st.hold = !st.hold; save(); update(); };
    P.querySelectorAll('[data-m]').forEach(b => holdBtn(b, m => {
      if (b.dataset.m.startsWith('ra') && !st.clampRA) return;
      if (b.dataset.m.startsWith('dec') && !st.clampDEC) return;
      const v = .015 * m;
      ({ 'ra+': () => moveHD(-v, 0), 'ra-': () => moveHD(v, 0), 'dec+': () => moveHD(0, v * decUp()), 'dec-': () => moveHD(0, -v * decUp()) })[b.dataset.m]();
    }));
    P.querySelectorAll('[data-f]').forEach(b => holdBtn(b, m => { st.focus = Math.max(0, Math.min(100, st.focus + (b.dataset.f === '+' ? .4 : -.4) * m)); }));
    P.querySelectorAll('[data-s2]').forEach(b => holdBtn(b, m => {
      const v = .02 * m, d = b.dataset.s2;
      if (!finderTipShown && !checks2()[3].ok) { finderTipShown = true; toast('tip', '먼저 안테나 끝을 접안렌즈 가운데에 맞추고 클램프를 잠근 뒤 파인더를 조정해요.'); }
      if (d === 'up') st.fOff.y -= v; if (d === 'down') st.fOff.y += v; if (d === 'left') st.fOff.x += v; if (d === 'right') st.fOff.x -= v;
    }));
    const cvM = $('cvMain');
    cvM.addEventListener('click', e => {
      if (st.phase !== 3 || !toSkyMain) return;
      const r = cvM.getBoundingClientRect(), x = (e.clientX - r.left) * cvM.width / r.width, y = (e.clientY - r.top) * cvM.height / r.height;
      const q = toSkyMain(x, y), d = offset(st, SUN);
      const hit = SPOTS.findIndex(S => Math.hypot(q.x - (d.x + S.x * SUN_R), q.y - (d.y + S.y * SUN_R)) < Math.max(.025, S.r * SUN_R * 2.2));
      if (hit < 0) { toast('tip', '흑점(어두운 점)을 정확히 눌러요.'); return; }
      if (!st.spots.includes(hit)) { st.spots.push(hit); save(); toast('ok', `${SPOTS[hit].name}를 찾았어요! 가운데 검은 부분(암부)과 둘레의 덜 어두운 부분(반암부)이 보여요.`); update(); }
    });
    $('cvFinder').addEventListener('click', () => {
      if (st.phase === 3 && !st.finderCap) toast('warn', '태양 관측 중에는 파인더로 보지 않아요. 덮개를 씌우고 그림자로 겨냥해요.');
    });
  }
}
// DEC ▲ 가 항상 '시야가 위로' 가게: 적위축을 돌렸을 때 고도가 오르는 쪽
function decUp() { const a = mount(st.ra, st.dec + .2).alt, b = mount(st.ra, st.dec - .2).alt; return a >= b ? 1 : -1; }
let finderTipShown = false, towerTipShown = false;

/* ---------- ② 확인 항목 ---------- */
const TIP_C = { az: TOWER_TIP.az, alt: TOWER_TIP.alt - .04 };
function checks2() {
  const s = sep(st, TIP_C), locked = st.clampRA && st.clampDEC;
  const c4 = locked && s < .1;
  // 접안렌즈 시야(지름 1.25°) 안에 타워의 어느 부분이든 들어오면 '보인다'
  const o = offset(st, TOWER_TIP), seen = Math.abs(o.x) < .55 && st.alt > 3.8 && st.alt < TOWER_TIP.alt + .55;
  if (seen && !towerTipShown) { towerTipShown = true; toast('ok', '접안렌즈에 남산타워가 들어왔어요! 초점을 맞추고, 미동 손잡이로 빨간 안테나 끝을 가운데로 옮겨요.'); }
  return [
    { t: '클램프를 풀고 경통을 남산타워 쪽으로 돌리기', ok: s < 4 },
    { t: '저배율 접안렌즈에 타워가 보이게 하기', ok: seen || s < .6 },
    { t: '초점 손잡이로 또렷하게 맞추기', ok: (seen || s < .6) && Math.abs(st.focus - BEST_FOCUS.room) < 3 },
    { t: '클램프를 잠그고, 미동 손잡이로 빨간 안테나 끝을 접안렌즈 가운데에', ok: c4 },
    { t: '파인더 나사로 십자선을 안테나 끝에 맞추기', ok: c4 && sep(finderCenter(), TIP_C) < .12 },
  ];
}
function checks3() {
  return [
    { t: '태양필터 점검하고 대물렌즈 앞에 끼우기', ok: st.filterChecked && st.filter },
    { t: '파인더에 덮개 씌우기', ok: st.finderCap },
    { t: '경통 그림자가 가장 작아지게 태양 쪽으로 겨냥 (파인더로 보지 않기!)', ok: sep(st, SUN) < .35 },
    { t: '초점 맞추기 (태양 가장자리가 또렷하게)', ok: sep(st, SUN) < .35 && Math.abs(st.focus - BEST_FOCUS.sun) < 3 },
    { t: `흑점 찾아 누르기 (${st.spots.length}/${SPOTS.length})`, ok: st.spots.length >= SPOTS.length },
  ];
}

/* ---------- ④ 정리 ---------- */
const STEPS4 = [
  { id: 'away', ico: '↩️', t: '경통을 태양에서 돌리기' },
  { id: 'filter', ico: '🛡️', t: '태양필터 빼서 상자에 보관' },
  { id: 'ep', ico: '👁️', t: '접안렌즈·천정미러 빼서 보관' },
  { id: 'finder', ico: '🎯', t: '파인더 떼기' },
  { id: 'tube', ico: '🔭', t: '경통을 잡고 안장 나사 풀어 내리기' },
  { id: 'cw', ico: '⚖️', t: '균형추 내리기' },
  { id: 'head', ico: '⚙️', t: '적도의 헤드 내리기' },
  { id: 'legs', ico: '🦵', t: '트레이 빼고 삼각대 접기' },
];
const ORDER4 = ['cw', 'filter', 'legs', 'tube', 'away', 'head', 'finder', 'ep'];
function doStep4(id) {
  const D = st.dis, a = st.asm;
  if (D[id]) return;
  if (id === 'filter' && !D.away) { mistake('filterOff'); return; }
  if (id === 'cw' && !D.tube) { mistake('cwFirst'); return; }
  const need = { tube: ['ep', 'finder'], head: ['tube', 'cw'], legs: ['head'] }[id] || [];
  const miss = need.find(n => !D[n]);
  if (miss) { toast('tip', `먼저 「${STEPS4.find(s => s.id === miss).t}」를 해요.`); return; }
  D[id] = 1;
  if (id === 'away') setMount(HOME.ra, HOME.dec, true);
  if (id === 'filter') st.filter = false;
  if (id === 'ep') { a.ep = 0; a.diag = 0; }
  if (id === 'finder') { a.finder = 0; st.finderCap = false; }
  if (id === 'tube') a.tube = 0;
  if (id === 'cw') a.cw = 0;
  if (id === 'head') { a.head = 0; a.polar = 0; }
  if (id === 'legs') { a.legs = 0; a.tray = 0; }
  save();
  if (STEPS4.every(s => D[s.id])) { st.finished = true; save(); showResult(); }
  update();
}

/* ---------- 화면 갱신 ---------- */
let toSkyMain = null, pending = false;
function dirty() { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; update(true); }); } }
function update(light) {
  drawScene();
  if (!light) renderTabs();
  const P = $('panel');
  // 조립 카드
  P.querySelectorAll('[data-s]').forEach(b => { b.classList.toggle('done', !!st.asm[b.dataset.s]); b.disabled = !!st.asm[b.dataset.s]; });
  P.querySelectorAll('[data-d]').forEach(b => { b.classList.toggle('done', !!st.dis[b.dataset.d]); b.disabled = !!st.dis[b.dataset.d]; });
  if (st.phase === 1) balPanel();
  if ($('cRA')) {
    $('cRA').textContent = st.clampRA ? '🔒 RA 클램프 잠김' : '🔓 RA 클램프 풀림'; $('cRA').classList.toggle('on', !st.clampRA);
    $('cDEC').textContent = st.clampDEC ? '🔒 DEC 클램프 잠김' : '🔓 DEC 클램프 풀림'; $('cDEC').classList.toggle('on', !st.clampDEC);
    $('holdT').textContent = st.hold ? '✋ 경통 잡는 중' : '✋ 경통 잡기'; $('holdT').classList.toggle('on', st.hold);
  }
  if ($('focusBar')) $('focusBar').style.left = st.focus + '%';
  if ($('filterT')) {
    $('chkFilter').textContent = st.filterChecked ? '✓ 필터 점검함' : '🔍 태양필터 점검하기'; $('chkFilter').classList.toggle('on', st.filterChecked);
    $('filterT').textContent = st.filter ? '🛡️ 태양필터 끼움 (빼기)' : '🛡️ 태양필터 끼우기'; $('filterT').classList.toggle('on', st.filter);
    $('capT').textContent = st.finderCap ? '🔴 파인더 덮개 씌움' : '⭕ 파인더 덮개 씌우기'; $('capT').classList.toggle('on', st.finderCap);
  }
  // 시야
  if ($('cvMain')) {
    const world = st.phase === 2 ? 'room' : 'sun';
    const best = st.phase === 2 ? BEST_FOCUS.room : BEST_FOCUS.sun;
    const cm = $('cvMain'), cf = $('cvFinder');
    toSkyMain = drawView(cm.getContext('2d'), cm.width, cm.height, { center: { az: st.az, alt: st.alt }, fov: FOV.main, kind: 'main', world, blur: Math.abs(st.focus - best) * .45, filter: st.filter });
    drawView(cf.getContext('2d'), cf.width, cf.height, { center: finderCenter(), fov: FOV.finder, kind: 'finder', world, blur: 0, filter: false, capped: st.finderCap });
  }
  // 확인 항목
  if ($('checks')) {
    const C = st.phase === 2 ? checks2() : checks3();
    $('checks').innerHTML = C.map(c => `<li class="${c.ok ? 'ok' : ''}">${c.ok ? '✓' : '○'} ${c.t}</li>`).join('');
    if (st.phase === 2 && C.every(c => c.ok) && !st.p2) { st.p2 = true; save(); toast('ok', '파인더 정렬 완료! 이제 파인더 십자선에 넣으면 접안렌즈 가운데에 들어와요.'); renderTabs(); }
    if (st.phase === 3 && C.every(c => c.ok) && !st.p3) { st.p3 = true; save(); toast('ok', '태양 관측 성공! 흑점을 찾았어요.'); renderTabs(); }
    const nx = st.phase === 2 ? $('p2Next') : $('p3Next');
    nx.innerHTML = (st.phase === 2 ? st.p2 : st.p3) ? `<button class="btn primary" id="nextP">다음: ${PHASES[st.phase + 1]} →</button>` : '';
    if ($('nextP')) $('nextP').onclick = () => go(st.phase + 1);
  }
  if ($('p1Next')) {
    $('p1Next').innerHTML = p1Done() ? `<button class="btn primary" id="nextP">다음: 초점·파인더 맞추기 →</button>` : '';
    if ($('nextP')) $('nextP').onclick = () => go(2);
  }
  $('now').textContent = nowText();
}
function balPanel() {
  const box = $('balBox');
  if (!st.asm.tube) { box.innerHTML = ''; return; }
  const meter = (e, tol, lbl) => {
    const x = Math.max(-1, Math.min(1, e / .08));
    return `<div class="bal"><div class="balBar"><i style="left:${50 + x * 45}%"></i><span class="mid"></span></div><small>${Math.abs(e) <= tol ? '✓ 균형' : lbl[e > 0 ? 1 : 0]}</small></div>`;
  };
  if (!box.dataset.built) {
    box.dataset.built = 1;
    box.innerHTML = `<h3>⚖️ 균형 맞추기 <small>(액세서리를 다 단 뒤에)</small></h3>
      <div class="clamps"><button id="holdT" class="tog"></button><button id="cRA" class="tog"></button><button id="cDEC" class="tog"></button></div>
      <label class="sl">균형추 위치 <input id="cwS" type="range" min=".12" max=".42" step=".005"></label><div id="raM"></div>
      <label class="sl">경통 앞뒤 위치 <input id="slS" type="range" min="-.12" max=".12" step=".005"></label><div id="decM"></div>`;
    $('holdT').onclick = () => { st.hold = !st.hold; save(); update(); };
    $('cRA').onclick = () => toggleClamp('ra'); $('cDEC').onclick = () => toggleClamp('dec');
    $('cwS').oninput = e => { if (st.clampRA) { toast('tip', 'RA 클램프를 풀어야 균형을 확인할 수 있어요 (경통을 잡고!).'); e.target.value = st.cwPos; return; } st.cwPos = +e.target.value; st.balRA = false; save(); update(); };
    $('slS').oninput = e => { if (st.clampDEC) { toast('tip', 'DEC 클램프를 풀고 경통을 앞뒤로 밀어요 (경통을 잡고!).'); e.target.value = st.slide; return; } st.slide = +e.target.value; st.balDEC = false; save(); update(); };
  }
  $('cwS').value = st.cwPos; $('slS').value = st.slide;
  $('raM').innerHTML = !st.clampRA ? meter(eRA(), TOL.ra, ['경통 쪽이 무거워요 → 균형추를 아래로(멀리)', '균형추 쪽이 무거워요 → 균형추를 위로(가까이)']) : `<small class="none">${st.balRA ? '✓ RA 균형 완료' : 'RA 클램프를 풀면 어느 쪽이 무거운지 보여요'}</small>`;
  $('decM').innerHTML = !st.clampDEC ? meter(eDEC(), TOL.dec, ['앞쪽이 무거워요 → 경통을 뒤로', '뒤쪽이 무거워요 → 경통을 앞으로']) : `<small class="none">${st.balDEC ? '✓ DEC 균형 완료' : 'DEC 클램프를 풀면 앞뒤 균형이 보여요'}</small>`;
}
function nowText() {
  if (st.phase === 1) {
    const nx = STEPS1.find(s => !st.asm[s.id]);
    if (nx) return '조립 카드를 순서대로 눌러요';
    if (!balanced()) return '경통을 잡고 클램프를 하나씩 풀어 균형을 맞춘 뒤 잠가요';
    return '조립 끝! 다음 단계로';
  }
  if (st.phase === 2) { const c = checks2().find(x => !x.ok); return c ? c.t : '정렬 완료!'; }
  if (st.phase === 3) { const c = checks3().find(x => !x.ok); return c ? c.t : '관측 완료!'; }
  return '분해는 조립의 역순으로';
}

/* ---------- 결과 ---------- */
function showResult() {
  const ms = Object.entries(st.mistakes);
  $('result').innerHTML = `<div class="resBox">
    <h2>🎉 천체망원경 연습 완료!</h2>
    <p>조립 → 균형 → 초점·파인더 정렬 → 태양 관측 → 정리까지 모두 마쳤어요.</p>
    <h3>${ms.length ? '⚠️ 실제 수업에서 꼭 기억할 점' : '✅ 위험한 실수 없이 마쳤어요'}</h3>
    ${ms.length ? `<ul class="mis">${ms.map(([k, m]) => `<li class="${MISTAKE[k][0]}"><b>${esc(MISTAKE[k][1])}</b> (${m.count}번)<br>→ ${esc(MISTAKE[k][2])}</li>`).join('')}</ul>` : ''}
    <div class="row"><button class="btn" id="again">처음부터 다시</button><a class="btn primary" href="https://taek31231.github.io/virtual_earth_science_lab/">🏫 지구과학실로</a><button class="btn" id="closeRes">닫기</button></div></div>`;
  $('result').hidden = false; $('toasts').innerHTML = '';
  $('again').onclick = () => { if (confirm('기록을 지우고 처음부터 할까요?')) { st = fresh(); save(); $('result').hidden = true; go(1); } };
  $('closeRes').onclick = () => { $('result').hidden = true; };
}

if (!unlocked(st.phase)) st.phase = 1;
st.hold = false;
go(st.phase);
if (st.phase === 1 && !st.asm.legs) toast('tip', '조립 카드를 순서대로 눌러 망원경을 세워요. 무거운 장비라 순서가 안전과 직결돼요!');
