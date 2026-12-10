import { CylinderGeometry, Mesh, MeshStandardMaterial, OctahedronGeometry, type Scene } from 'three';
import { CONFIG } from '../config/GameConfig';
import { ObjectPool } from '../core/ObjectPool';
import type { Box } from '../characters/Player';

export type PickupKind = 'coin' | 'gem';

export class Pickup {
  x = 0;
  y = 0;
  phase = Math.random() * 6;
  magnet = false;
  constructor(readonly kind: PickupKind, readonly mesh: Mesh) {}
}

/** 골드 코인·보석. 땅에 붙어 흘러가고, 플레이어가 닿으면 먹는다 */
export class PickupManager {
  private readonly coinGeo = new CylinderGeometry(0.32, 0.32, 0.08, 18).rotateX(Math.PI / 2);
  private readonly gemGeo = new OctahedronGeometry(0.34, 0);
  private readonly coinMat = new MeshStandardMaterial({ color: '#ffc928', metalness: 0.55, roughness: 0.3, emissive: '#7a4f00', emissiveIntensity: 0.6 });
  private readonly gemMat = new MeshStandardMaterial({ color: '#4dd0e1', metalness: 0.2, roughness: 0.1, emissive: '#0d6e8a', emissiveIntensity: 0.9, flatShading: true });
  private readonly pools: Record<PickupKind, ObjectPool<Pickup>>;
  private t = 0;

  constructor(private readonly scene: Scene) {
    const make = (kind: PickupKind) => new ObjectPool<Pickup>(
      () => {
        const m = new Mesh(kind === 'coin' ? this.coinGeo : this.gemGeo, kind === 'coin' ? this.coinMat : this.gemMat);
        m.castShadow = true;
        if (kind === 'gem') m.scale.set(1, 1.4, 1);
        return new Pickup(kind, m);
      },
      p => { p.magnet = false; this.scene.add(p.mesh); },
      p => p.mesh.removeFromParent(),
    );
    this.pools = { coin: make('coin'), gem: make('gem') };
  }

  spawn(kind: PickupKind, x: number, y: number): Pickup {
    const p = this.pools[kind].acquire();
    p.x = x; p.y = y;
    p.mesh.position.set(x, y, 0);
    return p;
  }

  /** 먹은 픽업을 콜백으로 알려준다 */
  update(dt: number, scroll: number, box: Box, onCollect: (p: Pickup) => void): void {
    this.t += dt;
    const cx = (box.minX + box.maxX) / 2, cy = (box.minY + box.maxY) / 2;
    for (const kind of ['coin', 'gem'] as const) {
      const pool = this.pools[kind];
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const p = pool.active[i];
        p.x -= scroll;
        const dx = cx - p.x, dy = cy - p.y;
        if (!p.magnet && Math.abs(dx) < 1.6 && Math.abs(dy) < 1.8) p.magnet = true;
        if (p.magnet) { p.x += dx * Math.min(1, dt * 14); p.y += dy * Math.min(1, dt * 14); }
        p.mesh.position.set(p.x, p.y + Math.sin(this.t * 3 + p.phase) * 0.08, 0);
        p.mesh.rotation.y += dt * (kind === 'coin' ? 4 : 2);
        if (p.x > box.minX - 0.3 && p.x < box.maxX + 0.3 && p.y > box.minY - 0.3 && p.y < box.maxY + 0.3) {
          onCollect(p);
          pool.release(p);
        } else if (p.x < CONFIG.world.despawnBehind) pool.release(p);
      }
    }
  }

  get count(): number { return this.pools.coin.active.length + this.pools.gem.active.length; }

  clear(): void { this.pools.coin.releaseAll(); this.pools.gem.releaseAll(); }

  dispose(): void {
    this.pools.coin.dispose(() => {});
    this.pools.gem.dispose(() => {});
    this.coinGeo.dispose(); this.gemGeo.dispose(); this.coinMat.dispose(); this.gemMat.dispose();
  }
}
