// 냉장고 #/fridge
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, fmtQty, fmtDate } = UI.util;
  const st = (UI.state.fridge = UI.state.fridge || { edit: null, slot: '' });
  const STATE = { ok: ['green', '여유'], soon: ['mustard', '임박'], expired: ['danger', '지남'], none: ['', '기한 없음'] };

  UI.screens.fridge = {
    title: '냉장고',
    render() {
      const k = UI.k;
      const items = k.getFridge();
      const ings = k.getIngredients();
      const recs = UI.run(() => k.recommendFromFridge({ slot: st.slot || undefined, limit: 8 })) || [];

      const head = '<div class="page-head"><div><h1>냉장고</h1><p class="sub">보유 재료 ' + items.length + '개 · 임박 ' + items.filter((i) => i.state === 'soon').length + ' · 지남 ' + items.filter((i) => i.state === 'expired').length + '</p></div></div>';
      const add = '<form class="card" data-submit="fridge-add"><h2>➕ 재료 추가</h2><div class="form-grid" style="margin-top:var(--sp-3)">' +
        '<label class="field"><span>재료 (이름으로 검색)</span><input class="input" name="ing" list="ing-list" required placeholder="예: 두부" autocomplete="off" data-input="fridge-ing"></label>' +
        '<datalist id="ing-list">' + ings.map((i) => '<option value="' + esc(i.name) + '">' + esc(UI.L.ingredientCategory[i.category] || '') + '</option>').join('') + '</datalist>' +
        '<div class="row" style="flex-wrap:nowrap"><label class="field" style="flex:1"><span>수량</span><input class="input" name="qty" type="number" min="0.1" step="any" required value="1"></label>' +
        '<label class="field" style="width:96px"><span>단위</span><input class="input" name="unit" placeholder="g" maxlength="6"></label></div>' +
        '<label class="field"><span>유통기한 (선택)</span><input class="input" name="exp" type="date" min="' + today() + '"></label>' +
        '<div class="row" style="align-items:flex-end"><button type="submit" class="btn primary">냉장고에 넣기</button></div></div></form>';

      const list = '<section class="section"><h2>🧊 보유 재료</h2><div class="card">' + (items.length ? items.map((i) => {
        const s = STATE[i.state] || STATE.none;
        const editing = st.edit === i.ingredientId;
        return '<div class="list-item fridge-item" style="display:block"><div class="row" style="flex-wrap:nowrap"><div class="grow"><b>' + esc(i.name) + '</b> <span class="small">' + fmtQty(i.quantity, i.unit) + '</span>' +
          '<div class="xsmall muted">' + esc(UI.L.ingredientCategory[i.category] || '') + (i.expiryDate ? ' · ' + esc(fmtDate(i.expiryDate)) + ' 까지' + (i.daysLeft != null ? ' (' + (i.daysLeft >= 0 ? 'D-' + i.daysLeft : (-i.daysLeft) + '일 지남') + ')' : '') : '') + '</div></div>' +
          '<span class="chip state ' + s[0] + '">' + s[1] + '</span>' +
          '<button type="button" class="btn small" data-act="fridge-edit" data-ing="' + esc(i.ingredientId) + '" aria-expanded="' + editing + '">수정</button>' +
          '<button type="button" class="btn small danger" data-act="fridge-del" data-ing="' + esc(i.ingredientId) + '" data-name="' + esc(i.name) + '">삭제</button></div>' +
          (editing ? '<form class="edit-row" data-submit="fridge-save" data-ing="' + esc(i.ingredientId) + '"><label class="field"><span>수량 (' + esc(i.unit) + ')</span><input class="input" name="qty" type="number" min="0" step="any" value="' + i.quantity + '" required></label>' +
            '<label class="field"><span>유통기한</span><input class="input" name="exp" type="date" value="' + esc(i.expiryDate || '') + '"></label>' +
            '<div class="row"><button type="submit" class="btn small primary">저장</button><button type="button" class="btn small" data-act="fridge-edit" data-ing="' + esc(i.ingredientId) + '">취소</button></div></form>' : '') +
          '</div>';
      }).join('') : '<p class="muted">냉장고가 비어 있어요. 위에서 재료를 넣어 보세요.</p>') + '</div></section>';

      const slots = [['', '전체'], ['soup', UI.L.slot.soup], ['main', UI.L.slot.main], ['side', UI.L.slot.side]];
      const rec = '<section class="section"><h2>🥘 냉장고 털기 추천</h2><div class="seg" style="margin-bottom:var(--sp-3)">' +
        slots.map((s) => '<button type="button" class="btn small" data-act="fridge-slot" data-slot="' + s[0] + '" aria-pressed="' + (st.slot === s[0]) + '">' + esc(s[1]) + '</button>').join('') + '</div>' +
        (recs.length ? '<div class="grid g2">' + recs.map((r) => '<div class="card"><div class="row" style="flex-wrap:nowrap">' + UI.c.art(r.food, 'sm') + '<div class="grow" style="min-width:0;flex:1"><b>' + esc(r.food.name) + '</b> <span class="xsmall muted">' + esc(UI.L.slot[r.food.slot]) + '</span>' +
          '<div class="xsmall">✅ ' + (r.matched.map((x) => esc(x.name)).join(', ') || '-') + '</div>' + (r.missing.length ? '<div class="xsmall muted">🛒 ' + r.missing.map((x) => esc(x.name)).join(', ') + '</div>' : '') + '</div></div>' +
          '<div class="btn-wrap" style="margin-top:var(--sp-2)"><a class="btn small" href="#/recipe/' + esc(r.food.id) + '">레시피</a>' +
          '<button type="button" class="btn small primary" data-act="recipe-today" data-food="' + esc(r.food.id) + '" data-slot="' + r.food.slot + '">오늘 식단에 넣기</button></div></div>').join('') + '</div>'
          : '<div class="empty">냉장고 재료로 만들 수 있는 음식이 아직 없어요.</div>') + '</section>';

      return head + add + list + rec;
    }
  };

  const findIng = (n) => UI.findIngredient(n);
  UI.actions['fridge-ing'] = function (el) { // 재료를 고르면 기본 단위 채우기
    const i = findIng(el.value), u = el.form.elements.unit;
    if (i && !u.value) u.placeholder = i.unit;
  };
  UI.actions['fridge-add'] = function (form) {
    const ing = findIng(form.elements.ing.value);
    if (!ing) return UI.toast('목록에 있는 재료를 골라 주세요', 'error');
    const input = { ingredientId: ing.id, quantity: Number(form.elements.qty.value) };
    if (form.elements.unit.value.trim()) input.unit = form.elements.unit.value.trim();
    if (form.elements.exp.value) input.expiryDate = form.elements.exp.value;
    const r = UI.run(() => UI.k.addFridgeItem(input));
    if (r) UI.toast(r.name + ' ' + fmtQty(r.quantity, r.unit) + ' 보관 중', 'ok');
  };
  UI.actions['fridge-edit'] = function (el) { st.edit = st.edit === el.dataset.ing ? null : el.dataset.ing; UI.render(); };
  UI.actions['fridge-save'] = function (form) {
    const patch = { quantity: Number(form.elements.qty.value), expiryDate: form.elements.exp.value || null };
    const r = UI.run(() => UI.k.updateFridgeItem(form.dataset.ing, patch));
    if (r) { st.edit = null; UI.toast('저장했어요', 'ok'); UI.render(); }
  };
  UI.actions['fridge-del'] = function (el) {
    UI.confirm('재료를 삭제할까요?', esc(el.dataset.name) + '을(를) 냉장고에서 뺄게요.', '삭제', '취소', true).then((ok) => {
      if (ok) { UI.run(() => UI.k.removeFridgeItem(el.dataset.ing)); UI.toast('삭제했어요'); }
    });
  };
  UI.actions['fridge-slot'] = function (el) { st.slot = el.dataset.slot; UI.render(); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
