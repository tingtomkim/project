import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { CFG } from '../config/gameConfig';
import { angDiff, rand } from '../core/util';
import { sfx } from '../audio/AudioManager';
import type { GameScene } from '../scenes/GameScene';
import type { CritterKind } from '../weapons/WeaponData';

const W = 0xfffaf0, K = 0x2b1d14;
function beast(body: number, leg: number, w: number, h: number, l: number, legH: number, head: (g: Geo, y: number, z: number) => void) {
  const g = new Geo().box(w, h, l, body, 0, legH + h / 2, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(w * 0.28, legH + 0.1, w * 0.28, leg, x * w * 0.32, legH / 2, z * l * 0.34);
  head(g, legH + h, l / 2); return g;
}
const eye = (g: Geo, x: number, y: number, z: number) => { for (const s of [-1, 1]) g.ball(0.08, 0.1, 0.05, K, s * x, y, z); };
const BUILD: Record<CritterKind, () => Geo> = {
  goat: () => beast(0xf1ece0, 0x8a7a68, 0.6, 0.55, 0.95, 0.4, (g, y, z) => { g.box(0.38, 0.42, 0.42, 0xf1ece0, 0, y + 0.1, z + 0.12).box(0.2, 0.2, 0.2, 0xd9cdb8, 0, y - 0.02, z + 0.36).cone(0.07, 0.32, 0x6b5a48, 0.12, y + 0.42, z, -0.5).cone(0.07, 0.32, 0x6b5a48, -0.12, y + 0.42, z, -0.5).cone(0.07, 0.2, W, 0, y - 0.2, z + 0.34, Math.PI); eye(g, 0.14, y + 0.16, z + 0.33); }),
  cow: () => { const g = beast(W, 0x3a2c22, 0.85, 0.75, 1.3, 0.5, (g, y, z) => { g.box(0.52, 0.52, 0.5, W, 0, y, z + 0.15).box(0.42, 0.26, 0.2, 0xffb5a8, 0, y - 0.14, z + 0.45).cone(0.08, 0.26, 0xe8d9b0, 0.24, y + 0.34, z + 0.1, 0, 0, -0.4).cone(0.08, 0.26, 0xe8d9b0, -0.24, y + 0.34, z + 0.1, 0, 0, 0.4); eye(g, 0.18, y + 0.08, z + 0.4); }); return g.box(0.4, 0.4, 0.5, K, 0.26, 1.1, 0.1).box(0.4, 0.3, 0.4, K, -0.26, 1.05, -0.35); },
  rabbit: () => new Geo().ball(0.28, 0.3, 0.38, 0xe9ddd0, 0, 0.32).ball(0.22, 0.22, 0.22, 0xf4ebe0, 0, 0.62, 0.22).box(0.09, 0.42, 0.06, 0xf4ebe0, 0.09, 0.95, 0.15).box(0.09, 0.42, 0.06, 0xf4ebe0, -0.09, 0.95, 0.15).ball(0.12, 0.12, 0.12, W, 0, 0.35, -0.38).ball(0.05, 0.06, 0.04, K, 0.1, 0.66, 0.4).ball(0.05, 0.06, 0.04, K, -0.1, 0.66, 0.4),
  boar: () => beast(0x6b4a38, 0x3a281e, 0.7, 0.6, 1.0, 0.32, (g, y, z) => { g.box(0.5, 0.5, 0.45, 0x7a5642, 0, y - 0.15, z + 0.12).cyl(0.16, 0.16, 0.16, 0xd9917a, 0, y - 0.22, z + 0.4, Math.PI / 2).cone(0.06, 0.24, W, 0.2, y - 0.2, z + 0.35, 0.3).cone(0.06, 0.24, W, -0.2, y - 0.2, z + 0.35, 0.3); eye(g, 0.16, y, z + 0.34); for (let i = 0; i < 4; i++) g.cone(0.08, 0.25, 0x3a281e, 0, y + 0.08, 0.3 - i * 0.25); }),
  camel: () => beast(0xd2a866, 0xb08a50, 0.75, 0.65, 1.25, 0.75, (g, y, z) => { g.ball(0.28, 0.32, 0.28, 0xc2985a, 0, y + 0.1, 0.2).ball(0.26, 0.28, 0.26, 0xc2985a, 0, y + 0.08, -0.3).box(0.28, 0.8, 0.28, 0xd2a866, 0, y + 0.1, z + 0.15, 0.3).box(0.34, 0.32, 0.52, 0xd2a866, 0, y + 0.55, z + 0.4); eye(g, 0.14, y + 0.62, z + 0.6); }),
  bird: () => new Geo().ball(0.34, 0.36, 0.4, 0xffd95a, 0, 0.45).ball(0.24, 0.24, 0.24, 0xffe27a, 0, 0.86, 0.2).cone(0.1, 0.24, 0xff8a2a, 0, 0.84, 0.48, Math.PI / 2).box(0.08, 0.2, 0.2, 0xe0452f, 0, 1.12, 0.2).box(0.1, 0.3, 0.4, 0xf2b93a, 0.33, 0.5, 0).box(0.1, 0.3, 0.4, 0xf2b93a, -0.33, 0.5, 0).ball(0.05, 0.06, 0.04, K, 0.12, 0.9, 0.4).ball(0.05, 0.06, 0.04, K, -0.12, 0.9, 0.4),
};
const cache = new Map<CritterKind, THREE.BufferGeometry>();

/** 염소·소 같은 작은 동물. 톡 치면 아이템이 튀어나오고 뿅 사라진다 */
export class Critter {
  pos = new THREE.Vector3(); m: THREE.Mesh; alive = true; private hp: number; private maxHp: number; private yaw = rand(0, 6); private to = rand(0, 6); private t = rand(0, 3); private run = 0; private hop = 0; private back = 0; private pop = 0; private kx = 0; private kz = 0;
  constructor(private g: GameScene, public kind: CritterKind) {
    let geo = cache.get(kind); if (!geo) cache.set(kind, geo = BUILD[kind]().build());
    this.m = new THREE.Mesh(geo, sharedMat); this.m.castShadow = true; g.scene.add(this.m);
    this.hp = this.maxHp = kind === 'cow' || kind === 'camel' ? 3 : 2; this.place();
  }
  private place() { for (let i = 0; i < 20; i++) { const a = rand(0, 6.28), r = rand(8, CFG.worldR - 4); this.pos.set(Math.sin(a) * r, 0, Math.cos(a) * r); if (!this.g.map.blocked(this.pos.x, this.pos.z, 1)) return; } }
  hit(from: THREE.Vector3) {
    const dx = this.pos.x - from.x, dz = this.pos.z - from.z, d = Math.hypot(dx, dz) || 1; this.kx = dx / d * 9; this.kz = dz / d * 9; this.pop = 1; this.run = 3; this.yaw = this.to = Math.atan2(dx, dz); sfx('pop');
    if (--this.hp <= 0) { this.alive = false; this.m.visible = false; this.back = 25; this.g.drops.fromSource(this.kind, this.pos.x, this.pos.z); this.g.fx.burst(this.pos.x, 0.8, this.pos.z, [0xffffff, 0xffe566, 0xff9fc0], 14, 'star', 6); this.g.fx.puff(this.pos.x, 0.6, this.pos.z, 0xffffff, 8, 0.5); this.g.addScore(30); }
  }
  update(dt: number) {
    if (!this.alive) { if ((this.back -= dt) <= 0) { this.alive = true; this.hp = this.maxHp; this.m.visible = true; this.place(); } return; }
    this.t -= dt; this.run -= dt; this.pop = Math.max(0, this.pop - dt * 4);
    if (this.t <= 0) { this.t = rand(1.5, 4); this.to = this.run > 0 ? this.to : Math.random() < 0.5 ? -99 : rand(0, 6.28); }
    let v = this.run > 0 ? 5.5 : this.to > -50 ? 1.2 : 0;
    if (v) { this.yaw += angDiff(this.yaw, this.to) * Math.min(1, dt * 6); this.pos.x += Math.sin(this.yaw) * v * dt; this.pos.z += Math.cos(this.yaw) * v * dt; this.hop += dt * (v > 3 ? 14 : 8); }
    this.pos.x += this.kx * dt; this.pos.z += this.kz * dt; this.kx *= Math.exp(-5 * dt); this.kz *= Math.exp(-5 * dt);
    const x = this.pos.x, z = this.pos.z; this.g.map.collide(this.pos, 0.5); if (x !== this.pos.x || z !== this.pos.z) this.to = this.yaw + rand(1.5, 4);
    this.m.position.set(this.pos.x, (v ? Math.abs(Math.sin(this.hop)) * 0.28 : 0) + this.pop * 0.6, this.pos.z); this.m.rotation.set(-this.pop * 0.5, this.yaw, v ? Math.sin(this.hop) * 0.08 : 0); const s = 1 + this.pop * 0.25; this.m.scale.set(s, 2 - s, s);
  }
}
