// 대시보드 #/
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, fmtDate, fmtNum } = UI.util;

  UI.screens.dashboard = {
    title: '오늘',
    render() {
      const k = UI.k, d = today();
      const v = k.getMealView(d);
      const profile = k.getProfile();
      const main = v.dishes.filter((x) => x.slot === 'soup' || x.slot === 'main' || x.slot === 'side');
      const small = v.dishes.filter((x) => (x.slot === 'rice' || x.slot === 'fruit') && x.food);
      const fb = UI.feedbackMap(d);
      const leftovers = UI.run(() => k.recommendLeftovers(d, { limit: 4 })) || [];
      const month = Number(d.slice(5, 7));
      const season = UI.run(() => k.getSeasonInfo(month));
      const top = (UI.run(() => k.getTopFoods(3)) || []);

      const head = '<div class="hero"><div><div class="date">' + esc(fmtDate(d)) + '</div>' +
        '<p class="greet">' + esc(profile.name) + '이를 위한 오늘 저녁 식단이에요 🍚</p></div>' +
        '<div class="row"><span class="chip ' + (v.status === 'locked' ? 'mustard' : v.status === 'done' ? 'green' : '') + '">' + statusLabel(v.status) + '</span>' +
        '<a class="btn small" href="#/day/' + d + '">상세 보기</a></div></div>' +
        (v.daycareLunch && v.daycareLunch.length ? '<div class="daycare"><span aria-hidden="true">🏫</span><div><b>유치원 점심</b> · ' + esc(v.daycareLunch.join(', ')) + '</div></div>' : '');

      const dishes = '<section class="section"><h2>🍽️ 오늘의 식단</h2>' +
        '<div class="grid g3">' + main.map((x) => UI.c.dishCard(x)).join('') + '</div>' +
        (small.length ? '<div class="mini-list" style="margin-top:var(--sp-3)">' + small.map((x) => '<a class="mini" href="#/recipe/' + esc(x.food.id) + '">' + UI.c.art(x.food, 'xs') + '<span><span class="xsmall muted">' + esc(UI.L.slot[x.slot]) + '</span> ' + esc(x.food.name) + '</span></a>').join('') + '</div>' : '') +
        (v.warnings && v.warnings.length ? '<div class="warn" style="margin-top:var(--sp-3)">' + v.warnings.map(esc).join('<br>') + '</div>' : '') +
        '</section>' +
        '<section class="section"><h2>🔁 메뉴 변경</h2>' + UI.c.regenButtons(d) + '</section>' +
        '<section class="section"><h2>📝 오늘 식사 기록</h2><div class="card">' +
        (v.dishes.filter((x) => x.food).map((x) => '<div class="list-item" style="display:block"><div class="row">' + UI.c.art(x.food, 'xs') + '<b>' + esc(x.food.name) + '</b></div>' + UI.c.feedbackRow(d, x.food.id, fb[x.food.id]) + '</div>').join('')) +
        '</div></section>';

      const summary = '<section class="section"><h2>📊 요약</h2><div class="card">' +
        '<div class="summary-grid">' +
        '<div class="stat"><div class="v">' + v.totalTime + '분</div><div class="k">예상 조리 시간</div></div>' +
        '<div class="stat"><div class="v">' + (v.needsShopping ? '<span class="chip warm">장보기 필요</span>' : '<span class="chip green">재료 충분</span>') + '</div><div class="k">냉장고 기준</div></div>' +
        '</div>' + UI.c.nutrition(v.nutrition) +
        '<h3 class="small muted" style="margin-top:var(--sp-3)">필요한 재료</h3><div class="row" style="margin-top:var(--sp-2)">' +
        v.ingredients.map((i) => '<span class="chip ' + (i.inFridge ? 'green' : '') + '">' + esc(i.name) + ' ' + UI.util.fmtQty(i.quantity, i.unit) + (i.inFridge ? ' ✓' : '') + '</span>').join('') + '</div>' +
        '<div class="row" style="margin-top:var(--sp-3)"><a class="btn small" href="#/shopping/' + d + '/' + d + '">🛒 오늘 장보기</a></div>' +
        '</div></section>';

      const left = '<section class="section"><h2>♻️ 남은 재료 활용</h2><div class="card">' +
        (leftovers.length ? leftovers.map((r) => '<div class="list-item">' + UI.c.art(r.food, 'sm') + '<div class="grow"><a class="name" href="#/recipe/' + esc(r.food.id) + '">' + esc(r.food.name) + '</a><div class="small muted">' + esc(r.reason) + '</div></div></div>').join('') : '<p class="muted small">어제 쓰고 남은 재료로 만들 추천이 아직 없어요.</p>') +
        '</div></section>';

      const seasonHtml = season ? '<section class="section"><h2>🌿 이달의 제철 식재료</h2><div class="card">' +
        '<p class="small muted">' + month + '월엔 이런 재료가 맛있어요! 제철 재료는 영양도 맛도 가득해요.</p>' +
        (season.highlights || []).map((h) => '<div class="season-item"><span class="emo" aria-hidden="true">' + esc(h.emoji) + '</span><div><b>' + esc(h.name) + '</b><p class="small muted">' + esc(h.text) + '</p></div></div>').join('') +
        '<div class="row" style="margin-top:var(--sp-2)">' + (season.ingredients || []).map((i) => '<span class="chip green">' + esc(i.name) + '</span>').join('') + '</div>' +
        '</div></section>' : '';

      const topHtml = '<section class="section"><h2>🏆 ' + esc(profile.name) + '이 인기 TOP 10</h2><div class="card">' +
        (top.length ? top.map((t, i) => '<div class="list-item"><b>' + (i + 1) + '</b>' + UI.c.art(t.food, 'xs') + '<div class="grow"><a class="name" href="#/recipe/' + esc(t.food.id) + '">' + esc(t.food.name) + '</a><div class="xsmall muted">기록 ' + t.count + '회 · 점수 ' + fmtNum(t.score) + '</div></div></div>').join('') : '<p class="muted small">식사 기록을 남기면 순위가 생겨요.</p>') +
        '<div class="row" style="margin-top:var(--sp-2)"><a class="btn small" href="#/records">전체 보기</a></div></div></section>';

      return head + '<div class="dash"><div>' + dishes + '</div><div>' + summary + left + seasonHtml + topHtml + '</div></div>';
    }
  };

  function statusLabel(s) { return s === 'locked' ? '🔒 잠금' : s === 'done' ? '✅ 완료' : '📅 계획'; }
  UI.statusLabel = statusLabel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
