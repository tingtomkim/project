import { drawHearts } from './DinosaurHealthUI.js';

/** 플레이어 하트 (화면 왼쪽 위) */
export class HealthUI {
  constructor(root) {
    this.el = document.createElement('div'); this.el.className = 'hp';
    this.el.innerHTML = '<span class="face">🧔</span><canvas width="300" height="56"></canvas>';
    root.append(this.el); this.x = this.el.querySelector('canvas').getContext('2d'); this.key = '';
  }
  set(hp, max) {
    const k = hp + '/' + max; if (k === this.key) return;
    if (this.key && parseFloat(this.key) > hp) { this.el.classList.remove('shake'); void this.el.offsetWidth; this.el.classList.add('shake'); }
    this.key = k; drawHearts(this.x, hp, max, 300, 56);
  }
}
