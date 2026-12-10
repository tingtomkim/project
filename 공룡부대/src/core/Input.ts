/**
 * 키보드 + 터치/마우스 입력.
 * attach() 는 여러 번 불러도 리스너가 한 번만 등록되고, detach() 로 모두 해제된다.
 */
export class Input {
  private jumpQueued = false;
  private attackQueued = false;
  private pauseQueued = false;
  private keysDown = new Set<string>();
  private pointerJump = new Set<number>();
  private abort: AbortController | null = null;
  enabled = false; // 플레이 중에만 키 기본 동작(스크롤 등)을 막는다

  constructor(private readonly surface: HTMLElement) {}

  attach(): void {
    if (this.abort) return;
    this.abort = new AbortController();
    const opt = { signal: this.abort.signal };
    window.addEventListener('keydown', e => this.onKey(e, true), opt);
    window.addEventListener('keyup', e => this.onKey(e, false), opt);
    window.addEventListener('blur', () => { this.keysDown.clear(); this.pointerJump.clear(); }, opt);
    this.surface.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      e.preventDefault();
      this.pointerJump.add(e.pointerId);
      this.jumpQueued = true;
    }, opt);
    const up = (e: PointerEvent) => this.pointerJump.delete(e.pointerId);
    window.addEventListener('pointerup', up, opt);
    window.addEventListener('pointercancel', up, opt);
    this.surface.addEventListener('contextmenu', e => e.preventDefault(), opt);
  }

  detach(): void {
    this.abort?.abort();
    this.abort = null;
    this.clear();
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const c = e.code;
    const isJump = c === 'Space' || c === 'KeyW' || c === 'ArrowUp';
    const isAttack = c === 'KeyJ' || c === 'KeyF' || c === 'ArrowRight' || c === 'KeyK';
    const isPause = c === 'Escape' || c === 'KeyP';
    if (this.enabled && (isJump || isAttack || c === 'ArrowDown')) e.preventDefault();
    if (down) {
      if (this.keysDown.has(c)) return; // 키 반복 무시
      this.keysDown.add(c);
      if (isJump) this.jumpQueued = true;
      if (isAttack) this.attackQueued = true;
      if (isPause) this.pauseQueued = true;
    } else this.keysDown.delete(c);
  }

  /** 화면 버튼(모바일 공격 버튼 등)에서 호출 */
  pressAttack(): void { this.attackQueued = true; }
  pressJump(): void { this.jumpQueued = true; }

  get jumpHeld(): boolean {
    return this.keysDown.has('Space') || this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp') || this.pointerJump.size > 0;
  }

  takeJump(): boolean { const v = this.jumpQueued; this.jumpQueued = false; return v; }
  takeAttack(): boolean { const v = this.attackQueued; this.attackQueued = false; return v; }
  takePause(): boolean { const v = this.pauseQueued; this.pauseQueued = false; return v; }

  clear(): void {
    this.jumpQueued = this.attackQueued = this.pauseQueued = false;
    this.keysDown.clear();
    this.pointerJump.clear();
  }
}
