// UI 공통: 전역 IanKitchenUI, 유틸, 토스트, 모달, 공통 컴포넌트, 이벤트 위임
(function (root) {
  const UI = (root.IanKitchenUI = root.IanKitchenUI || {});
  UI.screens = {};
  UI.actions = {};
  UI.state = {}; // 화면별 임시 상태 (엔진 상태 아님)

  // ── 유틸 ──────────────────────────
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function today() { return ymd(new Date()); }
  function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  function weekday(s) { return parse(s).getDay(); }
  function fmtDate(s, withYear) { const d = parse(s); return (withYear ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')'; }
  function fmtShort(s) { const d = parse(s); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')'; }
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(parse(s).getTime()); }
  function fmtNum(n) { if (n == null || isNaN(n)) return '-'; return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10); }
  function fmtQty(q, unit) { return fmtNum(q) + (unit || ''); }
  function circled(n) { return n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : '(' + n + ')'; }
  function wdClass(s) { const w = weekday(s); return w === 0 ? 'sun' : w === 6 ? 'sat' : ''; }
  UI.util = { esc, pad, ymd, parse, today, addDays, weekday, fmtDate, fmtShort, isDate, fmtNum, fmtQty, circled, wdClass, WD };

  // ── 엔진 호출 래퍼 (오류 → 토스트) ─────────
  UI.run = function (fn) {
    try { return fn(); } catch (err) { UI.toast((err && err.message) || '오류가 발생했어요', 'error'); console.warn(err); return undefined; }
  };

  // ── 토스트 ──────────────────────────
  UI.toast = function (msg, kind) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 300); }, kind === 'error' ? 4500 : 3000);
  };

  // ── 모달 ──────────────────────────
  // UI.modal({ title, body(html), buttons:[{label, value, cls}] }) → Promise<value|null>
  UI.modal = function (opt) {
    return new Promise((resolve) => {
      const prev = document.activeElement;
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<h2 id="modal-title">' + esc(opt.title) + '</h2><div class="body">' + (opt.body || '') + '</div>' +
        '<div class="foot">' + opt.buttons.map((b, i) => '<button type="button" class="btn ' + (b.cls || '') + '" data-i="' + i + '">' + esc(b.label) + '</button>').join('') + '</div></div>';
      function close(v) { document.removeEventListener('keydown', onKey, true); back.remove(); if (prev && prev.focus) prev.focus(); resolve(v); }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); close(null); }
        if (e.key === 'Tab') { // 포커스 가두기
          const f = back.querySelectorAll('button, textarea, input, select, a[href]');
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      back.addEventListener('click', (e) => {
        if (e.target === back) return close(null);
        const b = e.target.closest('button[data-i]');
        if (b) close(opt.buttons[Number(b.dataset.i)].value);
      });
      document.addEventListener('keydown', onKey, true);
      document.getElementById('modal-root').appendChild(back);
      const focusEl = back.querySelector('textarea') || back.querySelector('.foot .btn.primary') || back.querySelector('.foot .btn');
      if (focusEl) focusEl.focus();
      if (opt.onOpen) opt.onOpen(back);
    });
  };
  UI.confirm = function (title, body, okLabel, cancelLabel, danger) {
    return UI.modal({ title, body: '<p>' + body + '</p>', buttons: [
      { label: cancelLabel || '취소', value: false },
      { label: okLabel || '확인', value: true, cls: danger ? 'danger' : 'primary' }
    ] }).then((v) => v === true);
  };
  UI.textModal = function (title, text) {
    return UI.modal({
      title, body: '<p class="small">아래 내용을 길게 눌러 선택한 뒤 복사해 주세요.</p><textarea class="input" readonly>' + esc(text) + '</textarea>',
      buttons: [{ label: '닫기', value: true, cls: 'primary' }],
      onOpen: (el) => { const t = el.querySelector('textarea'); t.focus(); t.select(); }
    });
  };

  // ── 취향/프로필 변경 결과 처리 (명세 6) ─────
  UI.afterPrefChange = function (res) {
    if (!res) return;
    if (res.fixedDates && res.fixedDates.length) UI.toast('알레르기·먹지 못함 음식이 들어간 ' + res.fixedDates.length + '일을 자동으로 바꿨어요', 'ok');
    if (res.refreshableCount > 0) {
      UI.confirm('미래 식단에 반영할까요? (' + res.refreshableCount + '일)', '바뀐 취향·설정을 오늘 이후 계획된 식단에 반영해요. 잠근 날과 지난 날은 그대로예요.', '반영', '유지')
        .then((ok) => {
          if (!ok) return;
          const r = UI.run(() => UI.k.refreshFutureMeals());
          if (r) UI.toast(r.updatedDates.length + '일 식단을 새로 짰어요', 'ok');
        });
    }
  };

  // ── 공통 컴포넌트 ─────────────────────
  UI.c = {};
  UI.c.art = function (food, size) {
    const cat = food ? food.category : 'rice';
    return '<div class="art ' + (size || '') + ' cat-' + esc(cat) + '" aria-hidden="true"><span class="emo">' + esc(food ? food.emoji : '🍽️') + '</span></div>';
  };
  UI.c.algNums = function (codes) {
    if (!codes || !codes.length) return '';
    return '<span class="alg-nums" title="알레르기 ' + codes.join(', ') + '번">' + codes.slice().sort((a, b) => a - b).map(circled).join('') + '</span>';
  };
  UI.c.algBadges = function (codes) {
    if (!codes || !codes.length) return '<span class="chip green">표시 알레르기 없음</span>';
    const map = UI.allergenMap();
    return codes.slice().sort((a, b) => a - b).map((c) => '<span class="chip danger">' + circled(c) + ' ' + esc(map[c] || '') + '</span>').join(' ');
  };
  UI.c.ratingLabel = function (r) { return r ? '<span class="rating-' + r + '">' + esc(UI.L.rating[r]) + '</span>' : '<span class="muted">미등록</span>'; };
  UI.c.nutrition = function (n, title) {
    if (!n) return '';
    const ce = (n.carbs || 0) * 4, pe = (n.protein || 0) * 4, fe = (n.fat || 0) * 9, sum = ce + pe + fe || 1;
    const pct = (v) => Math.round((v / sum) * 100);
    const extra = (n.vegetableCount != null ? '<div><b>' + n.vegetableCount + '가지</b><small>채소·버섯</small></div>' : '') +
      (n.colorCount != null ? '<div><b>' + n.colorCount + '색</b><small>색 다양성</small></div>' : '');
    return (title ? '<h3 class="small muted">' + esc(title) + '</h3>' : '') +
      '<div class="nu-bar" role="img" aria-label="탄수화물 ' + pct(ce) + '%, 단백질 ' + pct(pe) + '%, 지방 ' + pct(fe) + '%">' +
      '<span class="c" style="width:' + pct(ce) + '%"></span><span class="p" style="width:' + pct(pe) + '%"></span><span class="f" style="width:' + pct(fe) + '%"></span></div>' +
      '<div class="nu-legend"><span><i style="background:var(--c-nu-carbs)"></i>탄수화물 ' + pct(ce) + '%</span><span><i style="background:var(--c-nu-protein)"></i>단백질 ' + pct(pe) + '%</span><span><i style="background:var(--c-nu-fat)"></i>지방 ' + pct(fe) + '%</span></div>' +
      '<div class="nu-table">' +
      '<div><b>' + fmtNum(n.kcal) + '</b><small>kcal</small></div>' +
      '<div><b>' + fmtNum(n.protein) + 'g</b><small>단백질</small></div>' +
      '<div><b>' + fmtNum(n.carbs) + 'g</b><small>탄수화물</small></div>' +
      '<div><b>' + fmtNum(n.fat) + 'g</b><small>지방</small></div>' +
      '<div><b>' + fmtNum(n.calcium) + 'mg</b><small>칼슘</small></div>' +
      '<div><b>' + fmtNum(n.iron) + 'mg</b><small>철분</small></div>' +
      '<div><b>' + fmtNum(n.fiber) + 'g</b><small>식이섬유</small></div>' + extra + '</div>' +
      UI.c.nuNote();
  };
  UI.c.nuNote = function () { return '<p class="note">영양 정보는 추정치이며 의학적 판단이 아닙니다.</p>'; };

  // 음식 카드 (대시보드/상세 공용). dish: MealView.dishes 항목
  UI.c.dishCard = function (dish, opts) {
    const o = opts || {};
    const f = dish.food;
    const label = UI.L.slot[dish.slot] + (dish.slot === 'side' ? ' ' + (dish.index + 1) : '');
    if (!f) return '<article class="card dish"><div class="slot-label">' + esc(label) + '</div><div class="dish-empty">후보가 없어요</div>' + (o.extra ? o.extra(dish) : '') + '</article>';
    const ingNames = (f.ingredients || []).slice(0, 4).map((x) => UI.ingName(x.ingredientId)).filter(Boolean).join(', ');
    return '<article class="card dish">' +
      UI.c.art(f) +
      '<div><div class="slot-label">' + esc(label) + '</div><h3>' + esc(f.name) + ' ' + UI.c.algNums(f.allergens) + '</h3></div>' +
      '<p class="desc">' + esc(f.description) + '</p>' +
      '<div class="meta"><span class="chip">⏱ ' + f.cookingTime + '분</span><span class="chip">' + esc(UI.L.difficulty[f.difficulty]) + '</span>' +
      (ingNames ? '<span class="chip ing">🧺 ' + esc(ingNames) + '</span>' : '') + '</div>' +
      (dish.expected ? '<p class="expect">❤ ' + esc(dish.expected.label) + ' (' + fmtNum(dish.expected.score) + '/5)</p>' : '') +
      '<div class="actions"><a class="btn primary small" href="#/recipe/' + esc(f.id) + '">레시피 보기</a>' + (o.actions ? o.actions(dish) : '') + '</div>' +
      (o.extra ? o.extra(dish) : '') +
      '</article>';
  };

  // 메뉴 변경 버튼 묶음 (대시보드·날짜 상세 공용)
  UI.REGEN = [
    { mode: 'other', label: '🔄 다른 메뉴' }, { mode: 'soup', label: '국만' }, { mode: 'sides', label: '반찬만' },
    { mode: 'all', label: '전체 다시' }, { mode: 'favorite', label: '❤ 좋아하는 음식 위주' }, { mode: 'fridge', label: '🧊 냉장고 재료로' },
    { mode: 'quick', label: '⏱ 30분 이내', maxTime: 30 }, { mode: 'random', label: '🎲 랜덤 뽑기' }
  ];
  UI.c.regenButtons = function (date, disabled) {
    return '<div class="btn-wrap">' + UI.REGEN.map((r) => '<button type="button" class="btn small" data-act="regen" data-date="' + date + '" data-mode="' + r.mode + '"' + (r.maxTime ? ' data-max="' + r.maxTime + '"' : '') + (disabled ? ' disabled' : '') + '>' + esc(r.label) + '</button>').join('') + '</div>';
  };
  UI.actions.regen = function (el) {
    const opt = { mode: el.dataset.mode };
    if (el.dataset.max) opt.maxTime = Number(el.dataset.max);
    const v = UI.run(() => UI.k.regenerate(el.dataset.date, opt));
    if (v) { UI.toast('메뉴를 바꿨어요 (이 날은 잠금 상태가 돼요)', 'ok'); if (v.warnings && v.warnings.length) UI.toast(v.warnings[0]); }
  };

  // 식사 기록 버튼 (대시보드·날짜 상세 공용)
  UI.c.feedbackRow = function (date, foodId, current) {
    return '<div class="fb-row" role="group" aria-label="식사 기록">' + Object.keys(UI.L.eatingStatus).map((s) =>
      '<button type="button" class="btn small" data-act="feedback" data-date="' + date + '" data-food="' + esc(foodId) + '" data-status="' + s + '" aria-pressed="' + (current === s) + '">' + esc(UI.L.eatingStatus[s]) + '</button>').join('') +
      (current ? '<button type="button" class="btn small ghost" data-act="feedback-remove" data-date="' + date + '" data-food="' + esc(foodId) + '" aria-label="기록 지우기">✕</button>' : '') + '</div>';
  };
  UI.actions.feedback = function (el) {
    const r = UI.run(() => UI.k.addFeedback({ date: el.dataset.date, foodId: el.dataset.food, eatingStatus: el.dataset.status }));
    if (r) UI.toast('기록했어요: ' + UI.L.eatingStatus[r.eatingStatus], 'ok');
  };
  UI.actions['feedback-remove'] = function (el) {
    UI.run(() => UI.k.removeFeedback(el.dataset.date, el.dataset.food));
    UI.toast('기록을 지웠어요');
  };
  UI.feedbackMap = function (date) {
    const m = {};
    (UI.run(() => UI.k.getFeedback({ date })) || []).forEach((f) => { if (!m[f.foodId]) m[f.foodId] = f.eatingStatus; });
    return m;
  };

  // 캐시: 재료 이름 / 알레르기 이름
  let ingMap = null, algMap = null;
  UI.ingMap = function () { if (!ingMap) { ingMap = {}; UI.k.getIngredients().forEach((i) => { ingMap[i.id] = i; }); } return ingMap; };
  UI.ingName = function (id) { const i = UI.ingMap()[id]; return i ? i.name : ''; };
  UI.allergenMap = function () { if (!algMap) { algMap = {}; UI.k.getAllergens().forEach((a) => { algMap[a.code] = a.name; }); } return algMap; };

  // ── 이벤트 위임 ──────────────────────
  // data-act="이름" (click), data-change="이름" (change), data-input="이름" (input), form[data-submit="이름"]
  function call(name, el, e) {
    const fn = UI.actions[name];
    if (!fn) { console.warn('알 수 없는 동작:', name); return; }
    try { fn(el, e); } catch (err) { UI.toast(err.message || '오류가 발생했어요', 'error'); console.warn(err); }
  }
  UI.bindEvents = function () {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (el && !el.disabled) { e.preventDefault(); call(el.dataset.act, el, e); }
    });
    document.addEventListener('change', (e) => { const el = e.target.closest('[data-change]'); if (el) call(el.dataset.change, el, e); });
    document.addEventListener('input', (e) => { const el = e.target.closest('[data-input]'); if (el) call(el.dataset.input, el, e); });
    document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-submit]'); if (f) { e.preventDefault(); call(f.dataset.submit, f, e); } });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
(function (root) {
  // 재료 이름 찾기: 정확히 같은 이름 → 이름에 포함(하나뿐일 때)
  root.IanKitchenUI.findIngredient = function (name) {
    const n = String(name || '').trim();
    if (!n) return null;
    const all = root.IanKitchenUI.k.getIngredients();
    const exact = all.find((i) => i.name === n || i.id === n);
    if (exact) return exact;
    const part = all.filter((i) => i.name.includes(n));
    return part.length === 1 ? part[0] : null;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
