export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
export const mmss = s => { s = Math.max(0, Math.ceil(s)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
export const hold = (b, v) => { b.style.width = Math.min(1, v) * 100 + '%'; };
let box;
export function toast(text, kind = '') {
  if (!box) { box = el('<div class="toasts" role="status"></div>'); document.body.append(box); }
  if ([...box.children].some(c => c.textContent === text)) return;
  const t = el(`<div class="${kind}"></div>`); t.textContent = text; box.append(t); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => t.remove(), 2800);
}
// 키보드 + 화면 조이스틱
export class Input {
  keys = new Set(); q = new Set(); stick = null;
  constructor(canvas) {
    const map = { KeyE: 'act', Enter: 'act', Space: 'shove', KeyB: 'bag', KeyI: 'bag', KeyP: 'pause', Escape: 'pause' };
    addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space') && !e.target.closest('.hud')) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && map[e.code]) this.q.add(map[e.code]); this.keys.add(e.code); });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.end(); });
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });
    canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || this.stick || !this.on) return; this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.ui = el('<div class="joy"><i></i></div>'); this.ui.style.left = e.clientX + 'px'; this.ui.style.top = e.clientY + 'px'; document.body.append(this.ui); });
    addEventListener('pointermove', e => { const s = this.stick; if (!s || e.pointerId !== s.id) return; let x = (e.clientX - s.x) / 52, y = (e.clientY - s.y) / 52; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } s.dx = x; s.dy = y; this.ui.firstChild.style.transform = `translate(${x * 42}px,${y * 42}px)`; });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (this.stick?.id === e.pointerId) this.end(); });
  }
  end() { this.stick = null; this.ui?.remove(); }
  press(k) { this.q.add(k); }
  hit(k) { return this.q.delete(k); }
  run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  move() { if (this.stick) return { x: this.stick.dx, y: this.stick.dy }; const k = (...a) => a.some(c => this.keys.has(c)) ? 1 : 0; return { x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), y: k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') }; }
}
