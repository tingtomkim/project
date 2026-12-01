// 연간 캘린더 #/calendar/YYYY/MM
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, pad, weekday, wdClass, WD } = UI.util;

  function nameOf(v, slot) { const d = v.dishes.find((x) => x.slot === slot); return d && d.food ? d.food.name : '-'; }
  function dots(v) {
    return '<span class="dots" aria-label="' + esc(statusText(v)) + '"><span class="dot ' + v.status + '"></span>' + (v.hasFeedback ? '<span class="dot feedback"></span>' : '') + '</span>';
  }
  function statusText(v) { return ({ planned: '계획', locked: '잠금', done: '완료' }[v.status] || '') + (v.hasFeedback ? ', 기록 있음' : ''); }

  UI.screens.calendar = {
    title: '캘린더',
    parse(parts) {
      const t = today();
      let y = Number(parts[0]) || Number(t.slice(0, 4)), m = Number(parts[1]) || Number(t.slice(5, 7));
      if (m < 1 || m > 12) m = Number(t.slice(5, 7));
      return { y, m };
    },
    render(p) {
      const { y, m } = p;
      const days = UI.k.getMonth(y, m); // 렌더당 1회 (ENG-001 성능 메모)
      const prev = m === 1 ? [y - 1, 12] : [y, m - 1], next = m === 12 ? [y + 1, 1] : [y, m + 1];
      const tabs = '<nav class="month-tabs" aria-label="월 선택">' + Array.from({ length: 12 }, (_, i) => i + 1).map((mm) =>
        '<a href="#/calendar/' + y + '/' + pad(mm) + '"' + (mm === m ? ' aria-current="page"' : '') + '>' + mm + '월</a>').join('') + '</nav>';
      const head = '<div class="page-head"><h1>' + y + '년 ' + m + '월</h1><div class="row">' +
        '<a class="btn icon" href="#/calendar/' + prev[0] + '/' + pad(prev[1]) + '" aria-label="이전 달">‹</a>' +
        '<a class="btn small" href="#/calendar/' + today().slice(0, 4) + '/' + today().slice(5, 7) + '">이번 달</a>' +
        '<a class="btn icon" href="#/calendar/' + next[0] + '/' + pad(next[1]) + '" aria-label="다음 달">›</a>' +
        '<label class="field" style="flex-direction:row;align-items:center"><span class="sr-only">연도</span><select class="input" data-change="cal-year" style="width:auto">' +
        [y - 1, y, y + 1].map((yy) => '<option value="' + yy + '"' + (yy === y ? ' selected' : '') + '>' + yy + '년</option>').join('') + '</select></label>' +
        '</div></div>';
      const legend = '<div class="legend"><span><i class="dot planned"></i>계획</span><span><i class="dot locked"></i>잠금</span><span><i class="dot done"></i>완료</span><span><i class="dot feedback"></i>기록 있음</span></div>';

      const offset = (weekday(days[0].date) + 6) % 7; // 월요일 시작
      const grid = '<div class="cal-grid" role="grid">' + ['월', '화', '수', '목', '금', '토', '일'].map((w, i) => '<div class="wd ' + (i === 5 ? 'sat' : i === 6 ? 'sun' : '') + '">' + w + '</div>').join('') +
        '<div class="cal-cell blank"></div>'.repeat(offset) +
        days.map((v) => '<a class="cal-cell' + (v.isToday ? ' is-today' : '') + '" href="#/day/' + v.date + '" aria-label="' + esc(UI.util.fmtDate(v.date) + ' ' + nameOf(v, 'soup') + ', ' + nameOf(v, 'main') + ', ' + statusText(v)) + '">' +
          '<div class="top"><b class="' + wdClass(v.date) + '">' + Number(v.date.slice(8)) + '</b>' + dots(v) + '</div>' +
          '<div class="m">🥣 ' + esc(nameOf(v, 'soup')) + '</div><div class="m">🍖 ' + esc(nameOf(v, 'main')) + '</div>' +
          (v.daycareLunch && v.daycareLunch.length ? '<div class="m muted">🏫 점심 있음</div>' : '') + '</a>').join('') + '</div>';

      const list = '<div class="cal-list">' + days.map((v) => '<a class="cal-card' + (v.isToday ? ' is-today' : '') + '" href="#/day/' + v.date + '"' + (v.isToday ? ' id="cal-today"' : '') + '>' +
        '<div class="d ' + wdClass(v.date) + '"><b>' + Number(v.date.slice(8)) + '</b><small>' + WD[weekday(v.date)] + '</small></div>' +
        '<div class="menu"><div>🥣 ' + esc(nameOf(v, 'soup')) + '</div><div>🍖 ' + esc(nameOf(v, 'main')) + '</div></div>' + dots(v) + '</a>').join('') + '</div>';

      return head + tabs + legend + grid + list;
    },
    after(rootEl, p, first) {
      if (!first) return;
      const t = rootEl.querySelector('#cal-today');
      if (t && t.offsetParent) t.scrollIntoView({ block: 'center' });
    }
  };
  UI.actions['cal-year'] = function (el) {
    const p = UI.screens.calendar.parse((location.hash.split('/').slice(2)));
    location.hash = '#/calendar/' + el.value + '/' + pad(p.m);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
