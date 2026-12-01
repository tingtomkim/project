// 날짜 상세 #/day/YYYY-MM-DD
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, addDays, fmtDate, fmtShort, isDate, fmtNum } = UI.util;
  const st = (UI.state.day = UI.state.day || { alt: null }); // alt: 'date|slot|index'

  UI.screens.day = {
    title: '날짜 상세',
    parse(parts) { return { date: isDate(parts[0]) ? parts[0] : today() }; },
    render(p) {
      const k = UI.k, d = p.date;
      const v = k.getMealView(d);
      const fb = UI.feedbackMap(d);
      const canRecord = d <= today();
      const dups = UI.run(() => k.getRecentDuplicates(d, 14)) || [];
      const locked = v.status === 'locked';

      const head = '<div class="page-head"><div><h1>' + esc(fmtDate(d, true)) + '</h1><p class="sub">' + UI.statusLabel(v.status) + (v.isToday ? ' · 오늘' : '') + '</p></div>' +
        '<div class="daynav"><a class="btn icon" href="#/day/' + addDays(d, -1) + '" aria-label="이전 날">‹</a>' +
        '<a class="btn small" href="#/week/' + d + '">주간 보기</a>' +
        '<a class="btn icon" href="#/day/' + addDays(d, 1) + '" aria-label="다음 날">›</a></div></div>';

      const tools = '<div class="card"><div class="row between"><div class="row">' +
        '<button type="button" class="btn small" data-act="day-lock" data-date="' + d + '" aria-pressed="' + locked + '"' + (v.isPast ? ' disabled' : '') + '>' + (locked ? '🔒 잠금 해제' : '🔓 잠그기') + '</button>' +
        '<span class="small muted">' + (v.isPast ? '지난 날 식단은 바꿀 수 없어요' : '잠그면 취향 반영 때 이 날은 그대로예요') + '</span></div></div>' +
        '<div style="margin-top:var(--sp-3)">' + UI.c.regenButtons(d, v.isPast) + '</div></div>';

      const daycare = v.daycareLunch && v.daycareLunch.length ? '<div class="daycare" style="margin-top:var(--sp-3)"><span aria-hidden="true">🏫</span><div><b>유치원 점심</b> · ' + esc(v.daycareLunch.join(', ')) + '</div></div>' : '';
      const warns = v.warnings && v.warnings.length ? '<div class="warn" style="margin-top:var(--sp-3)">' + v.warnings.map(esc).join('<br>') + '</div>' : '';

      const dishes = '<section class="section"><h2>🍽️ 식단</h2><div class="grid g3">' + v.dishes.map((x) => UI.c.dishCard(x, {
        actions: (dish) => '<button type="button" class="btn small" data-act="day-alt" data-date="' + d + '" data-slot="' + dish.slot + '" data-index="' + dish.index + '"' + (v.isPast ? ' disabled' : '') + ' aria-expanded="' + (st.alt === d + '|' + dish.slot + '|' + dish.index) + '">바꾸기</button>',
        extra: (dish) => altPanel(d, dish) + (dish.food && canRecord ? UI.c.feedbackRow(d, dish.food.id, fb[dish.food.id]) : '')
      })).join('') +
        (v.dishes.filter((x) => x.slot === 'side').length < k.getProfile().sideCount && !v.isPast ? '<button type="button" class="card btn" data-act="day-alt" data-date="' + d + '" data-slot="side" data-index="' + v.dishes.filter((x) => x.slot === 'side').length + '">＋ 반찬 추가</button>' + altPanel(d, { slot: 'side', index: v.dishes.filter((x) => x.slot === 'side').length }) : '') +
        '</div>' + (canRecord ? '' : '<p class="note">식사 기록은 오늘과 지난 날만 남길 수 있어요.</p>') + '</section>';

      const info = '<div class="grid g2 section">' +
        '<div class="card"><h3>📊 영양 · ⏱ ' + v.totalTime + '분</h3>' + UI.c.nutrition(v.nutrition) + '</div>' +
        '<div class="card"><div class="row between"><h3>🧺 필요한 재료</h3>' + (v.needsShopping ? '<span class="chip warm">장보기 필요</span>' : '<span class="chip green">재료 충분</span>') + '</div>' +
        '<div class="row" style="margin-top:var(--sp-2)">' + v.ingredients.map((i) => '<span class="chip ' + (i.inFridge ? 'green' : '') + '">' + esc(i.name) + ' ' + UI.util.fmtQty(i.quantity, i.unit) + (i.inFridge ? ' ✓' : '') + '</span>').join('') + '</div>' +
        '<div class="row" style="margin-top:var(--sp-3)"><a class="btn small" href="#/shopping/' + d + '/' + d + '">🛒 이 날 장보기</a></div></div>' +
        '</div>';

      const dupHtml = '<section class="section"><h2>⚠️ 최근 14일 중복</h2><div class="card">' +
        (dups.length ? dups.map((x) => '<div class="list-item">' + UI.c.art(x.food, 'xs') + '<div class="grow"><b>' + esc(x.food.name) + '</b> <span class="chip warm">' + x.count + '회</span><div class="xsmall muted">' + x.dates.map(fmtShort).join(', ') + '</div></div></div>').join('') : '<p class="small muted">최근 14일 동안 겹친 음식이 없어요 👍</p>') +
        '</div></section>';

      return head + tools + daycare + warns + dishes + info + dupHtml;
    }
  };

  function altPanel(d, dish) {
    if (st.alt !== d + '|' + dish.slot + '|' + dish.index) return '';
    const alts = UI.run(() => UI.k.getAlternatives(d, dish.slot, dish.index, { limit: 6 })) || [];
    return '<div class="alt-panel"><div class="row between"><b class="small">대체 후보</b><button type="button" class="btn small ghost" data-act="day-alt-close" aria-label="후보 닫기">닫기</button></div>' +
      (alts.length ? alts.map((a) => '<div class="alt-item">' + UI.c.art(a.food, 'xs') + '<div class="grow"><div><b>' + esc(a.food.name) + '</b> ' + UI.c.algNums(a.food.allergens) + '</div><div class="xsmall muted">' + esc(a.reason || '') + ' · ' + a.food.cookingTime + '분 · 점수 ' + fmtNum(a.score) + '</div></div>' +
        '<button type="button" class="btn small primary" data-act="day-replace" data-date="' + d + '" data-slot="' + dish.slot + '" data-index="' + dish.index + '" data-food="' + esc(a.food.id) + '">선택</button></div>').join('') : '<p class="small muted">조건에 맞는 후보가 없어요.</p>') + '</div>';
  }

  UI.actions['day-alt'] = function (el) {
    const key = el.dataset.date + '|' + el.dataset.slot + '|' + el.dataset.index;
    st.alt = st.alt === key ? null : key;
    UI.render();
  };
  UI.actions['day-alt-close'] = function () { st.alt = null; UI.render(); };
  UI.actions['day-replace'] = function (el) {
    st.alt = null;
    const v = UI.run(() => UI.k.replaceDish(el.dataset.date, el.dataset.slot, Number(el.dataset.index), el.dataset.food));
    if (v) UI.toast('바꿨어요 (이 날은 잠금 상태가 돼요)', 'ok'); else UI.render();
  };
  UI.actions['day-lock'] = function (el) {
    const v = UI.run(() => UI.k.setLocked(el.dataset.date, el.getAttribute('aria-pressed') !== 'true'));
    if (v) UI.toast(v.status === 'locked' ? '잠갔어요' : '잠금을 풀었어요', 'ok');
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
