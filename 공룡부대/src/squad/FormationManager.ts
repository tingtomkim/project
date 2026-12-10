import { CONFIG } from '../config/GameConfig';

export interface FormationMember { x: number; z: number; slot: number }

/**
 * 동료 대형. 주인공 뒤쪽에 3줄(앞·가운데·뒤 깊이)로 칸을 나눠 자리를 정한다.
 *   칸 i → 열 = floor(i/3), 줄 = i%3
 * 자리만으로는 싸우러 나간 동료끼리 겹칠 수 있어서 separate() 로 서로 밀어낸다.
 */
export class FormationManager {
  static readonly LANES = [1.7, -1.5, 0.15] as const;
  readonly spacing = 1.55;
  readonly startX = -3.3;

  constructor(readonly max = CONFIG.squad.max) {}

  slot(i: number): { x: number; z: number } {
    const col = Math.floor(i / 3), row = i % 3;
    return { x: this.startX - col * this.spacing - (row === 2 ? 0.75 : 0), z: FormationManager.LANES[row] };
  }

  /** 빈 칸 없이 0..n-1 로 다시 번호를 매긴다 (동료가 빠지면 앞으로 당김) */
  assign(members: FormationMember[]): void {
    members.forEach((m, i) => { m.slot = i; });
  }

  /** 겹침 방지: 최소 거리보다 가까우면 서로 반씩 밀어낸다 */
  separate(members: FormationMember[], minDist = 1.15): number {
    let pushes = 0;
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
      const a = members[i], b = members[j];
      let dx = b.x - a.x, dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      if (d >= minDist) continue;
      if (d < 1e-4) { dx = 0; dz = 1; d = 1e-4; }
      const push = (minDist - d) / 2;
      const nx = dx / Math.max(d, 1e-4), nz = dz / Math.max(d, 1e-4);
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
      pushes++;
    }
    return pushes;
  }
}
