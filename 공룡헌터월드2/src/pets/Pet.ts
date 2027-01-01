import * as THREE from 'three';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { speciesById } from '../characters/DinosaurData';
import { calcDamage } from '../combat/CombatSystem';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { Monster } from '../monsters/Monster';
import { petHit, petSkillCd, petStun, type OwnedPet, type PetDef } from './PetData';

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
/** 주인 뒤를 졸졸 따라다니는 아주 작은 아기 공룡. 공격형은 가까운 적을 물고, 레어부터 기술을 쓴다 */
export class Pet {
  model: DinosaurModel; anim = newAnim(); pos = new THREE.Vector3(); yaw = 0;
  private biteT = 0; private skillT = 4; private actT = 0; private target: Monster | null = null;
  constructor(public g: GameScene, public def: PetDef, public own: OwnedPet, public slot: number) {
    const sp = speciesById(def.look);
    // 아기: 아주 작게 (종류마다 원래 크기가 달라서 비슷한 키로 맞춘다)
    this.model = new DinosaurModel(sp, 0.34 / Math.sqrt(sp.scale) * (1 + own.grade * 0.04));
    const p = g.player.pos; this.pos.set(p.x + (slot - 1) * 1.2, 0, p.z + 1.5);
    g.scene.add(this.model.root);
  }
  /** 주인 뒤쪽 자리 (칸마다 다른 자리) */
  private home() { const p = this.g.player, a = p.yaw + Math.PI + (this.slot - 1) * 0.7; return { x: p.pos.x + Math.sin(a) * 1.8, z: p.pos.z + Math.cos(a) * 1.8 }; }
  update(dt: number) {
    const g = this.g, p = g.player, a = this.anim; let tx: number, tz: number, spd = p.st.spd * 1.35;
    this.biteT -= dt; this.skillT -= dt; this.actT = Math.max(0, this.actT - dt);
    if (this.def.kind === 'atk' && p.hp > 0) {
      if (!this.target || this.target.hp <= 0 || this.target.distTo(p) > 11) this.target = this.pick();
    } else this.target = null;
    const t = this.target;
    if (t) { tx = t.pos.x; tz = t.pos.z; spd *= 1.3; } else { const h = this.home(); tx = h.x; tz = h.z; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz), stop = t ? t.radius + 0.5 : 0.4;
    // 너무 멀어지면 주인 곁으로 순간 이동
    if (Math.hypot(this.pos.x - p.pos.x, this.pos.z - p.pos.z) > 16) { const h = this.home(); this.pos.set(h.x, 0, h.z); }
    let mv = 0;
    if (d > stop) { const s = Math.min(d - stop, spd * dt); this.pos.x += dx / d * s; this.pos.z += dz / d * s; mv = Math.min(1, s / dt / spd); this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-12 * dt)); }
    else if (t) this.yaw += angDiff(this.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-12 * dt));
    if (t && d <= stop + 0.3) this.fight(t);
    g.map.collide(this.pos, 0.3);
    a.move = damp(a.move, mv, 10, dt); a.run = mv > 0.7; a.action = this.actT > 0 ? 'bite' : null; a.t = this.actT > 0 ? 1 - this.actT / 0.35 : 0;
    this.model.animate(dt, a); this.model.root.position.copy(this.pos); this.model.root.position.y = this.g.map.hAt(this.pos.x, this.pos.z) + Math.abs(Math.sin(performance.now() / 160)) * 0.08 * mv; this.model.root.rotation.y = this.yaw;
  }
  private pick() {
    const p = this.g.player; let best: Monster | null = null, bd = 9;
    for (const m of this.g.monsters) { if (m.hp <= 0) continue; const d = m.distTo(p); if (d < bd) { bd = d; best = m; } }
    return best;
  }
  private fight(m: Monster) {
    const g = this.g, p = g.player;
    const cd = petSkillCd(this.own);
    if (cd && this.skillT <= 0) { // 레어 이상: 주변 범위 기술
      this.skillT = cd; this.actT = 0.35; const sk = this.def.skill!, r = sk.range;
      g.fx.ring(this.pos.x, this.pos.z, r, sk.fx === 'quake' ? 0xd9a05a : sk.fx === 'sonic' ? 0x8fd4ff : 0xb07aff, 0.5);
      g.fx.text(this.pos.x, 1.6, this.pos.z, sk.name, '#ffe27a', 22);
      for (const q of [...g.monsters]) if (q.hp > 0 && Math.hypot(q.pos.x - this.pos.x, q.pos.z - this.pos.z) < r + q.radius) this.hit(q, 3, petStun(this.own));
      sfx('hitBig'); return;
    }
    if (this.biteT > 0) return;
    this.biteT = 1.2; this.actT = 0.35; this.hit(m, 1, 0); void p;
  }
  private hit(m: Monster, mul: number, stun: number) {
    const g = this.g, p = g.player, dmg = calcDamage(p.atkPower * petHit(this.own), mul, m.def, false);
    const y = Math.min(m.model.height * 0.6, 2.2);
    m.hurt(dmg, this.pos, mul > 1 ? 6 : 1.5, stun);
    g.fx.burst(m.pos.x, y, m.pos.z, [0xfff0a0, 0xffffff], 4, 'star', 4, 0.14);
    g.fx.text(m.pos.x, m.model.height + 0.4, m.pos.z, String(dmg), '#9fe8ff', 20);
    if (mul === 1) sfx('hit');
  }
  dispose() { this.model.root.removeFromParent(); this.model.dispose(); }
}
const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
