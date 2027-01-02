import type * as THREE from 'three';
import { Actor } from '../combat/Actor';
import { calcDamage } from '../combat/CombatSystem';
import { Trail } from '../combat/EffectSystem';
import { ATTACKS, CFG } from '../config/gameConfig';
import { ELEMENTS, EVO, fxTier, lvCd, lvHits, lvRange, skillMul, statusOn, statusPow, SPLASH_LV, type SkillDef } from '../skills/SkillData';
import { dinoLv, equippedSkills, skillEvo, skillLv, slotOpen } from '../skills/SkillManager';
import type { SpecialAnim, Step } from './DinosaurData';
import { save } from '../save/SaveManager';
import { angDiff, rand } from '../core/util';
import { equipped, playerStats, worn } from '../items/Inventory';
import { makeGear } from '../gear/GearModel';
import { GRADES, weaponPower } from '../weapons/WeaponData';
import { makeWeapon } from '../weapons/WeaponModel';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { Species } from './DinosaurData';

export type Skill = 'slash' | 'spin' | 'special' | 'ult';
/** 스킬 한 칸: 정의 + 레벨 + 진화 + 열림 */
export interface SkillSlot { d: SkillDef; lv: number; evo: boolean; open: boolean; mul: number; range: number; tier: number; spow: number }
export class Player extends Actor {
  st: ReturnType<typeof playerStats>; trail: Trail;
  cd: Record<Skill, number> = { slash: 0, spin: 0, special: 0, ult: 0 };
  /** 스플래시 스킬: 공룡 Lv.10부터 자동으로 배운다 */
  spinOpen = false;
  /** 궁극기 게이지 0~100: 기본·특수 적중으로 찬다 */
  ult = 0; slots!: SkillSlot[]; hasteT = 0; private healT = 0;
  skill: Skill | null = null;
  inv = 0; reviveT = 0; buffAtk = 1; buffAtkT = 0; buffDef = 1; buffDefT = 0; downs = 0;
  weaponFx: number[] = []; private wPow = 0; private wSpd = 1; private wKb = 1; private wReach = 1; private wLen = 2;
  private idx = 0; private alt = 0; private sets = new Map<number, Set<object>>(); private stepT = 0; private hopping = false;

  constructor(g: GameScene, sp: Species) {
    super(g, sp); this.st = playerStats(sp.id); this.maxHp = this.hp = this.dispHp = this.st.hp;
    this.trail = new Trail(g.scene); this.refreshWeapon(); this.refreshSkills();
  }
  /** 장착한 스킬 3개를 불러온다 (기본 · 특수 Lv.5 · 궁극기 Lv.10) */
  refreshSkills() {
    const id = this.sp.id;
    this.slots = equippedSkills(save, id).map((d, i) => {
      const lv = skillLv(save, d.skillId), evo = skillEvo(save, d.skillId);
      return { d, lv, evo, open: slotOpen(save, id, i + 1), mul: skillMul(d, lv, evo), range: lvRange(lv) * (evo ? EVO.range : 1), tier: evo ? 5 : fxTier(lv), spow: statusOn(i + 1, lv) ? statusPow(lv, evo) : 0 };
    });
    this.spinOpen = dinoLv(save, id) >= SPLASH_LV;
    this.trail.setColor(ELEMENTS[this.slots[0].d.element].color);
  }
  /** 스킬 k의 재사용 대기시간 (궁극기는 게이지) */
  maxCd(k: Skill) { const s = this.slotOf(k); return k === 'spin' ? ATTACKS.spin.cd : k === 'slash' ? 0 : k === 'ult' ? 0 : s.d.cooldown * lvCd(s.lv); }
  slotOf(k: Skill) { return this.slots[k === 'slash' || k === 'spin' ? 0 : k === 'special' ? 1 : 2]; }
  /** 적을 맞히면 궁극기 게이지가 찬다 */
  charge(n: number) { if (this.slots[2].open) this.ult = Math.min(100, this.ult + n); }
  /** 빛 속성: 맞힐 때마다 조금 회복 (0.25초에 한 번) */
  lightHeal(k: number) { if (this.healT > 0) return; this.healT = 0.25; this.heal(k); }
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
  get hasteK() { return this.hasteT > 0 ? 1.3 : 1; }
  get critRate() { return this.st.crit; }
  get kbPower() { return this.sp.kb * this.wKb; }
  get reach() { return (1.7 + this.wLen * 0.62) * this.sp.scale ** 0.5 * this.sp.reach * this.wReach * 0.88; } // 몸이 작아진 만큼 조금 짧게
  heal(k: number) { if (this.hp <= 0) return; const v = Math.min(this.maxHp - this.hp, this.maxHp * k); this.hp += v; if (v >= 1) this.g.fx.text(this.pos.x, this.model.height + 0.4, this.pos.z, '+' + Math.round(v), '#7dff7a', 26); }

  hurt(atk: number, from: THREE.Vector3, kb: number, pure = false) {
    if (this.hp <= 0 || (this.inv > 0 && !pure) || this.g.state !== 'play') return;
    const dmg = pure ? Math.round(atk) : calcDamage(atk, 1, this.st.def * this.buffDef, false);
    this.hp = Math.max(0, this.hp - dmg); this.flash = 1; this.flashColor = 0xffffff; this.anim.hit = 1; this.g.lastHurt = 1;
    if (!pure) this.inv = 0.55;
    if (kb > 0 && this.skill !== 'special' && this.skill !== 'ult') this.knock(this.pos.x - from.x, this.pos.z - from.z, kb);
    this.g.fx.text(this.pos.x, this.model.height + 0.4, this.pos.z, '-' + dmg, '#ff6b4a', 28); sfx('hurt'); this.g.fx.shake(0.22);
    this.g.fx.burst(this.pos.x, 1.4, this.pos.z, [0xffffff, 0xffe566], 5, 'star', 4, 0.14);
    if (this.hp <= 0) { this.action = this.skill = null; this.reviveT = CFG.reviveTime; this.downs++; this.anim.down = 0.01; sfx('down'); this.g.hud.banner('어질어질~', '별이 빙글빙글! 곧 다시 일어나요'); }
  }
  private begin(k: Skill) {
    this.skill = k; this.idx = 0; this.sets.clear(); const g = this.g, S = this.slotOf(k), E = ELEMENTS[S.d.element];
    if (k === 'spin') { // 스플래시: 기본 공격 속성으로 빙글 돌며 주변을 모두 친다
      this.start('spin', ATTACKS.spin.dur); this.cd.spin = this.maxCd('spin'); sfx('whirl'); g.fx.ring(this.pos.x, this.pos.z, this.reach * ATTACKS.spin.reach * S.range, E.color, 0.5, 0.3); return;
    }
    if (k !== 'slash') {
      g.specials++; this.start(S.d.animationType as SpecialAnim, S.d.dur); this.cd[k] = this.maxCd(k);
      this.leapD = Math.min(99, ...g.monsters.filter(m => m.hp > 0 && Math.abs(angDiff(this.yaw, this.yawTo(m))) < 0.7).map(m => Math.max(0, this.distTo(m) - m.radius)));
      sfx(k === 'ult' || S.d.animationType === 'roar' ? 'roar' : 'swingBig');
      g.fx.text(this.pos.x, this.model.height + 0.8, this.pos.z, `${E.icon} ${S.evo ? S.d.evoName : S.d.skillName}`, k === 'ult' ? '#ffd23a' : E.css, k === 'ult' ? 30 : 26);
      g.fx.ring(this.pos.x, this.pos.z, 2.5 + S.tier, E.color, 0.5, 0.3);
      if (k === 'ult') { this.ult = 0; this.inv = Math.max(this.inv, S.d.dur + 0.3); g.cutin(S); }
      return;
    }
    const a = ATTACKS.slash, spd = this.sp.aspd * this.wSpd * this.st.aspd * this.hasteK;
    this.start('slash', a.dur / Math.min(1.8, spd)); this.cd.slash = a.cd;
    this.anim.alt = this.alt; this.alt = (this.alt + 1) % 3;
    sfx('swing');
  }
  update(dt: number) {
    const g = this.g, inp = g.input;
    for (const k of ['spin', 'special', 'ult'] as const) this.cd[k] = Math.max(0, this.cd[k] - dt);
    this.hasteT -= dt; this.healT -= dt;
    this.inv = Math.max(0, this.inv - dt); this.tickBlasts(dt);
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
        const [, s2, s3] = this.slots;
        const k: Skill | null = s3.open && this.ult >= 100 && inp.take('ult') ? 'ult' : s2.open && this.cd.special <= 0 && inp.take('special') ? 'special' : this.spinOpen && this.cd.spin <= 0 && inp.take('spin') ? 'spin' : inp.take('slash') || inp.held('slash') ? 'slash' : null;
        if (k) { this.yaw = g.aimYaw(mag > 0.2 ? Math.atan2(mv.x, mv.y) : this.yaw); this.begin(k); }
      }
      // 이동
      const run = inp.run() && mag > 0.1; this.anim.run = run;
      if (mag > 0.1) {
        const slow = this.skill === 'special' || this.skill === 'ult' ? 0 : this.skill ? 0.45 : 1;
        const v = this.st.spd * (run ? 1.45 : 1) * slow * g.map.slowAt(this.pos) * mag;
        this.pos.x += mv.x / Math.hypot(mv.x, mv.y) * v * dt; this.pos.z += mv.y / Math.hypot(mv.x, mv.y) * v * dt; this.moving = slow > 0 ? 1 : 0;
        if (!this.action) this.turn(Math.atan2(mv.x, mv.y), 14, dt);
        if (!this.action && (this.stepT -= dt * (run ? 1.5 : 1)) <= 0) { this.stepT = 0.34; sfx('step'); if (run) g.fx.puff(this.pos.x, 0.2, this.pos.z, g.map.dust, 2, 0.28); }
      }
      if (this.action) this.runAction(dt);
    } else { this.action = this.skill = null; }
    if (this.hopping && !(this.action && (this.skill === 'special' || this.skill === 'ult'))) { this.hopping = false; this.pos.y = 0; this.vy = 0; }
    const py = this.pos.y; this.physics(dt); if (this.hopping) { this.pos.y = py; this.vy = 0; }
    this.anim.victory = g.state === 'won';
    if (this.inv > 0 && this.flash < 0.1) { this.flashColor = 0xffffff; this.flash = Math.sin(this.inv * 30) > 0 ? 0.25 : 0; }
    else if (this.buffAtk > 1 && this.flash <= 0) { this.flashColor = 0xff8a1f; this.flash = 0.18; }
    this.sync(dt);
    this.trail.update(this.model.slot, this.wLen, !!this.skill && this.prog > 0.12 && this.prog < 0.9);
  }
  private runAction(dt: number) {
    const g = this.g; this.actT += dt; const t = this.prog;
    if (this.skill === 'special' || this.skill === 'ult') this.runSpecial(dt, t, this.slotOf(this.skill), this.skill === 'ult');
    else if (this.skill) {
      const spin = this.skill === 'spin', a = ATTACKS[spin ? 'spin' : 'slash'], S = this.slots[0], E = ELEMENTS[S.d.element], hits = spin ? a.hits : [...a.hits, ...(lvHits(S.lv) ? [0.8] : [])];
      if (spin && Math.random() < 0.5) g.fx.puff(this.pos.x, 0.4, this.pos.z, E.color, 1, 0.3);
      if (!spin && t < 0.5) { this.pos.x += Math.sin(this.yaw) * 3.2 * dt; this.pos.z += Math.cos(this.yaw) * 3.2 * dt; } // 한 발 내딛기
      while (this.idx < hits.length && t >= hits[this.idx]) {
        const extra = this.idx > 0; this.idx++; const reach = this.reach * a.reach * S.range;
        g.combat.playerHit({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, range: reach, arc: a.arc, mul: a.mul * S.mul * (extra && !spin ? 0.5 : 1), kb: a.kb, kind: 'slash', el: S.d.element, spow: S.spow, tier: S.tier, slot: 1 });
        // 이펙트 단계: Lv.3부터 속성 파편, Lv.5부터 속성 폭발 고리
        if (S.tier >= 1) { const x = this.pos.x + Math.sin(this.yaw) * reach * 0.6, z = this.pos.z + Math.cos(this.yaw) * reach * 0.6; g.fx.burst(x, 1, z, [E.color, E.color2], 3 + S.tier * 2, 'chip', 5, 0.16); if (S.tier >= 2) g.fx.ring(x, z, 1.5 + S.tier * 0.3, E.color, 0.3, 0.8); }
      }
    }
    // Lv.9부터 잔상
    if (this.skill && this.slotOf(this.skill).tier >= 4 && Math.random() < 0.6) { const E = ELEMENTS[this.slotOf(this.skill).d.element]; g.fx.puff(this.pos.x, 0.6 + Math.random(), this.pos.z, Math.random() < 0.5 ? E.color : E.color2, 1, 0.3, 0.6); }
    if (this.actT >= this.actDur) { this.action = null; this.skill = null; }
  }
  /** 연속 폭발 대기열: 패턴대로 자리를 정해 두고 하나씩 터뜨린다 */
  private blasts: { t: number; x: number; z: number; r: number; mul: number; kb: number; stun?: number; fx: string; S: SkillSlot; ult: boolean }[] = [];
  private queueBlast(st: Extract<Step, { type: 'blast' }>, S: SkillSlot, ult: boolean) {
    const g = this.g, px = this.pos.x, pz = this.pos.z, yw = this.yaw, D = Math.abs(st.dist) * S.range, sgn = st.dist < 0 ? -1 : 1, r = st.r * S.range, n = st.n;
    const at = (a: number, d: number) => [px + Math.sin(a) * d, pz + Math.cos(a) * d] as const;
    const spots: (readonly [number, number])[] = [];
    const ms = g.monsters.filter(m => m.hp > 0 && Math.hypot(m.pos.x - px, m.pos.z - pz) < D).sort((a, b) => Math.hypot(a.pos.x - px, a.pos.z - pz) - Math.hypot(b.pos.x - px, b.pos.z - pz));
    if (st.pat === 'near') {
      for (let i = 0; i < n; i++) { const m = ms[i % Math.max(1, ms.length)]; spots.push(m ? [m.pos.x, m.pos.z] : at(yw + rand(-1.2, 1.2), rand(D * 0.3, D * 0.8))); }
    } else for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      if (st.pat === 'line') spots.push(n === 1 ? at(yw, D * sgn) : at(yw + (sgn < 0 ? Math.PI : 0), D * u));
      else if (st.pat === 'ring') spots.push(at(yw + i / n * Math.PI * 2, D));
      else if (st.pat === 'rain') { const m = i % 3 === 0 && ms.length ? ms[Math.floor(rand(0, Math.min(ms.length, 6)))] : null; if (m) spots.push([m.pos.x, m.pos.z]); else { const a = rand(0, Math.PI * 2), d = Math.sqrt(rand(0.05, 1)) * D; spots.push(at(a, d)); } } // 운석 셋 중 하나는 적을 노린다
      else if (st.pat === 'cross') { const arm = i % 4, k = Math.floor(i / 4) + 1, m = Math.ceil(n / 4); spots.push(at(yw + arm * Math.PI / 2, D * k / m)); }
      else if (st.pat === 'spiral') spots.push(at(yw + sgn * i * 0.95, D * (0.25 + 0.75 * u)));
      else if (st.pat === 'fan') spots.push(at(yw + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.5), D * (i % 2 ? 1 : 0.6)));
      else { const d = D * (0.3 + 0.7 * (i % 4) / 3); spots.push(at(yw + rand(-0.9, 0.9) / Math.max(1, d * 0.4), d)); }
    }
    spots.forEach(([x, z], i) => { if (Math.hypot(x, z) > CFG.worldR) { const k = CFG.worldR / Math.hypot(x, z); x *= k; z *= k; } this.blasts.push({ t: i * st.gap, x, z, r, mul: st.mul, kb: st.kb, stun: st.stun, fx: st.fx ?? 'pillar', S, ult }); });
  }
  private tickBlasts(dt: number) {
    const g = this.g;
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i]; if ((b.t -= dt) > 0) continue; this.blasts.splice(i, 1);
      const S = b.S, E = ELEMENTS[S.d.element];
      g.combat.playerHit({ x: b.x, z: b.z, yaw: 0, range: b.r, arc: 7, mul: b.mul * S.mul, kb: b.kb, stun: b.stun, kind: 'special', el: S.d.element, spow: S.spow, tier: S.tier, slot: b.ult ? 3 : 2, ult: b.ult });
      if (b.fx === 'pillar') g.fx.pillar(b.x, b.z, b.r, E.color, E.color2, 10 + S.tier * 2);
      else if (b.fx === 'quake') { g.fx.ring(b.x, b.z, b.r, E.color, 0.45); g.fx.burst(b.x, 0.3, b.z, [g.map.dust, E.color, E.color2], 8 + S.tier, 'chip', 6, 0.24); }
      else { g.fx.ring(b.x, b.z, b.r, E.color, 0.4, 0.6); g.fx.ring(b.x, b.z, b.r * 0.6, E.color2, 0.35, 1); }
      if (b.kb < 0) g.fx.burst(b.x, 1, b.z, [E.color2, 0xffffff], 6, 'star', -4, 0.2);
      g.fx.burst(b.x, 0.8, b.z, [E.color, E.color2, 0xffffff], 5 + S.tier * 2 + (b.ult ? 4 : 0), S.tier >= 3 ? 'star' : 'chip', 5, 0.2);
      g.fx.shake(b.ult ? 0.22 : 0.1); if (Math.random() < 0.5) sfx(b.fx === 'quake' ? 'quake' : 'swing');
    }
  }
  private leapD = 99;
  /** 덮치기 기술은 앞에 있는 적 위치에 착지한다 */
  private leapMax(st: { mul: number }) { return st.mul > 0 ? 99 : this.leapD; }
  private runSpecial(dt: number, t: number, S: SkillSlot, ult: boolean) {
    const g = this.g, d = S.d, E = ELEMENTS[d.element], slot = ult ? 3 : 2; this.inv = Math.max(this.inv, 0.1);
    const hit = (o: { x: number; z: number; yaw: number; range: number; arc: number; mul: number; kb: number; stun?: number; set?: Set<object> }) =>
      g.combat.playerHit({ ...o, mul: o.mul * S.mul, kind: 'special', el: d.element, spow: S.spow, tier: S.tier, slot, ult });
    d.steps.forEach((st: Step, i) => {
      if (st.type === 'dash') {
        if (t < st.at || t > st.to) return;
        const v = Math.min(st.dist, this.leapMax(st)) / ((st.to - st.at) * d.dur), yaw = this.yaw + (st.side ?? 0);
        this.pos.x += Math.sin(yaw) * v * dt; this.pos.z += Math.cos(yaw) * v * dt;
        if (st.hop) { this.hopping = true; this.pos.y = Math.sin((t - st.at) / (st.to - st.at) * Math.PI) * st.hop; }
        g.fx.puff(this.pos.x, 0.3, this.pos.z, S.tier >= 2 ? E.color : g.map.dust, 1, 0.4);
        if (st.mul > 0) { let set = this.sets.get(i); if (!set) this.sets.set(i, set = new Set()); hit({ x: this.pos.x, z: this.pos.z, yaw, range: this.radius + 1.3, arc: 7, mul: st.mul, kb: st.kb, stun: st.stun, set }); }
        return;
      }
      if (t < st.at || this.sets.has(i)) return;
      this.sets.set(i, new Set());
      if (st.type === 'arc') {
        this.hopping = false; this.pos.y = 0; const range = st.range * S.range;
        hit({ x: this.pos.x, z: this.pos.z, yaw: this.yaw, range, arc: st.arc, mul: st.mul, kb: st.kb, stun: st.stun });
        if (st.fx === 'ring') { g.fx.ring(this.pos.x, this.pos.z, range, E.color, 0.5, 0.6); g.fx.ring(this.pos.x, this.pos.z, range * 0.7, E.color2, 0.4, 1); }
        if (st.fx === 'quake') { const f = st.arc < 6 ? range * 0.55 : 0, x = this.pos.x + Math.sin(this.yaw) * f, z = this.pos.z + Math.cos(this.yaw) * f; g.fx.ring(x, z, f ? range * 0.6 : range, E.color, 0.5); g.fx.burst(x, 0.3, z, [g.map.dust, E.color, E.color2], 16, 'chip', 7, 0.28); sfx('quake'); }
        if (st.fx === 'sonic') { for (let r = 1; r <= 3; r++) { const dd = range * r / 3.4; g.fx.ring(this.pos.x + Math.sin(this.yaw) * dd, this.pos.z + Math.cos(this.yaw) * dd, 1 + r * 0.6, E.color, 0.4 + r * 0.08, 1); } sfx('whirl'); }
        // 속성 폭발: 단계가 높을수록 입자가 많고 크다
        g.fx.burst(this.pos.x, 1, this.pos.z, [E.color, E.color2, 0xffffff], 8 + S.tier * 5 + (ult ? 14 : 0), S.tier >= 3 ? 'star' : 'chip', 6 + S.tier, 0.2 + S.tier * 0.03);
        if (!st.fx) sfx('swing'); g.fx.shake(ult ? 0.55 : 0.2 + S.tier * 0.05);
      } else if (st.type === 'blast') this.queueBlast(st, S, ult);
      else if (st.type === 'shot') { for (let n = 0; n < st.n; n++) g.combat.shoot(this.pos.x + Math.sin(this.yaw), this.pos.z + Math.cos(this.yaw), this.yaw + (n - (st.n - 1) / 2) * 0.24, { mine: true, dmg: st.mul * S.mul, speed: rand(11, 14), r: 0.6, life: 0.9, el: d.element }); sfx('bubble'); }
      else { if (st.atk) { this.buffAtk = st.atk; this.buffAtkT = st.time; } if (st.def) { this.buffDef = st.def; this.buffDefT = st.time; } if (st.heal) this.heal(st.heal); g.fx.burst(this.pos.x, 1.2, this.pos.z, [0xffc42e, E.color], 14, 'star', 5); }
    });
  }
}
