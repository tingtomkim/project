// 보드 그리기: 타일 DOM을 id로 재사용하고, 상태가 바뀔 때 클래스만 바꾼다.
import { h, tileSrc } from './dom.js';

const LAYER_SHIFT = 4; // z층마다 (-4px, -4px)
const GAP = 3;

export class BoardView {
  constructor({ age, getTypeName, onSelect }) {
    this.age = age;
    this.kid = age === 'kid';
    this.getTypeName = getTypeName;
    this.onSelect = onSelect;
    this.el = h('div', { class: 'board', role: 'grid', tabindex: '0', 'aria-label': '게임 보드. 방향키로 움직이고 Enter로 고르세요' });
    this.tileEls = new Map();
    this.state = null;
    this.cursorId = null;
    this.tileW = 60;
    this.el.addEventListener('pointerdown', e => {
      const t = e.target.closest('.tile');
      if (!t || !this.el.contains(t)) return;
      e.preventDefault();
      this.cursorId = null;
      this.onSelect(t.dataset.id);
    });
  }

  // 타일을 처음 만들거나(새 게임/재시작) 다시 쓴다
  build(state) {
    this.el.textContent = '';
    this.tileEls.clear();
    this.state = null;
    const xs = state.tiles.map(t => t.x), ys = state.tiles.map(t => t.y);
    this.minX = Math.min(...xs); this.minY = Math.min(...ys);
    this.spanX = Math.max(...xs) - this.minX + 1;
    this.spanY = Math.max(...ys) - this.minY + 1;
    this.maxZ = Math.max(...state.tiles.map(t => t.z));
    for (const t of state.tiles) {
      const el = h('button', { type: 'button', class: 'tile', 'data-id': t.id, tabindex: '-1' },
        h('img', { src: tileSrc(t.type), alt: '' }),
        this.kid ? h('span', { class: 'name' }) : null);
      el.style.zIndex = String(t.z * 100 + t.y);
      this.tileEls.set(t.id, el);
      this.el.append(el);
    }
    this.update(state, { instant: true });
    this.layout();
  }

  // 가용 영역에 맞게 타일 크기 계산 (스크롤 없음)
  fit(availW, availH) {
    const extra = this.maxZ * LAYER_SHIFT + 8;
    const wByW = (availW - extra) / this.spanX - GAP;
    const wByH = ((availH - extra) / this.spanY - GAP) * 3 / 4;
    let w = Math.floor(Math.min(wByW, wByH, this.kid ? 120 : 96));
    if (this.kid) w = Math.max(w, Math.min(72, Math.floor(wByW)));
    this.tileW = Math.max(20, w);
    this.layout();
    return this.tileW;
  }

  layout() {
    const w = this.tileW, hgt = Math.round(w * 4 / 3);
    const extra = this.maxZ * LAYER_SHIFT;
    this.el.style.width = `${this.spanX * (w + GAP) + extra}px`;
    this.el.style.height = `${this.spanY * (hgt + GAP) + extra}px`;
    if (!this.state) return;
    for (const t of this.state.tiles) {
      const el = this.tileEls.get(t.id);
      el.style.width = `${w}px`;
      el.style.height = `${hgt}px`;
      el.style.setProperty('--tx', `${(t.x - this.minX) * (w + GAP) + extra - t.z * LAYER_SHIFT}px`);
      el.style.setProperty('--ty', `${(t.y - this.minY) * (hgt + GAP) + extra - t.z * LAYER_SHIFT}px`);
      el.style.setProperty('--tile-shadow', `0 ${2 + t.z * 2}px ${4 + t.z * 3}px rgba(74,63,53,${0.15 + t.z * 0.07})`);
      const name = el.querySelector('.name');
      if (name) name.style.fontSize = `${w >= 110 ? 14 : w >= 90 ? 13 : 12}px`;
    }
  }

  update(state, { instant = false, changed = null } = {}) {
    const prev = this.state;
    const prevById = prev ? new Map(prev.tiles.map(t => [t.id, t])) : null;
    this.state = state;
    const hint = new Set(state.hintPair || []);
    for (const t of state.tiles) {
      const el = this.tileEls.get(t.id);
      const p = prevById && prevById.get(t.id);
      if (!p || p.type !== t.type) {
        el.querySelector('img').src = tileSrc(t.type);
        const name = el.querySelector('.name');
        if (name) name.textContent = this.getTypeName(t.type);
      }
      el.setAttribute('aria-label', `${this.getTypeName(t.type)}${t.selectable ? '' : ', 막힘'}`);
      el.classList.toggle('off', !t.selectable);
      el.classList.toggle('sel', state.selectedId === t.id);
      el.classList.toggle('hint', hint.has(t.id));
      el.classList.toggle('cursor', this.cursorId === t.id);
      if (t.removed) {
        if (instant || !p || p.removed) { el.classList.remove('vanish'); el.classList.add('removed'); }
        else if (!el.classList.contains('vanish')) {
          el.classList.add('vanish');
          setTimeout(() => { if (this.tileEls.get(t.id) === el && el.classList.contains('vanish')) { el.classList.remove('vanish'); el.classList.add('removed'); } }, 320);
        }
      } else {
        const wasGone = el.classList.contains('removed') || el.classList.contains('vanish');
        el.classList.remove('removed', 'vanish');
        if (wasGone && !instant) this.pulse(t.id, 'back', 260);
      }
    }
    if (this.cursorId && !this._cursorValid(this.cursorId)) this.cursorId = null;
    if (this.tileW && prev === null) this.layout();
  }

  pulse(id, cls, ms) {
    const el = this.tileEls.get(id);
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  flipAll() {
    for (const t of this.state.tiles) if (!t.removed) this.pulse(t.id, 'flip', 420);
  }

  // 키보드 커서
  _cursorValid(id) {
    const t = this.state && this.state.tiles.find(x => x.id === id);
    return !!(t && !t.removed && t.selectable);
  }

  _center(t) {
    return { x: (t.x - this.minX) - t.z * 0.1, y: (t.y - this.minY) * 4 / 3 - t.z * 0.1, z: t.z };
  }

  moveCursor(dir) {
    const cands = this.state.tiles.filter(t => !t.removed && t.selectable);
    if (!cands.length) return;
    let cur = this.state.tiles.find(t => t.id === this.cursorId && !t.removed && t.selectable);
    if (!cur) {
      cands.sort((a, b) => (a.y - b.y) || (a.x - b.x) || (b.z - a.z));
      this.setCursor(cands[0].id);
      return;
    }
    const c = this._center(cur);
    let best = null, bestScore = Infinity;
    for (const t of cands) {
      if (t.id === cur.id) continue;
      const p = this._center(t);
      const dx = p.x - c.x, dy = p.y - c.y;
      const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy;
      const side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
      if (main <= 0.01) continue;
      const score = main + side * 2;
      if (score < bestScore) { bestScore = score; best = t; }
    }
    if (best) this.setCursor(best.id);
  }

  setCursor(id) {
    if (this.cursorId) this.tileEls.get(this.cursorId)?.classList.remove('cursor');
    this.cursorId = id;
    const el = id && this.tileEls.get(id);
    if (el) el.classList.add('cursor');
  }

  activateCursor() {
    if (!this.cursorId || !this._cursorValid(this.cursorId)) { this.moveCursor('right'); return; }
    this.onSelect(this.cursorId);
  }
}
