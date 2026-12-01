// 설정 #/settings
(function (root) {
  const UI = root.IanKitchenUI;
  const { esc, today, isDate, circled, fmtDate } = UI.util;
  const st = (UI.state.settings = UI.state.settings || { dcDate: null });

  UI.screens.settings = {
    title: '설정',
    render() {
      const k = UI.k;
      const p = k.getProfile();
      const ingMap = UI.ingMap();
      st.dcDate = st.dcDate || today();
      const dc = UI.run(() => k.getDaycareLunch(st.dcDate));

      const profile = '<form class="card" data-submit="settings-profile"><h2>👦 프로필</h2><div class="form-grid" style="margin-top:var(--sp-3)">' +
        '<label class="field"><span>이름</span><input class="input" name="name" value="' + esc(p.name) + '" maxlength="20" required></label>' +
        '<label class="field"><span>나이 (세)</span><input class="input" name="age" type="number" min="1" max="19" value="' + esc(p.ageYears) + '" required></label>' +
        '<label class="field"><span>키 (cm)</span><input class="input" name="height" type="number" min="50" max="200" value="' + esc(p.heightCm) + '"></label>' +
        '<label class="field"><span>인분</span><input class="input" name="servings" type="number" min="0.5" max="10" step="0.5" value="' + esc(p.servings) + '" required></label>' +
        '<fieldset class="field" style="border:0;padding:0;margin:0"><legend class="small muted">반찬 수 (메인 외)</legend><div class="row">' +
        [2, 3].map((n) => '<label class="check"><input type="radio" name="sideCount" value="' + n + '"' + (p.sideCount === n ? ' checked' : '') + '> ' + n + '개</label>').join('') + '</div></fieldset></div>' +
        '<fieldset style="border:0;padding:0;margin:var(--sp-4) 0 0"><legend><b>알레르기 (19종)</b> <span class="small muted">체크한 재료는 식단에서 빠져요</span></legend><div class="check-grid">' +
        k.getAllergens().map((a) => '<label class="check"><input type="checkbox" name="alg" value="' + a.code + '"' + (p.allergens.includes(a.code) ? ' checked' : '') + '> ' + circled(a.code) + ' ' + esc(a.name) + '</label>').join('') + '</div></fieldset>' +
        '<div class="row" style="margin-top:var(--sp-3)"><button type="submit" class="btn primary">프로필 저장</button></div></form>';

      const excl = '<div class="card"><h2>🚫 제외 재료</h2><p class="small muted">여기 넣은 재료가 든 음식은 식단에 나오지 않아요.</p>' +
        '<div class="row" style="margin-top:var(--sp-2)">' + (p.excludedIngredientIds.length ? p.excludedIngredientIds.map((id) => '<span class="chip warm">' + esc(ingMap[id] ? ingMap[id].name : id) +
          ' <button type="button" class="btn small ghost" style="min-height:28px;padding:0 4px" data-act="settings-excl-del" data-ing="' + esc(id) + '" aria-label="' + esc(ingMap[id] ? ingMap[id].name : id) + ' 제외 해제">✕</button></span>').join('') : '<span class="small muted">없음</span>') + '</div>' +
        '<form class="row" style="margin-top:var(--sp-3);flex-wrap:nowrap" data-submit="settings-excl-add"><label class="field" style="flex:1"><span class="sr-only">제외할 재료</span><input class="input" name="ing" list="excl-list" placeholder="재료 이름 (예: 새우)" required autocomplete="off"></label>' +
        '<datalist id="excl-list">' + Object.keys(ingMap).map((id) => '<option value="' + esc(ingMap[id].name) + '"></option>').join('') + '</datalist>' +
        '<button type="submit" class="btn">추가</button></form></div>';

      const daycare = '<div class="card"><h2>🏫 유치원 점심</h2><p class="small muted">점심과 같은 음식은 저녁에서 빠지고, 같은 단백질은 덜 나와요.</p>' +
        '<form class="stack" style="margin-top:var(--sp-3)" data-submit="settings-dc">' +
        '<label class="field"><span>날짜</span><input class="input" type="date" name="date" value="' + st.dcDate + '" data-change="settings-dc-date" required></label>' +
        '<p class="small">' + esc(fmtDate(st.dcDate)) + ' 현재: ' + (dc == null ? '<span class="muted">등록 없음</span>' : dc.length ? esc(dc.join(', ')) : '<span class="muted">점심 없음</span>') + '</p>' +
        '<label class="field"><span>메뉴 (쉼표나 줄바꿈으로 구분)</span><textarea class="input" name="items" placeholder="기장밥, 홍게살순두부국, 김치">' + esc(dc ? dc.join('\n') : '') + '</textarea></label>' +
        '<div class="btn-wrap"><button type="submit" class="btn primary">저장</button>' +
        '<button type="button" class="btn" data-act="settings-dc-none">이 날 점심 없음</button>' +
        '<button type="button" class="btn" data-act="settings-dc-reset">기본값으로</button></div></form></div>';

      const data = '<div class="card"><h2>💾 데이터</h2><p class="small muted">이 브라우저에 저장돼요. 기기를 바꾸려면 백업 파일을 옮겨 복원하세요.</p>' +
        '<div class="btn-wrap" style="margin-top:var(--sp-3)"><button type="button" class="btn primary" data-act="settings-export">⬇ 백업 다운로드 (.json)</button>' +
        '<button type="button" class="btn" data-act="settings-pick">⬆ 복원 (파일 선택)</button><input id="restore-file" class="sr-only" type="file" accept=".json,application/json" data-change="settings-import" tabindex="-1" aria-hidden="true">' +
        '<button type="button" class="btn danger" data-act="settings-reset">초기화</button></div>' +
        '<p class="note">초기화하면 취향·기록·냉장고·식단 변경이 지워져요. 프로필은 유지돼요.</p></div>';

      return '<div class="page-head"><h1>설정</h1></div><div class="grid g2"><div class="stack">' + profile + excl + '</div><div class="stack">' + daycare + data + '</div></div>';
    }
  };

  UI.actions['settings-profile'] = function (form) {
    const el = form.elements;
    const patch = {
      name: el.name.value.trim(), ageYears: Number(el.age.value), servings: Number(el.servings.value),
      sideCount: Number((form.querySelector('input[name="sideCount"]:checked') || {}).value || 3),
      allergens: Array.from(form.querySelectorAll('input[name="alg"]:checked')).map((x) => Number(x.value))
    };
    if (el.height.value) patch.heightCm = Number(el.height.value);
    const res = UI.run(() => UI.k.updateProfile(patch));
    if (res) { UI.toast('프로필을 저장했어요', 'ok'); UI.afterPrefChange(res); }
  };
  function setExcl(ids, msg) {
    const res = UI.run(() => UI.k.updateProfile({ excludedIngredientIds: ids }));
    if (res) { UI.toast(msg, 'ok'); UI.afterPrefChange(res); }
  }
  UI.actions['settings-excl-add'] = function (form) {
    const n = form.elements.ing.value.trim();
    const ing = UI.findIngredient(n);
    if (!ing) return UI.toast('목록에 있는 재료를 골라 주세요', 'error');
    const ids = UI.k.getProfile().excludedIngredientIds;
    if (ids.includes(ing.id)) return UI.toast('이미 제외한 재료예요');
    setExcl(ids.concat(ing.id), ing.name + '을(를) 제외했어요');
  };
  UI.actions['settings-excl-del'] = function (el) {
    setExcl(UI.k.getProfile().excludedIngredientIds.filter((x) => x !== el.dataset.ing), '제외를 풀었어요');
  };
  UI.actions['settings-dc-date'] = function (el) { if (isDate(el.value)) { st.dcDate = el.value; UI.render(); } };
  UI.actions['settings-dc'] = function (form) {
    const items = form.elements.items.value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
    if (!items.length) return UI.toast('메뉴를 입력하거나 "이 날 점심 없음"을 눌러 주세요', 'error');
    UI.run(() => UI.k.setDaycareLunch(st.dcDate, items)) !== undefined && UI.toast('유치원 점심을 저장했어요', 'ok');
  };
  UI.actions['settings-dc-none'] = function () { UI.run(() => UI.k.setDaycareLunch(st.dcDate, [])) !== undefined && UI.toast('이 날은 점심 없음으로 저장했어요', 'ok'); };
  UI.actions['settings-dc-reset'] = function () { UI.run(() => UI.k.setDaycareLunch(st.dcDate, null)) !== undefined && UI.toast('기본값으로 되돌렸어요', 'ok'); };

  UI.actions['settings-export'] = function () {
    const json = UI.run(() => UI.k.exportData());
    if (!json) return;
    const d = new Date();
    const name = 'ians-kitchen-backup-' + d.getFullYear() + UI.util.pad(d.getMonth() + 1) + UI.util.pad(d.getDate()) + '.json';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    UI.toast(name + ' 저장', 'ok');
  };
  UI.actions['settings-import'] = function (input) {
    const file = input.files && input.files[0];
    if (!file) return;
    UI.confirm('백업을 복원할까요?', esc(file.name) + '의 내용으로 지금 데이터를 바꿔요.', '복원', '취소', true).then((ok) => {
      if (!ok) { input.value = ''; return; }
      const reader = new FileReader();
      reader.onload = () => {
        const r = UI.run(() => UI.k.importData(String(reader.result)));
        if (r && r.ok) UI.toast('복원했어요', 'ok');
        else UI.toast('복원 실패: ' + ((r && r.error) || '파일을 확인해 주세요'), 'error');
        input.value = '';
      };
      reader.onerror = () => { UI.toast('파일을 읽지 못했어요', 'error'); input.value = ''; };
      reader.readAsText(file);
    });
  };
  UI.actions['settings-reset'] = function () {
    UI.confirm('모든 데이터를 초기화할까요?', '취향·식사 기록·냉장고·식단 변경·구매 체크·유치원 점심 수정이 지워져요. 되돌릴 수 없어요.', '초기화', '취소', true).then((ok) => {
      if (ok) { UI.run(() => UI.k.resetData()); UI.toast('초기화했어요'); }
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
(function (root) {
  root.IanKitchenUI.actions['settings-pick'] = function () { document.getElementById('restore-file').click(); };
})(typeof globalThis !== 'undefined' ? globalThis : this);
