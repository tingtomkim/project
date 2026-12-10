import type * as THREE from 'three';
import { Actor } from '../combat/Actor';
import type { Species } from '../characters/DinosaurData';
import { makeWeapon } from '../weapons/WeaponModel';
import { sfx } from '../audio/AudioManager';
import { updateAI, type AIState } from './MonsterAI';
import type { GameScene } from '../scenes/GameScene';

export type Temper = 'aggressive' | 'calm' | 'timid';
let NEXT = 1;
export class Monster extends Actor {
  nid = NEXT++;
  state: AIState = 'idle'; st = Math.random() * 2; // st: 현재 상태의 남은 시간
  tx = 0; tz = 0; atkCd = 1; hitDone = false; provoked = false; fled = false; weaponId: string | null = null; icon = ''; iconT = 0;
  atk: number; def: number; temper: Temper; boss = false; downT = 0; gone = false; private acc = 0; private skip = 0;
  constructor(g: GameScene, sp: Species, public lv: number, scale = sp.scale * 0.95) {
    super(g, sp, scale);
    this.maxHp = this.hp = this.dispHp = Math.round(sp.hp * 0.42 * (1 + 0.16 * (lv - 1)));
    this.atk = sp.atk * 0.6 * (1 + 0.1 * (lv - 1)); this.def = sp.def * 0.6;
    this.temper = sp.diet === 'carn' ? 'aggressive' : Math.random() < 0.5 ? 'timid' : 'calm';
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
      if (!this.fled && this.hp < this.maxHp * 0.22) { this.fled = true; this.state = 'flee'; this.st = 2.8; this.say('💦', 1.5); }
      else if (this.state !== 'flee') { this.state = 'hit'; this.st = 0.4; }
    }
  }
  update(dt: number) {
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
    this.turn(yaw, turnK, dt); const v = speed * this.g.map.slowAt(this.pos);
    this.pos.x += Math.sin(this.yaw) * v * dt; this.pos.z += Math.cos(this.yaw) * v * dt; this.moving = 1;
  }
  remove() { this.model.dispose(); }
}
