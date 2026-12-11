import { FOODS, foodById } from '../items/Food.js';

/** 모은 음식 수량 (화면 오른쪽 위). 음식을 주우면 아이콘이 통통 튄다 */
export class FoodInventoryUI {
  constructor(root) {
    this.el = document.createElement('div'); this.el.className = 'foods';
    this.el.innerHTML = `<div class="total"><b>🧺</b><span data-k="total">0</span></div><div class="kinds">${FOODS.map((f) => `<span data-f="${f.id}" title="${f.name}">${f.icon}<i>0</i></span>`).join('')}</div>`;
    root.append(this.el);
    this.pops = document.createElement('div'); this.pops.className = 'foodpops'; root.append(this.pops);
  }
  set(inv) {
    this.el.querySelector('[data-k=total]').textContent = inv.total;
    for (const f of FOODS) { const s = this.el.querySelector(`[data-f=${f.id}]`), n = inv.count(f.id); s.querySelector('i').textContent = n; s.classList.toggle('none', n === 0); }
  }
  /** 획득 애니메이션: 아이콘 + 수량 */
  pop(id) {
    const f = foodById(id); if (!f) return;
    const s = this.el.querySelector(`[data-f=${id}]`); if (s) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); }
    const e = document.createElement('div'); e.className = 'fp'; e.innerHTML = `${f.icon} <b>+1</b> ${f.name}`; this.pops.append(e);
    setTimeout(() => e.remove(), 1100); while (this.pops.children.length > 4) this.pops.firstChild.remove();
  }
}
