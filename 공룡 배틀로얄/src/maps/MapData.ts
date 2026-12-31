import { CFG, type MapId } from '../game/GameConfig';
import { TAU, rand } from '../core/util';
import { placeAt, type Place } from './Themes';

export type PropKind = 'tree' | 'pine' | 'bigTree' | 'rock' | 'fossil' | 'flower' | 'grass' | 'mushroom' | 'block' | 'lolly' | 'rainbow' | 'palm' | 'cactus' | 'building' | 'lamp' | 'iceSpike' | 'snowPine' | 'lavaRock' | 'deadTree' | 'reed' | 'pillar' | 'statue' | 'crystal' | 'banner' | 'bones' | 'barrel';
export interface Prop { kind: PropKind; x: number; z: number; s: number; ry: number }
interface Circle { x: number; z: number; r: number }
export interface Hill extends Circle { h: number }
export const MAPS: { id: MapId; name: string; desc: string; tip: string }[] = [
  { id: 'kids', name: '유아용', desc: '공룡 7마리와 하트 3개! 먹이도 저절로 냠냠', tip: '느리고 착한 친구들과 쑥쑥 자라요' },
  { id: 'basic', name: '보통', desc: '공룡 20마리가 겨루는 기본 배틀로얄', tip: '먹고, 자라고, 끝까지 살아남기' },
  { id: 'special', name: '아이템전', desc: '아이템 7종과 점프 발판, 깜짝 이벤트!', tip: '아이템은 한 번에 하나만 들 수 있어요' },
];
/** 부딪히는 물체의 반지름 */
const SOLID: Partial<Record<PropKind, number>> = { tree: 0.55, pine: 0.5, bigTree: 2.6, rock: 0.95, fossil: 1.1, block: 1, lolly: 0.45, palm: 0.5, cactus: 0.6, building: 2.3, lamp: 0.35, iceSpike: 0.9, snowPine: 0.55, lavaRock: 1, deadTree: 0.45, pillar: 0.75, statue: 1.2, crystal: 0.8, banner: 0.35, barrel: 0.6 };

/** 맵 배치 데이터 (화면과 무관한 규칙용) */
export class MapLayout {
  solids: Circle[] = []; props: Prop[] = []; waters: Circle[] = []; hills: Hill[] = [];
  place: Place;
  constructor(public id: MapId, level = 1) {
    const p = this.place = placeAt(level, id === 'kids'), plain = p.theme === 0 && p.cycle === 0;
    if (id === 'boss') this.arena(p);
    else if (!plain && id !== 'kids') this.themed(p, id === 'special' ? 0.6 : 1);
    else if (id === 'kids') { // 장애물이 거의 없는 작고 알록달록한 동산
      this.hills = [{ x: 18, z: -16, r: 9, h: 1.2 }, { x: -20, z: 14, r: 8, h: 1 }];
      this.waters.push({ x: -17, z: -14, r: 4 });
      this.props.push({ kind: 'rainbow', x: 6, z: -41, s: 1.4, ry: 0 }, { kind: 'rainbow', x: -36, z: -22, s: 1, ry: 0.6 });
      this.put('lolly', 7); this.put('tree', 6); this.put('block', 4); this.put('flower', 80); this.put('grass', 50); this.put('mushroom', 24);
      if (!plain) for (const [k, n] of [...p.def.props, ...p.mood.add]) if (k !== 'building' && k !== 'bigTree') this.put(k, Math.ceil(n * 0.22)); // 테마 장식은 조금만
    } else if (id === 'basic') {
      this.hills = [{ x: -34, z: 30, r: 11, h: 2 }, { x: 40, z: -24, r: 12, h: 2.2 }, { x: 12, z: 46, r: 9, h: 1.6 }, { x: -44, z: -24, r: 9, h: 1.5 }];
      this.waters.push({ x: 25, z: 17, r: 7 }, { x: 31, z: 20, r: 5 }, { x: -16, z: -11, r: 4.5 });
      for (let i = 0; i < 34; i++) { const u = i / 33; this.waters.push({ x: -16 + Math.sin(u * 5) * 6 - u * 14, z: -12 - u * 56, r: 2.4 + Math.sin(u * 9) * 0.4 }); } // 강
      this.put('bigTree', 1, () => [0, -26]); this.put('bigTree', 1, () => [-27, 6]);
      this.put('tree', 12, () => [-46 + rand(-8, 8), 6 + rand(-10, 10)]); // 작은 숲
      this.put('pine', 10, () => [16 + rand(-9, 9), -46 + rand(-8, 8)]);
      this.put('tree', 14); this.put('rock', 12); this.put('fossil', 5);
      this.put('flower', 26, () => [8 + rand(-9, 9), 30 + rand(-7, 7)]); // 꽃밭
      this.put('flower', 40); this.put('grass', 170); this.put('mushroom', 14);
    } else {
      this.hills = [{ x: 36, z: 34, r: 10, h: 1.8 }, { x: -38, z: -32, r: 10, h: 1.8 }];
      this.waters.push({ x: -30, z: 26, r: 5 });
      this.put('lolly', 22); this.put('block', 12); this.put('rock', 6); this.put('tree', 8);
      this.put('flower', 50); this.put('grass', 120); this.put('mushroom', 26);
    }
  }
  /** 테마 배치: 물 모양을 먼저 놓고 지형물을 흩뿌린다. 회차 분위기에 따라 종류가 바뀐다 */
  private themed(p: Place, k: number) {
    const R = CFG.mapR, a = p.cycle * 1.3 + p.theme, at = (q: number, l: number) => ({ x: Math.sin(a + q) * R * l, z: Math.cos(a + q) * R * l });
    this.hills = [0.4, 2.1, 3.9, 5.3].map((q, i) => ({ ...at(q, 0.72), r: 9 + (i + p.cycle) % 3 * 1.5, h: 1.4 + (i + p.theme) % 3 * 0.4 }));
    const pool = p.def.pools;
    if (pool === 'lake') { const c = at(1.2, 0.5); this.waters.push({ ...c, r: 8 }, { x: c.x + 6, z: c.z + 3, r: 5.5 }, { ...at(4.3, 0.55), r: 4.5 }); }
    if (pool === 'ponds') for (let i = 0; i < 5; i++) this.waters.push({ ...at(i * 1.26, 0.38 + (i % 3) * 0.14), r: 3 + (i % 2) * 1.4 });
    if (pool === 'swamp') for (let i = 0; i < 11; i++) this.waters.push({ ...at(i * 2.4, 0.25 + (i % 5) * 0.14), r: 2.6 + (i % 3) * 0.9 });
    if (pool === 'river') for (let i = 0; i < 40; i++) { const u = i / 39 * 2 - 1, s = Math.sin(u * 4 + a) * 8 + 16, x = u * R, c = Math.cos(a), n = Math.sin(a); this.waters.push({ x: x * c - s * n, z: x * n + s * c, r: 2.3 + Math.sin(u * 9) * 0.4 }); }
    this.waters = this.waters.filter(w => Math.hypot(w.x, w.z) > w.r + 5);
    const solids = p.def.props.map(([q, n]) => [p.mood.swap[q] ?? q, n] as [PropKind, number]);
    for (const [q, n] of [...solids, ...p.mood.add]) this.put(q, Math.ceil(n * (SOLID[q] ? k : 1)));
    if (k < 1) { this.put('lolly', 8); this.put('block', 6); }
  }
  /** 보스 경기장: 둘레의 기둥과 가운데 빈터 */
  private arena(p: Place) {
    const e = p.def.edge[0], ring = SOLID[e] && e !== 'building' ? e : 'pillar';
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.sin(a) * 21, z = Math.cos(a) * 21; if (i % 5 === 0) continue; this.props.push({ kind: ring, x, z, s: 1.2, ry: a }); this.solids.push({ x, z, r: (SOLID[ring] ?? 0.8) * 1.2 }); }
    this.put('rock', 4); this.put('bones', 5); this.put('grass', 40);
  }
  private put(kind: PropKind, n: number, at?: () => [number, number]) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 20; k++) {
      const a = rand(0, TAU), l = Math.sqrt(rand(0.02, 1)) * (CFG.mapR - 2), [x, z] = at ? at() : [Math.sin(a) * l, Math.cos(a) * l], s = kind === 'bigTree' || kind === 'building' ? 1 : rand(0.9, 1.4), sr = SOLID[kind];
      if (Math.hypot(x, z) > CFG.mapR - 1 || this.inWater(x, z, 1.2) || this.solids.some(q => Math.hypot(q.x - x, q.z - z) < q.r + (sr ?? 0.3) + (sr ? 2.6 : 0.6))) continue;
      if (sr && kind !== 'bigTree' && Math.hypot(x, z) < 7) continue; // 마지막 결전장은 비워 둔다
      this.props.push({ kind, x, z, s, ry: rand(0, TAU) }); if (sr) this.solids.push({ x, z, r: sr * s }); break;
    }
  }
  inWater(x: number, z: number, pad = 0) { return this.waters.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + pad) ** 2); }
  blocked(x: number, z: number, r: number) { return this.solids.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + r) ** 2); }
  /** 장애물과 맵 밖에서 밀어낸 좌표 */
  push(x: number, z: number, r: number) {
    if (r > 0) for (const q of this.solids) { const dx = x - q.x, dz = z - q.z, m = q.r + r, d2 = dx * dx + dz * dz; if (d2 < m * m) { const d = Math.sqrt(d2) || 0.01; x = q.x + dx / d * m; z = q.z + dz / d * m; } }
    const l = Math.hypot(x, z), R = CFG.mapR + 2; /* 벽은 빨간 선 바깥에: 선을 넘을 수 있어야 한다 */ if (l > R) { x *= R / l; z *= R / l; }
    return { x, z };
  }
  height(x: number, z: number) { let y = 0; for (const h of this.hills) { const d2 = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r); if (d2 < 1) y += h.h * (1 - d2) ** 2; } return y; }
}
