import * as THREE from 'three';
import { DinosaurModel, newAnim } from '../characters/DinosaurModel';
import { Geo, sharedMat } from '../core/geo';
import { TAU, rand } from '../core/util';
import type { EffectSystem } from '../effects/EffectSystem';
import type { World } from '../game/World';
import { ITEMS, type Drop, type ItemId } from '../items/PowerItems';
import type { Decoy, Patch, Wall } from './SkillSystem';

const COLOR: Record<Patch['kind'], number> = { venom: 0x9a4fe0, quake: 0xb0793a, trail: 0x7a9a4a, fog: 0xe6eef4, slick: 0x6b4a2e };
const ITEM: Record<ItemId, (g: Geo) => void> = {
  speed: g => g.cone(0.4, 0.9, 0xffd23a, 0.12, 0.3, 0, 0, 0, 0.3, 4).cone(0.4, 0.9, 0xffb01f, -0.12, -0.3, 0, Math.PI, 0, 0.3, 4),
  stamina: g => g.box(0.65, 0.9, 0.5, 0x6fe06a, 0, 0, 0).box(0.67, 0.3, 0.52, 0xffffff, 0, 0, 0).cyl(0.05, 0.05, 0.5, 0xff7a5a, 0.15, 0.6, 0, 0, 0, -0.3),
  shield: g => g.ball(0.55, 0.55, 0.55, 0x9fe4ff).ball(0.2, 0.2, 0.1, 0xffffff, -0.2, 0.25, 0.45),
  camo: g => { for (let i = 0; i < 5; i++) g.ball(0.42, 0.08, 0.2, i % 2 ? 0x4fae34 : 0x7ad25a, Math.sin(i * 1.26) * 0.28, i * 0.08 - 0.15, Math.cos(i * 1.26) * 0.28, 0.3, i * 1.26, 0); },
  sense: g => { for (const s of [-1, 1]) g.add(new THREE.TorusGeometry(0.28, 0.09, 8, 18), 0xc78fff, s * 0.32, 0, 0).ball(0.22, 0.22, 0.06, 0xfff2a8, s * 0.32, 0, 0).ball(0.1, 0.1, 0.05, 0x1b1410, s * 0.32, 0, 0.06); },
  trap: g => g.ball(0.55, 0.4, 0.55, 0xff8f4a, 0, 0, 0).ball(0.4, 0.2, 0.4, 0xffc08a, 0, 0.25, 0),
  zone: g => g.cyl(0.52, 0.52, 0.16, 0xffffff, 0, 0, 0, Math.PI / 2, 0, 0, 20).cyl(0.42, 0.42, 0.18, 0x35d6ff, 0, 0, 0, Math.PI / 2, 0, 0, 20).cone(0.13, 0.4, 0xff3b4e, 0, 0.18, 0.1, 0, 0, 0, 4).cone(0.13, 0.4, 0xffffff, 0, -0.18, 0.1, Math.PI, 0, 0, 4),
};
const disc = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2);
/** 스킬 흔적(웅덩이·안개·바위·허상)과 아이템의 3D 표현 */
export class SkillView {
  private patches = new Map<Patch, THREE.Mesh>(); private walls = new Map<Wall, THREE.Mesh>(); private decoys = new Map<Decoy, { m: DinosaurModel; a: ReturnType<typeof newAnim> }>(); private items = new Map<Drop, THREE.Group>();
  private geo = new Map<string, THREE.BufferGeometry>(); private t = 0; private balloon = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false }); private ball = new THREE.SphereGeometry(0.95, 18, 14);
  constructor(private scene: THREE.Scene, private w: World, private fx: EffectSystem, private size: (d: Decoy) => number) { }
  private g(k: string, f: (g: Geo) => void) { let g = this.geo.get(k); if (!g) { const b = new Geo(); f(b); this.geo.set(k, g = b.build()); } return g; }
  update(dt: number) {
    this.t += dt; const S = this.w.skills, T = this.t, H = (x: number, z: number) => this.w.map.height(x, z);
    for (const p of S.patches) {
      let m = this.patches.get(p);
      if (!m) { m = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: COLOR[p.kind], transparent: true, depthWrite: false, opacity: 0 })); m.position.set(p.x, H(p.x, p.z) + 0.11, p.z); m.scale.setScalar(0.3); m.renderOrder = 3; this.scene.add(m); this.patches.set(p, m); }
      const k = Math.min(1, p.t * 2), s = THREE.MathUtils.damp(m.scale.x, p.r * (0.97 + Math.sin(T * 5 + p.x) * 0.03), 9, dt); m.scale.set(s, 1, s); (m.material as THREE.MeshBasicMaterial).opacity = (p.kind === 'fog' ? 0.5 : p.kind === 'trail' ? 0.45 : 0.62) * k;
      const n = p.kind === 'fog' ? 26 : p.kind === 'trail' ? 1.5 : 9; if (Math.random() < dt * n) { const a = rand(0, TAU), l = Math.sqrt(Math.random()) * p.r; this.fx.puff(p.x + Math.sin(a) * l, H(p.x, p.z) + (p.kind === 'fog' ? rand(0.4, 2.4) : 0.2), p.z + Math.cos(a) * l, p.kind === 'venom' ? 0xc6ff5a : COLOR[p.kind], 1, p.kind === 'fog' ? 1.3 : 0.26, p.kind === 'fog' ? 0.35 : 0.9); }
    }
    for (const [p, m] of this.patches) if (!S.patches.includes(p)) { m.removeFromParent(); (m.material as THREE.Material).dispose(); this.patches.delete(p); }
    for (const q of S.walls) { let m = this.walls.get(q); if (!m) { m = new THREE.Mesh(this.g('wall', g => g.rock(1, 0x9a8a74, 0, 0.6, 0, 1.3).rock(0.5, 0xb7a68c, 0.5, 0.3, 0.4)), sharedMat); m.castShadow = true; m.position.set(q.x, H(q.x, q.z) - 1.6, q.z); m.rotation.y = rand(0, 6); this.scene.add(m); this.walls.set(q, m); this.fx.puff(q.x, 0.4, q.z, 0xd8c6a0, 5, 0.4); } m.position.y = THREE.MathUtils.damp(m.position.y, H(q.x, q.z) - (q.t < 0.3 ? 1.8 : 0), 12, dt); }
    for (const [q, m] of this.walls) if (!S.walls.includes(q)) { m.removeFromParent(); this.walls.delete(q); }
    for (const q of S.decoys) { let o = this.decoys.get(q); if (!o) { o = { m: new DinosaurModel(q.owner.sp), a: newAnim() }; o.m.setSkin(q.owner.stage); o.m.setAlpha(0.6); o.m.root.position.set(q.x, H(q.x, q.z), q.z); o.m.root.rotation.y = q.yaw; o.m.root.scale.setScalar(this.size(q)); this.scene.add(o.m.root); this.decoys.set(q, o); } o.a.move = 0.5; o.m.animate(dt, o.a); o.m.setFlash(0x8fd8ff, 0.3 + Math.sin(T * 14) * 0.15); }
    for (const [q, o] of this.decoys) if (!S.decoys.includes(q)) { this.fx.puff(q.x, 1, q.z, 0xcfeeff, 14, 0.5, 2); o.m.dispose(); this.decoys.delete(q); }
    for (const i of this.w.items.list) {
      let o = this.items.get(i); if (!o) { o = new THREE.Group(); const m = new THREE.Mesh(this.g(i.id, ITEM[i.id]), sharedMat); m.castShadow = true; o.add(m, new THREE.Mesh(this.ball, this.balloon)); o.position.set(i.x, 0, i.z); this.scene.add(o); this.items.set(i, o); this.fx.ring(i.x, i.z, 2.5, ITEMS[i.id].color); }
      o.position.y = H(i.x, i.z) + 1.25 + Math.sin(T * 2.4 + i.x) * 0.18; o.children[0].rotation.y = T * 1.6; o.scale.setScalar(1.15 + Math.sin(T * 3 + i.z) * 0.05);
    }
    for (const [i, o] of this.items) if (!this.w.items.list.includes(i)) { this.fx.burst(i.x, 1.3, i.z, [ITEMS[i.id].color, 0xffffff], 12, 'star', 5, 0.2); o.removeFromParent(); this.items.delete(i); }
  }
  dispose() { for (const m of this.patches.values()) (m.material as THREE.Material).dispose(); for (const o of this.decoys.values()) o.m.dispose(); for (const g of this.geo.values()) g.dispose(); this.balloon.dispose(); this.ball.dispose(); }
}
