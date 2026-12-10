import { CONFIG } from '../config/GameConfig';
import type { DinoActor } from '../characters/DinoActor';
import type { SpeciesDef } from '../characters/SpeciesData';
import type { EnemyDino } from '../enemies/EnemyDino';
import type { FormationMember } from './FormationManager';

/** 부대에 합류한 아기 공룡 하나 */
export class Ally implements FormationMember {
  x: number;
  y = 0;
  z: number;
  vy = 0;
  vx = 0;
  grounded = true;
  slot = 0;
  target: EnemyDino | null = null;
  attackCd = 0;
  /** 공격 모션 후 실제 피해가 들어가기까지 남은 시간 */
  windup = -1;
  stun = 0;
  facing = 1;
  cheer = 0;
  hits = 0;

  constructor(readonly def: SpeciesDef, readonly actor: DinoActor, x: number, z: number) {
    this.x = x; this.z = z;
    this.attackCd = Math.random() * 0.5;
  }

  get stats() { return this.def.stats; }

  jump(v = 12.5): void {
    if (!this.grounded) return;
    this.vy = v; this.grounded = false;
  }

  hurt(knock: number): void {
    this.stun = 0.6;
    this.windup = -1;
    this.x -= knock;
    this.actor.trigger('Hit');
  }

  /** 수직 물리 + 애니메이션 + 3D 위치 반영 */
  integrate(dt: number, worldSpeed: number): void {
    if (!this.grounded) {
      this.vy += CONFIG.world.gravity * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) { this.y = 0; this.vy = 0; this.grounded = true; }
    }
    const groundVel = this.vx + worldSpeed;
    if (!this.grounded) this.actor.play(this.vy > 0 ? 'Jump' : 'Fall', 0.1);
    else if (Math.abs(groundVel) > 1.5) {
      this.actor.play('Run', 0.15);
      this.actor.setSpeed(Math.min(1.8, Math.max(0.5, Math.abs(groundVel) / 9)));
    } else this.actor.play('Idle', 0.2);
    const wantFace = this.target && this.target.x < this.x - 0.3 ? -1 : groundVel < -2 ? -1 : 1;
    this.facing += (wantFace - this.facing) * Math.min(1, dt * 10);
    const r = this.actor.root;
    r.position.set(this.x, this.y, this.z);
    r.rotation.y = this.facing >= 0 ? (1 - this.facing) * Math.PI / 2 : Math.PI - (1 + this.facing) * Math.PI / 2;
    this.actor.update(dt);
  }
}
