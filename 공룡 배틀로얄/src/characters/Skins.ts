import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { TAU } from '../core/util';
import type { Rig } from './DinosaurRig';

/** 성장 6단계. head·body·tail 은 부위 배율, tint 는 몸 색에 곱하는 색 (아기는 머리가 크고 뽀얗다) */
export const SKINS = [
  { name: '아기', lv: 1, glow: 0xff9fc8, power: 0.1, css: '#ffc4dd', head: 1.34, body: 0.92, tail: 0.72, tint: 0xfff0f4 },
  { name: '성장', lv: 10, glow: 0x9ad84a, power: 0.1, css: '#b8ec7a', head: 1.17, body: 0.97, tail: 0.88, tint: 0xf4fff0 },
  { name: '청년', lv: 20, glow: 0x2f8fff, power: 0.16, css: '#6fc0ff', head: 1.06, body: 1, tail: 1, tint: 0xffffff },
  { name: '성체', lv: 30, glow: 0x1fae6a, power: 0.12, css: '#6fe0a0', head: 1, body: 1.05, tail: 1.08, tint: 0xf2e6d4 },
  { name: '왕', lv: 40, glow: 0xa020e0, power: 0.24, css: '#d79bff', head: 1, body: 1.1, tail: 1.14, tint: 0xeadcf6 },
  { name: '신', lv: 50, glow: 0xffb81a, power: 0.45, css: '#ffd23a', head: 1.02, body: 1.12, tail: 1.24, tint: 0xfff6d8 },
];
export const skinTier = (lv: number) => Math.min(SKINS.length - 1, Math.floor(lv / 10));

type Part = 'hat' | 'mouth' | 'neck' | 'back';
const ring = (n: number, f: (x: number, z: number, i: number) => void) => { for (let i = 0; i < n; i++) f(Math.sin(i / n * TAU), Math.cos(i / n * TAU), i); };
/** 머리 너비 1 기준의 장식 */
const BUILD: Partial<Record<Part, (g: Geo) => void>>[] = [
  { // 아기: 모자와 리본, 쪽쪽이, 턱받이
    hat: g => { g.ball(0.56, 0.42, 0.56, 0xffa8cc, 0, 0, -0.08); ring(12, (x, z) => g.ball(0.13, 0.1, 0.13, 0xffffff, x * 0.55, 0.06, z * 0.55 - 0.08)); for (const s of [-1, 1]) g.ball(0.2, 0.13, 0.1, 0xff5f9f, s * 0.2, 0.46, 0.05, 0, 0, s * 0.4); g.ball(0.1, 0.1, 0.1, 0xffd23a, 0, 0.45, 0.08); },
    mouth: g => { g.cyl(0.32, 0.32, 0.1, 0x6fd0ff, 0, 0, 0.06, Math.PI / 2, 0, 0, 16).ball(0.14, 0.14, 0.14, 0xffd23a, 0, 0, 0.14).add(new THREE.TorusGeometry(0.16, 0.05, 6, 14), 0xff7fb5, 0, -0.1, 0.22); },
    neck: g => { g.ball(0.42, 0.4, 0.1, 0xffffff, 0, -0.1, 0.06).ball(0.12, 0.12, 0.1, 0xff7fb5, 0, -0.15, 0.12); },
  },
  { // 성장: 머리 새싹과 초록 스카프
    hat: g => { g.cyl(0.05, 0.07, 0.4, 0x4f9d3a, 0, 0.2, 0); for (const s of [-1, 1]) g.ball(0.28, 0.07, 0.16, s > 0 ? 0x8fdc5a : 0x6cc644, s * 0.25, 0.44, 0, 0, 0, s * 0.45); },
    neck: g => { ring(9, (x, z) => g.ball(0.17, 0.12, 0.14, 0x3fae5a, x * 0.42, 0, z * 0.2)); g.box(0.2, 0.45, 0.08, 0x3fae5a, 0.2, -0.28, 0.24, 0.1, 0, 0.2).box(0.2, 0.08, 0.09, 0xffffff, 0.24, -0.42, 0.25, 0.1, 0, 0.2); },
  },
  { // 청년: 야구 모자, 책가방
    hat: g => { g.ball(0.56, 0.42, 0.56, 0x2f6fe0, 0, 0, -0.05).box(0.8, 0.09, 0.6, 0xff5a3a, 0, 0.1, 0.6, 0.12).ball(0.09, 0.07, 0.09, 0xff5a3a, 0, 0.42, -0.05).ball(0.17, 0.17, 0.08, 0xffffff, 0, 0.23, 0.42); },
    neck: g => { g.box(0.8, 0.2, 0.24, 0xff5a3a, 0, 0, 0.05).box(0.2, 0.5, 0.12, 0xff5a3a, 0.2, -0.3, 0.14, 0, 0, 0.2); },
    back: g => { g.box(0.9, 0.75, 0.6, 0xffc21a, 0, 0.36, -0.2).box(0.6, 0.35, 0.2, 0xff8a1f, 0, 0.3, -0.5).box(0.92, 0.15, 0.62, 0xe09a10, 0, 0.66, -0.2); },
  },
  { // 성체: 신사 모자, 콧수염, 넥타이
    hat: g => { g.cyl(0.68, 0.68, 0.08, 0x22242c, 0, 0.08, 0, 0, 0, 0, 20).cyl(0.46, 0.42, 0.75, 0x2c2f3a, 0, 0.46, 0, 0, 0, 0, 20).cyl(0.45, 0.45, 0.16, 0xd0342c, 0, 0.2, 0, 0, 0, 0, 20); },
    mouth: g => { for (const s of [-1, 1]) g.ball(0.26, 0.1, 0.1, 0x4a2c18, s * 0.2, 0.12, 0.05, 0, 0, s * -0.3).cone(0.08, 0.28, 0x4a2c18, s * 0.46, 0.14, 0.05, 0, 0, s * -0.9); },
    neck: g => { g.box(0.26, 0.2, 0.16, 0xb01f2a, 0, 0.05, 0.12).box(0.3, 0.7, 0.1, 0xd0342c, 0, -0.35, 0.16, 0.1); for (const s of [-1, 1]) g.box(0.3, 0.16, 0.14, 0xffffff, s * 0.26, 0.1, 0.08, 0, 0, s * 0.5); },
  },
  { // 왕: 왕관과 빨간 망토
    hat: g => { g.cyl(0.52, 0.46, 0.34, 0xffc81f, 0, 0.14, 0, 0, 0, 0, 18); ring(7, (x, z, i) => g.cone(0.14, 0.46, 0xffd84a, x * 0.43, 0.5, z * 0.43, 0, 0, 0, 5).ball(0.08, 0.08, 0.08, i % 2 ? 0xff3b4e : 0x35d6ff, x * 0.52, 0.16, z * 0.52).ball(0.07, 0.07, 0.07, 0xffffff, x * 0.43, 0.74, z * 0.43)); },
    neck: g => { ring(8, (x, z) => g.ball(0.16, 0.14, 0.14, 0xfffaf0, x * 0.45, 0, z * 0.2)); g.ball(0.16, 0.16, 0.12, 0xff3b4e, 0, -0.08, 0.26); },
    back: g => { g.box(1.5, 0.1, 1.9, 0xd01f3a, 0, 0.08, -0.6, -0.32).box(1.6, 0.14, 0.26, 0xfffaf0, 0, -0.22, -1.52, -0.32).box(1.4, 0.2, 0.28, 0xfffaf0, 0, 0.36, 0.28); },
  },
  { // 신: 후광과 황금 날개
    hat: g => { g.add(new THREE.TorusGeometry(0.6, 0.09, 8, 28), 0xffe14a, 0, 0.85, 0, Math.PI / 2).cyl(0.48, 0.46, 0.16, 0xffd23a, 0, 0.06, 0, 0, 0, 0, 18).cone(0.14, 0.5, 0xfff2a8, 0, 0.35, 0.42, 0, 0, 0, 4).ball(0.12, 0.12, 0.1, 0x35d6ff, 0, 0.1, 0.48); },
    neck: g => { g.ball(0.3, 0.3, 0.1, 0xffd23a, 0, -0.05, 0.12).ball(0.17, 0.17, 0.12, 0x35d6ff, 0, -0.05, 0.16); },
    back: g => { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = 0.15 + i * 0.28, l = 1.15 - i * 0.13; g.ball(l, 0.13, 0.22, i % 2 ? 0xffe98a : 0xffffff, s * (0.35 + Math.cos(a) * l * 0.85), 0.3 + Math.sin(a) * l * 0.9, -0.1 - i * 0.1, 0, 0, s * a); } },
  },
];
const cache = new Map<string, THREE.BufferGeometry>();
/** 공룡에 장식을 붙인다. head: 머리 관절, body: 몸통 */
export function dressUp(tier: number, rig: Rig, head: THREE.Object3D, body: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  for (const p of ['hat', 'mouth', 'neck', 'back'] as Part[]) {
    const f = BUILD[tier][p]; if (!f) continue; const k = p + tier; let g = cache.get(k);
    if (!g) { const b = new Geo(); f(b); cache.set(k, g = b.build()); }
    const m = new THREE.Mesh(g, sharedMat), at = rig[p]; m.castShadow = true; m.position.set(at[0], at[1], at[2]); m.scale.setScalar(p === 'hat' ? rig.hatW : p === 'mouth' ? rig.hatW * 0.8 : p === 'neck' && rig.height > 3.2 ? 0.55 : 0.9);
    (p === 'back' ? body : head).add(m); out.push(m);
  }
  return out;
}
