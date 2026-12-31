import type * as THREE from 'three';
import { Geo } from '../core/geo';
import { getStarGeo } from '../characters/DinosaurRig';
import { TAU } from '../core/util';

const GR = 0x55a33c, WD = 0x7d5230, BONE = 0xfff3d6, P = Math.PI;
const ring = (n: number, f: (a: number, i: number) => void) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };

/** 먹이 21종의 3D 모양 (지름 약 1, 바닥이 y=0) */
const B: Record<string, (g: Geo) => void> = {
  grass: g => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.08 + (i % 3) * 0.1; g.cone(0.11, 0.7 + (i % 3) * 0.2, i % 2 ? 0x6fcf4a : 0x4fae34, Math.sin(a) * r, 0.4, Math.cos(a) * r, Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4, 4); } },
  apple: g => { g.ball(0.42, 0.4, 0.42, 0xf03a2f, 0, 0.4, 0).ball(0.1, 0.12, 0.06, 0xff9a90, -0.18, 0.55, 0.32).cyl(0.03, 0.04, 0.25, WD, 0, 0.86, 0, 0, 0, 0.2).ball(0.2, 0.04, 0.1, GR, 0.2, 0.88, 0, 0, 0, 0.4); },
  mushroom: g => { g.cyl(0.17, 0.22, 0.5, 0xfff1dc, 0, 0.25).ball(0.48, 0.34, 0.48, 0xe8453c, 0, 0.52, 0); ring(6, (a, i) => g.ball(0.09, 0.06, 0.09, 0xffffff, Math.sin(a) * 0.32, 0.72 - (i % 2) * 0.08, Math.cos(a) * 0.32)); g.ball(0.1, 0.06, 0.1, 0xffffff, 0, 0.86, 0).ball(0.04, 0.05, 0.03, 0x2b1d14, -0.07, 0.3, 0.2).ball(0.04, 0.05, 0.03, 0x2b1d14, 0.07, 0.3, 0.2); },
  carrot: g => { g.cone(0.24, 0.9, 0xff8427, 0, 0.42, 0, P).cyl(0.2, 0.24, 0.1, 0xff9a45, 0, 0.88); ring(5, a => g.cone(0.08, 0.5, 0x57b53f, Math.sin(a) * 0.1, 1.1, Math.cos(a) * 0.1, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35, 4)); },
  banana: g => { for (const [k, c] of [[-0.16, 0xffdf33], [0.16, 0xffd11f]]) for (let i = 0; i < 6; i++) { const a = -1 + i * 0.4; g.cyl(i > 4 ? 0.06 : 0.13, i < 1 ? 0.06 : 0.14, 0.26, i === 5 ? 0x7a5a1a : c, Math.sin(a) * 0.55, 0.95 - Math.cos(a) * 0.6, k, 0, 0, a - P / 2, 7); } },
  watermelon: g => { g.ball(0.6, 0.5, 0.5, 0x3fae50, 0, 0.5, 0); ring(6, a => g.ball(0.61, 0.1, 0.1, 0x1f6a30, 0, 0.5 + Math.cos(a) * 0.4, Math.sin(a) * 0.4)); g.cyl(0.03, 0.04, 0.2, 0x4f7f2f, 0.6, 0.6, 0, 0, 0, -1); },
  pumpkin: g => { ring(8, (a, i) => g.ball(0.27, 0.42, 0.27, i % 2 ? 0xff8a1f : 0xf07a12, Math.sin(a) * 0.3, 0.42, Math.cos(a) * 0.3)); g.cyl(0.06, 0.1, 0.26, 0x4f7f2f, 0, 0.9).ball(0.22, 0.04, 0.14, GR, 0.2, 0.86, 0.1); },
  grape: g => { for (const [y, r, n] of [[0.8, 0.26, 6], [0.58, 0.24, 5], [0.36, 0.14, 3], [0.16, 0, 1]]) ring(n, (a, i) => g.ball(0.16, 0.16, 0.16, i % 2 ? 0x8a4fc9 : 0x7038b0, Math.sin(a + y) * r, y, Math.cos(a + y) * r)); g.cyl(0.03, 0.03, 0.25, WD, 0, 1.02).ball(0.22, 0.04, 0.18, GR, 0.15, 1, 0, 0, 0, 0.3); },
  flower: g => { g.cyl(0.05, 0.05, 0.6, GR, 0, 0.3).ball(0.22, 0.04, 0.1, GR, 0.2, 0.25, 0, 0, 0, 0.5); ring(6, (a, i) => g.ball(0.2, 0.09, 0.2, i % 2 ? 0xff7fb5 : 0xff5f9f, Math.sin(a) * 0.27, 0.68 + Math.cos(a) * 0.08, Math.cos(a) * 0.27)); g.ball(0.16, 0.14, 0.16, 0xffd93a, 0, 0.74, 0); },
  cabbage: g => { g.ball(0.42, 0.4, 0.42, 0xc4ee94, 0, 0.44, 0); ring(6, (a, i) => g.ball(0.34, 0.36, 0.1, i % 2 ? 0x8fd05f : 0x6fb545, Math.sin(a) * 0.36, 0.4, Math.cos(a) * 0.36, -0.35, a, 0)); },
  raw: g => { g.box(0.95, 0.32, 0.7, 0xe2342f, 0, 0.36, 0, 0.5, 0.3, 0, 0.45).box(0.5, 0.36, 0.2, 0xffb3a8, 0.1, 0.37, 0, 0.5, 0.6, 0, 0.45).ball(0.12, 0.2, 0.12, BONE, -0.25, 0.4, 0.05, 0.5); },
  bone: g => { g.cyl(0.12, 0.12, 0.8, BONE, 0, 0.45, 0, 0, 0, P / 2 - 0.5); for (const s of [-1, 1]) for (const k of [-1, 1]) g.ball(0.17, 0.17, 0.17, 0xfffaf0, s * 0.4 - k * 0.07 * s, 0.45 + s * 0.22 + k * 0.13, k * 0.04); },
  drum: g => { g.ball(0.34, 0.42, 0.34, 0xc9822f, 0.1, 0.62, 0, 0, 0, -0.4).ball(0.2, 0.2, 0.12, 0xe8ab4a, 0.05, 0.7, 0.26).cyl(0.07, 0.08, 0.5, BONE, -0.14, 0.2, 0, 0, 0, -0.5).ball(0.1, 0.1, 0.1, 0xfffaf0, -0.32, 0.05, 0.04).ball(0.1, 0.1, 0.1, 0xfffaf0, -0.22, 0, -0.04); },
  beef: g => { g.ball(0.6, 0.18, 0.5, 0xf7d9c0, 0, 0.45, 0, 0.6).ball(0.53, 0.2, 0.43, 0xa82c2c, 0, 0.46, 0.01, 0.6).box(0.1, 0.22, 0.5, 0xf7d9c0, 0.05, 0.48, 0.02, 0.6, 0.4).box(0.3, 0.22, 0.08, 0xf7d9c0, -0.15, 0.5, 0, 0.6, -0.2); },
  pork: g => { for (let i = 0; i < 3; i++) g.box(0.95, 0.13, 0.34, 0xff9db0, 0, 0.2 + i * 0.22, (i - 1) * 0.12, 0, i * 0.25, 0.1 * (i - 1)).box(0.95, 0.14, 0.12, 0xfff0ec, 0, 0.2 + i * 0.22, (i - 1) * 0.12 + 0.05, 0, i * 0.25, 0.1 * (i - 1)); },
  fish: g => { g.ball(0.52, 0.28, 0.17, 0x4a9be0, 0, 0.42, 0).ball(0.46, 0.18, 0.18, 0xd7e6f0, 0, 0.35, 0).cone(0.26, 0.36, 0x2f78c0, -0.62, 0.42, 0, 0, 0, -P / 2, 4).cone(0.14, 0.26, 0x2f78c0, 0, 0.74, 0, 0, 0, 0.4, 4); for (const s of [-1, 1]) g.ball(0.08, 0.08, 0.04, 0xffffff, 0.32, 0.48, s * 0.13).ball(0.04, 0.05, 0.04, 0x1b1410, 0.33, 0.48, s * 0.16); },
  rib: g => { g.box(0.95, 0.42, 0.26, 0x8f4526, 0, 0.35, 0, -0.2, 0, 0, 0.4).box(0.9, 0.15, 0.28, 0xb8602f, 0, 0.4, 0.02, -0.2); for (let i = -2; i <= 2; i++) g.cyl(0.06, 0.06, 0.5, BONE, i * 0.2, 0.72, -0.06, -0.2).ball(0.08, 0.07, 0.08, 0xfffaf0, i * 0.2, 0.98, -0.11); },
  sausage: g => { for (const [z, y] of [[-0.17, 0.22], [0.17, 0.22], [0, 0.5]]) { g.cyl(0.16, 0.16, 0.75, 0xc9543a, 0, y, z, 0, 0, P / 2, 10).ball(0.16, 0.16, 0.16, 0xc9543a, 0.38, y, z).ball(0.16, 0.16, 0.16, 0xc9543a, -0.38, y, z); for (let i = -1; i <= 1; i++) g.box(0.05, 0.05, 0.24, 0x8a2f1f, i * 0.2, y + 0.14, z, 0, 0.5); } },
  ham: g => { g.cyl(0.42, 0.42, 0.55, 0xd9706a, 0, 0.45, 0, P / 2, 0, 0, 16).cyl(0.4, 0.4, 0.6, 0xf7a0a0, 0, 0.45, 0, P / 2, 0, 0, 16).cyl(0.14, 0.14, 0.64, 0xffd0cc, 0.08, 0.5, 0, P / 2, 0, 0, 10).cyl(0.08, 0.08, 0.68, BONE, 0.08, 0.5, 0, P / 2, 0, 0, 10); },
  chunk: g => { g.cyl(0.4, 0.4, 0.6, 0x9c5a2c, 0, 0.5, 0, 0, 0, P / 2, 12).ball(0.22, 0.42, 0.42, 0xb06a35, 0.28, 0.5, 0).ball(0.22, 0.42, 0.42, 0xb06a35, -0.28, 0.5, 0).cyl(0.09, 0.09, 1.3, BONE, 0, 0.5, 0, 0, 0, P / 2); for (const s of [-1, 1]) g.ball(0.14, 0.14, 0.14, 0xfffaf0, s * 0.66, 0.58, 0).ball(0.14, 0.14, 0.14, 0xfffaf0, s * 0.66, 0.42, 0); },
  gold: g => { g.add(getStarGeo().clone(), 0xffd23a, 0, 0.6, 0, 0, 0, 0, 0.55, 0.55, 0.8).add(getStarGeo().clone(), 0xfff2a8, 0, 0.6, 0, 0, 0, 0, 0.34, 0.34, 1); },
};
/** 식성 받침: 초식은 초록 잎 두 장, 육식은 빨간 테두리 접시 → 멀리서도 한눈에 구분 */
const HERB_IDS = new Set(['grass', 'apple', 'mushroom', 'carrot', 'banana', 'watermelon', 'pumpkin', 'grape', 'flower', 'cabbage']);
const base = (g: Geo, id: string) => {
  if (id === 'gold') return;
  if (HERB_IDS.has(id)) { for (const s of [-1, 1]) g.ball(0.58, 0.05, 0.3, s > 0 ? 0x2fd34f : 0x22b844, s * 0.32, 0.03, s * 0.08, 0, s * 0.5, 0).box(0.62, 0.02, 0.04, 0xb8ff9a, s * 0.32, 0.075, s * 0.08, 0, s * 0.5, 0, 0.01); }
  else g.cyl(0.66, 0.6, 0.08, 0xff2b3a, 0, 0.04, 0, 0, 0, 0, 20).cyl(0.52, 0.52, 0.09, 0xfff4ec, 0, 0.05, 0, 0, 0, 0, 20);
};
const cache = new Map<string, THREE.BufferGeometry>();
export function foodGeo(id: string) { let g = cache.get(id); if (!g) { const b = new Geo(); base(b, id); B[id](b); cache.set(id, g = b.build()); } return g; }
