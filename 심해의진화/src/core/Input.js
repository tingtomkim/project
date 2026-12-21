// 키보드(방향키·WASD·스페이스)와 모바일 조이스틱 입력을 하나로 모읍니다.
const MOVE = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1] };

export class Input {
  constructor() {
    this.keys = new Set(); this.stick = { x: 0, y: 0 }; this.dash = false; this.bite = false; this.biteHeld = false; this.onKey = null;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (this.onKey?.(e)) { e.preventDefault(); return; }
      if (MOVE[e.code]) { this.keys.add(e.code); e.preventDefault(); }
      if (e.code === 'Space') { if (!e.repeat) this.dash = true; e.preventDefault(); }
      if (e.code === 'KeyJ' || e.code === 'KeyX') { if (!e.repeat) this.bite = true; this.biteHeld = true; }
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyJ' || e.code === 'KeyX') this.biteHeld = false; });
    addEventListener('blur', () => this.clear()); // 창을 벗어났을 때 키가 눌린 채 남지 않게
  }
  dir() {
    let x = this.stick.x, y = this.stick.y; for (const k of this.keys) { x += MOVE[k][0]; y += MOVE[k][1]; }
    const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
  }
  take() { const r = { dash: this.dash, bite: this.bite || this.biteHeld }; this.dash = this.bite = false; return r; }
  clear() { this.keys.clear(); this.stick.x = this.stick.y = 0; this.dash = this.bite = this.biteHeld = false; }
}
