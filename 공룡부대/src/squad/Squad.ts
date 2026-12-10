import type { Scene } from 'three';
import { CONFIG } from '../config/GameConfig';
import type { DinoActor } from '../characters/DinoActor';
import type { SpeciesDef } from '../characters/SpeciesData';
import type { Blocker } from '../enemies/EnemyManager';
import type { ObstacleManager } from '../world/Obstacles';
import { Ally } from './Ally';
import { FormationManager } from './FormationManager';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** 동료 부대: 대형 유지, 싸우러 나가기, 장애물 자동 점프 */
export class Squad {
  readonly allies: Ally[] = [];
  readonly formation = new FormationManager();

  constructor(private readonly scene: Scene) {}

  get full(): boolean { return this.allies.length >= this.formation.max; }
  get size(): number { return this.allies.length; }

  add(def: SpeciesDef, actor: DinoActor, x: number, z: number): Ally | null {
    if (this.full) return null;
    const a = new Ally(def, actor, x, z);
    this.scene.add(actor.root);
    this.allies.push(a);
    this.formation.assign(this.allies);
    return a;
  }

  update(dt: number, worldSpeed: number, obstacles: ObstacleManager, cheering: boolean): void {
    const catchUp = CONFIG.squad.catchUpSpeed;
    for (const a of this.allies) {
      a.attackCd -= dt;
      if (a.stun > 0) a.stun -= dt;
      if (a.target && !a.target.alive) a.target = null;
      let tx: number, tz: number, maxV: number;
      if (a.target && !cheering) {
        tx = a.target.x - a.stats.range * 0.8;
        tz = a.target.z + FormationManager.LANES[a.slot % 3] * 0.45;
        maxV = a.stats.speed;
      } else {
        const s = this.formation.slot(a.slot);
        tx = s.x; tz = s.z; maxV = catchUp;
      }
      if (a.stun > 0) maxV *= 0.3;
      a.vx = clamp((tx - a.x) * 5, -(worldSpeed + 4), maxV);
      a.x = Math.min(16, a.x + a.vx * dt);
      a.z += clamp((tz - a.z) * 4, -5, 5) * dt;

      // 장애물이 다가오면 폴짝
      const lead = 0.5 + worldSpeed * 0.09;
      if (a.grounded && obstacles.nearestAhead(a.x + 0.2, lead)) a.jump(12.5);
      if (cheering && a.grounded && Math.random() < dt * 1.5) a.jump(8);
    }
    this.formation.separate(this.allies);
    for (const a of this.allies) a.integrate(dt, worldSpeed);
  }

  blockers(out: Blocker[]): void {
    for (const a of this.allies) out.push({ x: a.x, z: a.z, y: a.y, isPlayer: false, ref: a });
  }

  clear(): void {
    for (const a of this.allies) a.actor.dispose();
    this.allies.length = 0;
  }

  dispose(): void { this.clear(); }
}
