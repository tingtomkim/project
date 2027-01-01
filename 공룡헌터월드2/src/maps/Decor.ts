import * as THREE from 'three';
import { Geo, richMat, shade } from '../core/geo';
import { TAU, lrand } from '../core/util';

/**
 * 전투 지형물 (인스턴싱으로 한 번에 그린다)
 *  - solid: 지나갈 수 없다 (충돌 반지름)
 *  - cover: 적의 탄을 막고 시야를 가린다 (바위 뒤에 숨기)
 *  - bush: 안에 들어가면 적이 잘 못 찾는다 (풀숲 매복)
 */
export type DecorKind = 'giantTree' | 'jungleTree' | 'pine' | 'snowPine' | 'palm' | 'deadTree' | 'fern' | 'bush' | 'reeds' | 'log' | 'boulder' | 'cliff' | 'pillar' | 'iceSpike' | 'bones' | 'ruin' | 'stump' | 'mountain';
export interface DecorTheme { leaf: number; leaf2: number; rock: number; wood: number; snow?: boolean }
interface Def { r: number; cover: boolean; bush?: boolean; sway?: number; shadow: boolean; scale: [number, number]; build: (g: Geo, t: DecorTheme, v: number) => void }

const trunk = (g: Geo, t: DecorTheme, h: number, r: number, lean = 0) => {
  g.cyl(r * 0.7, r, h, t.wood, 0, h / 2, 0, lean, 0, 0, 10);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; g.cone(r * 0.45, r * 2.2, shade(t.wood, -0.1), Math.sin(a) * r * 0.9, r * 0.5, Math.cos(a) * r * 0.9, -Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1, 6); } // 뿌리
};
const canopy = (g: Geo, t: DecorTheme, y: number, s: number, n = 7) => {
  g.ball(1.5 * s, 1.0 * s, 1.5 * s, t.leaf, 0, y, 0);
  for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = s * (1.1 + (i % 2) * 0.35); g.ball(0.95 * s, 0.75 * s, 0.95 * s, i % 2 ? t.leaf2 : t.leaf, Math.sin(a) * rr, y + (i % 3) * 0.25 * s - 0.2 * s, Math.cos(a) * rr); }
  g.ball(1.0 * s, 0.8 * s, 1.0 * s, t.leaf2, 0.2 * s, y + 0.85 * s, -0.1 * s);
};
export const DECOR: Record<DecorKind, Def> = {
  // 고대 거목: 굵은 줄기 + 뿌리 + 층층이 잎
  giantTree: { r: 1.6, cover: true, shadow: true, sway: 0.015, scale: [0.9, 1.35], build: (g, t, v) => { trunk(g, t, 6.5, 0.95); g.cyl(0.25, 0.4, 2.6, t.wood, 0.9, 5.2, 0, 0, 0, -0.9).cyl(0.22, 0.35, 2.2, t.wood, -0.8, 5.6, 0.3, 0.3, 0, 0.8); canopy(g, t, 7.2, 1.9 + v * 0.3, 8); canopy(g, t, 8.8, 1.2, 5); } },
  // 정글 나무: 가늘고 높으며 위에 넓은 잎 우산
  jungleTree: { r: 0.9, cover: true, shadow: true, sway: 0.03, scale: [0.85, 1.25], build: (g, t, v) => { trunk(g, t, 7, 0.45, 0.05 * (v ? 1 : -1)); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.ball(1.5, 0.16, 0.5, i % 2 ? t.leaf : t.leaf2, Math.sin(a) * 1.3, 7 - Math.abs(Math.sin(a * 2)) * 0.3, Math.cos(a) * 1.3, 0.35, a); } g.ball(0.9, 0.6, 0.9, t.leaf2, 0, 7.3, 0); } },
  pine: { r: 0.8, cover: true, shadow: true, sway: 0.02, scale: [0.85, 1.4], build: (g, t) => { g.cyl(0.22, 0.34, 2.2, t.wood, 0, 1.1); for (let i = 0; i < 4; i++) g.cone(1.9 - i * 0.38, 1.9, i % 2 ? t.leaf2 : t.leaf, 0, 2.2 + i * 1.15, 0, 0, i, 0, 9); } },
  snowPine: { r: 0.8, cover: true, shadow: true, sway: 0.015, scale: [0.85, 1.4], build: (g, t) => { g.cyl(0.22, 0.34, 2.2, t.wood, 0, 1.1); for (let i = 0; i < 4; i++) { g.cone(1.9 - i * 0.38, 1.9, t.leaf, 0, 2.2 + i * 1.15, 0, 0, i, 0, 9); g.cone(1.5 - i * 0.32, 0.9, 0xf4fbff, 0, 2.75 + i * 1.15, 0, 0, i, 0, 9); } } },
  palm: { r: 0.5, cover: false, shadow: true, sway: 0.04, scale: [0.9, 1.3], build: (g, t, v) => { for (let i = 0; i < 6; i++) g.cyl(0.24 - i * 0.015, 0.27 - i * 0.015, 1.05, i % 2 ? t.wood : shade(t.wood, 0.12), Math.sin(i * 0.25) * 0.5 * (v ? 1 : -1), 0.5 + i * 1.0, 0, 0, 0, -0.08 * (v ? 1 : -1)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.ball(1.7, 0.1, 0.42, i % 2 ? t.leaf : t.leaf2, Math.sin(a) * 1.4 + (v ? 1.5 : -1.5) * 0.5, 6 - 0.4, Math.cos(a) * 1.4, 0.5, a); } } },
  deadTree: { r: 0.6, cover: true, shadow: true, scale: [0.9, 1.4], build: (g, t) => { trunk(g, t, 4.2, 0.4); g.cyl(0.08, 0.18, 2, t.wood, 0.7, 3.6, 0, 0, 0, -0.9).cyl(0.07, 0.15, 1.7, t.wood, -0.6, 3.2, 0.2, 0.2, 0, 1).cyl(0.06, 0.12, 1.2, t.wood, 0.2, 4.4, -0.4, -0.7, 0, 0.2); } },
  // 고사리: 사방으로 휘어진 잎 (지나갈 수 있다)
  fern: { r: 0, cover: false, shadow: false, sway: 0.12, scale: [0.8, 1.6], build: (g, t) => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + (i % 2) * 0.2; for (let k = 0; k < 3; k++) g.ball(0.18, 0.05, 0.42, k % 2 ? t.leaf2 : t.leaf, Math.sin(a) * (0.3 + k * 0.55), 0.35 + k * 0.18 - k * k * 0.09, Math.cos(a) * (0.3 + k * 0.55), 0.5 + k * 0.35, a); } } },
  // 덤불: 안에 숨으면 적이 잘 못 찾는다
  bush: { r: 0, cover: false, bush: true, shadow: true, sway: 0.05, scale: [1.1, 1.7], build: (g, t) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.ball(0.75, 0.6, 0.75, i % 2 ? t.leaf : t.leaf2, Math.sin(a) * 0.8, 0.5, Math.cos(a) * 0.8); } g.ball(0.9, 0.75, 0.9, t.leaf2, 0, 0.85, 0); } },
  reeds: { r: 0, cover: false, shadow: false, sway: 0.2, scale: [0.8, 1.3], build: (g, t) => { for (let i = 0; i < 12; i++) { const a = i * 2.4, rr = 0.1 + (i % 4) * 0.12; g.cyl(0.025, 0.04, 1.4 + (i % 3) * 0.35, t.leaf, Math.sin(a) * rr, 0.75, Math.cos(a) * rr, Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, 4); if (i % 3 === 0) g.cyl(0.06, 0.06, 0.3, 0x7a5233, Math.sin(a) * rr, 1.6, Math.cos(a) * rr, 0, 0, 0, 5); } } },
  // 쓰러진 고목: 길쭉하게 누운 통나무 (엄폐물)
  log: { r: 1.1, cover: true, shadow: true, scale: [0.9, 1.3], build: (g, t) => { g.cyl(0.55, 0.62, 4.6, t.wood, 0, 0.5, 0, 0, 0, Math.PI / 2, 10).cyl(0.5, 0.5, 0.05, shade(t.wood, 0.35), 2.32, 0.5, 0, 0, 0, Math.PI / 2, 10).cyl(0.14, 0.2, 1.1, t.wood, -0.8, 1.1, 0.2, 0.4, 0, 0.3); for (let i = 0; i < 4; i++) g.ball(0.35, 0.12, 0.3, t.leaf2, -1.6 + i * 1.1, 1.02, (i % 2 - 0.5) * 0.4); } },
  boulder: { r: 1.5, cover: true, shadow: true, scale: [0.9, 1.5], build: (g, t, v) => { g.rock(1.5, t.rock, 0, 1.0, 0, 0.85).rock(0.95, shade(t.rock, 0.1), 1.2, 0.6, 0.5 * (v ? 1 : -1)).rock(0.7, shade(t.rock, -0.12), -1.1, 0.45, 0.6).rock(0.45, shade(t.rock, 0.05), 0.4, 0.25, 1.3); if (t.snow) g.ball(1.1, 0.35, 1.0, 0xf4fbff, 0, 2.0, 0); else g.ball(0.8, 0.15, 0.7, t.leaf2, -0.3, 1.9, 0.2); } },
  // 절벽 조각: 이어 붙여 협곡 · 길목을 만든다
  cliff: { r: 2.2, cover: true, shadow: true, scale: [0.95, 1.3], build: (g, t, v) => { g.add(new THREE.DodecahedronGeometry(1, 0), t.rock, 0, 2.6, 0, 0.3, v, 0, 2.5, 3.4, 2.2).add(new THREE.DodecahedronGeometry(1, 0), shade(t.rock, -0.1), 1.2, 1.5, 0.8, 0.7, 0.2, 0.1, 1.8, 2.2, 1.6).add(new THREE.DodecahedronGeometry(1, 0), shade(t.rock, 0.12), -1.3, 1.3, -0.4, 0.2, 1, 0.3, 1.5, 1.8, 1.7); g.ball(1.9, 0.35, 1.6, t.snow ? 0xf4fbff : t.leaf2, 0, 5.4, 0); } },
  pillar: { r: 1.0, cover: true, shadow: true, scale: [0.9, 1.4], build: (g, t) => { g.add(new THREE.CylinderGeometry(0.8, 1.15, 6.5, 7), t.rock, 0, 3.25, 0).add(new THREE.CylinderGeometry(1.05, 0.9, 0.7, 7), shade(t.rock, 0.12), 0, 6.6, 0).rock(0.7, shade(t.rock, -0.1), 0.9, 0.35, 0.3); } },
  iceSpike: { r: 0.9, cover: true, shadow: true, scale: [0.8, 1.5], build: g => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.cone(0.45, 2.4 + (i % 3) * 0.9, i % 2 ? 0xbfe8ff : 0x9fd6f5, Math.sin(a) * 0.5, 1.2 + (i % 3) * 0.45, Math.cos(a) * 0.5, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25, 5); } g.cone(0.6, 4, 0xe4f6ff, 0, 2, 0, 0, 0, 0, 5); } },
  // 거대한 공룡 화석: 갈비뼈 아치 (뒤에 숨을 수 있다)
  bones: { r: 1.6, cover: true, shadow: true, scale: [1, 1.4], build: g => { const B = 0xf2e6c8; g.cyl(0.22, 0.26, 5, B, 0, 2.4, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) g.cyl(0.11, 0.14, 2.6 - Math.abs(i - 2.5) * 0.3, B, -1.9 + i * 0.75, 1.3, s * 0.7, s * 0.55, 0, 0); g.ball(0.9, 0.55, 0.6, B, 2.9, 2.2, 0).cone(0.18, 0.5, 0xffffff, 3.5, 1.9, 0.25, Math.PI, 0, 0, 5).cone(0.18, 0.5, 0xffffff, 3.5, 1.9, -0.25, Math.PI, 0, 0, 5).ball(1.6, 0.25, 1.2, 0xd8c08a, 0, 0.05, 0); } },
  // 고대 유적: 무너진 벽과 기둥
  ruin: { r: 1.6, cover: true, shadow: true, scale: [0.9, 1.2], build: (g, t, v) => { const S = 0xbfb49a; g.box(3.4, 2.2 + v * 0.8, 0.8, S, 0, 1.1 + v * 0.4, 0, 0, 0, 0, 0.06).box(1.1, 0.9, 0.85, shade(S, -0.1), -1.1, 2.7 + v * 0.8, 0, 0, 0, 0.1, 0.06).box(0.9, 0.5, 0.9, shade(S, 0.1), 1.4, 0.25, 0.9, 0, 0.5, 0, 0.1).cyl(0.42, 0.5, 3.6, S, 1.9, 1.8, -0.7, 0, 0, 0, 8); for (let i = 0; i < 5; i++) g.ball(0.35, 0.5, 0.12, t.leaf, -1.5 + i * 0.75, 1.6 + (i % 2) * 0.5, 0.42); } },
  stump: { r: 0.6, cover: true, shadow: true, scale: [0.9, 1.3], build: (g, t) => { trunk(g, t, 1.1, 0.6); g.cyl(0.52, 0.52, 0.04, shade(t.wood, 0.4), 0, 1.12, 0, 0, 0, 0, 10).ball(0.25, 0.2, 0.25, 0xd9534a, 0.6, 0.2, 0.3); } },
  // 먼 산맥 (사냥터 밖 풍경)
  mountain: { r: 0, cover: false, shadow: false, scale: [1, 1.8], build: (g, t) => { g.add(new THREE.ConeGeometry(9, 14, 7, 3), t.rock, 0, 7, 0).add(new THREE.ConeGeometry(6, 9, 6, 2), shade(t.rock, -0.08), 6, 4.5, 2).add(new THREE.ConeGeometry(3.6, 4.2, 7, 1), t.snow ? 0xf4fbff : shade(t.rock, 0.2), 0, 12, 0); if (!t.snow) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.cone(1.6, 3, t.leaf, Math.sin(a) * 8, 1.4, Math.cos(a) * 8, 0, 0, 0, 6); } } },
};
export { WIND } from '../core/geo';
export interface Placed { kind: DecorKind; x: number; z: number; r: number; s: number; rot: number }
/** 같은 종류끼리 인스턴싱으로 묶어서 장면에 넣는다 */
export function buildDecor(scene: THREE.Scene, list: Placed[], t: DecorTheme, hAt: (x: number, z: number) => number) {
  const by = new Map<string, Placed[]>();
  list.forEach((p, i) => { const k = `${p.kind}:${i % 2}`; (by.get(k) ?? by.set(k, []).get(k)!).push(p); });
  const o = new THREE.Object3D();
  for (const [k, ps] of by) {
    const [kind, v] = k.split(':') as [DecorKind, string], d = DECOR[kind], g = new Geo(); d.build(g, t, +v);
    const mat = richMat('prop', {}, d.sway ? { sway: d.sway } : undefined), m = new THREE.InstancedMesh(g.build(), mat, ps.length);
    ps.forEach((p, i) => { o.position.set(p.x, hAt(p.x, p.z) - 0.05, p.z); o.rotation.set(0, p.rot, 0); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = d.shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
}
export const rs = (d: Def) => lrand(d.scale[0], d.scale[1]);
/** 부술 수 있는 나무 종류 (인스턴싱 대신 하나씩 그려서 부서지고 투명해질 수 있다) */
export const TREE_KINDS: DecorKind[] = ['jungleTree', 'pine', 'snowPine', 'palm', 'deadTree'];
const treeGeo = new Map<string, THREE.BufferGeometry>();
/** 나무 한 그루: 모양은 같은 종류끼리 공유, 재질은 그루마다 (가까이 가리면 투명하게) */
export function treeMesh(kind: DecorKind, t: DecorTheme, v: number) {
  const key = `${kind}${v}${t.leaf}${t.wood}`; let g = treeGeo.get(key);
  if (!g) { const b = new Geo(); DECOR[kind].build(b, t, v); treeGeo.set(key, g = b.build()); }
  const d = DECOR[kind], m = new THREE.Mesh(g, richMat('prop', {}, d.sway ? { sway: d.sway } : undefined)); m.castShadow = true; m.receiveShadow = true; return m;
}
