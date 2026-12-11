/**
 * 키보드와 모바일 버튼을 하나의 입력으로 합친다.
 * held(이름): 누르고 있는지 / pressed(이름): 이번 프레임에 새로 눌렀는지 (고정 스텝마다 consume)
 */
const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyJ: 'attack', KeyK: 'throw', KeyE: 'interact', ShiftLeft: 'run', ShiftRight: 'run', Escape: 'pause', KeyP: 'pause',
  KeyL: 'dodge', KeyQ: 'switch', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', Digit4: 'w4', Digit5: 'w5', Digit6: 'w6', Enter: 'confirm',
};
export class InputManager {
  constructor() {
    this.down = new Set(); this.edge = new Set(); this.virtual = new Set(); this.vEdge = new Set();
    this.enabled = true; this.lastKey = 0;
    addEventListener('keydown', (e) => {
      const k = KEYS[e.code]; if (!k) return;
      if (e.target instanceof HTMLInputElement) return;
      if (k !== 'pause' || !e.repeat) e.preventDefault();
      if (!this.down.has(k)) this.edge.add(k);
      this.down.add(k); this.lastKey = performance.now();
    });
    addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) this.down.delete(k); });
    addEventListener('blur', () => { this.down.clear(); this.virtual.clear(); });
  }
  /** 모바일 버튼에서 호출 */
  press(k, on) { if (on) { if (!this.virtual.has(k)) this.vEdge.add(k); this.virtual.add(k); } else this.virtual.delete(k); }
  held(k) { return this.enabled && (this.down.has(k) || this.virtual.has(k)); }
  pressed(k) { return this.enabled && (this.edge.has(k) || this.vEdge.has(k)); }
  /** 좌우 입력 -1..1 */
  get axis() { return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); }
  consume() { this.edge.clear(); this.vEdge.clear(); }
  reset() { this.down.clear(); this.virtual.clear(); this.consume(); }
}
