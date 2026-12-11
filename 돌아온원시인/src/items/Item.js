import * as THREE from 'three';
import { Geo, mesh, glowMat } from '../core/Geo.js';
import { foodModel } from './Food.js';
import { weaponModel } from '../weapons/WeaponModels.js';

/** 맵에 놓인 물건의 공통 모양: 위치·반경·종류 */
export class Item {
  constructor(kind, x, y, o = {}) { Object.assign(this, { kind, x, y, r: 0.45, alive: true, t: Math.random() * 6 }, o); }
  remove(scene) { this.alive = false; if (this.m) scene.remove(this.m); }
}

/** 제자리에 둥둥 떠 있는 음식 */
export class FoodItem extends Item {
  constructor(scene, food, x, y) {
    super('food', x, y, { food, r: 0.5 });
    this.m = foodModel(food); this.m.position.set(x, y, 0); scene.add(this.m);
  }
  update(dt) { this.t += dt; this.m.position.y = this.y + Math.sin(this.t * 2.5) * 0.1; this.m.rotation.y = this.t * 1.6; }
}

/** 부서지는 나무 상자 */
export class Crate extends Item {
  constructor(scene, x, y, content) {
    super('crate', x, y, { content, hp: 2, r: 0.55, hw: 0.5, hh: 1.0, shake: 0 });
    const g = new Geo();
    g.box(1, 1, 1, 0xb07a45, 0, 0.5, 0, 0, 0, 0, 0.06);
    for (const yy of [0.12, 0.88]) g.box(1.04, 0.14, 1.04, 0x7a4f2a, 0, yy, 0, 0, 0, 0, 0.1);
    g.box(0.14, 1.2, 0.04, 0x7a4f2a, 0, 0.5, 0.51, 0, 0, 0.78, 0.1).box(0.14, 1.2, 0.04, 0x7a4f2a, 0, 0.5, -0.51, 0, 0, -0.78, 0.1);
    for (const [px, py] of [[-0.38, 0.12], [0.38, 0.12], [-0.38, 0.88], [0.38, 0.88]]) g.ball(0.04, 0.04, 0.03, 0x3a2a1a, px, py, 0.53);
    this.m = mesh(g); this.m.position.set(x, y, 0); scene.add(this.m);
  }
  update(dt) {
    if (this.shake > 0) { this.shake -= dt; this.m.rotation.z = Math.sin(this.shake * 50) * 0.08; this.m.position.x = this.x + Math.sin(this.shake * 70) * 0.05; } else this.m.rotation.z = 0;
  }
}

/** 숨겨진 보물 상자 (E 로 연다) */
export class Chest extends Item {
  constructor(scene, x, y, content) {
    super('chest', x, y, { content, r: 1.1, open: false, openT: 0 });
    const g = new Geo(), lid = new Geo();
    g.box(1.2, 0.6, 0.8, 0x8d5a2b, 0, 0.3, 0, 0, 0, 0, 0.1).box(1.24, 0.1, 0.84, 0xe9b949, 0, 0.08, 0, 0, 0, 0, 0.2).box(1.24, 0.1, 0.84, 0xe9b949, 0, 0.55, 0, 0, 0, 0, 0.2).box(0.16, 0.2, 0.06, 0xffd166, 0, 0.5, 0.42, 0, 0, 0, 0.2);
    lid.cyl(0.4, 0.4, 1.2, 0x8d5a2b, 0, 0, 0.4, 0, 0, Math.PI / 2, 10).box(1.24, 0.08, 0.86, 0xe9b949, 0, 0, 0.4, 0, 0, 0, 0.2);
    this.m = new THREE.Group(); this.m.add(mesh(g)); this.lid = mesh(lid); this.lid.position.set(0, 0.6, -0.4); this.lid.geometry.scale(1, 1, 1); this.m.add(this.lid);
    // 반쯤 덮은 수풀 (숨겨진 느낌)
    const b = new Geo(); for (let i = 0; i < 5; i++) b.ball(0.45, 0.35, 0.35, 0x3f8f3a, -0.9 + i * 0.45, 0.25, 0.65 + (i % 2) * 0.1);
    this.m.add(mesh(b));
    this.glow = mesh((() => { const q = new Geo(); q.cone(0.5, 1.6, 0xfff3b0, 0, 1.1, 0, Math.PI, 0, 0, 10); return q; })(), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0, depthWrite: false }), false);
    this.m.add(this.glow);
    this.m.position.set(x, y, -0.2); scene.add(this.m);
  }
  update(dt, fx) {
    this.t += dt;
    if (this.open) { this.openT = Math.min(1, this.openT + dt * 3); this.lid.rotation.x = -this.openT * 1.9; this.glow.material.opacity = 0.35 * (1 - Math.max(0, this.openT - 0.5)); }
    else if (Math.random() < 0.05) fx.sparkle(this.x, this.y + 0.7, 0.4, 0xfff2a8, 1, 0.6);
  }
}

/** 무기 받침대 (E 로 집는다) */
export class Pedestal extends Item {
  constructor(scene, x, y, weapon, base = true) {
    super('pedestal', x, y, { weapon, r: 1.0, base });
    this.m = new THREE.Group();
    if (base) { const g = new Geo(); g.cyl(0.45, 0.55, 0.5, 0x8e8a84, 0, 0.25, 0, 0, 0, 0, 8).cyl(0.5, 0.5, 0.08, 0xb5b0a8, 0, 0.52, 0, 0, 0, 0, 8); this.m.add(mesh(g)); }
    this.w = weaponModel(weapon); this.w.position.y = base ? 1.0 : 0.5; this.h0 = this.w.position.y; this.w.rotation.z = 0.5; this.m.add(this.w);
    this.m.position.set(x, y, -0.2); scene.add(this.m);
  }
  update(dt, fx) { this.t += dt; this.w.rotation.y = this.t * 1.5; this.w.position.y = this.h0 + Math.sin(this.t * 2) * 0.1; if (Math.random() < 0.1) fx.sparkle(this.x, this.y + 1.2, 0, 0xfff2a8, 1, 0.5); }
}

/** 돌멩이 (돌무더기는 5개, 던진 돌은 1개) */
export class StoneItem extends Item {
  constructor(scene, x, y, n) {
    super('stones', x, y, { n, r: 0.6 });
    const g = new Geo(); const k = Math.min(n, 5);
    for (let i = 0; i < k; i++) g.rock(0.13, 0x8e9aa3, (i - (k - 1) / 2) * 0.2, 0.1 + (i % 2) * 0.12, (i % 3 - 1) * 0.1, 0.85);
    this.m = mesh(g); this.m.position.set(x, y, 0.1); scene.add(this.m);
  }
  update() { }
}
export { glowMat };
