// 취향 관리 #/preferences
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc } = UI.util;
  const st = (UI.state.prefs = UI.state.prefs || { q: '', cat: '', rating: '', open: null });
  const RATINGS = ['love', 'like', 'neutral', 'dislike', 'never'];
  const R_EMO = { love: '😍', like: '🙂', neutral: '😐', dislike: '🙁', never: '🚫' };

  UI.screens.preferences = {
    title: '취향 관리',
    render() {
      const k = UI.k;
      const prefs = {};
      k.getPreferences().forEach((p) => { prefs[p.foodId] = p; });
      let foods = k.getFoods({ category: st.cat || undefined, query: st.q || undefined });
      if (st.rating === 'none') foods = foods.filter((f) => !prefs[f.id]);
      else if (st.rating) foods = foods.filter((f) => prefs[f.id] && prefs[f.id].rating === st.rating);
      const count = Object.keys(prefs).length;

      const head = '<div class="page-head"><div><h1>취향 관리</h1><p class="sub">등록한 취향 ' + count + '개 · 바꾸면 미래 식단에 반영할 수 있어요</p></div></div>';
      const toolbar = '<div class="card toolbar">' +
        '<label class="field"><span>음식 검색</span><input id="pref-q" class="input" type="search" placeholder="예: 미역국, 두부" value="' + esc(st.q) + '" data-input="pref-q" autocomplete="off"></label>' +
        '<div class="form-grid"><label class="field"><span>카테고리</span><select class="input" data-change="pref-cat"><option value="">전체</option>' +
        k.getCategories().map((c) => '<option value="' + c.id + '"' + (st.cat === c.id ? ' selected' : '') + '>' + esc(c.label) + '</option>').join('') + '</select></label>' +
        '<label class="field"><span>선호도</span><select class="input" data-change="pref-rating"><option value="">전체</option><option value="none"' + (st.rating === 'none' ? ' selected' : '') + '>미등록</option>' +
        RATINGS.map((r) => '<option value="' + r + '"' + (st.rating === r ? ' selected' : '') + '>' + esc(UI.L.rating[r]) + '</option>').join('') + '</select></label></div></div>';

      const list = '<div class="card section" id="pref-list">' + (foods.length ? foods.map((f) => item(f, prefs[f.id])).join('') : '<p class="muted">조건에 맞는 음식이 없어요.</p>') + '</div>';
      return head + toolbar + list;
    }
  };

  function item(f, p) {
    const open = st.open === f.id;
    return '<div class="pref-item"><div class="row" style="flex-wrap:nowrap">' + UI.c.art(f, 'sm') +
      '<div style="flex:1;min-width:0"><a class="name" href="#/recipe/' + esc(f.id) + '"><b>' + esc(f.name) + '</b></a> ' + UI.c.algNums(f.allergens) +
      '<div class="small">' + UI.c.ratingLabel(p && p.rating) + (p ? ' <span class="xsmall muted">· ' + esc(String(p.updatedAt || '').slice(0, 10)) + ' 등록</span>' : '') + '</div>' +
      (p && p.memo ? '<div class="xsmall muted">📝 ' + esc(p.memo) + '</div>' : '') + '</div>' +
      '<button type="button" class="btn small" data-act="pref-open" data-food="' + esc(f.id) + '" aria-expanded="' + open + '">' + (open ? '닫기' : '선택') + '</button></div>' +
      (open ? '<div style="margin-top:var(--sp-3)"><div class="pref-btns">' + RATINGS.map((r) => '<button type="button" class="btn small" data-act="pref-set" data-food="' + esc(f.id) + '" data-rating="' + r + '" aria-pressed="' + !!(p && p.rating === r) + '">' + R_EMO[r] + ' ' + esc(UI.L.rating[r]) + '</button>').join('') + '</div>' +
        '<label class="field" style="margin-top:var(--sp-2)"><span>메모 (선호도 버튼을 누르면 함께 저장)</span><input id="memo-' + esc(f.id) + '" class="input" type="text" maxlength="100" value="' + esc(p ? p.memo || '' : '') + '" placeholder="예: 미역은 짧게 잘라야 잘 먹어요"></label>' +
        '<div class="row" style="margin-top:var(--sp-2)">' + (p ? '<button type="button" class="btn small" data-act="pref-memo" data-food="' + esc(f.id) + '">메모만 저장</button><button type="button" class="btn small danger" data-act="pref-remove" data-food="' + esc(f.id) + '">취향 삭제</button>' : '') + '</div></div>' : '') +
      '</div>';
  }

  UI.actions['pref-q'] = function (el) { st.q = el.value; UI.render(); };
  UI.actions['pref-cat'] = function (el) { st.cat = el.value; UI.render(); };
  UI.actions['pref-rating'] = function (el) { st.rating = el.value; UI.render(); };
  UI.actions['pref-open'] = function (el) { st.open = st.open === el.dataset.food ? null : el.dataset.food; UI.render(); };
  UI.actions['pref-memo'] = function (el) {
    const id = el.dataset.food, p = UI.k.getPreference(id);
    if (!p) return;
    const res = UI.run(() => UI.k.setPreference(id, p.rating, document.getElementById('memo-' + id).value));
    if (res) { UI.toast('메모를 저장했어요', 'ok'); UI.afterPrefChange(res); }
  };
  UI.actions['pref-remove'] = function (el) {
    const id = el.dataset.food;
    UI.confirm('취향을 삭제할까요?', esc(UI.k.getFood(id).name) + '의 취향과 메모를 지워요.', '삭제', '취소', true).then((ok) => {
      if (!ok) return;
      const res = UI.run(() => UI.k.removePreference(id));
      if (res) { UI.toast('취향을 지웠어요'); UI.afterPrefChange(res); }
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
