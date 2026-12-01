// 장보기 #/shopping 또는 #/shopping/<start>/<end>
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, addDays, fmtShort, isDate, fmtQty } = UI.util;
  const st = (UI.state.shop = UI.state.shop || { includeSeasonings: false, onlyMissing: false });

  function weekRange(d) { const w = UI.k.getWeek(d); return [w[0].date, w[6].date]; }
  function presets() {
    const t = today(), wk = weekRange(t);
    return [{ id: 'today', label: '오늘', s: t, e: t }, { id: '3d', label: '3일', s: t, e: addDays(t, 2) }, { id: 'week', label: '이번 주', s: wk[0], e: wk[1] }];
  }

  UI.screens.shopping = {
    title: '장보기',
    parse(parts) {
      const t = today();
      let s = isDate(parts[0]) ? parts[0] : t, e = isDate(parts[1]) ? parts[1] : s;
      if (e < s) { const x = s; s = e; e = x; }
      return { start: s, end: e };
    },
    render(p) {
      const k = UI.k;
      const opts = { includeSeasonings: st.includeSeasonings, onlyMissing: st.onlyMissing };
      const items = UI.run(() => k.getShoppingList(p.start, p.end, opts)) || [];
      const pr = presets();
      const active = pr.find((x) => x.s === p.start && x.e === p.end);
      const left = items.filter((i) => !i.purchased).length;

      const head = '<div class="page-head"><div><h1>장보기</h1><p class="sub">' + fmtShort(p.start) + (p.end !== p.start ? ' ~ ' + fmtShort(p.end) : '') + ' 식단 기준 · 남은 항목 ' + left + '개</p></div></div>';
      const period = '<div class="card"><div class="seg" role="group" aria-label="기간">' +
        pr.map((x) => '<a class="btn small' + (active && active.id === x.id ? ' on' : '') + '" href="#/shopping/' + x.s + '/' + x.e + '"' + (active && active.id === x.id ? ' aria-current="true"' : '') + '>' + x.label + '</a>').join('') +
        '<span class="btn small' + (!active ? ' on' : '') + '" aria-hidden="true" style="cursor:default">직접 선택</span></div>' +
        '<form class="form-grid" style="margin-top:var(--sp-3)" data-submit="shop-range">' +
        '<label class="field"><span>시작</span><input class="input" type="date" name="s" value="' + p.start + '" required></label>' +
        '<label class="field"><span>끝</span><input class="input" type="date" name="e" value="' + p.end + '" required></label>' +
        '<div><button type="submit" class="btn small primary">기간 적용</button></div></form>' +
        '<div class="row" style="margin-top:var(--sp-2)">' +
        '<label class="check"><input type="checkbox" data-change="shop-opt" data-opt="onlyMissing"' + (st.onlyMissing ? ' checked' : '') + '> 부족분만 보기</label>' +
        '<label class="check"><input type="checkbox" data-change="shop-opt" data-opt="includeSeasonings"' + (st.includeSeasonings ? ' checked' : '') + '> 양념 포함</label></div>' +
        '<div class="btn-wrap" style="margin-top:var(--sp-2)">' +
        '<button type="button" class="btn small" data-act="shop-copy" data-s="' + p.start + '" data-e="' + p.end + '">📋 복사</button>' +
        '<button type="button" class="btn small" data-act="shop-share" data-s="' + p.start + '" data-e="' + p.end + '">📤 공유</button>' +
        '<button type="button" class="btn small" data-act="shop-clear"' + (items.some((i) => i.purchased) ? '' : ' disabled') + '>체크 모두 해제</button></div></div>';

      let html = '', cat = null;
      items.forEach((i) => {
        if (i.category !== cat) { if (cat !== null) html += '</div>'; cat = i.category; html += '<div class="shop-cat"><h3>' + esc(UI.L.ingredientCategory[cat] || cat) + '</h3>'; }
        const id = 'shop-' + esc(i.ingredientId);
        html += '<div class="shop-item' + (i.purchased ? ' purchased' : '') + '"><input id="' + id + '" type="checkbox" data-change="shop-check" data-ing="' + esc(i.ingredientId) + '"' + (i.purchased ? ' checked' : '') + '>' +
          '<label for="' + id + '"><span class="nm">' + esc(i.name) + '</span>' +
          '<span class="qty">' + (i.needed > 0 ? '부족 ' + fmtQty(i.needed, i.unit) : '충분') + '</span>' +
          '<span class="xsmall muted">필요 ' + fmtQty(i.quantity, i.unit) + (i.inFridge ? ' · 냉장고 보유' : '') + '</span>' +
          (i.inFridge ? '<span class="chip green">🧊</span>' : '') + '</label></div>';
      });
      if (cat !== null) html += '</div>';
      const list = '<div class="card section">' + (items.length ? html : '<p class="muted">살 재료가 없어요 👍</p>') + '</div>';
      return head + period + list;
    }
  };

  function current() { return UI.screens.shopping.parse(location.hash.replace(/^#\/?/, '').split('/').slice(1)); }
  UI.actions['shop-range'] = function (form) {
    const s = form.elements.s.value, e = form.elements.e.value;
    if (!isDate(s) || !isDate(e)) return UI.toast('날짜를 확인해 주세요', 'error');
    location.hash = '#/shopping/' + (s <= e ? s + '/' + e : e + '/' + s);
  };
  UI.actions['shop-opt'] = function (el) { st[el.dataset.opt] = el.checked; UI.render(); };
  UI.actions['shop-clear'] = function () { UI.run(() => UI.k.clearPurchased()); UI.toast('구매 체크를 모두 풀었어요'); };
  UI.actions['shop-check'] = function (el) {
    const id = el.dataset.ing, on = el.checked;
    const p = current();
    const item = (UI.run(() => UI.k.getShoppingList(p.start, p.end, { includeSeasonings: st.includeSeasonings })) || []).find((x) => x.ingredientId === id);
    UI.run(() => UI.k.setPurchased(id, on));
    if (!on || !item) return;
    const qty = item.needed > 0 ? item.needed : item.quantity;
    UI.confirm('냉장고에 넣을까요?', esc(item.name) + ' ' + esc(fmtQty(qty, item.unit)) + '을(를) 냉장고에 추가해요.', '넣기', '아니요').then((ok) => {
      if (!ok) return;
      const r = UI.run(() => UI.k.addFridgeItem({ ingredientId: id, quantity: qty, unit: item.unit }));
      if (r) UI.toast(item.name + '을(를) 냉장고에 넣었어요', 'ok');
    });
  };
  function text(el) { return UI.run(() => UI.k.getShoppingText(el.dataset.s, el.dataset.e, { includeSeasonings: st.includeSeasonings, onlyMissing: st.onlyMissing })) || ''; }
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(() => UI.toast('장보기 목록을 복사했어요', 'ok'), () => UI.textModal('장보기 목록', t));
    }
    return UI.textModal('장보기 목록', t);
  }
  UI.actions['shop-copy'] = function (el) { copy(text(el)); };
  UI.actions['shop-share'] = function (el) {
    const t = text(el);
    if (navigator.share) {
      navigator.share({ title: "Ian's Kitchen 장보기", text: t }).catch((e) => { if (!e || e.name !== 'AbortError') copy(t); });
    } else copy(t);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
