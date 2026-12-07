/** 키보드 + 마우스 + 터치를 하나의 입력으로 합친다 */
export class Input {
  private keys = new Set<string>(); private jump = false;
  stick = { x: 0, y: 0 }; touchJump = false;
  look = { x: 0, y: 0 }; zoom = 0; lastLook = 0;
  onAbility?: () => void; onPause?: () => void; onRepeat?: () => void;
  enabled = false;
  private drag: { id: number; x: number; y: number } | null = null;

  constructor(el: HTMLElement) {
    const isUi = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLSelectElement;
    addEventListener('keydown', e => {
      if (!this.enabled || isUi(e.target)) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.jump = true;
      if (e.code === 'KeyQ') this.onAbility?.();
      if (e.code === 'KeyR') this.onRepeat?.();
      if (e.code === 'Escape' || e.code === 'KeyP') this.onPause?.();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());
    el.addEventListener('pointerdown', e => { if (!this.enabled || this.drag) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ } });
    el.addEventListener('pointermove', e => { const d = this.drag; if (!d || d.id !== e.pointerId) return; const k = e.pointerType === 'touch' ? 1.5 : 1; this.look.x += (e.clientX - d.x) * k; this.look.y += (e.clientY - d.y) * k; d.x = e.clientX; d.y = e.clientY; this.lastLook = performance.now(); });
    const up = (e: PointerEvent) => { if (this.drag?.id === e.pointerId) this.drag = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom += Math.sign(e.deltaY); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
    for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault());
    document.addEventListener('touchmove', e => { if (this.enabled && e.cancelable && !(e.target as Element).closest?.('.modal')) e.preventDefault(); }, { passive: false });
  }
  /** x: 오른쪽, y: 앞 */
  move() {
    const k = (...c: string[]) => c.some(v => this.keys.has(v)) ? 1 : 0;
    const x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    return x || y ? { x: x / Math.hypot(x, y), y: y / Math.hypot(x, y) } : this.stick;
  }
  get running() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > .88; }
  get jumpHeld() { return this.keys.has('Space') || this.touchJump; }
  pressJump() { this.jump = true; }
  takeJump() { const j = this.jump; this.jump = false; return j; }
  reset() { this.keys.clear(); this.stick = { x: 0, y: 0 }; this.touchJump = false; this.jump = false; this.drag = null; }
}
