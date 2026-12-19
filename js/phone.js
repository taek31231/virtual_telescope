// 휴대폰 화면 모드: 그림 위에 겹쳐 뜨던 패널을 그림 아래(#dock)로 옮긴다.
// 화면을 돌리거나 창 크기가 바뀌면 다시 원래 자리로 돌려놓는다. <html>에 phone 클래스를 붙여 CSS가 쓰게 한다.
export const PHONE_MQ = '(max-width: 700px), (max-height: 500px)';

export function phoneDock(selectors, { after = 'stage' } = {}) {
  const mq = matchMedia(PHONE_MQ);
  const dock = document.createElement('div');
  dock.id = 'dock'; dock.className = 'dock';
  document.getElementById(after).after(dock);
  const marks = new Map();
  const apply = () => {
    const on = mq.matches;
    document.documentElement.classList.toggle('phone', on);
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      if (on) {
        if (!marks.has(el)) { const m = document.createComment('dock:' + sel); el.before(m); marks.set(el, m); }
        dock.append(el);
      } else if (marks.has(el)) {
        const m = marks.get(el); m.after(el); m.remove(); marks.delete(el);
      }
    }
  };
  mq.addEventListener('change', apply);
  apply();
  return { refresh: apply, dock };
}
