import { HealthUI } from './HealthUI.js';
import { FoodInventoryUI } from './FoodInventoryUI.js';
import { DinosaurHealthUI, drawHearts } from './DinosaurHealthUI.js';
import { MobileControls, isTouch } from './MobileControls.js';
import { save } from '../core/SaveManager.js';

/**
 * 게임 화면 UI (화면을 가리지 않게 가장자리에 둔다)
 *  위: 체력 · 진행률(구간) · 음식 · 무기 · 탄 공룡 · 일시정지
 *  가운데 위: 싸우는 공룡 이름·등급·하트·기절
 *  아래: E 안내, 모바일 버튼
 */
export class HUD {
  constructor(game, root) {
    this.g = game;
    this.el = document.createElement('div'); this.el.className = 'hud'; root.append(this.el);
    const top = document.createElement('div'); top.className = 'top'; this.el.append(top);
    const left = document.createElement('div'); left.className = 'tl'; top.append(left);
    this.health = new HealthUI(left);
    left.insertAdjacentHTML('beforeend', `
      <button class="card weapon" data-k="weapon" title="Q: 무기 바꾸기"><b data-k="wIcon"></b><span><em data-k="wName"></em><small data-k="stones"></small></span></button>
      <div class="card mount" data-k="mount" hidden><b>🦕</b><span><em data-k="mName"></em><canvas width="150" height="30"></canvas></span></div>
      <div class="buffs" data-k="buffs"></div>`);
    const mid = document.createElement('div'); mid.className = 'tc'; top.append(mid);
    mid.innerHTML = `<div class="prog"><div class="bar"><i data-k="fill"></i>${game.world.sections.map((s, i) => `<u style="left:${((s.x0 - game.world.data.bounds[0]) / game.world.length) * 100}%" title="${s.name}">${i === game.world.sections.length - 1 ? '🏠' : ''}</u>`).join('')}<em data-k="me">🧔</em></div><div class="sec" data-k="sec"></div></div>`;
    this.dino = new DinosaurHealthUI(mid);
    const right = document.createElement('div'); right.className = 'tr'; top.append(right);
    this.foods = new FoodInventoryUI(right);
    right.insertAdjacentHTML('afterbegin', '<button class="pausebtn" data-k="pause" aria-label="일시정지">⏸</button>');
    this.el.insertAdjacentHTML('beforeend', `
      <div class="prompt" data-k="prompt" hidden></div>
      <div class="toasts" data-k="toasts"></div>
      <div class="banner" data-k="banner"></div>
      <div class="say" data-k="say" hidden></div>
      <div class="hurt" data-k="hurt"></div>
      <div class="cine"><i></i><i></i></div>
      <div class="endcount" data-k="endcount" hidden><b>🧺</b><span data-k="ecN">0</span> / <span data-k="ecT">0</span><small>가족에게 음식을 건네요</small></div>`);
    this.q = (k) => this.el.querySelector(`[data-k=${k}]`);
    this.mx = this.q('mount').querySelector('canvas').getContext('2d');
    this.q('weapon').addEventListener('click', () => game.weapons.cycle(1));
    this.q('pause').addEventListener('click', () => game.pause(true));
    this.touch = new MobileControls(this.el, game.input); this.touch.show(isTouch()); game.touch = isTouch();
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !game.touch) { game.touch = true; this.touch.show(true); } }, { passive: true });
    this.hints = new Set(save.hints ?? []);
    this.ending = { show: (score, n) => { const e = this.q('endcount'); if (!e.hidden) return; e.hidden = false; this.q('ecT').textContent = n; }, count: (n) => { this.q('ecN').textContent = n; } };
    this.refresh();
  }
  refresh() {
    const g = this.g, p = g.player, w = g.weapons.current;
    this.health.set(p.health.hp, p.health.max);
    this.foods.set(p.inventory);
    this.q('wIcon').textContent = w.icon; this.q('wName').textContent = w.name;
    this.q('stones').textContent = `🪨 ${save.stones}` + (w.throwable ? ' · 창 던지기' : '');
    const d = p.riding, m = this.q('mount'); m.hidden = !d;
    if (d) { this.q('mName').textContent = `${d.st.grade.name} ${d.sp.name}`; drawHearts(this.mx, d.hp, d.maxHp, 150, 30); }
  }
  update(dt) {
    const g = this.g, p = g.player, w = g.world;
    const k = Math.max(0, Math.min(1, (p.x - w.data.bounds[0]) / w.length));
    this.q('fill').style.width = k * 100 + '%'; this.q('me').style.left = k * 100 + '%';
    const sec = w.section(p.x).name; if (this.q('sec').textContent !== sec) { this.q('sec').textContent = sec; if (this.secShown !== undefined) this.banner(`📍 ${sec}`, '', 1.8); this.secShown = sec; }
    const pr = p.prompt(), pe = this.q('prompt');
    pe.hidden = !pr || g.touch; if (pr && pe.dataset.t !== pr) { pe.dataset.t = pr; pe.innerHTML = `<kbd>E</kbd> ${pr}`; }
    const buffs = [p.speedT > 0 && `🍌 ${Math.ceil(p.speedT)}`, p.jumpT > 0 && `🍄 ${Math.ceil(p.jumpT)}`, p.invincibleT > 0 && `🌟 ${Math.ceil(p.invincibleT)}`].filter(Boolean).join(' ');
    if (this.q('buffs').textContent !== buffs) this.q('buffs').textContent = buffs;
    this.dino.update(dt);
    if (p.riding && this.mHp !== p.riding.hp) { this.mHp = p.riding.hp; this.refresh(); }
    if (g.touch) this.touch.update(p, g.weapons.current);
    this.el.classList.toggle('cinematic', !!g.cutscene);
  }
  focusDino(d) { this.dino.focus(d); }
  toast(text) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; this.q('toasts').append(t);
    setTimeout(() => t.classList.add('out'), 2200); setTimeout(() => t.remove(), 2600);
    while (this.q('toasts').children.length > 3) this.q('toasts').firstChild.remove();
  }
  banner(title, sub = '', dur = 2.6) {
    const b = this.q('banner'); b.innerHTML = `<b>${title}</b>${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(this.bT); this.bT = setTimeout(() => b.classList.remove('show'), dur * 1000);
  }
  /** 처음 한 번만 보여 주는 도움말 */
  hint(key, text) { if (this.hints.has(key)) return; this.hints.add(key); save.hints = [...this.hints]; this.toast('💡 ' + text); }
  foodPop(id) { this.foods.pop(id); }
  hurtFlash() { const h = this.q('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on'); }
  setCinematic(v) { this.el.classList.toggle('cinematic', v); }
  say(text) { const s = this.q('say'); s.hidden = false; s.textContent = text; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); clearTimeout(this.sT); this.sT = setTimeout(() => { s.hidden = true; }, 3500); }
  dispose() { this.el.remove(); }
}
