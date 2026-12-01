// 식사 기록 #/records, 더보기 #/more
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, fmtDate, fmtShort, fmtNum } = UI.util;

  UI.screens.records = {
    title: '식사 기록',
    render() {
      const k = UI.k;
      const fbs = k.getFeedback();
      const top = UI.run(() => k.getTopFoods(10)) || [];
      const dups = UI.run(() => k.getRecentDuplicates(today(), 14)) || [];
      const byDate = {};
      fbs.forEach((f) => { (byDate[f.date] = byDate[f.date] || []).push(f); });
      const dates = Object.keys(byDate).sort().reverse();

      const head = '<div class="page-head"><div><h1>식사 기록</h1><p class="sub">기록 ' + fbs.length + '개 · 기록은 오늘·지난 날 상세 화면이나 대시보드에서 남겨요</p></div><a class="btn small primary" href="#/day/' + today() + '">오늘 기록하기</a></div>';

      const list = '<section class="section"><h2>🗓️ 날짜별 기록</h2>' + (dates.length ? dates.map((d) => '<div class="card"><div class="row between"><a href="#/day/' + d + '"><b>' + esc(fmtDate(d, true)) + '</b></a></div>' +
        byDate[d].map((f) => {
          const food = k.getFood(f.foodId);
          return '<div class="list-item">' + UI.c.art(food, 'xs') + '<div class="grow"><b>' + esc(food ? food.name : f.foodId) + '</b> <span class="chip">' + esc(UI.L.eatingStatus[f.eatingStatus]) + '</span>' +
            (f.rating ? ' <span class="xsmall">' + '★'.repeat(f.rating) + '</span>' : '') + (f.memo ? '<div class="xsmall muted">' + esc(f.memo) + '</div>' : '') + '</div>' +
            '<button type="button" class="btn small ghost" data-act="feedback-remove" data-date="' + d + '" data-food="' + esc(f.foodId) + '" aria-label="' + esc(food ? food.name : '') + ' 기록 지우기">✕</button></div>';
        }).join('') + '</div>').join('') : '<div class="empty">아직 기록이 없어요.</div>') + '</section>';

      const topHtml = '<div class="card"><h2>🏆 TOP 10</h2>' + (top.length ? top.map((t, i) => '<div class="list-item"><b style="width:1.5em">' + (i + 1) + '</b>' + UI.c.art(t.food, 'xs') + '<div class="grow"><a class="name" href="#/recipe/' + esc(t.food.id) + '">' + esc(t.food.name) + '</a><div class="xsmall muted">기록 ' + t.count + '회 · 점수 ' + fmtNum(t.score) + (t.rating ? ' · ' + esc(UI.L.rating[t.rating]) : '') + '</div></div></div>').join('') : '<p class="small muted">기록이 쌓이면 순위가 생겨요.</p>') + '</div>';
      const dupHtml = '<div class="card"><h2>🔍 최근 14일 중복 분석</h2>' + (dups.length ? dups.map((x) => '<div class="list-item">' + UI.c.art(x.food, 'xs') + '<div class="grow"><b>' + esc(x.food.name) + '</b> <span class="chip warm">' + x.count + '회</span><div class="xsmall muted">' + x.dates.map(fmtShort).join(', ') + '</div></div></div>').join('') : '<p class="small muted">최근 14일 동안 2번 이상 나온 음식이 없어요.</p>') + '</div>';

      return head + '<div class="grid g2"><div>' + list + '</div><div class="section stack">' + topHtml + dupHtml + '</div></div>';
    }
  };

  UI.screens.more = {
    title: '더보기',
    render() {
      return '<div class="page-head"><h1>더보기</h1></div><nav class="card more-menu" aria-label="더보기 메뉴" style="padding:0">' +
        UI.MORE.map((m) => '<a href="' + m.href + '"><span aria-hidden="true">' + m.ico + '</span>' + esc(m.label) + '</a>').join('') + '</nav>';
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
