// 레시피 단계 타이머: 전역 상태라서 화면을 옮겨도 계속 돈다 (명세 7)
(function (root) {
  const UI = root.IanKitchenUI;
  const esc = UI.util.esc;
  const timers = {}; // key → { key, foodId, foodName, step, total, remaining, endAt, running, finished }
  UI.timers = timers;

  function key(foodId, step) { return foodId + ':' + step; }
  function remainingOf(t) { return t.running ? Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000)) : t.remaining; }
  function fmt(sec) { const m = Math.floor(sec / 60), s = sec % 60; return UI.util.pad(m) + ':' + UI.util.pad(s); }
  UI.fmtTimer = fmt;

  UI.timerState = function (foodId, step, total) {
    const t = timers[key(foodId, step)];
    if (!t) return { remaining: total, running: false, finished: false, started: false };
    return { remaining: remainingOf(t), running: t.running, finished: t.finished, started: true };
  };

  let audioCtx = null;
  function beep() {
    try {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      [0, 0.35, 0.7].forEach((off) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, audioCtx.currentTime + off);
        g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + off + 0.25);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(audioCtx.currentTime + off); o.stop(audioCtx.currentTime + off + 0.27);
      });
    } catch (e) { /* 소리 실패는 무시 */ }
  }
  function unlockAudio() { // 사용자 클릭 시점에 오디오 준비 (자동재생 정책)
    try { const AC = root.AudioContext || root.webkitAudioContext; if (AC && !audioCtx) audioCtx = new AC(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* 무시 */ }
  }

  function finish(t) {
    t.running = false; t.finished = true; t.remaining = 0;
    beep();
    try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch (e) { /* 무시 */ }
    UI.toast('⏰ ' + t.foodName + ' ' + t.step + '단계 타이머가 끝났어요!', 'ok');
  }

  function tick() {
    Object.keys(timers).forEach((k) => {
      const t = timers[k];
      if (t.running && Date.now() >= t.endAt) finish(t);
    });
    paint();
  }

  // DOM 갱신 (전체 다시 그리기 없이 숫자만)
  function paint() {
    document.querySelectorAll('[data-timer]').forEach((el) => {
      const t = timers[el.dataset.timer];
      const total = Number(el.dataset.total);
      const rem = t ? remainingOf(t) : total;
      const clock = el.querySelector('.clock');
      if (clock) clock.textContent = fmt(rem);
      el.classList.toggle('running', !!(t && t.running));
      el.classList.toggle('finished', !!(t && t.finished));
      const tg = el.querySelector('[data-act="timer-toggle"]');
      if (tg) tg.textContent = t && t.running ? '⏸ 일시정지' : t && t.finished ? '↻ 다시 시작' : '▶ 시작';
    });
    // 떠 있는 타이머 (다른 화면에서도 보이게)
    const box = document.getElementById('float-timers');
    if (!box) return;
    const cur = UI.currentRecipeId;
    const list = Object.keys(timers).map((k) => timers[k]).filter((t) => (t.running || t.finished) && t.foodId !== cur);
    box.innerHTML = list.map((t) => '<a href="#/recipe/' + esc(t.foodId) + '" aria-label="' + esc(t.foodName) + ' ' + t.step + '단계 타이머">' +
      (t.finished ? '⏰ 완료' : '⏱ ' + fmt(remainingOf(t))) + ' · ' + esc(t.foodName) + ' ' + t.step + '단계</a>').join('');
  }
  UI.paintTimers = paint;

  UI.actions['timer-toggle'] = function (el) {
    unlockAudio();
    const box = el.closest('[data-timer]');
    const k = box.dataset.timer, total = Number(box.dataset.total);
    let t = timers[k];
    if (!t || t.finished) {
      t = timers[k] = { key: k, foodId: box.dataset.food, foodName: box.dataset.name, step: Number(box.dataset.step), total, remaining: total, running: false, finished: false, endAt: 0 };
    }
    if (t.running) { t.remaining = remainingOf(t); t.running = false; }
    else { t.endAt = Date.now() + t.remaining * 1000; t.running = true; t.finished = false; }
    paint();
  };
  UI.actions['timer-reset'] = function (el) {
    const box = el.closest('[data-timer]');
    delete timers[box.dataset.timer];
    paint();
  };

  setInterval(tick, 500);
})(typeof globalThis !== 'undefined' ? globalThis : this);
