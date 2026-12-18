import * as THREE from 'three';
import { rand, pick } from '../core/util.js';

/**
 * 파티클은 InstancedMesh 묶음으로 그린다 (종류마다 드로우콜 1번, 개수 상한 = 오브젝트 풀).
 * 입자는 크기가 줄어들며 사라진다.
 */
const DUMMY = new THREE.Object3D(), COL = new THREE.Color();
class Pool {
  constructor(scene, geo, mat, max) {
    this.max = max; this.m = new THREE.InstancedMesh(geo, mat, max); this.m.frustumCulled = false;
    this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m.setColorAt(0, COL.set(0xffffff)); this.p = []; this.i = 0;
    for (let k = 0; k < max; k++) { this.p.push({ life: 0 }); DUMMY.scale.setScalar(0); DUMMY.updateMatrix(); this.m.setMatrixAt(k, DUMMY.matrix); }
    scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, life, size, color, g = -9, drag = 0.5, grow = 0) {
    const k = this.i, p = this.p[k]; this.i = (k + 1) % this.max;
    Object.assign(p, { x, y, z, vx, vy, vz, life, t: 0, size, g, drag, grow, rx: rand(0, 6), ry: rand(0, 6), sp: rand(-8, 8) });
    this.m.setColorAt(k, COL.set(color)); this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    for (let k = 0; k < this.max; k++) {
      const p = this.p[k]; if (p.life <= 0) continue;
      p.t += dt; const u = p.t / p.life;
      if (u >= 1) { p.life = 0; DUMMY.scale.setScalar(0); DUMMY.position.set(0, -999, 0); DUMMY.updateMatrix(); this.m.setMatrixAt(k, DUMMY.matrix); continue; }
      p.vy += p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rx += p.sp * dt; p.ry += p.sp * 0.7 * dt;
      const s = p.size * (p.grow ? 1 + u * p.grow : 1) * (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25);
      DUMMY.position.set(p.x, p.y, p.z); DUMMY.rotation.set(p.rx, p.ry, 0); DUMMY.scale.setScalar(Math.max(0.0001, s)); DUMMY.updateMatrix();
      this.m.setMatrixAt(k, DUMMY.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

export class ParticleManager {
  constructor(scene) {
    const lit = new THREE.MeshLambertMaterial({ color: 0xffffff }), glow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.chunk = new Pool(scene, new THREE.BoxGeometry(1, 1, 1), lit, 260);        // 흙·나무 조각·먼지
    this.puff = new Pool(scene, new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false }), 160); // 연기
    this.spark = new Pool(scene, new THREE.OctahedronGeometry(0.5, 0), glow, 300);  // 반짝이·불티
    this.pools = [this.chunk, this.puff, this.spark];
    this.budget = 1; // 저사양에서 줄인다
  }
  n(k) { return Math.max(1, Math.round(k * this.budget)); }
  dust(x, y, z, n = 6, color = 0xd9c7a0) { for (let i = 0; i < this.n(n); i++) this.puff.emit(x + rand(-0.3, 0.3), y + 0.1, z + rand(-0.3, 0.3), rand(-1.5, 1.5), rand(0.3, 1.4), rand(-0.6, 0.6), rand(0.4, 0.8), rand(0.25, 0.45), color, 0.5, 2.5, 1.2); }
  hit(x, y, z, colors = [0xfff3b0, 0xffd166, 0xffffff], n = 12, speed = 6) {
    for (let i = 0; i < this.n(n); i++) { const a = rand(0, 6.28), s = rand(0.4, 1) * speed; this.spark.emit(x, y, z, Math.cos(a) * s, Math.sin(a) * s, rand(-2, 2), rand(0.2, 0.45), rand(0.12, 0.22), pick(colors), -6, 3); }
  }
  chips(x, y, z, color, n = 10, speed = 5) { for (let i = 0; i < this.n(n); i++) this.chunk.emit(x, y, z, rand(-1, 1) * speed, rand(0.4, 1.2) * speed, rand(-1, 1) * 2, rand(0.6, 1.1), rand(0.08, 0.2), color, -18, 0.4); }
  sparkle(x, y, z, color = 0xfff2a8, n = 2, r = 0.8) { for (let i = 0; i < this.n(n); i++) this.spark.emit(x + rand(-r, r), y + rand(-r, r) * 0.6, z + rand(-r, r) * 0.5, 0, rand(0.3, 1), 0, rand(0.5, 0.9), rand(0.08, 0.16), color, 0, 1); }
  fire(x, y, z, n = 2, s = 1) { for (let i = 0; i < this.n(n); i++) this.spark.emit(x + rand(-0.15, 0.15) * s, y, z + rand(-0.15, 0.15) * s, rand(-0.3, 0.3), rand(1.2, 2.4) * s, 0, rand(0.3, 0.6), rand(0.1, 0.2) * s, pick([0xffb703, 0xfb8500, 0xffd60a, 0xe85d04]), 1, 1); }
  splash(x, y, z, n = 16) { for (let i = 0; i < this.n(n); i++) this.puff.emit(x + rand(-0.5, 0.5), y, z + rand(-0.4, 0.4), rand(-2.5, 2.5), rand(3, 7), rand(-1, 1), rand(0.5, 0.9), rand(0.15, 0.3), pick([0xbfe8ff, 0xffffff, 0x8fd3ff]), -16, 0.5); }
  /** 내리는 눈송이 */
  snow(x, y, z, n = 1) { for (let i = 0; i < this.n(n); i++) this.spark.emit(x + rand(-2, 2), y, z + rand(-1, 1), rand(-0.4, 0.4), rand(-1.4, -0.8), 0, rand(4, 6), rand(0.06, 0.12), 0xffffff, 0, 0.2); }
  leaves(x, y, z, n = 1) { for (let i = 0; i < this.n(n); i++) this.chunk.emit(x + rand(-2, 2), y, z + rand(-1, 1), rand(-0.6, 0.6), rand(-0.6, -0.2), 0, rand(3, 5), rand(0.08, 0.14), pick([0x7cb342, 0x9ccc65, 0x558b2f, 0xc5e1a5]), -0.5, 1.5); }
  update(dt) { for (const p of this.pools) p.update(dt); }
}
