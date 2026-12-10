import type { Scene } from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { CONFIG } from '../config/GameConfig';
import { ObjectPool } from '../core/ObjectPool';
import { EnemyDino, HpBarKit } from './EnemyDino';

/** 몸이 부딪힐 수 있는 상대 (플레이어 또는 동료) */
export interface Blocker { x: number; z: number; y: number; isPlayer: boolean; ref: unknown }

const LANES = [0, 0.75, -0.75];

/**
 * 적 공룡 스폰·이동·공격 판단. 적은 땅에 붙어 있고(월드와 같이 흘러감) 천천히 걸어서 다가온다.
 * 앞에 플레이어나 동료가 있으면 멈춰서 문다. 실제 피해 처리는 CombatSystem 이 한다.
 */
export class EnemyManager {
  private readonly kit = new HpBarKit();
  private readonly pool: ObjectPool<EnemyDino>;

  constructor(private readonly scene: Scene, assets: AssetManager) {
    this.pool = new ObjectPool<EnemyDino>(
      () => new EnemyDino(assets, this.kit),
      e => { this.scene.add(e.actor.root, e.bar); },
      e => { e.actor.root.removeFromParent(); e.bar.removeFromParent(); },
    );
  }

  get list(): readonly EnemyDino[] { return this.pool.active; }
  get created(): number { return this.pool.totalCreated; }

  spawnWave(x: number, count: number, hp: number): void {
    for (let i = 0; i < count; i++) this.pool.acquire().reset(x + i * 2.4 + Math.random() * 0.8, LANES[i % LANES.length], Math.round(hp));
  }

  /** 살아 있는 적 중 x 범위 안에 있는 적이 있는가 (전투 감속 판단) */
  anyAliveBetween(minX: number, maxX: number): boolean {
    return this.pool.active.some(e => e.alive && e.x > minX && e.x < maxX);
  }

  update(dt: number, scroll: number, blockers: readonly Blocker[], onStrike: (e: EnemyDino, target: Blocker) => void): void {
    const E = CONFIG.enemy;
    for (const e of this.pool.active) {
      e.x -= scroll;
      if (e.knockV > 0) { e.x += e.knockV * dt; e.knockV = Math.max(0, e.knockV - dt * 14); }
      if (!e.alive) { e.sync(dt); continue; }
      e.attackCd -= dt;

      // 바로 앞(왼쪽)에 있는 상대 찾기
      let block: Blocker | null = null, bestD = Infinity;
      for (const b of blockers) {
        const dx = e.x - b.x;
        if (dx < -0.4 || dx > E.contact || Math.abs(b.z - e.z) > 1.4 || b.y > 1.3) continue;
        if (dx < bestD) { bestD = dx; block = b; }
      }

      if (block) {
        e.state = 'attack';
        e.actor.play('Idle', 0.15);
        if (e.windup >= 0) {
          e.windup -= dt;
          if (e.windup < 0) onStrike(e, block);
        } else if (e.attackCd <= 0) {
          e.attackCd = E.attackCooldown;
          e.windup = 0.22;
          e.actor.trigger('Attack');
        }
      } else {
        e.state = 'walk';
        e.windup = -1;
        e.x -= E.walkSpeed * dt;
        e.actor.play('Run', 0.15);
        e.actor.setSpeed(0.55);
      }
      e.sync(dt);
    }
    this.pool.releaseWhere(e => e.x < CONFIG.world.despawnBehind || (!e.alive && e.deadT > 1.3));
  }

  clear(): void { this.pool.releaseAll(); }

  dispose(): void {
    this.pool.dispose(e => e.dispose());
    this.kit.dispose();
  }
}
