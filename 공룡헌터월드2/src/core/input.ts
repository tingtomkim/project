export type Btn = 'slash' | 'spin' | 'special' | 'ult';
/** 키보드·마우스·터치 입력을 하나로 모은다 */
export class Input {
  keys = new Set<string>(); mx = 0; my = 0; touch = matchMedia('(pointer:coarse)').matches; joy = { x: 0, y: 0 };
  private buf = new Map<Btn, number>(); private down = new Set<Btn>(); private off: (() => void)[] = [];
  onKey: (code: string) => void = () => { };
  /** 스킬 버튼 자리 바꾸기: 아래 칸(Q/K)과 위 칸(R/U)에 어떤 스킬이 들어가는지 */
  swap = false;
  constructor(canvas: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void) => { t.addEventListener(k, f as EventListener); this.off.push(() => t.removeEventListener(k, f as EventListener)); };
    on(window, 'keydown', e => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return; // 채팅 입력 중
      if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
      this.keys.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'KeyL') this.press('ult'); else if (e.code === 'KeyQ' || e.code === 'KeyK') this.press(this.swap ? 'spin' : 'special'); else if (e.code === 'KeyJ') this.press('slash'); else if (e.code === 'KeyR' || e.code === 'KeyU') this.press(this.swap ? 'special' : 'spin');
      this.onKey(e.code);
    });
    on(window, 'keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyJ') this.release('slash'); });
    on(window, 'blur', () => this.clear());
    const left = () => canvas.getBoundingClientRect().left;
    on(window, 'pointermove', e => { if (e.pointerType === 'mouse') { this.mx = e.clientX - left(); this.my = e.clientY; this.touch = false; } });
    on(canvas, 'pointerdown', e => { if (e.pointerType !== 'mouse') { this.touch = true; return; } this.touch = false; this.mx = e.clientX - left(); this.my = e.clientY; if (e.button === 0) this.press('slash'); else if (e.button === 2) this.press('special'); });
    on(window, 'pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) this.release('slash'); });
    on(window, 'contextmenu', e => e.preventDefault());
  }
  press(b: Btn) { this.buf.set(b, performance.now()); this.down.add(b); }
  release(b: Btn) { this.down.delete(b); }
  held(b: Btn) { return this.down.has(b); }
  /** 0.3초 안에 눌린 버튼을 한 번 소비 */
  take(b: Btn) { const t = this.buf.get(b); if (t === undefined) return false; this.buf.delete(b); return performance.now() - t < 300; }
  move() {
    const k = this.keys, x = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0), y = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    return x || y ? { x, y } : this.joy;
  }
  run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.joy.x, this.joy.y) > 0.92; }
  clear() { this.keys.clear(); this.down.clear(); this.buf.clear(); this.joy.x = this.joy.y = 0; }
  dispose() { for (const f of this.off) f(); }
}
