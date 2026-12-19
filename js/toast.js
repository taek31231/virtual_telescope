// 알림(토스트): 한 번에 2개까지, 클릭이 통과하고, 다시 조작하면 오래된 안내부터 사라진다. (편광현미경 사이트와 같은 방식)
const ICON = { danger: '⛔', warn: '⚠️', tip: '💡', ok: '✅' };
const MAX = 2;
const LIFE = { danger: 9000, warn: 6000, tip: 5000, ok: 3000 };
const soft = c => c.classList.contains('tip') || c.classList.contains('ok');
const remove = el => { if (!el.isConnected || el.classList.contains('bye')) return; el.classList.add('bye'); setTimeout(() => el.remove(), 180); };
function restack(box) {
  let live = [...box.children].filter(c => !c.classList.contains('bye'));
  while (live.length > MAX) {
    const rest = live.slice(1);
    const v = [...rest].reverse().find(soft) || rest[rest.length - 1];
    remove(v); live = live.filter(c => c !== v);
  }
  live.forEach((c, i) => c.classList.toggle('old', i > 0));
}
export function toast(level, text) {
  const box = document.getElementById('toasts');
  for (const c of [...box.children]) if (c.dataset.text === text) c.remove();
  const el = document.createElement('div');
  el.className = 'toast ' + level;
  el.dataset.text = text;
  el.dataset.born = performance.now();
  el.setAttribute('role', level === 'danger' || level === 'warn' ? 'alert' : 'status');
  el.innerHTML = `<b aria-hidden="true">${ICON[level]}</b><span></span><button aria-label="닫기">✕</button>`;
  el.querySelector('span').textContent = text;
  el.querySelector('button').onclick = () => { remove(el); restack(box); };
  box.prepend(el);
  restack(box);
  setTimeout(() => { remove(el); restack(box); }, LIFE[level] || 5000);
}
document.addEventListener('pointerdown', e => {
  if (e.target.closest('.toast')) return;
  const box = document.getElementById('toasts'), now = performance.now();
  for (const c of [...box.children]) if (now - c.dataset.born > (soft(c) ? 1200 : 3000)) remove(c);
  restack(box);
}, true);
