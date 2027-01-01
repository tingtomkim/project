import type * as THREE from 'three';
import { Actor } from '../combat/Actor';
import { calcDamage } from '../combat/CombatSystem';
import { Trail } from '../combat/EffectSystem';
import { ATTACKS, CFG, SKILL_LV, type AtkKind } from '../config/gameConfig';
import { save } from '../save/SaveManager';
import { angDiff, rand } from '../core/util';
import { equipped, playerStats, worn } from '../items/Inventory';
import { makeGear } from '../gear/GearModel';
import { GRADES, weaponPower } from '../weapons/WeaponData';
import { makeWeapon } from '../weapons/WeaponModel';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { Species } from './DinosaurData';

export type Skill = AtkKind | 'special';
export class Player extends Actor {
  st: ReturnType<typeof playerStats>; trail: Trail;
  cd: Record<Skill, number> = { slash: 0, smash: 0, spin: 0, special: 0 };
  skill: Skill | null = null;
  inv = 0; reviveT = 0; buffAtk = 1; buffAtkT = 0; buffDef = 1; buffDefT = 0; downs = 0;
  weaponFx: number[] = []; private wPow = 0; private wSpd = 1; private wKb = 1; private wReach = 1; private wLen = 2;
  private idx = 0; private alt = 0; private sets = new Map<number, Set<object>>(); private stepT = 0; private hopping = false;

  constructor(g: GameScene, sp: Species) {
    super(g, sp); this.st = playerStats(sp.id); this.maxHp = this.hp = this.dispHp = this.st.hp;
    this.trail = new Trail(g.scene); this.refreshWeapon();
  }
  refreshStats() { const r = this.hp / this.maxHp; this.st = playerStats(this.sp.id); this.maxHp = this.st.hp; this.hp = Math.min(this.maxHp, this.hp <= 0 ? 0 : Math.max(1, this.maxHp * r)); }
  refreshWeapon() {
    const { def, own } = equipped(this.sp.diet);
    this.wPow = weaponPower(def, own); this.wSpd = def.speed; this.wKb = def.kb; this.wReach = def.reach; this.wLen = def.len * GRADES[own.grade].size * 1.1;
    // 강화 단계와 등급이 높을수록 파편 이펙트가 화려해진다
    this.weaponFx = own.grade >= 2 || own.lv >= 5 ? [...def.fx, GRADES[Math.max(own.grade, 1)].color, 0xffe566] : def.fx;
    this.model.setWeapon(makeWeapon(def.id, own.grade)); this.trail.setColor(own.grade ? GRADES[own.grade].color : def.fx[0]);
    for (const s of ['helmet', 'armor'] as const) { const w = worn(s); this.model.setGear(s, w ? makeGear(w.def.id, w.own.grade) : null); }
  }
  get atkPower() { return (this.st.atk + this.wPow) * this.buffAtk; }
  get critRate() { return this.st.crit; }
  get kbPower() { return this.sp.kb * this.wKb; }
  get reach() { return (1.7 + this.wLen * 0.62) * this.sp.scale ** 0.5 * this.sp.reach * this.wReach; }
  heal(k: number) { if (this.hp <= 0) return; const v = Math.min(this.maxHp - this.hp, this.maxHp * k); this.hp += v; if (v >= 1) this.g.fx.text(this.pos.x, this.model.height + 0.4, this.pos.z, '+' + Math.round(v), '#7dff7a', 26); }

  hurt(atk: number, from: THREE.Vector3, kb: number, pure = false) {
    if (this.hp <= 0 || (this.inv > 0 && !pure) || this.g.state !== 'play') return;
    const dmg = pure ? Math.round(atk) : calcDamage(atk, 1, this.st.def * this.buffDef, false);
    this.hp = Math.max(0, this.hp - dmg); this.flash = 1; this.flashColor = 0xffffff; this.anim.hit = 1; this.g.lastHurt = 1;
    if (!pure) this.inv = 0.55;
    if (kb > 0 && this.skill !== 'special') this.knock(this.pos.x - from.x, this.pos.z - from.z, kb);
    this.g.fx.text(this.pos.x, this.model.height + 0.4, this.pos.z, '-' + dmg, '#ff6b4a', 28); sfx('hurt'); this.g.fx.shake(0.22);
    this.g.fx.burst(this.pos.x, 1.4, this.pos.z, [0xffffff, 0xffe566], 5, 'star', 4, 0.14);
    if (this.hp <= 0) { this.action = this.skill = null; this.reviveT = CFG.reviveTime; this.downs++; this.anim.down = 0.01; sfx('down'); this.g.hud.banner('어질어질~', '별이 빙글빙글! 곧 다시 일어나요'); }
  }
  private begin(k: Skill) {
    this.skill = k; this.idx = 0; this.sets.clear();
    if (k === 'special') { const s = this.sp.special; this.g.specials++; this.start(s.anim, s.dur); this.cd.special = s.cd; this.leapD = Math.min(99, ...this.g.monsters.filter(m => m.hp > 0 && Math.abs(angDiff(this.yaw, this.yawTo(m))) < 0.7).map(m => Math.max(0, this.distTo(m) - m.radius))); sfx(s.anim === 'roar' ? 'roar' : 'swingBig'); this.g.fx.text(this.pos.x, this.model.height + 0.8, this.pos.z, s.name + '!', '#ffc42e', 26); return; }
    const a = ATTACKS[k], spd = this.sp.aspd * this.wSpd * this.st.aspd;
    this.start(k, a.dur / Math.min(1.6, k === 'slash' ? spd : 0.5 + spd * 0.5)); this.cd[k] = a.cd;
    if (k === 'slash') { this.anim.alt = this.alt; this.alt = (this.alt + 1) % 3; }
    sfx(k === 'slash' ? 'swing' : k === 'smash' ? 'swingBig' : 'whirl');
  }
  update(dt: number) {
    const g = this.g, inp = g.input;
    for (const k of ['smash', 'spin', 'special'] as const) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.inv = Math.max(0, this.inv - dt);
    if ((this.buffAtkT -= dt) <= 0) this.buffAtk = 1; if ((this.buffDefT -= dt) <= 0) this.buffDef = 1;
    this.moving = 0; this.anim.tired = this.hp / this.maxHp < 0.25;

    if (this.hp <= 0) {
      this.anim.down += dt; this.reviveT -= dt;
      if (this.reviveT <= 0) { this.hp = this.maxHp; this.anim.down = 0; this.inv = 2.5; this.pos.set(0, 0, 6); this.kb.set(0, 0, 0); g.fx.ring(0, 6, 4, 0xffc42e); g.fx.burst(0, 1.5, 6, [0xffc42e, 0xffffff], 20, 'star', 7); sfx('level'); }
    } else if (g.state === 'play') {
      const mv = inp.move(), mag = Math.min(1, Math.hypot(mv.x, mv.y));
      // 공격 입력
      const free = !this.action || (this.skill === 'slash' && this.prog > 0.78);
      if (free) {
        const can = (s: Skill) => save.level >= SKILL_LV[s], k: Skill | null = can('special') && this.cd.special <= 0 && inp.take('special') ? 'special' : can('spin') && this.cd.spin <= 0 && inp.take('spin') ? 'spin' : can('smash') && this.cd.smash <= 0 && inp.take('smash') ? 'smash' : inp.take('slash') || inp.held('slash') ? 'slash' : null;
        if (k) { this.yaw = g.aimYaw(mag > 0.2 ? Math.atan2(mv.x, mv.y) : this.yaw); this.begin(k); }
      }
      // 이동
      const run = inp.run() && mag > 0.1; this.anim.run = run;
      if (mag > 0.1) {
        const slow = this.skill === 'special' ? 0 : this.skill === 'smash' ? 0.2 : this.skill === 'spin' ? 0.75 : this.skill ? 0.45 : 1;
        const v = this.st.spd * (run ? 1.45 : 1) * slow * g.map.slowAt(this.pos) * mag;
        this.pos.x += mv.x / Math.hypot(mv.x, mv.y) * v * dt; this.pos.z += mv.y / Math.hypot(mv.x, mv.y) * v * dt; this.moving = slow > 0 ? 1 : 0;
        if (!this.action) this.turn(Math.atan2(mv.x, mv.y), 14, dt);
        if (!this.action && (this.stepT -= dt * (run ? 1.5 : 1)) <= 0) { this.stepT = 0.34; sfx('step'); if (run) g.fx.puff(this.pos.x, 0.2, this.pos.z, g.map.dust, 2, 0.28); }
      }
      if (this.action) this.runAction(dt);
    } else { this.action = this.skill = null; }
    if (this.hopping && !(this.action && this.skill === 'special')) { this.hopping = false; this.pos.y = 0; this.vy = 0; }
    const py = this.pos.y; this.physics(dt); if (this.hopping) { this.pos.y = py; this.vy = 0; }
    this.anim.victory = g.state === 'won';
    if (this.inv > 0 && this.flash < 0.1) { this.flashColor = 0xffffff; this.flash = Math.sin(this.inv * 30) > 0 ? 0.25 : 0; }
    else if (this.buffAtk > 1 && this.flash <= 0) { this.flashColor = 0xff8a1f; this.flash = 0.18; }
    this.sync(dt);
    this.trail.update(this.model.slot, this.wLen, !!this.skill && this.prog > 0.12 && this.prog < 0.9);
  }
  private runAction(dt: number) {
    const g = this.g; this.actT += dt; const t = this.prog;
    if (this.skill === 'special') this.runSpecial(dt, t);
    else if (this.skill) {
      const k = this.skill, a = ATTACKS[k];
      if (k === 'slash' && t < 0.5) { this.pos.x += Math.sin(this.yaw) * 3.2 * dt; this.pos.z += Math.cos(this.yaw) * 3.2 * dt; } // 한 발 내딛기
      while (this.idx < a.hits.length && t >= a.hits[this.idx]) {
        this.idx++; const reach = this.reach * a.reach;
        g.combat.playerHit({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, range: reach, arc: a.arc, mul: a.mul, kb: k === 'spin' && this.idx < 3 ? 4 : a.kb, kind: k });
        if (k === 'smash') { const x = this.pos.x + Math.sin(this.yaw) * reach * 0.7, z = this.pos.z + Math.cos(this.yaw) * reach * 0.7; g.fx.ring(x, z, 3.2, 0xffe0a0); g.fx.burst(x, 0.3, z, [g.map.dust, ...this.weaponFx], 14, 'chip', 6, 0.24); g.fx.shake(0.3); sfx('quake'); }
        if (k === 'spin') { g.fx.ring(this.pos.x, this.pos.z, reach * 1.05, 0xe8fbff, 0.35, 0.9); g.fx.burst(this.pos.x, 1, this.pos.z, this.weaponFx, 6, 'chip', 8, 0.16); }
      }
    }
    if (this.actT >= this.actDur) { this.action = null; this.skill = null; }
  }
  private leapD = 99;
  /** 덮치기 기술은 앞에 있는 적 위치에 착지한다 */
  private leapMax(st: { mul: number }) { return st.mul > 0 ? 99 : this.leapD; }
  private runSpecial(dt: number, t: number) {
    const g = this.g, s = this.sp.special; this.inv = Math.max(this.inv, 0.1);
    s.steps.forEach((st, i) => {
      if (st.type === 'dash') {
        if (t < st.at || t > st.to) return;
        const v = Math.min(st.dist, this.leapMax(st)) / ((st.to - st.at) * s.dur), yaw = this.yaw + (st.side ?? 0);
        this.pos.x += Math.sin(yaw) * v * dt; this.pos.z += Math.cos(yaw) * v * dt;
        if (st.hop) { this.hopping = true; this.pos.y = Math.sin((t - st.at) / (st.to - st.at) * Math.PI) * st.hop; }
        g.fx.puff(this.pos.x, 0.3, this.pos.z, g.map.dust, 1, 0.4);
        if (st.mul > 0) { let set = this.sets.get(i); if (!set) this.sets.set(i, set = new Set()); g.combat.playerHit({ x: this.pos.x, z: this.pos.z, yaw, range: this.radius + 1.3, arc: 7, mul: st.mul, kb: st.kb, kind: 'special', stun: st.stun, set }); }
        return;
      }
      if (t < st.at || this.sets.has(i)) return;
      this.sets.set(i, new Set());
      if (st.type === 'arc') {
        this.hopping = false; this.pos.y = 0;
        g.combat.playerHit({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, range: st.range, arc: st.arc, mul: st.mul, kb: st.kb, kind: 'special', stun: st.stun });
        if (st.fx === 'ring') { g.fx.ring(this.pos.x, this.pos.z, st.range, this.sp.colors[2], 0.5, 0.6); g.fx.ring(this.pos.x, this.pos.z, st.range * 0.7, 0xffffff, 0.4, 1); }
        if (st.fx === 'quake') { const f = st.arc < 6 ? st.range * 0.55 : 0, x = this.pos.x + Math.sin(this.yaw) * f, z = this.pos.z + Math.cos(this.yaw) * f; g.fx.ring(x, z, f ? st.range * 0.6 : st.range, 0xffc98a, 0.5); g.fx.burst(x, 0.3, z, [g.map.dust, 0xffffff], 16, 'chip', 7, 0.28); sfx('quake'); }
        if (st.fx === 'sonic') { for (let r = 1; r <= 3; r++) { const d = st.range * r / 3.4; g.fx.ring(this.pos.x + Math.sin(this.yaw) * d, this.pos.z + Math.cos(this.yaw) * d, 1 + r * 0.6, 0x9fe8ff, 0.4 + r * 0.08, 1); } sfx('whirl'); }
        if (!st.fx) sfx('swing'); g.fx.shake(0.2);
      } else if (st.type === 'shot') { for (let n = 0; n < st.n; n++) g.combat.shoot(this.pos.x + Math.sin(this.yaw), this.pos.z + Math.cos(this.yaw), this.yaw + (n - (st.n - 1) / 2) * 0.24, { mine: true, dmg: st.mul, speed: rand(11, 14), r: 0.6, life: 0.9 }); sfx('bubble'); }
      else { if (st.atk) { this.buffAtk = st.atk; this.buffAtkT = st.time; } if (st.def) { this.buffDef = st.def; this.buffDefT = st.time; } if (st.heal) this.heal(st.heal); g.fx.burst(this.pos.x, 1.2, this.pos.z, [0xffc42e, 0xff8a1f], 14, 'star', 5); }
    });
  }
}
