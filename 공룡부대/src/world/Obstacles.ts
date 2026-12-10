import { Mesh, MeshStandardMaterial, type BufferGeometry, type Scene } from 'three';
import { GeoBuilder, seeded } from '../assets/GeoBuilder';
import { CONFIG } from '../config/GameConfig';
import { ObjectPool } from '../core/ObjectPool';
import type { Box } from '../characters/Player';

export type ObstacleKind = 'rock' | 'log' | 'thorns';
export const OBSTACLE_KINDS: readonly ObstacleKind[] = ['rock', 'log', 'thorns'];

interface KindDef { halfW: number; height: number; label: string; build: () => BufferGeometry }
const PI = Math.PI;

const KINDS: Record<ObstacleKind, KindDef> = {
  rock: {
    halfW: 0.85, height: 1.2, label: '바위',
    build: () => {
      const r = seeded(11), b = new GeoBuilder();
      b.add('dodec', '#8c9288', [0, 0.62, 0], [1.0, 0.75, 1.0], [0.3, 0.5, 0.2], 0.2);
      b.add('dodec', '#7d8379', [0.1, 0.45, 1.25], [0.75, 0.55, 0.7], [0.1, 1.2, 0.4], 0.2);
      b.add('dodec', '#969c90', [-0.1, 0.42, -1.3], [0.8, 0.5, 0.75], [0.6, 0.2, 0.1], 0.2);
      for (const z of [-1.2, 0, 1.2]) b.add('ico', '#5d9a3e', [r() * 0.2, z === 0 ? 1.25 : 0.85, z], [0.55, 0.16, 0.5], [0, r(), 0], 0.3);
      b.add('dodec', '#a4aa9c', [0.75, 0.15, 0.5], 0.25, [r(), r(), r()]);
      return b.build();
    },
  },
  log: {
    halfW: 0.55, height: 0.95, label: '쓰러진 나무',
    build: () => {
      const r = seeded(12), b = new GeoBuilder();
      b.add('cyl', '#6d4a2c', [0, 0.47, -2.3], [0.47, 4.6, 0.47], [PI / 2, 0, 0], 0.18);
      for (const z of [-2.31, 2.29]) b.add('cyl', '#d9b98a', [0, 0.47, z], [0.4, 0.03, 0.4], [PI / 2, 0, 0]);
      for (const z of [-2.33, 2.31]) b.add('torus', '#a9825a', [0, 0.47, z], [0.22, 0.22, 0.3]);
      for (let i = 0; i < 4; i++) b.add('ico', '#4f8f35', [(r() - 0.5) * 0.3, 0.9, -1.8 + i * 1.2], [0.45, 0.14, 0.42], [0, r(), 0], 0.3);
      b.add('cyl', '#6d4a2c', [0.1, 0.7, 0.8], [0.1, 0.7, 0.1], [0.3, 0, -0.5]);
      for (let i = 0; i < 3; i++) {
        const z = -1.2 + i * 0.9;
        b.add('cyl', '#f3e9d2', [0.42, 0.55, z], [0.04, 0.16, 0.04], [0, 0, -0.6]);
        b.add('sphere', '#e53935', [0.52, 0.68, z], [0.12, 0.06, 0.12], [0, 0, -0.6]);
      }
      return b.build();
    },
  },
  thorns: {
    halfW: 1.05, height: 1.0, label: '가시 덩굴',
    build: () => {
      const r = seeded(13), b = new GeoBuilder();
      for (let i = 0; i < 9; i++) {
        const x = (r() - 0.5) * 1.6, z = -1.8 + (i / 8) * 3.6;
        b.add('torus', '#2f5d2a', [x, 0.55 + r() * 0.2, z], [0.55 + r() * 0.2, 0.55, 0.5], [r() * PI, r() * PI, 0], 0.25);
        b.add('ico', '#3d6f2f', [x * 0.6, 0.45, z], [0.5, 0.45, 0.45], [r(), r(), r()], 0.3);
      }
      for (let i = 0; i < 26; i++) {
        const a = r() * PI * 2, z = -1.9 + r() * 3.8, rad = 0.55 + r() * 0.35;
        const x = Math.cos(a) * rad * 0.9, y = 0.5 + Math.sin(a) * rad * 0.75;
        b.add('cone', '#c62828', [x, Math.max(0.15, y), z], [0.07, 0.32, 0.07], [0, 0, a - PI / 2]);
      }
      for (let i = 0; i < 4; i++) b.add('sphere', '#8e24aa', [(r() - 0.5) * 1.2, 0.95, -1.5 + i], 0.11);
      return b.build();
    },
  },
};

export class Obstacle {
  x = 0;
  hit = false;
  readonly halfW: number;
  readonly height: number;
  constructor(readonly kind: ObstacleKind, readonly mesh: Mesh) {
    this.halfW = KINDS[kind].halfW;
    this.height = KINDS[kind].height;
  }
  get label(): string { return KINDS[this.kind].label; }
}

/** 장애물 3종을 종류별 풀로 관리. 지오메트리는 종류마다 1개를 공유한다 */
export class ObstacleManager {
  private readonly pools: Record<ObstacleKind, ObjectPool<Obstacle>>;
  private readonly geos: Partial<Record<ObstacleKind, BufferGeometry>> = {};
  private readonly mat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });

  constructor(private readonly scene: Scene) {
    const make = (kind: ObstacleKind) => new ObjectPool<Obstacle>(
      () => {
        const geo = (this.geos[kind] ??= KINDS[kind].build());
        const m = new Mesh(geo, this.mat);
        m.castShadow = true; m.receiveShadow = true; m.name = `obstacle_${kind}`;
        return new Obstacle(kind, m);
      },
      o => { o.hit = false; o.mesh.visible = true; this.scene.add(o.mesh); },
      o => { o.mesh.removeFromParent(); },
    );
    this.pools = { rock: make('rock'), log: make('log'), thorns: make('thorns') };
  }

  spawn(kind: ObstacleKind, x: number): Obstacle {
    const o = this.pools[kind].acquire();
    o.x = x;
    o.mesh.position.set(x, 0, 0);
    o.mesh.rotation.y = kind === 'rock' ? Math.random() * 0.6 : 0;
    return o;
  }

  *active(): Generator<Obstacle> {
    for (const k of OBSTACLE_KINDS) yield* this.pools[k].active;
  }

  get count(): number { return OBSTACLE_KINDS.reduce((n, k) => n + this.pools[k].active.length, 0); }
  get created(): number { return OBSTACLE_KINDS.reduce((n, k) => n + this.pools[k].totalCreated, 0); }

  update(scroll: number): void {
    for (const k of OBSTACLE_KINDS) {
      const pool = this.pools[k];
      for (const o of pool.active) { o.x -= scroll; o.mesh.position.x = o.x; }
      pool.releaseWhere(o => o.x < CONFIG.world.despawnBehind);
    }
  }

  /** 플레이어 몸통과 겹친 장애물 (한 장애물은 한 번만 피해) */
  collide(box: Box): Obstacle | null {
    const pad = 0.15;
    for (const o of this.active()) {
      if (o.hit) continue;
      if (box.maxX > o.x - o.halfW + pad && box.minX < o.x + o.halfW - pad && box.minY < o.height - pad) return o;
    }
    return null;
  }

  /** x 앞쪽 dist 안에 있는 가장 가까운 장애물 (동료 자동 점프용) */
  nearestAhead(x: number, dist: number): Obstacle | null {
    let best: Obstacle | null = null;
    for (const o of this.active()) {
      const d = o.x - o.halfW - x;
      if (d > -o.halfW && d < dist && (!best || o.x < best.x)) best = o;
    }
    return best;
  }

  clear(): void { for (const k of OBSTACLE_KINDS) this.pools[k].releaseAll(); }

  dispose(): void {
    for (const k of OBSTACLE_KINDS) this.pools[k].dispose(o => o.mesh.removeFromParent());
    for (const g of Object.values(this.geos)) g?.dispose();
    this.mat.dispose();
  }
}
