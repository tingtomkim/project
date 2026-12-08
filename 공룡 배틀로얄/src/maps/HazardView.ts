import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { TAU, rand } from '../core/util';
import { speciesById } from '../characters/DinosaurData';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import type { World } from '../game/World';
import type { EffectSystem } from '../effects/EffectSystem';
import type { Hazard, HazardKind } from '../systems/HazardSystem';

/** 특별 맵 오브젝트의 3D 모양 (반지름 1 기준이 아니라 실제 크기) */
const BUILD: Record<HazardKind, (g: Geo, r: number) => void> = {
  pad: (g, r) => { g.cyl(r, r * 1.05, 0.25, 0x3a4a80, 0, 0.12, 0, 0, 0, 0, 24).cyl(r * 0.85, r * 0.85, 0.3, 0x35d6ff, 0, 0.16, 0, 0, 0, 0, 24).cyl(r * 0.6, r * 0.6, 0.36, 0xffffff, 0, 0.17, 0, 0, 0, 0, 24); for (const z of [-0.3, 0.2]) g.cone(0.5, 0.5, 0xff7a2f, 0, 0.36, z + 0.15, Math.PI / 2, 0, 0, 3); },
  shroom: (g, r) => { g.cyl(r * 0.45, r * 0.6, 1, 0xfff1dc, 0, 0.5).ball(r * 1.15, r * 0.6, r * 1.15, 0xb06fe0, 0, 1, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.ball(r * 0.2, r * 0.12, r * 0.2, 0xfff0ff, Math.sin(a) * r * 0.75, 1 + r * 0.42, Math.cos(a) * r * 0.75); } g.ball(r * 0.25, r * 0.12, r * 0.25, 0xfff0ff, 0, 1 + r * 0.56, 0); },
  banana: (g, r) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / 9), x = Math.sin(a) * q, z = Math.cos(a) * q; for (let k = 0; k < 4; k++) { const b = k * TAU / 4 + i; g.ball(0.14, 0.06, 0.34, k % 2 ? 0xffe14a : 0xffcf1f, x + Math.sin(b) * 0.3, 0.1, z + Math.cos(b) * 0.3, 0.2, b, 0); } g.cyl(0.08, 0.12, 0.35, 0xe0b020, x, 0.25, z); } },
  pumpkin: (g, r) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.ball(r * 0.6, r * 0.85, r * 0.6, i % 2 ? 0xff7a1a : 0xe0620a, Math.sin(a) * r * 0.6, r * 0.85, Math.cos(a) * r * 0.6); } g.cyl(0.1, 0.15, 0.4, 0x3a3a3a, 0, r * 1.85).ball(0.14, 0.14, 0.14, 0xffe05a, 0, r * 2.15, 0); for (const s of [-1, 1]) g.cone(0.24, 0.3, 0x2b1208, s * 0.35, r * 1.05, r * 1.13, 0, 0, 0, 3); g.box(0.8, 0.16, 0.1, 0x2b1208, 0, r * 0.6, r * 1.13); },
  log: (g, r) => { g.cyl(0.5, 0.5, r * 2, 0x9a6a3a, 0, 0.75, 0, Math.PI / 2, 0, 0, 12).cyl(0.52, 0.52, 0.3, 0xff5a5a, 0, 0.75, r * 0.6, Math.PI / 2, 0, 0, 12).cyl(0.52, 0.52, 0.3, 0xff5a5a, 0, 0.75, -r * 0.6, Math.PI / 2, 0, 0, 12).cyl(0.42, 0.42, r * 2 + 0.06, 0xe8c48a, 0, 0.75, 0, Math.PI / 2, 0, 0, 12).cyl(0.4, 0.6, 1.5, 0x5a5f70, 0, 0.75).ball(0.45, 0.3, 0.45, 0xffd24a, 0, 1.5, 0); },
  mud: (g, r) => { g.cyl(r, r, 0.06, 0x6b4a2e, 0, 0.05, 0, 0, 0, 0, 26).cyl(r * 0.8, r * 0.8, 0.08, 0x7d5838, 0.2, 0.05, 0, 0, 0, 0, 22); for (let i = 0; i < 6; i++) g.ball(0.3, 0.14, 0.3, 0x8f6a45, Math.sin(i * 2.4) * r * 0.5, 0.08, Math.cos(i * 1.9) * r * 0.5); },
  wind: (g, r) => { for (let i = 0; i < 3; i++) g.cone(0.8, 0.9, 0xd9f4ff, 0, 0.08, -r * 0.5 + i * r * 0.5, Math.PI / 2, 0, 0, 3); g.cyl(0.2, 0.3, 2.6, 0x8f98b0, 0, 1.3, -r).ball(0.3, 0.3, 0.3, 0xff7a2f, 0, 2.7, -r); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.box(0.4, 1.5, 0.08, i % 2 ? 0xffffff : 0x5fb8ff, Math.sin(a) * 0.8, 2.7 + Math.cos(a) * 0.8, -r + 0.2, 0, 0, -a); } },
  box: g => { g.box(1.5, 1.2, 1.5, 0xc98a45, 0, 0.6, 0, 0, 0, 0, 0.08).box(1.6, 0.25, 1.6, 0xff5a5a, 0, 0.62, 0, 0, 0, 0, 0.1).box(0.3, 1.26, 1.6, 0xff5a5a, 0, 0.6, 0, 0, 0, 0, 0.1); for (const s of [-1, 1]) g.ball(0.35, 0.22, 0.18, 0xff7a7a, s * 0.3, 1.35, 0, 0, 0, s * 0.5); },
};
export class HazardView {
  private objs = new Map<Hazard, THREE.Group>(); private geos = new Map<string, THREE.BufferGeometry>(); private hot = sharedMat.clone(); private t = 0;
  private giant: DinosaurModel | null = null; private anim = newAnim();
  constructor(private scene: THREE.Scene, private w: World, private fx: EffectSystem) { this.hot.emissive.setHex(0xff2200); }
  private make(h: Hazard) {
    const k = h.kind + h.r; let g = this.geos.get(k); if (!g) { const b = new Geo(); BUILD[h.kind](b, h.r); this.geos.set(k, g = b.build()); }
    const o = new THREE.Group(), m = new THREE.Mesh(g, sharedMat); m.castShadow = h.kind !== 'mud' && h.kind !== 'banana'; o.add(m); o.position.set(h.x, this.w.map.height(h.x, h.z), h.z); o.rotation.y = h.kind === 'wind' ? h.dir : 0; o.scale.setScalar(0.01);
    this.scene.add(o); this.objs.set(h, o); return o;
  }
  update(dt: number) {
    this.t += dt; const H = this.w.hazards, T = this.t;
    for (const h of H.list) {
      const o = this.objs.get(h) ?? this.make(h), m = o.children[0] as THREE.Mesh, gone = h.t > 0 && (h.kind === 'box' || h.kind === 'pumpkin');
      o.scale.setScalar(THREE.MathUtils.damp(o.scale.x, gone ? 0.001 : 1, 8, dt)); o.visible = o.scale.x > 0.02;
      if (h.kind === 'log') o.rotation.y = h.dir;
      if (h.kind === 'pad' || h.kind === 'shroom') m.scale.y = 1 + Math.sin(T * 4 + h.x) * 0.06;
      if (h.kind === 'box') m.rotation.y = Math.sin(T * 2 + h.x) * 0.15;
      if (h.kind === 'pumpkin') { const on = h.fuse > 0, b = on && Math.sin(h.fuse * 22) > 0; m.material = b ? this.hot : sharedMat; m.scale.setScalar(on ? 1.15 + Math.sin(T * 24) * 0.08 : 1); }
      if (h.kind === 'wind' && Math.random() < dt * 10) this.fx.drift(h.x + rand(-h.r, h.r), rand(0.5, 2), h.z + rand(-h.r, h.r), Math.sin(h.dir) * 8, Math.cos(h.dir) * 8, 0xffffff);
    }
    for (const [h, o] of this.objs) if (!H.list.includes(h)) { this.fx.puff(h.x, 0.6, h.z, 0xffffff, 8, 0.5); o.removeFromParent(); this.objs.delete(h); }
    const g = H.giant;
    if (g) {
      if (!this.giant) { this.giant = new DinosaurModel(speciesById('brachio'), 4); this.giant.mat.color.setHex(0xffd9a0); this.scene.add(this.giant.root); }
      this.anim.move = 0.8; this.giant.animate(dt * 0.5, this.anim); this.giant.root.position.set(g.x, this.w.map.height(g.x, g.z), g.z); this.giant.root.rotation.y = g.yaw;
    } else if (this.giant) { this.fx.puff(this.giant.root.position.x, 3, this.giant.root.position.z, 0xffffff, 30, 1, 3); this.giant.dispose(); this.giant = null; }
  }
  dispose() { for (const g of this.geos.values()) g.dispose(); this.hot.dispose(); this.giant?.dispose(); }
}
