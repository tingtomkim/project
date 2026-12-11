/**
 * 모바일 조작: 왼쪽 방향 패드, 오른쪽 점프·공격·던지기·탑승(상호작용) 버튼.
 * 여러 손가락을 동시에 쓸 수 있고, 방향 패드는 손가락을 미끄러뜨려도 따라간다.
 */
export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
export class MobileControls {
  constructor(root, input) {
    this.input = input;
    this.el = document.createElement('div'); this.el.className = 'touch';
    this.el.innerHTML = `
      <div class="dpad">
        <button data-k="up" class="d-up" aria-label="위">▲</button>
        <button data-k="left" class="d-left" aria-label="왼쪽">◀</button>
        <button data-k="right" class="d-right" aria-label="오른쪽">▶</button>
        <button data-k="down" class="d-down" aria-label="아래">▼</button>
      </div>
      <div class="acts">
        <button data-k="interact" class="b-int"><b>✋</b><small data-k="intLabel">탑승</small></button>
        <button data-k="throw" class="b-throw"><b>🪨</b><small>던지기</small></button>
        <button data-k="attack" class="b-atk"><b>🪓</b><small>공격</small></button>
        <button data-k="jump" class="b-jump"><b>⤒</b><small>점프</small></button>
        <button data-k="dodge" class="b-dodge"><b>🌀</b><small>구르기</small></button>
      </div>`;
    root.append(this.el);
    const held = new Map(); // pointerId → key
    const set = (id, k) => { const old = held.get(id); if (old === k) return; if (old) this.release(old, id, held); if (k) { held.set(id, k); input.press(k, true); this.el.querySelector(`[data-k=${k}]`)?.classList.add('on'); } else held.delete(id); };
    this.el.addEventListener('pointerdown', (e) => { const b = e.target.closest('button[data-k]'); if (!b) return; e.preventDefault(); b.setPointerCapture?.(e.pointerId); set(e.pointerId, b.dataset.k); });
    this.el.addEventListener('pointermove', (e) => {
      if (!held.has(e.pointerId) || !e.target.closest('.dpad')) return;
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('.dpad button[data-k]');
      if (t) set(e.pointerId, t.dataset.k);
    });
    const up = (e) => set(e.pointerId, null);
    this.el.addEventListener('pointerup', up); this.el.addEventListener('pointercancel', up); this.el.addEventListener('lostpointercapture', up);
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  release(k, id, held) { held.delete(id); if (![...held.values()].includes(k)) { this.input.press(k, false); this.el.querySelector(`[data-k=${k}]`)?.classList.remove('on'); } }
  /** 상황에 맞는 아이콘 */
  update(p, weapon) {
    const lab = p.prompt?.() ?? null, il = this.el.querySelector('[data-k=intLabel]');
    if (il.textContent !== (lab ?? '줍기·탑승')) il.textContent = lab ?? '줍기·탑승';
    this.el.querySelector('.b-int').classList.toggle('glow', !!lab);
    const atk = this.el.querySelector('.b-atk b'); const ic = p.riding ? '🦖' : weapon.icon; if (atk.textContent !== ic) atk.textContent = ic;
    const th = this.el.querySelector('.b-throw b'); const ti = weapon.throwable && !p.riding ? '🔱' : '🪨'; if (th.textContent !== ti) th.textContent = ti;
  }
  show(v) { this.el.hidden = !v; }
}
