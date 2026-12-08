/** 키보드 + 가상 조이스틱 입력 */
export class Input {
  keys = new Set<string>(); joy = { x: 0, y: 0 }; runBtn = false; touch = matchMedia('(pointer:coarse)').matches; private pressed = new Set<string>(); private off: (() => void)[] = [];
  constructor(private onKey: (code: string) => void) {
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => { window.addEventListener(k, f); this.off.push(() => window.removeEventListener(k, f)); };
    on('keydown', e => { if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); this.pressed.add(e.code); this.onKey(e.code); });
    on('keyup', e => this.keys.delete(e.code));
    on('blur', () => this.clear());
    on('contextmenu', e => e.preventDefault());
  }
  press(code: string) { this.pressed.add(code); }
  take(code: string) { return this.pressed.delete(code); }
  move() {
    const k = (a: string, b: string) => this.keys.has(a) || this.keys.has(b) ? 1 : 0, x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    return x || y ? { x, y } : this.joy;
  }
  run() { return this.runBtn || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  clear() { this.keys.clear(); this.pressed.clear(); this.joy.x = this.joy.y = 0; this.runBtn = false; }
  dispose() { for (const f of this.off) f(); }
}
