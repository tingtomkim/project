// Ian's Kitchen 진입점: 엔진 생성, 해시 라우터, subscribe 로 다시 그리기
(function (root) {
  const UI = root.IanKitchenUI;
  const IK = root.IanKitchen;
  const { esc, today, fmtDate } = UI.util;

  // ── 엔진 생성 (localStorage 실패 시 storage 생략) ──
  function pickStorage() {
    try {
      const s = root.localStorage;
      const t = 'ik:v1:__probe';
      s.setItem(t, '1'); s.removeItem(t);
      return s;
    } catch (e) { return null; }
  }
  const storage = pickStorage();
  UI.k = storage ? IK.createKitchen({ storage }) : IK.createKitchen({});
  UI.L = IK.LABELS;

  // ── 메뉴 ──
  const t0 = today();
  const NAV = [
    { id: 'dashboard', href: '#/', ico: '🏠', label: '오늘', tab: true },
    { id: 'calendar', href: '#/calendar/' + t0.slice(0, 4) + '/' + t0.slice(5, 7), ico: '📅', label: '캘린더', tab: true },
    { id: 'week', href: '#/week/' + t0, ico: '🗓️', label: '주간 식단표' },
    { id: 'shopping', href: '#/shopping', ico: '🛒', label: '장보기', tab: true },
    { id: 'fridge', href: '#/fridge', ico: '🧊', label: '냉장고', tab: true },
    { id: 'preferences', href: '#/preferences', ico: '❤', label: '취향 관리' },
    { id: 'records', href: '#/records', ico: '📝', label: '식사 기록' },
    { id: 'settings', href: '#/settings', ico: '⚙️', label: '설정' }
  ];
  UI.MORE = NAV.filter((n) => !n.tab);
  const MORE_IDS = UI.MORE.map((n) => n.id).concat('more');
  const NAV_OF = { day: 'calendar', recipe: null };

  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    const name = parts[0] && UI.screens[parts[0]] ? parts[0] : 'dashboard';
    return { name, parts: parts.slice(1), key: location.hash || '#/' };
  }

  function renderNav(active) {
    const navId = active in NAV_OF ? NAV_OF[active] : active;
    document.getElementById('sidebar').innerHTML = '<nav aria-label="전체 메뉴">' + NAV.map((n) => '<a href="' + n.href + '"' + (n.id === navId ? ' aria-current="page"' : '') + '><span aria-hidden="true">' + n.ico + '</span>' + esc(n.label) + '</a>').join('') + '</nav>';
    const tabs = NAV.filter((n) => n.tab).concat({ id: 'more', href: '#/more', ico: '☰', label: '더보기' });
    document.getElementById('tabbar').innerHTML = tabs.map((n) => {
      const on = n.id === navId || (n.id === 'more' && MORE_IDS.includes(navId));
      return '<a href="' + n.href + '"' + (on ? ' aria-current="page"' : '') + '><span class="ico" aria-hidden="true">' + n.ico + '</span>' + esc(n.label) + '</a>';
    }).join('');
  }

  let lastKey = null;
  UI.render = function () {
    const r = route();
    const screen = UI.screens[r.name];
    const view = document.getElementById('view');
    const first = r.key !== lastKey;
    // 포커스·스크롤 보존 (같은 화면을 다시 그릴 때)
    const ae = document.activeElement;
    const focusId = !first && ae && ae.id && view.contains(ae) ? ae.id : null;
    const sel = focusId && typeof ae.selectionStart === 'number' ? [ae.selectionStart, ae.selectionEnd] : null;
    const scrollY = root.scrollY;
    UI.currentRecipeId = null;
    let html;
    try {
      const params = screen.parse ? screen.parse(r.parts) : {};
      html = screen.render(params);
      view.innerHTML = html;
      renderNav(r.name);
      document.title = (screen.title ? screen.title + ' · ' : '') + "Ian's Kitchen";
      if (first) root.scrollTo(0, 0);
      if (screen.after) screen.after(view, params, first);
    } catch (err) {
      console.error(err);
      view.innerHTML = '<div class="empty">화면을 그리지 못했어요: ' + esc(err.message) + '<br><a href="#/">대시보드로</a></div>';
    }
    if (first) lastKey = r.key;
    else {
      root.scrollTo(0, scrollY);
      if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* 무시 */ } } }
    }
    UI.paintTimers();
  };

  // 엔진 이벤트 → 현재 화면 다시 그리기 (여러 이벤트는 한 번에)
  let pending = false;
  UI.k.subscribe((e) => {
    if (e.type === 'storage-error') UI.toast('브라우저 저장에 실패했어요. 이 창을 닫으면 변경이 사라질 수 있어요.', 'error');
    if (pending) return;
    pending = true;
    Promise.resolve().then(() => { pending = false; UI.render(); });
  });

  function start() {
    document.getElementById('topbar-date').textContent = fmtDate(today(), true);
    UI.bindEvents();
    root.addEventListener('hashchange', UI.render);
    if (!storage) UI.toast('브라우저 저장소를 쓸 수 없어 새로고침하면 데이터가 사라져요', 'error');
    UI.render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(typeof globalThis !== 'undefined' ? globalThis : this);
