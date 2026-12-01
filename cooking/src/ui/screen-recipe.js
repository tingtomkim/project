// 레시피 #/recipe/<foodId> (요리 중 모드: 큰 글자·48px 버튼)
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, fmtNum, fmtQty, today } = UI.util;
  const st = (UI.state.recipe = UI.state.recipe || { servings: {}, checked: {}, wake: null });
  const RATINGS = ['love', 'like', 'neutral', 'dislike', 'never'];
  const R_EMO = { love: '😍', like: '🙂', neutral: '😐', dislike: '🙁', never: '🚫' };

  UI.screens.recipe = {
    title: '레시피',
    parse(parts) { return { id: decodeURIComponent(parts[0] || '') }; },
    render(p) {
      const k = UI.k;
      const food = k.getFood(p.id);
      UI.currentRecipeId = food ? food.id : null;
      if (!food) return '<div class="empty">음식을 찾을 수 없어요. <a href="#/">대시보드로</a></div>';
      const base = k.getRecipe(food.id);
      if (!base) return '<div class="empty">레시피가 없어요.</div>';
      const sv = st.servings[food.id] || k.getProfile().servings || base.servings;
      const rec = UI.run(() => k.getRecipe(food.id, { servings: sv })) || base;
      const checked = st.checked[food.id] || {};
      const pref = k.getPreference(food.id);
      const doneCount = rec.steps.filter((s) => checked[s.order]).length;

      const head = '<div class="recipe-head">' + UI.c.art(food, 'lg') + '<div class="stack">' +
        '<div class="row"><span class="chip green">' + esc(UI.L.slot[food.slot]) + '</span>' + (catLabel(food.category) !== UI.L.slot[food.slot] ? '<span class="chip">' + esc(catLabel(food.category)) + '</span>' : '') +
        (food.season || []).map((s) => '<span class="chip mustard">' + esc(UI.L.season[s] || s) + '</span>').join('') + '</div>' +
        '<h1>' + esc(food.name) + '</h1><p class="muted">' + esc(food.description) + '</p>' +
        '<div class="row"><span class="chip">⏱ ' + food.cookingTime + '분</span><span class="chip">난이도 ' + esc(UI.L.difficulty[food.difficulty]) + '</span>' +
        '<span class="chip">단백질 ' + esc(UI.L.protein[food.protein] || '-') + '</span>' + (food.tags || []).map((t) => '<span class="chip">#' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="row">' + UI.c.algBadges(food.allergens) + '</div>' +
        '<div class="row"><button type="button" class="btn small" data-act="recipe-today" data-food="' + esc(food.id) + '" data-slot="' + food.slot + '">📅 오늘 식단에 넣기</button>' +
        ('wakeLock' in navigator ? '<button type="button" class="btn small" data-act="recipe-wake" aria-pressed="' + !!st.wake + '">' + (st.wake ? '💡 화면 켜짐 유지 중' : '💡 화면 켜두기') + '</button>' : '') + '</div>' +
        '</div></div>';

      const ings = '<div class="card"><div class="row between"><h2>🧺 재료</h2><div class="servings" role="group" aria-label="인분 조절">' +
        '<button type="button" class="btn icon" data-act="recipe-sv" data-food="' + esc(food.id) + '" data-d="-0.5" aria-label="인분 줄이기"' + (sv <= 0.5 ? ' disabled' : '') + '>−</button>' +
        '<output aria-live="polite">' + fmtNum(sv) + '인분</output>' +
        '<button type="button" class="btn icon" data-act="recipe-sv" data-food="' + esc(food.id) + '" data-d="0.5" aria-label="인분 늘리기"' + (sv >= 10 ? ' disabled' : '') + '>＋</button></div></div>' +
        '<p class="small muted">기본 레시피는 ' + fmtNum(base.servings) + '인분이에요. 인분을 바꾸면 재료량이 바로 바뀌어요.</p>' +
        '<table class="ing-table"><tbody>' + rec.ingredients.map((i) => '<tr><td>' + esc(i.name) + (i.note ? ' <span class="chip">' + esc(i.note) + '</span>' : '') + '</td><td>' + fmtQty(i.amount, i.unit) + '</td></tr>').join('') + '</tbody></table></div>';

      const steps = '<div class="card"><div class="row between"><h2>👩‍🍳 만드는 법</h2><span class="small muted">' + doneCount + '/' + rec.steps.length + ' 완료</span></div>' +
        rec.steps.map((s) => {
          const done = !!checked[s.order];
          let timer = '';
          if (s.timerSec) {
            const tk = food.id + ':' + s.order, ts = UI.timerState(food.id, s.order, s.timerSec);
            timer = '<div class="timer' + (ts.running ? ' running' : '') + (ts.finished ? ' finished' : '') + '" data-timer="' + esc(tk) + '" data-total="' + s.timerSec + '" data-food="' + esc(food.id) + '" data-name="' + esc(food.name) + '" data-step="' + s.order + '">' +
              '<span aria-hidden="true">⏱</span><span class="clock" role="timer" aria-live="off">' + UI.fmtTimer(ts.remaining) + '</span>' +
              '<button type="button" class="btn small primary" data-act="timer-toggle">' + (ts.running ? '⏸ 일시정지' : ts.finished ? '↻ 다시 시작' : '▶ 시작') + '</button>' +
              '<button type="button" class="btn small" data-act="timer-reset">초기화</button></div>';
          }
          return '<div class="step' + (done ? ' done' : '') + '"><div class="num"><button type="button" data-act="recipe-step" data-food="' + esc(food.id) + '" data-order="' + s.order + '" aria-pressed="' + done + '" aria-label="' + s.order + '단계 ' + (done ? '완료 취소' : '완료 표시') + '">' + (done ? '✓' : s.order) + '</button></div>' +
            '<div class="body"><p class="txt">' + esc(s.text) + '</p>' + timer + '</div></div>';
        }).join('') + '</div>';

      const extra = '<div class="card"><h2>📌 알아두기</h2><dl class="kv" style="margin-top:var(--sp-3)">' +
        '<dt>아이용 팁</dt><dd>' + esc(rec.childNotes || '-') + '</dd>' +
        '<dt>보관법</dt><dd>' + esc(rec.storageMethod || '-') + '</dd>' +
        '<dt>냉장/냉동</dt><dd>' + (rec.fridgeOk ? '냉장 가능' : '냉장 비추천') + ' · ' + (rec.freezerOk ? '냉동 가능' : '냉동 비추천') + '</dd>' +
        '<dt>대체 재료</dt><dd>' + ((rec.substitutes || []).length ? rec.substitutes.map((x) => esc(x.from) + ' → ' + esc(x.to)).join('<br>') : '-') + '</dd>' +
        '</dl></div>' +
        '<div class="card"><h2>📊 영양 (1인분)</h2>' + UI.c.nutrition(food.nutrition) + '</div>';

      const prefHtml = '<div class="card"><h2>❤ ' + esc(k.getProfile().name) + '이 취향</h2><p class="small muted">현재: ' + UI.c.ratingLabel(pref && pref.rating) + '</p>' +
        '<div class="pref-btns" style="margin-top:var(--sp-2)">' + RATINGS.map((r) => '<button type="button" class="btn small" data-act="pref-set" data-food="' + esc(food.id) + '" data-rating="' + r + '" aria-pressed="' + !!(pref && pref.rating === r) + '">' + R_EMO[r] + ' ' + esc(UI.L.rating[r]) + '</button>').join('') + '</div></div>';

      return '<div class="recipe">' + head + '<div class="grid g2 section"><div class="stack">' + ings + '</div><div class="stack">' + steps + '</div></div><div class="grid g2 section"><div class="stack">' + extra + '</div><div class="stack">' + prefHtml + '</div></div></div>';
    }
  };

  function catLabel(id) { const c = UI.k.getCategories().find((x) => x.id === id); return c ? c.label : id; }
  UI.catLabel = catLabel;

  UI.actions['recipe-sv'] = function (el) {
    const id = el.dataset.food;
    const cur = st.servings[id] || UI.k.getProfile().servings || 2;
    st.servings[id] = Math.min(10, Math.max(0.5, cur + Number(el.dataset.d)));
    UI.render();
  };
  UI.actions['recipe-step'] = function (el) {
    const id = el.dataset.food, o = el.dataset.order;
    st.checked[id] = st.checked[id] || {};
    st.checked[id][o] = !st.checked[id][o];
    UI.render();
  };
  UI.actions['recipe-today'] = function (el) {
    const v = UI.run(() => UI.k.replaceDish(today(), el.dataset.slot, 0, el.dataset.food));
    if (v) UI.toast('오늘 식단의 ' + UI.L.slot[el.dataset.slot] + '(으)로 넣었어요', 'ok');
  };
  UI.actions['recipe-wake'] = function () {
    if (st.wake) { st.wake.release().catch(() => {}); st.wake = null; UI.render(); return; }
    navigator.wakeLock.request('screen').then((lock) => {
      st.wake = lock;
      lock.addEventListener('release', () => { if (st.wake === lock) { st.wake = null; UI.render(); } });
      UI.toast('요리하는 동안 화면이 꺼지지 않아요', 'ok'); UI.render();
    }).catch(() => UI.toast('이 기기에서는 화면 켜두기를 쓸 수 없어요', 'error'));
  };
  // 취향 설정 (레시피·취향 관리 공용)
  UI.actions['pref-set'] = function (el) {
    const id = el.dataset.food;
    const memoEl = document.getElementById('memo-' + id);
    const old = UI.k.getPreference(id);
    const memo = memoEl ? memoEl.value : (old ? old.memo : undefined);
    const res = UI.run(() => UI.k.setPreference(id, el.dataset.rating, memo));
    if (res) { UI.toast('취향을 저장했어요: ' + UI.L.rating[el.dataset.rating], 'ok'); UI.afterPrefChange(res); }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
