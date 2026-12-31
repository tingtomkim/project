import type { Input } from '../core/input';
import type { Dino } from '../game/GameState';
import type { BattleScene } from '../scenes/BattleScene';
import { DASH, SKILLS } from '../skills/SkillData';
import { UNLOCK } from '../game/Balance';
import { ITEMS } from '../items/PowerItems';

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** 경기 화면 UI */
export class GameHUD {
  private el = document.createElement('div'); private tick = 0; private timers: Record<string, number> = {}; private help = 0;
  private $ = (s: string) => this.el.querySelector(s) as HTMLElement;
  constructor(ui: HTMLElement, private g: BattleScene, private input: Input, pause: () => void) {
    const p = g.world.player, sk = SKILLS[p.sp.id], items = g.world.map.id === 'special', b = g.world.boss, total = g.world.dinos.length;
    this.el.className = 'hud' + (items ? ' items' : '');
    this.el.innerHTML = `
      <div class="warnfx"></div>
      <div class="me"><div><span class="lv">LV.<i>1</i></span><span class="st"></span></div><div class="bar sta" aria-label="스테미나"><i></i></div><p class="alive"><b>${total}</b>/${total} 생존</p></div>${b ? `<div class="bossbar"><b>${b.def.name} <i>LV.${b.boss.level}</i></b><span></span></div>` : ''}
      <button class="pausebtn" aria-label="일시정지">❚❚</button>
      <div class="banner" aria-live="polite"></div><div class="combo"></div><div class="streak"></div><div class="toast"></div><div class="warning">위험!<small>빨간 선 안으로 돌아가요!</small></div>
      <div class="feed"></div>
      <div class="foot"><div class="ev" hidden><span></span><i><b></b></i></div><div class="keys"><kbd>W A S D</kbd>이동 <kbd>Shift</kbd>달리기 <kbd>Space</kbd>순간 가속 <kbd>Q</kbd>고유 스킬 ${items ? '<kbd>F</kbd>아이템 ' : ''}</div></div>
      <div class="cds"><span class="cd item"><kbd>F</kbd><u>빈손</u><i></i></span><span class="cd skill"><kbd>Q</kbd>${sk.icon} ${sk.name}<i></i></span><span class="cd dash"><kbd>Space</kbd>${DASH.icon} 가속<i></i></span></div>
      <div class="touch"><div class="joyzone"><div class="joy"><i></i></div></div><button class="tb run">달리기</button><button class="tb dashb"><s></s>${DASH.icon}<small>가속</small></button><button class="tb skillb"><s></s>${sk.icon}<small>${sk.name}</small></button><button class="tb itemb"><u>–</u><small>아이템</small></button></div>`;
    ui.append(this.el); 
    this.$('.pausebtn').addEventListener('click', pause);
    this.touch();
  }
  private touch() {
    const zone = this.$('.joyzone'), joy = this.$('.joy'), knob = joy.firstElementChild as HTMLElement, on = () => { this.input.touch = true; this.el.classList.add('is-touch'); };
    if (this.input.touch) on();
    let id = -1, ox = 0, oy = 0;
    const move = (e: PointerEvent) => { const R = 52, dx = e.clientX - ox, dy = e.clientY - oy, l = Math.hypot(dx, dy), k = l > R ? R / l : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; const m = Math.min(1, l / R), q = m < 0.18 ? 0 : m / (l || 1); this.input.joy.x = dx * q; this.input.joy.y = dy * q; };
    zone.addEventListener('pointerdown', e => { if (id >= 0) return; id = e.pointerId; zone.setPointerCapture(id); const r = zone.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; joy.style.left = `${ox - r.left}px`; joy.style.top = `${oy - r.top}px`; joy.classList.add('on'); move(e); });
    zone.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
    const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; this.input.joy.x = this.input.joy.y = 0; knob.style.transform = ''; joy.classList.remove('on'); joy.style.left = joy.style.top = ''; };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    const run = this.$('.run'); run.addEventListener('pointerdown', e => { e.preventDefault(); run.setPointerCapture(e.pointerId); this.input.runBtn = true; }); for (const k of ['pointerup', 'pointercancel']) run.addEventListener(k, () => this.input.runBtn = false);
    this.$('.dashb').addEventListener('pointerdown', e => { e.preventDefault(); this.input.press('Space'); });
    this.$('.skillb').addEventListener('pointerdown', e => { e.preventDefault(); this.input.press('KeyQ'); }); this.$('.itemb').addEventListener('pointerdown', e => { e.preventDefault(); this.input.press('KeyF'); });
    this.first = e => { if (e.pointerType === 'touch') on(); }; window.addEventListener('pointerdown', this.first);
  }
  private first: (e: PointerEvent) => void = () => { };
  private show(sel: string, html: string, cls: string, ms: number) { const e = this.$(sel), base = sel.slice(1); e.className = base; void e.offsetWidth; e.innerHTML = html; e.className = `${base} on ${cls}`; clearTimeout(this.timers[sel]); this.timers[sel] = window.setTimeout(() => e.className = base, ms); }
  banner(s: string, cls: string, ms: number) { this.show('.banner', s, cls, ms); }
  combo(n: number) { this.show('.combo', `FOOD COMBO <b>x${n}</b>`, n >= 5 ? 'hot' : '', 1500); }
  kill(n: number) { this.show('.streak', n < 2 ? '이겼다!' : `${n}연속 승리!`, n >= 3 ? 'hot' : '', 2200); }
  toast(s: string) { this.show('.toast', s, '', 2000); }
  final() { this.el.classList.add('final'); }
  dead() { this.el.classList.add('dead'); this.$('.st').textContent = ''; }
  feed(a: Dino | null, b: Dino) {
    const f = this.$('.feed'), p = this.g.world.player, n = (d: Dino) => `<b class="${d === p ? 'you' : ''}">${d.sp.name}</b>`, e = document.createElement('p');
    e.innerHTML = a ? `${n(a)} <i>▶</i> ${n(b)}` : `${n(b)} <i>빨간 선 탈락</i>`; f.prepend(e); while (f.children.length > 4) f.lastChild!.remove(); setTimeout(() => e.remove(), 7000);
  }
  update(dt: number) {
    const w = this.g.world, p = w.player; if (this.g.ready <= 0) this.help += dt;
    this.el.classList.toggle('out', p.alive && p.outside && !w.over); this.el.classList.toggle('near', this.g.edge < Math.min(4, w.zone.r * 0.3));
    if ((this.tick -= dt) > 0) return; this.tick = 0.12;
    const T = (s: string, v: string | number) => { const e = this.$(s); if (e.textContent !== String(v)) { e.textContent = String(v); return true; } return false; };
    if (T('.lv i', p.level)) { const l = this.$('.lv'); l.classList.remove('up'); void l.offsetWidth; l.classList.add('up'); }
    if (w.kids && p.alive) T('.st', '♥'.repeat(p.hearts));
    const s = this.$('.sta i'); s.style.width = `${p.sta / p.st.sta * 100}%`; s.classList.toggle('tired', p.tired);
    if (T('.alive b', w.alive.length)) { const l = this.$('.alive'); l.classList.remove('up'); void l.offsetWidth; l.classList.add('up'); }
    const ev = w.hazards.event, box = this.$('.ev'); box.hidden = !ev; if (ev) { T('.ev span', `${ev.name}  ${Math.floor(ev.t)}초 / ${ev.dur}초`); (this.$('.ev b')).style.width = `${(1 - ev.t / ev.dur) * 100}%`; }
    this.$('.keys').classList.toggle('hide', this.help > 14);
    const cd = (sel: string, v: number, max: number) => { const e = this.$(sel); e.classList.toggle('wait', v > 0); (e.querySelector('i') as HTMLElement).style.width = `${Math.max(0, v) / max * 100}%`; };
    cd('.cd.dash', p.dashCd, p.dashMax); cd('.cd.skill', p.skillCd, p.skillMax); 
    const btn = (a: string, c: string, lv: number, v: number, max: number) => { const e = this.$(a), no = p.level < lv; e.classList.toggle('lock', no); this.$(c).classList.toggle('lock', no); e.classList.toggle('wait', v > 0); const q = e.querySelector('s')!, s = no ? `LV.${lv}` : v > 0 ? String(Math.ceil(v)) : ''; if (q.textContent !== s) q.textContent = s; e.style.setProperty('--p', `${Math.max(0, v) / max * 360}deg`); };
    btn('.dashb', '.cd.dash', UNLOCK.skill1, p.dashCd, p.dashMax); btn('.skillb', '.cd.skill', UNLOCK.skill2, p.skillCd, p.skillMax);
    const it = p.item ? ITEMS[p.item] : null; T('.itemb u', it?.icon ?? '–'); T('.cd.item u', it ? `${it.icon} ${it.name}` : '빈손'); this.$('.itemb').classList.toggle('has', !!it);
    const B = w.boss; if (B) { T('.bossbar i', `LV.${B.boss.level}`); T('.bossbar span', !B.boss.alive ? '격파!' : p.level > B.boss.level ? '지금이에요! 부딪히세요!' : B.weak ? '보스가 지쳤어요' : `${B.boss.level - p.level + 1}레벨만 더!`); this.$('.bossbar').classList.toggle('ready', p.level > B.boss.level); } this.$('.tb.run').classList.toggle('wait', p.tired);
  }
  dispose() { for (const t of Object.values(this.timers)) clearTimeout(t); window.removeEventListener('pointerdown', this.first); this.el.remove(); }
}
