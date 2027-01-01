import * as THREE from 'three';
import { SKILL_LV, CFG, xpNeed } from '../config/gameConfig';
import { equipped, ownPower } from '../items/Inventory';
import { GRADES } from '../weapons/WeaponData';
import { save } from '../save/SaveManager';
import { dinoThumb, gearThumb, weaponThumb } from './Thumbs';
import type { GameScene } from '../scenes/GameScene';
import type { Skill } from '../characters/Player';
import type { Btn } from '../core/input';
import { chatHooks } from './CoopScreens';
import { sfx } from '../audio/AudioManager';
import { frame } from '../core/frame';

const V = new THREE.Vector3();
const num = (n: number) => Math.round(n).toLocaleString('ko-KR');

/** 게임 중 화면: DOM(상태창·버튼) + 2D 캔버스(체력바·피해 숫자) */
export class GameHUD {
  el = document.createElement('div'); private q: Record<string, HTMLElement> = {}; private ov = document.getElementById('ov') as HTMLCanvasElement; private ctx = this.ov.getContext('2d')!;
  private w = 1; private h = 1; private uz = 1; private dpr = 1; private bT = 0; private comboN = 0; private comboPop = 0; private comboBig = 0; private off: (() => void)[] = []; private shownScore = -1; private toasts: HTMLElement[] = [];
  private chatOpen = () => !!document.querySelector('.gchat');
  constructor(private g: GameScene, onMenu: (w: 'pause' | 'bag' | 'chat') => void) {
    const sp = g.player.sp;
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="h-me"><img src="${dinoThumb(sp.id)}" alt=""><div><div class="h-name"><b data-k="lv"></b>${sp.name}</div><div class="bar hp"><i data-k="hpl"></i><i data-k="hp"></i><span data-k="hpt"></span></div><div class="bar xp"><i data-k="xp"></i></div></div></div>
      <div class="h-top"><div class="h-map">${g.plan.name}</div><div class="h-goal" data-k="goal"></div><div class="h-boss" data-k="boss" hidden><span>${g.plan.bossName}</span><div class="bar"><i data-k="bossl"></i><i data-k="bosshp"></i></div></div></div>
      <div class="h-right"><div class="h-weapon"><img data-k="wimg" alt=""><div><b data-k="wname"></b><span data-k="wpow"></span></div></div>
        <div class="h-btns">${g.net ? '<button data-a="chat" aria-label="채팅">💬<em data-k="unread" hidden></em></button>' : ''}<button data-a="bag" aria-label="가방">🎒<em data-k="pt" hidden></em></button><button data-a="pause" aria-label="일시정지">❚❚</button></div><div class="h-score" data-k="score"></div></div>
      <div class="h-toasts" data-k="toasts"></div><div class="h-banner" data-k="banner"></div><div class="h-hurt" data-k="hurt"></div>
      <div class="h-joy" data-k="joy"><i data-k="knob"></i></div>
      <div class="h-skills">${([['slash', '🍖', '공격', '클릭'], ['smash', '💥', '강하게', '우클릭'], ['spin', '🌀', '회전', 'Space'], ['special', '⭐', sp.special.name, 'Q']] as const).map(([b, ic, n, k]) => `<button class="sk sk-${b}" data-b="${b}" data-key="${k}"><span class="ic">${b === 'slash' && sp.diet === 'herb' ? '🥕' : ic}</span><span class="nm">${n}</span><kbd>${k}</kbd><u data-k="cd-${b}"></u></button>`).join('')}</div>`;
    document.getElementById('ui')!.append(this.el);
    this.el.querySelectorAll<HTMLElement>('[data-k]').forEach(e => { this.q[e.dataset.k!] = e; });
    this.el.querySelectorAll<HTMLElement>('[data-a]').forEach(e => e.addEventListener('click', () => { e.blur(); onMenu(e.dataset.a as 'pause' | 'bag' | 'chat'); }));
    if (g.net) {
      const c = g.net.c, hook = (l: { u: string; name: string; text: string } | null) => {
        if (!l) return; if (l.u !== c.me) sfx('pop');
        g.net?.bubbles.set(l.u, { text: l.text, t: 4.5 });
        if (this.chatOpen()) c.unread = 0; else if (l.u !== c.me) this.toast(`<b>${l.name.replace(/[<>&]/g, '')}</b> ${l.text.replace(/[<>&]/g, '')}`);
        this.refresh();
      };
      chatHooks.add(hook); this.off.push(() => chatHooks.delete(hook));
    }
    this.el.querySelectorAll<HTMLElement>('[data-b]').forEach(e => {
      const b = e.dataset.b as Btn;
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (ev.pointerType !== 'mouse') g.input.touch = true; g.input.press(b); e.classList.add('on'); try { e.setPointerCapture(ev.pointerId); } catch { /* 합성 이벤트 */ } });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, () => { g.input.release(b); e.classList.remove('on'); });
    });
    this.joystick();
    const f = frame(); this.resize(f.w, f.h); this.refresh();
  }
  private joystick() {
    const j = this.q.joy, k = this.q.knob, inp = this.g.input; let id = -1, cx = 0, cy = 0;
    const move = (e: PointerEvent) => { if (e.pointerId !== id) return; const R = 52; let x = (e.clientX - cx) / R, y = (e.clientY - cy) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.joy.x = l > 0.15 ? x : 0; inp.joy.y = l > 0.15 ? y : 0; k.style.transform = `translate(${x * R}px,${y * R}px)`; };
    j.addEventListener('pointerdown', e => { if (id !== -1) return; e.preventDefault(); id = e.pointerId; if (e.pointerType !== 'mouse') inp.touch = true; const r = j.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; try { j.setPointerCapture(id); } catch { /* 합성 이벤트 */ } move(e); });
    j.addEventListener('pointermove', move);
    for (const t of ['pointerup', 'pointercancel'] as const) j.addEventListener(t, e => { if (e.pointerId !== id) return; id = -1; inp.joy.x = inp.joy.y = 0; k.style.transform = ''; });
    const t = () => document.body.classList.toggle('touch', this.g.input.touch); const iv = setInterval(t, 400); t(); this.off.push(() => clearInterval(iv));
  }
  resize(w: number, h: number) { this.w = w; this.h = h; this.uz = Math.max(0.6, Math.min(1.5, w / 400)); this.dpr = Math.min(2, devicePixelRatio || 1); this.ov.width = w * this.dpr; this.ov.height = h * this.dpr; }
  refresh() {
    const { def, own } = equipped(this.g.player.sp.diet), G = GRADES[own.grade], q = this.q;
    q.lv.textContent = `Lv.${save.level}`; q.xp.style.width = save.xp / xpNeed(save.level) * 100 + '%';
    (q.wimg as HTMLImageElement).src = weaponThumb(def.id); q.wname.textContent = def.name + (own.lv ? ` +${own.lv}` : ''); q.wname.style.color = G.css; q.wpow.textContent = `${G.name} · 공격력 ${ownPower(def)}`;
    q.pt.hidden = !save.points; q.pt.textContent = String(save.points);
    for (const k of ['smash', 'spin', 'special'] as const) { const b = this.el.querySelector<HTMLElement>('.sk-' + k); if (b) { const lock = save.level < SKILL_LV[k]; b.classList.toggle('locked', lock); b.querySelector('kbd')!.textContent = lock ? `🔒Lv.${SKILL_LV[k]}` : b.dataset.key!; } }
    if (q.unread) { const n = this.g.net?.c.unread ?? 0; q.unread.hidden = !n; q.unread.textContent = String(n); }
    q.goal.innerHTML = this.goalText(); q.boss.hidden = !this.g.boss;
  }
  toast(html: string, weapon = '', dino = '', gear = '') {
    const src = weapon ? weaponThumb(weapon) : gear ? gearThumb(gear) : dino ? dinoThumb(dino) : '';
    const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = `${src ? `<img src="${src}" alt="">` : ''}<div>${html}</div>`;
    this.q.toasts.append(d); this.toasts.push(d); if (this.toasts.length > 3) this.toasts.shift()!.remove();
    setTimeout(() => { d.classList.add('bye'); setTimeout(() => { d.remove(); this.toasts = this.toasts.filter(x => x !== d); }, 350); }, 3200);
  }
  banner(t: string, sub: string, cls = '') { const b = this.q.banner; b.className = 'h-banner'; b.innerHTML = `<b>${t}</b><span>${sub}</span>`; void b.offsetWidth; b.className = `h-banner show ${cls}`; this.bT = 2.8; }
  combo(n: number, bonus: boolean) { this.comboN = n; this.comboPop = 1; if (bonus) this.comboBig = 1; }
  /** 남은 공룡 수 + 보스까지 남은 시간 */
  goalText() {
    const g = this.g; if (g.boss) return '보스를 사냥하세요!';
    const left = Math.max(0, Math.ceil(g.bossAt - g.time)), mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
    return `${g.mapId === 'city' ? '남은 적' : '남은 공룡'} <b>${Math.max(0, CFG.huntGoal - g.kills)}</b> · 보스 ⏱ <b>${mm}:${ss}</b>`;
  }
  private goalT = 0;
  update(dt: number) {
    if ((this.goalT -= dt) <= 0) { this.goalT = 0.25; const t = this.goalText(); if (this.q.goal.innerHTML !== t) this.q.goal.innerHTML = t; }
    const g = this.g, p = g.player, q = this.q;
    q.hp.style.width = p.hp / p.maxHp * 100 + '%'; q.hpl.style.width = p.dispHp / p.maxHp * 100 + '%'; q.hpt.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`; q.hp.classList.toggle('low', p.hp / p.maxHp < 0.25);
    if (g.boss) { q.bosshp.style.width = g.boss.hp / g.boss.maxHp * 100 + '%'; q.bossl.style.width = g.boss.dispHp / g.boss.maxHp * 100 + '%'; }
    if (g.score !== this.shownScore) { this.shownScore = g.score; q.score.textContent = num(g.score) + '점'; }
    const max: Record<string, number> = { smash: 1.6, spin: 3.2, special: p.sp.special.cd };
    for (const k of ['smash', 'spin', 'special'] as Skill[]) q['cd-' + k].style.setProperty('--c', String(p.cd[k] / max[k]));
    g.lastHurt = Math.max(0, g.lastHurt - dt * 2.5); q.hurt.style.opacity = String(Math.max(g.lastHurt * 0.8, p.hp > 0 && p.hp / p.maxHp < 0.25 ? 0.35 + Math.sin(g.time * 5) * 0.15 : 0));
    if (this.bT > 0 && (this.bT -= dt) <= 0) q.banner.className = 'h-banner';
    this.comboPop = Math.max(0, this.comboPop - dt * 5); this.comboBig = Math.max(0, this.comboBig - dt * 1.2);
    this.draw();
  }
  private proj(x: number, y: number, z: number) { V.set(x, y, z).project(this.g.camera); return { x: (V.x * 0.5 + 0.5) * this.w, y: (0.5 - V.y * 0.5) * this.h, ok: V.z < 1 }; }
  private txt(s: string, x: number, y: number, size: number, fill: string, lw = size / 5) { const c = this.ctx; size *= this.uz; lw *= this.uz; c.font = `${size}px Jua, sans-serif`; c.lineWidth = lw; c.strokeStyle = '#2b1d14'; c.lineJoin = 'round'; c.strokeText(s, x, y); c.fillStyle = fill; c.fillText(s, x, y); }
  private draw() {
    const c = this.ctx, g = this.g; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.w, this.h); c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const m of g.monsters) {
      if (m.hp <= 0 || m.distTo(g.player) > 26) continue;
      const s = this.proj(m.pos.x, m.pos.y + m.model.height + 0.45, m.pos.z); if (!s.ok || s.x < -60 || s.x > this.w + 60) continue;
      if (!m.boss) {
        const w = 62 * this.uz, x = s.x - w / 2, y = s.y; c.fillStyle = '#2b1d14'; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, 11, 5); c.fill();
        c.fillStyle = '#fff0c9'; c.beginPath(); c.roundRect(x, y, Math.max(0, w * m.dispHp / m.maxHp), 7, 3); c.fill(); c.fillStyle = m.temper === 'aggressive' || m.provoked ? '#f0562b' : '#6cc04a'; c.beginPath(); c.roundRect(x, y, w * m.hp / m.maxHp, 7, 3); c.fill();
        this.txt(`Lv.${m.lv} ${m.sp.name}`, s.x, y - 12, 13, '#fff4d6', 3.5);
      }
      if (m.iconT > 0) { c.font = '30px sans-serif'; c.fillStyle = '#fff'; c.fillText(m.icon, s.x, Math.max(40, s.y - 38 - Math.abs(Math.sin(m.iconT * 9)) * 8)); }
    }
    for (const t of g.fx.texts) {
      const s = this.proj(t.x, t.y, t.z); if (!s.ok) continue;
      const u = t.t / 0.95, pop = t.t < 0.12 ? 0.5 + t.t / 0.12 * 0.8 : t.t < 0.22 ? 1.3 - (t.t - 0.12) * 3 : 1; c.globalAlpha = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
      const size = t.size * pop; this.txt(t.crit ? `${t.s}!` : t.s, s.x + t.dx * Math.sqrt(u), s.y - 46 * Math.sqrt(u), size, t.color); if (t.crit) this.txt('크리티컬', s.x + t.dx * Math.sqrt(u), s.y - 46 * Math.sqrt(u) - size * 0.8, 17, '#fff4d6');
    }
    c.globalAlpha = 1;
    // 같이하는 친구: 이름 · 체력 · 말풍선
    const net = g.net;
    if (net) {
      const bubble = (u: string, x: number, y: number) => { const b = net.bubbles.get(u); if (!b) return; c.globalAlpha = Math.min(1, b.t * 2); c.font = `${15 * this.uz}px Jua, sans-serif`; const w = c.measureText(b.text).width + 20 * this.uz, h = 28 * this.uz; c.fillStyle = '#fffdf2'; c.strokeStyle = '#2b1d14'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - w / 2, y - h, w, h, 12); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y + 8); c.lineTo(x + 6, y); c.fill(); c.fillStyle = '#2b1d14'; c.fillText(b.text, x, y - h / 2); c.globalAlpha = 1; };
      for (const gh of net.ghosts.values()) {
        const s = this.proj(gh.pos.x, gh.pos.y + gh.model.height + 0.5, gh.pos.z); if (!s.ok) continue;
        const w = 56 * this.uz; c.fillStyle = '#2b1d14'; c.beginPath(); c.roundRect(s.x - w / 2 - 2, s.y - 2, w + 4, 10, 5); c.fill(); c.fillStyle = '#5fb2ff'; c.beginPath(); c.roundRect(s.x - w / 2, s.y, w * Math.max(0, gh.hp / gh.maxHp), 6, 3); c.fill();
        this.txt(gh.name, s.x, s.y - 12, 15, '#9fe8ff', 4); bubble(gh.id, s.x, s.y - 26 * this.uz);
      }
      const p = g.player, s = this.proj(p.pos.x, p.pos.y + p.model.height + 0.5, p.pos.z); if (s.ok) bubble(net.c.me, s.x, s.y - 8);
    }
    if (this.comboN >= 1) {
      const x = this.w - Math.max(90, this.w * 0.1), y = this.h * 0.38, k = 1 + this.comboPop * 0.4, n = this.comboN, col = n >= 20 ? '#ff6bd0' : n >= 10 ? '#ff6b35' : n >= 5 ? '#ffc42e' : '#fff4d6';
      c.save(); c.translate(x, y); c.rotate(-0.08); c.scale(k, k); this.txt(String(n), 0, 0, 56, col); this.txt(n >= 5 ? 'HIT COMBO!' : 'HIT', 0, 40, n >= 5 ? 22 : 24, '#fff4d6'); c.restore();
      c.fillStyle = '#2b1d14'; c.fillRect(x - 42, y + 58, 84, 8); c.fillStyle = col; c.fillRect(x - 40, y + 60, 80 * Math.max(0, g.combat.comboT / CFG.comboWindow), 4);
      if (this.comboBig > 0) { c.globalAlpha = Math.min(1, this.comboBig * 2); this.txt(`콤보 보너스 +${n * 20}`, x - 10, y - 50 - (1 - this.comboBig) * 20, 20, '#ffc42e'); c.globalAlpha = 1; }
    }
    const p = g.player; if (p.hp <= 0) { const s = this.proj(p.pos.x, 2.8, p.pos.z); this.txt(`${Math.ceil(p.reviveT)}초 뒤에 일어나요`, s.x, s.y - 20, 26, '#ffc42e'); }
  }
  dispose() { for (const f of this.off) f(); this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.ov.width, this.ov.height); this.el.remove(); }
}
