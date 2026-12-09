import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import type { Rig } from './DinosaurRig';

/** 용의자 소품과 탐정 복장. 단서와 똑같이 눈에 보여야 한다. */
export interface Look { glasses?: boolean; hat?: boolean; scarf?: boolean; bag?: boolean; mud?: boolean; detective?: number }
const cache = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, f: (g: Geo) => void) => { let g = cache.get(k); if (!g) { const b = new Geo(); f(b); cache.set(k, g = b.build()); } return g; };
const mesh = (g: THREE.BufferGeometry, p: readonly number[], s = 1) => { const m = new THREE.Mesh(g, sharedMat); m.castShadow = true; m.position.set(p[0], p[1], p[2]); m.scale.setScalar(s); return m; };
const TORUS = (r: number, t: number, n = 18, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 6, n, arc);

export function dressUp(l: Look, rig: Rig, head: THREE.Object3D, body: THREE.Object3D, legs: THREE.Object3D[], arm?: THREE.Object3D): THREE.Object3D[] {
  const out: THREE.Object3D[] = [], add = (o: THREE.Object3D, p: THREE.Object3D) => { p.add(o); out.push(o); };
  const [ex, ey, ez] = rig.eye, er = rig.eyeR;
  if (l.glasses) add(mesh(geo('gl' + er.toFixed(3) + ex.toFixed(3), g => {
    for (const s of [-1, 1]) g.add(TORUS(er * 1.3, er * 0.25), 0x23202e, s * (ex + er * 0.25), 0, 0).add(new THREE.CircleGeometry(er * 1.2, 14), 0xbfeaff, s * (ex + er * 0.25), 0, -0.01);
    g.box(ex * 2 - er * 1.6, er * 0.3, er * 0.3, 0x23202e, 0, er * 0.2, 0, 0, 0, 0, 0);
  }), [0, ey, ez + er * 1.05]), head);
  if (l.hat && l.detective === undefined) add(mesh(geo('hat', g => {
    g.cyl(0.7, 0.72, 0.07, 0xf2d27a, 0, 0.02, 0, 0, 0, 0, 18).cyl(0.36, 0.42, 0.36, 0xf4dc8c, 0, 0.22, 0, 0, 0, 0, 16).cyl(0.43, 0.43, 0.11, 0xe8433a, 0, 0.1, 0, 0, 0, 0, 16)
      .ball(0.12, 0.12, 0.06, 0xffd23a, 0.33, 0.14, 0.24, 0, 0.6);
  }), rig.hat, rig.hatW), head);
  if (l.detective !== undefined) add(mesh(geo('det' + l.detective, g => { // 탐정 모자 (앞뒤 챙 + 귀덮개 + 리본)
    const c = l.detective!, d = new THREE.Color(c).multiplyScalar(0.7).getHex();
    g.ball(0.5, 0.36, 0.52, c, 0, 0.12, 0).box(0.56, 0.07, 0.34, d, 0, 0.04, 0.58, 0.25, 0, 0, 0.5).box(0.56, 0.07, 0.34, d, 0, 0.04, -0.58, -0.25, 0, 0, 0.5);
    for (const s of [-1, 1]) g.box(0.07, 0.3, 0.3, d, s * 0.5, -0.05, 0, 0, 0, s * 0.15);
    g.ball(0.09, 0.09, 0.09, 0xfff2c8, 0, 0.47, 0).box(0.36, 0.05, 0.07, 0xfff2c8, 0, 0.46, 0, 0, 0, 0, 0);
    for (let i = -2; i <= 2; i++) g.box(0.03, 0.3, 0.98, d, i * 0.17, 0.2, 0, 0, 0, 0, 0);
  }), rig.hat, rig.hatW), head);
  if (l.scarf) add(mesh(geo('scarf', g => {
    g.add(TORUS(0.36, 0.13, 20), 0xe8443a, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) g.add(TORUS(0.36, 0.135, 20, 0.35), 0xffffff, 0, 0, 0, Math.PI / 2, 0, i * 1.05);
    g.box(0.2, 0.5, 0.08, 0xe8443a, 0.18, -0.28, 0.3, 0.2, 0, 0.15).box(0.2, 0.08, 0.09, 0xffffff, 0.2, -0.48, 0.34, 0.2, 0, 0.15);
  }), rig.neck, Math.max(0.85, rig.hatW * 1.05)), head);
  if (l.bag) add(mesh(geo('bag', g => {
    g.box(0.62, 0.42, 0.55, 0x2f86c8, 0, 0.18, 0).box(0.64, 0.12, 0.4, 0x1f5f94, 0, 0.36, 0.12, 0.2).box(0.36, 0.2, 0.08, 0xffd23a, 0, 0.12, 0.3)
      .ball(0.06, 0.06, 0.06, 0xfff2c8, 0, 0.3, 0.33);
    for (const s of [-1, 1]) g.box(0.08, 0.5, 0.08, 0x1f5f94, s * 0.33, -0.04, 0.12, 0, 0, s * 0.2);
  }), rig.back), body);
  if (l.mud) for (const lg of legs) add(mesh(geo('mud', g => {
    for (let i = 0; i < 5; i++) g.ball(0.13, 0.08, 0.13, i % 2 ? 0x6b4423 : 0x7d532c, Math.sin(i * 2.1) * 0.18, Math.cos(i * 1.7) * 0.08, Math.cos(i * 2.1) * 0.18 + 0.08);
  }), [0, -rig.legH + 0.16, 0]), lg);
  if (l.detective !== undefined) add(mesh(geo('loupe', g => { // 돋보기
    g.add(TORUS(0.26, 0.06, 20), 0xd9a520, 0, 0.36, 0).add(new THREE.CircleGeometry(0.24, 18), 0xbfeaff, 0, 0.36, 0).cyl(0.05, 0.06, 0.42, 0x6b3f1f, 0, 0, 0);
  }), arm ? [0.1, -0.45, 0.25] : [rig.hatW * 0.65, -0.05, 0.4], arm ? 1 : 0.8), arm ?? head);
  return out;
}
