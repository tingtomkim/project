import { CFG, bodyR } from '../game/GameConfig';
import { TAU, rand } from '../core/util';
import type { World } from '../game/World';

/** 공룡끼리 충돌: 오직 레벨만 비교한다. 플레이어와 AI 모두 같은 규칙 */
export class CollisionSystem {
  private lock = new Map<number, number>();
  constructor(private w: World) { }
  update() {
    const ds = this.w.dinos, n = ds.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = ds[i], b = ds[j]; if (!a.alive || !b.alive) continue;
      const dx = b.x - a.x, dz = b.z - a.z, R = bodyR(a.level) + bodyR(b.level); if (dx * dx + dz * dz > R * R || Math.abs(a.y - b.y) > 1.6) continue;
      const key = i * 100 + j, locked = (this.lock.get(key) ?? 0) > this.w.time; // 방금 부딪힌 사이는 잠시 보호
      if (a.level !== b.level) {
        if (locked || a.safeT > 0 || b.safeT > 0) continue;
        if (a.level > b.level) this.w.eliminate(b, a, 'fight'); else this.w.eliminate(a, b, 'fight');
        if (this.w.over) return; continue;
      }
      const d = Math.hypot(dx, dz), q = rand(0, TAU), nx = d > 0.01 ? dx / d : Math.sin(q), nz = d > 0.01 ? dz / d : Math.cos(q), push = (R - d) / 2;
      a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
      if (locked) continue;
      this.lock.set(key, this.w.time + CFG.bumpLock);
      a.kx = -nx * 12; a.kz = -nz * 12; b.kx = nx * 12; b.kz = nz * 12; a.dashT = b.dashT = 0;
      this.w.emit({ t: 'bump', a, b });
    }
  }
}
