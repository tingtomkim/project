// 게임 화면: HUD + 보드 + 도구 막대 + 효과
import { h, button, formatTime } from './dom.js';
import { ICONS } from './icons.js';
import { BoardView } from './board.js';

const FAIL_TEXT = {
  noneLeft: { hint: '힌트를 다 썼어요', shuffle: '섞기를 다 썼어요', undo: '되돌리기를 다 썼어요' },
  noMoves: { hint: '맞출 수 있는 짝이 없어요', shuffle: '섞어도 소용없어요', undo: '되돌릴 수 없어요' },
  noHistory: { undo: '되돌릴 게 없어요', hint: '', shuffle: '' }
};

export class GameView {
  constructor({ age, stage, ageConfig, getTypeName, onSelect, onHint, onShuffle, onUndo, onPause }) {
    this.age = age;
    this.kid = age === 'kid';
    this.stage = stage;
    this.cfg = ageConfig;
    this.board = new BoardView({ age, getTypeName, onSelect });

    this.hud = h('div', { class: 'hud', role: 'status', 'aria-live': 'off' });
    this.pauseBtn = button('', { cls: 'icon-btn', icon: ICONS.pause, aria: '일시정지 (P)', onClick: onPause });
    this.hudPairs = h('span', { class: 'hud-item pairs' });
    this.hudScore = h('span', { class: 'hud-item' });
    this.hudCombo = h('span', { class: 'hud-item' });
    this.hudTime = h('span', { class: 'hud-item' });
    this.hudMoves = h('span', { class: 'hud-item' });
    this.hudLimit = h('span', { class: 'hud-item' });
    if (this.kid) {
      this.hud.append(this.pauseBtn, h('span', { class: 'hud-item', text: `${stage.number}단계` }), this.hudPairs);
    } else {
      this.hud.append(this.pauseBtn, this.hudScore, this.hudPairs,
        h('div', { class: 'hud-row2' }, this.hudCombo, this.hudTime, this.hudMoves, this.hudLimit));
    }

    const tool = (key, label, icon, fn) => {
      // 마우스/터치로 누르면 포커스를 풀어서 다음 Enter가 보드 커서로 가게 한다
      const b = button(label, { cls: 'tool', icon, aria: `${label} (${key})`, onClick: e => { if (e.detail > 0) b.blur(); fn(); } });
      const c = h('span', { class: 'count' });
      b.append(c);
      b._count = c;
      return b;
    };
    this.hintBtn = tool('H', '힌트', ICONS.hint, onHint);
    this.shuffleBtn = tool('S', '섞기', ICONS.shuffle, onShuffle);
    this.undoBtn = tool('Z', '되돌리기', ICONS.undo, onUndo);
    this.tools = h('div', { class: 'tools' }, this.hintBtn, this.shuffleBtn, this.undoBtn);

    this.boardWrap = h('div', { class: 'board-wrap' }, this.board.el);
    if (stage.cols >= 8) this.boardWrap.append(h('div', { class: 'rotate-tip', text: '가로로 돌리면 타일이 더 커져요' }));
    this.el = h('section', { class: 'screen game', 'aria-label': '게임' },
      h('div', { class: 'game-layout' }, this.hud, this.boardWrap, this.tools));
    if (window.matchMedia && !window.matchMedia('(max-width: 599px)').matches) {
      this.boardWrap.querySelector('.rotate-tip')?.remove();
    }

    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.boardWrap);
  }

  build(state) {
    this.board.build(state);
    this.render(state);
    this.fit();
  }

  fit() {
    const r = this.boardWrap.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) this.board.fit(r.width, r.height);
  }

  destroy() { this.ro.disconnect(); }

  render(state, opts) {
    this.board.update(state, opts);
    this.renderHud(state);
    this.renderTools(state);
  }

  renderHud(s) {
    const total = this.stage.pairs;
    this.hudPairs.innerHTML = `${ICONS.pairs}<small>남은 쌍</small> ${s.remainingPairs}/${total}`;
    if (this.kid) return;
    this.hudScore.innerHTML = `${ICONS.star}${s.score}`;
    this.hudCombo.innerHTML = `${ICONS.combo}<small>콤보</small> x${s.combo}`;
    this.hudTime.innerHTML = `${ICONS.clock}${formatTime(s.elapsedMs)}`;
    this.hudMoves.innerHTML = `${ICONS.moves}<small>이동</small> ${s.moves}`;
    if (s.timeLimitMs !== null && s.remainingMs !== null) {
      this.hudLimit.hidden = false;
      this.hudLimit.innerHTML = `${ICONS.timer}<small>남은</small> ${formatTime(Math.ceil(s.remainingMs / 1000) * 1000)}`;
      this.hudLimit.classList.toggle('warn', s.remainingMs <= 30000);
    } else this.hudLimit.hidden = true;
  }

  renderTools(s) {
    const set = (b, n, usable) => {
      b._count.textContent = n === null ? '∞' : String(n);
      b.classList.toggle('empty', n === 0 || !usable);
    };
    set(this.hintBtn, s.hintsLeft, true);
    set(this.shuffleBtn, s.shufflesLeft, true);
    set(this.undoBtn, s.undosLeft, s.canUndo);
    if (!s.stuck) this.shuffleBtn.classList.remove('attention');
  }

  // 효과
  floatText(text) {
    const el = h('div', { class: 'float-text', text });
    this.boardWrap.append(el);
    setTimeout(() => el.remove(), 650);
  }

  bubble(text, dinoId, ms = 1400) {
    this.boardWrap.querySelector('.bubble')?.remove();
    const el = h('div', { class: 'bubble', role: 'status' });
    if (dinoId) el.append(h('img', { src: `assets/tiles/${dinoId}.svg`, alt: '' }));
    el.append(text);
    this.boardWrap.append(el);
    setTimeout(() => el.remove(), ms);
  }

  stuck() {
    this.shuffleBtn.classList.add('attention');
    this.bubble('막혔어요! 섞기를 눌러 보세요', 'stegosaurus', 2400);
  }

  failed(ev) {
    const b = { hint: this.hintBtn, shuffle: this.shuffleBtn, undo: this.undoBtn }[ev.action];
    if (b) { b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); setTimeout(() => b.classList.remove('nope'), 320); }
    const msg = (FAIL_TEXT[ev.reason] || {})[ev.action];
    if (msg) toast(msg);
  }
}

export function toast(text, ms = 1500) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', role: 'status', text });
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}
