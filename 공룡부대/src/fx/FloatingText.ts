import { Vector3, type Camera } from 'three';

export type FloatKind = 'dmg' | 'crit' | 'gold' | 'gem' | 'hurt' | 'info';

interface Item { el: HTMLDivElement; pos: Vector3; life: number; max: number; active: boolean }
const _v = new Vector3();

/** 머리 위에 떠오르는 숫자/글자 (DOM 요소를 풀링해서 재사용) */
export class FloatingText {
  private items: Item[] = [];

  constructor(layer: HTMLElement, private readonly camera: Camera, size = 40) {
    for (let i = 0; i < size; i++) {
      const el = document.createElement('div');
      el.className = 'float';
      el.hidden = true;
      layer.append(el);
      this.items.push({ el, pos: new Vector3(), life: 0, max: 1, active: false });
    }
  }

  spawn(text: string, x: number, y: number, z: number, kind: FloatKind = 'dmg', life = 0.9): void {
    const it = this.items.find(i => !i.active) ?? this.items.reduce((a, b) => (a.life < b.life ? a : b));
    it.active = true;
    it.life = it.max = life;
    it.pos.set(x + (Math.random() - 0.5) * 0.4, y, z);
    it.el.textContent = text;
    it.el.className = `float ${kind}`;
    it.el.hidden = false;
  }

  update(dt: number, scroll: number, width: number, height: number): void {
    for (const it of this.items) {
      if (!it.active) continue;
      it.life -= dt;
      if (it.life <= 0) { it.active = false; it.el.hidden = true; continue; }
      it.pos.x -= scroll;
      it.pos.y += dt * 1.6;
      _v.copy(it.pos).project(this.camera);
      const t = 1 - it.life / it.max;
      const sx = (_v.x * 0.5 + 0.5) * width, sy = (-_v.y * 0.5 + 0.5) * height;
      const scale = t < 0.15 ? 0.6 + (t / 0.15) * 0.6 : 1.2 - Math.min(0.2, (t - 0.15));
      it.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
      it.el.style.opacity = String(Math.min(1, it.life / (it.max * 0.35)));
    }
  }

  clear(): void { for (const it of this.items) { it.active = false; it.el.hidden = true; } }

  dispose(): void { for (const it of this.items) it.el.remove(); this.items.length = 0; }
}
