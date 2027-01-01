import type * as THREE from 'three';
import { Actor } from '../combat/Actor';
import type { Species } from '../characters/DinosaurData';
import { makeWeapon } from '../weapons/WeaponModel';
import { sfx } from '../audio/AudioManager';
import { updateAI, type AIState } from './MonsterAI';
import type { GameScene } from '../scenes/GameScene';
import type { StatusId } from '../skills/SkillData';

/** 상태 이상 이름 · 지속 피해 색 */
const DOT: Partial<Record<StatusId, { k: number; color: string; fx: number }>> = { burn: { k: 0.1, color: '#ff9a3a', fx: 0xff6a1f }, burn2: { k: 0.16, color: '#ff7a2a', fx: 0xff3a1a }, poison: { k: 0.07, color: '#7ad64a', fx: 0x7ad64a } };

export type Temper = 'aggressive' | 'calm' | 'timid';
let NEXT = 1;
export class Monster extends Actor {
  nid = NEXT++;
  state: AIState = 'idle'; st = Math.random() * 2; // st: 현재 상태의 남은 시간
  tx = 0; tz = 0; atkCd = 1; hitDone = false; provoked = false; fled = false; weaponId: string | null = null; icon = ''; iconT = 0;
  atk: number; def: number; temper: Temper; boss = false; grade = 0; downT = 0; gone = false; private acc = 0; private skip = 0;
  /** 상태 이상: 남은 시간 · 지속 피해 */
  sts: Partial<Record<StatusId, { t: number; dmg: number }>> = {}; lost = 0; private tick = 0; private weakOn = false;
  get slowK() { return (this.sts.slow?.t ?? 0) > 0 ? 0.55 : 1; }
  constructor(g: GameScene, sp: Species, public lv: number, scale = sp.scale * 0.95) {
    super(g, sp, scale);
    this.maxHp = this.hp = this.dispHp = Math.round(sp.hp * 0.42 * (1 + 0.16 * (lv - 1)));
    this.atk = sp.atk * 0.6 * (1 + 0.1 * (lv - 1)); this.def = sp.def * 0.6;
    this.temper = 'aggressive'; // 적은 모두 적극적으로 싸운다 (토끼·염소 같은 동물만 도망)
  }
  giveWeapon(id: string) { this.weaponId = id; this.model.setWeapon(makeWeapon(id, 0)); }
  get atkRange() { return this.radius + (this.weaponId ? 2.3 : 1.7) * Math.sqrt(this.scale); }
  /** 노릴 대상 (같이하기에서는 가장 가까운 사람) */
  target() { const t = this.g.targets(); let best = t[0], bd = 1e9; for (const p of t) { const d = this.distTo(p) - (p.hp > 0 ? 0 : 50); if (d < bd) { bd = d; best = p; } } return best; }
  say(icon: string, t = 0.9) { this.icon = icon; this.iconT = t; }

  hurt(dmg: number, from: THREE.Vector3, kb: number, stun: number) {
    this.hp -= dmg; this.flash = 1.2; this.flashColor = 0xffffff; this.anim.hit = 1;
    this.knock(this.pos.x - from.x, this.pos.z - from.z, kb);
    this.provoked = true; if (!this.boss) this.action = null;
    if (stun) this.stun = Math.max(this.stun, this.boss ? stun * 0.25 : stun);
    if (this.hp <= 0) { this.hp = 0; this.action = null; this.state = 'down'; this.anim.down = 0.01; this.stun = 0; sfx('ko'); this.g.onHunt(this); }
    else if (!this.boss) {
      if (this.state !== 'attack') { this.state = 'hit'; this.st = 0.3; }
    }
  }
  /** 스킬의 상태 이상을 건다 (hit: 그 타격의 피해, pow: 세기, dur: 초) */
  addStatus(st: StatusId, hit: number, pow: number, dur: number) {
    if (this.hp <= 0) return; const d = DOT[st];
    const cur = this.sts[st], dmg = d ? Math.max(1, Math.round(hit * d.k * pow)) : 0;
    this.sts[st] = { t: Math.max(cur?.t ?? 0, dur * (this.boss ? 0.6 : 1)), dmg: Math.max(cur?.dmg ?? 0, dmg) };
    if (st === 'stun' || st === 'shock') this.stun = Math.max(this.stun, (st === 'stun' ? 0.7 : 0.35) * pow * (this.boss ? 0.25 : 1));
    if (st === 'weak' && !this.weakOn) { this.weakOn = true; this.atk *= 0.7; }
    if (st === 'shock') { // 감전: 가까운 적에게 번개가 튄다
      const o = this.g.monsters.find(m => m !== this && m.hp > 0 && m.distTo(this) < 5);
      if (o) { const dd = Math.max(1, Math.round(hit * 0.35 * pow)); o.hp = Math.max(1, o.hp - dd); o.flash = 1; o.flashColor = 0xc79cff; o.stun = Math.max(o.stun, 0.3); this.g.fx.text(o.pos.x, o.model.height + 0.5, o.pos.z, String(dd), '#c79cff', 22); this.g.fx.burst((this.pos.x + o.pos.x) / 2, 1.2, (this.pos.z + o.pos.z) / 2, [0xc79cff, 0xfff27a], 6, 'star', 4, 0.14); }
    }
  }
  private statusTick(dt: number) {
    let any = false;
    for (const k in this.sts) {
      const id = k as StatusId, s = this.sts[id]!; s.t -= dt; if (s.t > 0) any = true;
      else { delete this.sts[id]; if (id === 'weak' && this.weakOn) { this.weakOn = false; this.atk /= 0.7; } }
    }
    if (!any || (this.tick -= dt) > 0) return; this.tick = 0.5;
    for (const k in this.sts) { const d = DOT[k as StatusId], s = this.sts[k as StatusId]!; if (!d || this.hp <= 0) continue;
      this.hp -= s.dmg; this.flash = Math.max(this.flash, 0.5); this.flashColor = d.fx; this.g.fx.text(this.pos.x, this.model.height + 0.3, this.pos.z, String(s.dmg), d.color, 19); this.g.fx.puff(this.pos.x, 0.8, this.pos.z, d.fx, 2, 0.3);
      if (this.hp <= 0) { this.hp = 0; this.action = null; this.state = 'down'; this.anim.down = 0.01; this.stun = 0; sfx('ko'); this.g.onHunt(this); return; } }
    if (this.sts.slow) this.g.fx.puff(this.pos.x, 0.5, this.pos.z, 0xbfefff, 1, 0.25, 0.4);
  }
  update(dt: number) {
    if (this.state !== 'down') this.statusTick(dt);
    // 멀리 있는 공룡은 4프레임에 한 번만 생각한다
    const far = this.distTo(this.target()) > 24;
    if (far && !this.boss) { this.acc += dt; if (++this.skip % 4) return; dt = Math.min(0.1, this.acc); this.acc = 0; }
    this.iconT -= dt; this.moving = 0;
    if (this.state === 'down') {
      this.anim.down += dt; this.downT += dt;
      if (this.downT > (this.boss ? 3.2 : 2)) { this.gone = true; this.g.fx.burst(this.pos.x, 0.8, this.pos.z, [0xffffff, 0xffe566], 14, 'star', 5); this.g.fx.puff(this.pos.x, 0.6, this.pos.z, 0xffffff, 8, 0.6); sfx('pop'); }
    } else if (this.stun <= 0) this.think(dt);
    if (this.action) { this.actT += dt; if (this.actT >= this.actDur) this.action = null; }
    this.physics(dt); this.sync(dt);
  }
  protected think(dt: number) { updateAI(this, dt); }
  walk(yaw: number, speed: number, dt: number, turnK = 8) {
    this.turn(this.g.map.steer(this.pos.x, this.pos.z, yaw, this.radius), turnK, dt); // 바위·나무를 비켜 간다
    const v = speed * this.slowK * this.g.map.slowAt(this.pos);
    this.pos.x += Math.sin(this.yaw) * v * dt; this.pos.z += Math.cos(this.yaw) * v * dt; this.moving = 1;
  }
  remove() { this.model.dispose(); }
}
