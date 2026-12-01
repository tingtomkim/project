// 주간 식단표 #/week/YYYY-MM-DD
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, addDays, fmtShort, isDate, fmtNum, wdClass } = UI.util;
  const SLOTS = ['soup', 'main', 'side', 'rice', 'fruit'];

  function foodLink(f) { return '<a href="#/recipe/' + esc(f.id) + '">' + esc(f.name) + '</a> ' + UI.c.algNums(f.allergens); }
  function cell(v, slot) {
    const list = v.dishes.filter((x) => x.slot === slot && x.food);
    return list.length ? list.map((x) => '<div>' + foodLink(x.food) + '</div>').join('') : '<span class="muted">-</span>';
  }

  UI.screens.week = {
    title: '주간 식단표',
    parse(parts) { return { date: isDate(parts[0]) ? parts[0] : today() }; },
    render(p) {
      const k = UI.k;
      const days = k.getWeek(p.date);
      const wn = UI.run(() => k.getWeekNutrition(p.date));
      const start = days[0].date, end = days[6].date;
      const head = '<div class="page-head"><div><h1>주간 식단표</h1><p class="sub">' + fmtShort(start) + ' ~ ' + fmtShort(end) + '</p></div>' +
        '<div class="row"><a class="btn icon" href="#/week/' + addDays(start, -7) + '" aria-label="이전 주">‹</a>' +
        '<a class="btn small" href="#/week/' + today() + '">이번 주</a>' +
        '<a class="btn icon" href="#/week/' + addDays(start, 7) + '" aria-label="다음 주">›</a>' +
        '<a class="btn small primary" href="#/shopping/' + start + '/' + end + '">🛒 이 주 장보기</a></div></div>';

      const table = '<div class="week-table-wrap"><table class="week-table"><thead><tr><th scope="col">구분</th>' +
        days.map((v) => '<th scope="col" class="' + (v.isToday ? 'today-col' : '') + '"><a class="' + wdClass(v.date) + '" href="#/day/' + v.date + '">' + fmtShort(v.date) + '</a></th>').join('') + '</tr></thead><tbody>' +
        SLOTS.map((s) => '<tr><th scope="row">' + esc(UI.L.slot[s]) + '</th>' + days.map((v) => '<td class="' + (v.isToday ? 'today-col' : '') + '">' + cell(v, s) + '</td>').join('') + '</tr>').join('') +
        '<tr class="nu-row"><th scope="row">영양</th>' + days.map((v) => '<td>' + fmtNum(v.nutrition.kcal) + 'kcal<br>단백질 ' + fmtNum(v.nutrition.protein) + 'g</td>').join('') + '</tr>' +
        '<tr class="nu-row"><th scope="row">유치원 점심</th>' + days.map((v) => '<td>' + (v.daycareLunch && v.daycareLunch.length ? esc(v.daycareLunch.join(', ')) : '-') + '</td>').join('') + '</tr>' +
        '</tbody></table></div>';

      const cards = '<div class="week-cards">' + days.map((v) => '<div class="card' + (v.isToday ? ' is-today' : '') + '"><div class="row between"><a class="' + wdClass(v.date) + '" href="#/day/' + v.date + '"><b>' + fmtShort(v.date) + '</b></a><span class="small muted">' + fmtNum(v.nutrition.kcal) + 'kcal · ' + v.totalTime + '분</span></div>' +
        '<div class="small" style="margin-top:var(--sp-2)">' + SLOTS.map((s) => {
          const list = v.dishes.filter((x) => x.slot === s && x.food);
          return list.length ? '<div><span class="muted">' + esc(UI.L.slot[s]) + '</span> · ' + list.map((x) => foodLink(x.food)).join(', ') + '</div>' : '';
        }).join('') + '</div></div>').join('') + '</div>';

      const algLegend = '<p class="note">알레르기 표시: ' + UI.k.getAllergens().map((a) => UI.util.circled(a.code) + esc(a.name)).join(' ') + '</p>';

      const nu = wn ? '<section class="section grid g2"><div class="card"><h3>📊 주간 영양 합계</h3>' + UI.c.nutrition(wn.total) + '</div>' +
        '<div class="card"><h3>📈 일평균</h3>' + UI.c.nutrition(wn.dailyAverage) +
        '<h3 class="small muted" style="margin-top:var(--sp-3)">단백질 종류 · 채소 ' + wn.vegetableCount + '가지 · ' + wn.colorCount + '색</h3><div class="row" style="margin-top:var(--sp-2)">' +
        (wn.proteinKinds || []).map((x) => '<span class="chip green">' + esc(UI.L.protein[x] || x) + '</span>').join('') + '</div></div></section>' : '';

      return head + table + cards + algLegend + nu;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
