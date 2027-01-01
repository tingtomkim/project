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
  // ── 도시 ──
  dog: () => beast(0xe0b070, 0xc99050, 0.5, 0.42, 0.85, 0.32, (g, y, z) => { g.box(0.4, 0.38, 0.4, 0xe0b070, 0, y + 0.1, z + 0.1).box(0.22, 0.18, 0.2, 0xfff0d8, 0, y - 0.02, z + 0.36).ball(0.06, 0.05, 0.04, K, 0, y + 0.04, z + 0.47).box(0.12, 0.26, 0.06, 0x8a5a2b, 0.2, y + 0.18, z + 0.08, 0, 0, -0.3).box(0.12, 0.26, 0.06, 0x8a5a2b, -0.2, y + 0.18, z + 0.08, 0, 0, 0.3).box(0.1, 0.1, 0.06, 0xff6f8f, 0, y - 0.14, z + 0.38); eye(g, 0.11, y + 0.18, z + 0.31); g.cyl(0.05, 0.04, 0.4, 0xe0b070, 0, y + 0.05, -0.52, -0.7).box(0.44, 0.08, 0.1, 0xe0403a, 0, y - 0.08, z - 0.06); }),
  cat: () => beast(0x9a9aa8, 0x7a7a88, 0.4, 0.36, 0.75, 0.28, (g, y, z) => { g.ball(0.24, 0.22, 0.22, 0x9a9aa8, 0, y + 0.12, z + 0.1).cone(0.08, 0.18, 0x9a9aa8, 0.13, y + 0.36, z + 0.06, 0, 0, -0.2, 4).cone(0.08, 0.18, 0x9a9aa8, -0.13, y + 0.36, z + 0.06, 0, 0, 0.2, 4).ball(0.04, 0.03, 0.03, 0xff8fae, 0, y + 0.07, z + 0.32); eye(g, 0.09, y + 0.16, z + 0.28); for (const s of [-1, 1]) g.box(0.18, 0.01, 0.01, W, s * 0.2, y + 0.06, z + 0.28); g.cyl(0.04, 0.03, 0.6, 0x7a7a88, 0, y + 0.2, -0.5, -0.4); for (let i = 0; i < 3; i++) g.box(0.42, 0.04, 0.08, 0x6a6a78, 0, y + 0.01, -0.2 + i * 0.2); }),
  chick: () => new Geo().ball(0.22, 0.22, 0.22, 0xffe03a, 0, 0.26).ball(0.15, 0.15, 0.15, 0xffe566, 0, 0.5, 0.08).cone(0.05, 0.1, 0xff8a2a, 0, 0.48, 0.25, Math.PI / 2).ball(0.03, 0.04, 0.02, K, 0.06, 0.53, 0.2).ball(0.03, 0.04, 0.02, K, -0.06, 0.53, 0.2).ball(0.06, 0.1, 0.12, 0xffd21a, 0.2, 0.28, 0).ball(0.06, 0.1, 0.12, 0xffd21a, -0.2, 0.28, 0).box(0.03, 0.1, 0.03, 0xff8a2a, 0.07, 0.04, 0).box(0.03, 0.1, 0.03, 0xff8a2a, -0.07, 0.04, 0),
  person: () => person(0),
};
const SHIRT = [0xff6b6b, 0x5fb2ff, 0x6cc04a, 0xffc42e, 0xb57bff], HAIR = [0x3a2a1a, 0x6b4526, 0x1b1410, 0xd9a05a];
/** 도시 사람: 아이·어른 여러 모습 */
function person(v: number) {
  const s = v % 2 ? 0.8 : 1, c = SHIRT[v % 5], h = HAIR[v % 4], g = new Geo();
  for (const x of [-1, 1]) g.box(0.16 * s, 0.5 * s, 0.18 * s, v % 3 ? 0x3a5a9a : 0x5a4a3a, x * 0.11 * s, 0.25 * s, 0).box(0.18 * s, 0.1 * s, 0.24 * s, K, x * 0.11 * s, 0.04 * s, 0.03).box(0.12 * s, 0.42 * s, 0.12 * s, c, x * 0.3 * s, 0.75 * s, 0, 0, 0, x * 0.15).ball(0.07 * s, 0.07 * s, 0.07 * s, 0xf2c9a0, x * 0.33 * s, 0.52 * s, 0);
  g.box(0.48 * s, 0.5 * s, 0.28 * s, c, 0, 0.75 * s, 0).ball(0.24 * s, 0.25 * s, 0.24 * s, 0xf2c9a0, 0, 1.2 * s, 0).ball(0.26 * s, 0.16 * s, 0.26 * s, h, 0, 1.32 * s, -0.03);
  if (v % 2) g.ball(0.09 * s, 0.09 * s, 0.09 * s, h, 0.22 * s, 1.3 * s, -0.08).ball(0.09 * s, 0.09 * s, 0.09 * s, h, -0.22 * s, 1.3 * s, -0.08);
  eye(g, 0.08 * s, 1.22 * s, 0.21 * s); g.box(0.1 * s, 0.03, 0.02, 0xc0504a, 0, 1.1 * s, 0.23 * s);
  return g;
}
const cache = new Map<string, THREE.BufferGeometry>();

/** 염소·소 같은 작은 동물. 톡 치면 아이템이 튀어나오고 뿅 사라진다 */
export class Critter {
  pos = new THREE.Vector3(); m: THREE.Mesh; alive = true; private hp: number; private maxHp: number; private yaw = rand(0, 6); private to = rand(0, 6); private t = rand(0, 3); private run = 0; private hop = 0; private back = 0; private pop = 0; private kx = 0; private kz = 0;
  constructor(private g: GameScene, public kind: CritterKind) {
    const v = kind === 'person' ? Math.floor(Math.random() * 5) : 0, key = kind + v;
    let geo = cache.get(key); if (!geo) cache.set(key, geo = (kind === 'person' ? person(v) : BUILD[kind]()).build());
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
    this.m.position.set(this.pos.x, this.g.map.hAt(this.pos.x, this.pos.z) + (v ? Math.abs(Math.sin(this.hop)) * 0.28 : 0) + this.pop * 0.6, this.pos.z); this.m.rotation.set(-this.pop * 0.5, this.yaw, v ? Math.sin(this.hop) * 0.08 : 0); const s = 1 + this.pop * 0.25; this.m.scale.set(s, 2 - s, s);
  }
}
