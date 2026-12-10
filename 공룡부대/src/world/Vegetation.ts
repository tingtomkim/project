import type { BufferGeometry } from 'three';
import { GeoBuilder } from '../assets/GeoBuilder';

/** 정글 소품 지오메트리 (모두 정점 색 + 한 덩어리로 합쳐 드로우콜을 줄인다) */
type Rand = () => number;
const pick = <T>(r: Rand, a: readonly T[]): T => a[Math.floor(r() * a.length)];
const LEAF = ['#2e7d32', '#388e3c', '#1b5e20', '#43a047', '#2f8f3a'] as const;
const LEAF_LIGHT = ['#66bb6a', '#7cc35a', '#8bc34a', '#5aa83c'] as const;
const BARK = ['#6b4a2b', '#5d4037', '#7a5634'] as const;
const PI = Math.PI;

export function jungleTree(r: Rand, dark = false): BufferGeometry {
  const b = new GeoBuilder();
  const h = 6 + r() * 5, lean = (r() - 0.5) * 0.12;
  const bark = pick(r, BARK);
  b.add('taper', bark, [0, 0, 0], [0.45 + r() * 0.15, h, 0.45], [0, 0, lean], 0.15);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * PI * 2 + r();
    b.add('cone', bark, [Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35], [0.22, 1.1, 0.22], [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]);
  }
  const top = h * 0.97, tx = -Math.sin(lean) * h;
  for (const s of [1, -1]) b.add('cyl', bark, [tx, top - 1.5, 0], [0.13, 2.2, 0.13], [0, r() * PI, s * 0.9]);
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2;
    const rad = i === 0 ? 0 : 1.6 + r() * 0.8;
    b.add('ico', dark ? '#1d4d26' : pick(r, LEAF), [tx + Math.cos(a) * rad, top + (r() - 0.3) * 1.4, Math.sin(a) * rad * 0.8], 1.5 + r() * 1.2, [r(), r(), r()], 0.28);
  }
  // 늘어진 덩굴
  const vines = 2 + Math.floor(r() * 3);
  for (let i = 0; i < vines; i++) {
    const vx = tx + (r() - 0.5) * 3.5, vz = (r() - 0.5) * 2, len = 2.5 + r() * 3.5;
    b.add('cyl', '#4e8a2e', [vx, top - 0.8 - len, vz], [0.05, len, 0.05]);
    for (let j = 0; j < 4; j++) b.add('ico0', pick(r, LEAF_LIGHT), [vx + (r() - 0.5) * 0.3, top - 1 - (j / 4) * len, vz], [0.22, 0.14, 0.12], [r(), r(), r()]);
  }
  return b.build();
}

export function palmTree(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const segs = 7, segH = 1.05 + r() * 0.25, bend = 0.06 + r() * 0.06;
  let x = 0, y = 0, ang = 0;
  for (let i = 0; i < segs; i++) {
    b.add('taper', i % 2 ? '#8d6e4a' : '#7a5c3c', [x, y, 0], [0.32 - i * 0.02, segH * 1.05, 0.32 - i * 0.02], [0, 0, -ang]);
    x += Math.sin(ang) * segH; y += Math.cos(ang) * segH; ang += bend;
  }
  const leaves = 8;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * PI * 2 + r() * 0.3, droop = 0.35 + r() * 0.35;
    b.add('sphere', pick(r, LEAF_LIGHT), [x + Math.cos(a) * 1.3, y - 0.35, -Math.sin(a) * 1.3], [1.6, 0.06, 0.38], [0, a, -droop], 0.2);
  }
  for (let i = 0; i < 3; i++) b.add('sphere', '#6d4c2b', [x + (r() - 0.5) * 0.4, y - 0.35, (r() - 0.5) * 0.4], 0.2);
  return b.build();
}

export function fern(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const n = 7 + Math.floor(r() * 4), size = 0.9 + r() * 0.8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + r() * 0.4, tilt = 0.5 + r() * 0.5;
    b.add('sphere', pick(r, LEAF_LIGHT), [Math.cos(a) * 0.7 * size, 0.55 * size, -Math.sin(a) * 0.7 * size], [1.0 * size, 0.06, 0.24 * size], [0, a, tilt], 0.25);
  }
  return b.build();
}

export function bush(r: Rand, flowers = true): BufferGeometry {
  const b = new GeoBuilder();
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) b.add('ico', pick(r, LEAF), [(r() - 0.5) * 2, 0.5 + r() * 0.5, (r() - 0.5) * 1.2], 0.6 + r() * 0.5, [r(), r(), r()], 0.3);
  if (flowers) {
    const col = pick(r, ['#ff5c8a', '#ffd23f', '#ff8a3d', '#c77dff'] as const);
    for (let i = 0; i < 6; i++) b.add('sphere', col, [(r() - 0.5) * 2, 0.6 + r() * 0.7, 0.4 + r() * 0.5], 0.1);
  }
  return b.build();
}

export function rockCluster(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const n = 2 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const s = 0.5 + r() * 0.9, x = (r() - 0.5) * 2.2;
    b.add('dodec', pick(r, ['#8a8f87', '#7b8078', '#969b8f'] as const), [x, s * 0.5, (r() - 0.5) * 1.2], [s * 1.2, s * 0.85, s], [r(), r(), r()], 0.2);
    b.add('ico', '#5a8f3c', [x, s * 0.95, 0], [s * 0.9, s * 0.25, s * 0.8], [0, r(), 0], 0.3);
  }
  return b.build();
}

export function mushroomPatch(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  for (let i = 0; i < 3 + Math.floor(r() * 3); i++) {
    const x = (r() - 0.5) * 1.2, z = (r() - 0.5) * 0.8, h = 0.2 + r() * 0.35;
    b.add('cyl', '#f3e9d2', [x, 0, z], [0.06, h, 0.06]);
    b.add('sphere', r() > 0.5 ? '#e53935' : '#ff9800', [x, h, z], [0.2, 0.12, 0.2]);
  }
  return b.build();
}

/** 바닥에 깔리는 풀 묶음. width 만큼의 덩어리라 이어 붙이면 끊김이 없다 */
export function grassChunk(r: Rand, width: number, zMin: number, zMax: number, count: number): BufferGeometry {
  const b = new GeoBuilder();
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * width, z = zMin + r() * (zMax - zMin);
    const blades = 3 + Math.floor(r() * 3), col = pick(r, LEAF_LIGHT);
    for (let j = 0; j < blades; j++) {
      const h = 0.35 + r() * 0.5;
      b.add('cone', col, [x + (r() - 0.5) * 0.25, 0, z + (r() - 0.5) * 0.25], [0.05, h, 0.03], [(r() - 0.5) * 0.6, r() * PI, (r() - 0.5) * 0.6], 0.3);
    }
    if (r() < 0.08) b.add('sphere', pick(r, ['#fff176', '#ff80ab', '#ffffff'] as const), [x, 0.45, z], 0.07);
  }
  return b.build();
}

export function mountain(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const h = 28 + r() * 22, w = 26 + r() * 16;
  b.add('cone', '#3f7a55', [0, -2, 0], [w, h, w * 0.6], [0, r() * PI, 0], 0.18);
  for (let i = 0; i < 5; i++) b.add('ico', '#4f8f62', [(r() - 0.5) * w * 0.9, h * (0.15 + r() * 0.35), (r() - 0.2) * 6], [w * 0.35, h * 0.3, 6], [r(), r(), r()], 0.2);
  b.add('cone', '#7aa889', [0, h * 0.72 - 2, 0], [w * 0.28, h * 0.3, w * 0.18], [0, r(), 0], 0.15);
  return b.build();
}

export function cloud(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) b.add('ico', i % 3 ? '#ffffff' : '#eef6f8', [(i - n / 2) * 2.4 + r(), r() * 1.5 + (i % 2) * 0.8, r()], 2.2 + r() * 1.6, [r(), r(), r()], 0.05);
  return b.build();
}

export function cliffWithWaterfallRocks(r: Rand): BufferGeometry {
  const b = new GeoBuilder();
  const rock = ['#6d7468', '#7d8577', '#5f665a'] as const;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < 7; i++) {
    const s = 2.4 + r() * 1.4;
    b.add('dodec', pick(r, rock), [side * (3.2 + r() * 1.8), 1 + i * 2.1, (r() - 0.5) * 1.5], [s, s * 1.1, s], [r(), r(), r()], 0.2);
    if (r() < 0.6) b.add('ico', pick(r, LEAF), [side * (3 + r() * 2), 1.8 + i * 2.1, 1.6], [1.3, 0.5, 0.8], [r(), r(), r()], 0.3);
  }
  for (let i = 0; i < 4; i++) b.add('dodec', pick(r, rock), [(r() - 0.5) * 4, 14.5 + r(), -0.6], [2.8, 1.4, 2.2], [r(), r(), r()], 0.2);
  for (let i = 0; i < 6; i++) b.add('ico', pick(r, LEAF), [(r() - 0.5) * 9, 16 + r() * 1.2, (r() - 0.5) * 2], 1.4 + r(), [r(), r(), r()], 0.3);
  // 물웅덩이 둘레 돌
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    b.add('dodec', pick(r, rock), [Math.cos(a) * 3.6, 0.2, 2.2 + Math.sin(a) * 1.4], 0.6 + r() * 0.4, [r(), r(), r()], 0.2);
  }
  return b.build();
}
