import * as THREE from 'three';
import { getStarGeo } from '../characters/DinosaurRig';
import { TAU, pick, rand } from '../core/util';
import { save } from '../save/SaveManager';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; size: number; rot: number; g: number }
const D = new THREE.Object3D(), C = new THREE.Color();

/** 인스턴싱 + 오브젝트 풀 파티클 */
class Pool {
  mesh: THREE.InstancedMesh; ps: P[] = []; private next = 0; private live = 0;
  constructor(geo: THREE.BufferGeometry, private cap: number) {
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), cap);
    this.mesh.frustumCulled = false; D.scale.setScalar(0); D.position.set(0, -50, 0); D.updateMatrix();
    for (let i = 0; i < cap; i++) { this.ps.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, t: 1, life: 0, size: 0, rot: 0, g: 0 }); this.mesh.setMatrixAt(i, D.matrix); this.mesh.setColorAt(i, C.set(0xffffff)); }
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, g: number) {
    const i = this.next; this.next = (i + 1) % this.cap;
    Object.assign(this.ps[i], { x, y, z, vx, vy, vz, t: 0, life, size, rot: rand(0, 6), g });
    this.mesh.setColorAt(i, C.set(color)); this.mesh.instanceColor!.needsUpdate = true; this.live = this.cap;
  }
  update(dt: number) {
    if (!this.live) return; let n = 0;
    for (let i = 0; i < this.cap; i++) {
      const p = this.ps[i]; if (p.t > p.life && p.size === 0) continue;
      p.t += dt; if (p.t >= p.life) p.size = 0; else n++;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.1 && p.g > 0) { p.y = 0.1; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; }
      D.position.set(p.x, p.y, p.z); D.rotation.set(p.rot + p.t * 5, p.rot + p.t * 7, p.t * 4); D.scale.setScalar(p.size * Math.max(0, 1 - (p.t / p.life) ** 2)); D.updateMatrix(); this.mesh.setMatrixAt(i, D.matrix);
    }
    this.live = n; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
interface Anim { m: THREE.Mesh | THREE.Sprite; mat: THREE.MeshBasicMaterial | THREE.SpriteMaterial; t: number; dur: number; from: number; to: number; op: number }
interface Warn { o: THREE.Group; inner: THREE.Mesh; t: number; dur: number; kind: 'c' | 'l' }
export interface FloatText { x: number; y: number; z: number; s: string; color: string; size: number; t: number; crit: boolean; dx: number }

/** 무기 궤적 리본 */
export class Trail {
  mesh: THREE.Mesh; private n = 14; private pos: Float32Array; private col: Float32Array; private cnt = 0; private color = new THREE.Color(0xffffff);
  private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    this.pos = new Float32Array(this.n * 6); this.col = new Float32Array(this.n * 8);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    const idx: number[] = []; for (let i = 0; i < this.n - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
  }
  setColor(c: number) { this.color.set(c); }
  update(slot: THREE.Object3D, len: number, on: boolean) {
    if (!on) { this.cnt = 0; this.mesh.visible = false; return; }
    slot.updateWorldMatrix(true, false);
    this.a.set(0, len * 0.25, 0).applyMatrix4(slot.matrixWorld); this.b.set(0, len * 1.15, 0).applyMatrix4(slot.matrixWorld);
    if (!this.cnt) for (let i = 0; i < this.n; i++) { this.a.toArray(this.pos, i * 6); this.b.toArray(this.pos, i * 6 + 3); }
    this.pos.copyWithin(6, 0, (this.n - 1) * 6); this.a.toArray(this.pos, 0); this.b.toArray(this.pos, 3); this.cnt++;
    for (let i = 0; i < this.n; i++) { const al = (1 - i / (this.n - 1)) * 0.75; for (const k of [0, 1]) { this.color.toArray(this.col, i * 8 + k * 4); this.col[i * 8 + k * 4 + 3] = al * (k ? 1 : 0.25); } }
    const at = this.mesh.geometry.attributes; at.position.needsUpdate = true; at.color.needsUpdate = true; this.mesh.visible = this.cnt > 1;
  }
}
function starTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.translate(64, 64); x.fillStyle = '#fff'; x.beginPath();
  for (let i = 0; i < 20; i++) { const r = i % 2 ? 22 : i % 4 ? 46 : 62, a = i / 20 * TAU; x.lineTo(Math.sin(a) * r, Math.cos(a) * r); }
  x.fill(); return new THREE.CanvasTexture(c);
}

export class EffectSystem {
  private stars = new Pool(getStarGeo(), 220); private chips = new Pool(new THREE.BoxGeometry(1, 1, 1), 260);
  private rings: Anim[] = []; private hits: Anim[] = []; private warns: Warn[] = [];
  texts: FloatText[] = []; shakeV = 0;
  private ringGeo = new THREE.RingGeometry(0.8, 1, 40); private discGeo = new THREE.CircleGeometry(1, 36); private rectGeo = new THREE.PlaneGeometry(1, 1); private tex = starTex();
  constructor(private scene: THREE.Scene) {
    this.ringGeo.rotateX(-Math.PI / 2); this.discGeo.rotateX(-Math.PI / 2); this.rectGeo.rotateX(-Math.PI / 2); this.rectGeo.translate(0, 0, 0.5);
    scene.add(this.stars.mesh, this.chips.mesh);
  }
  burst(x: number, y: number, z: number, colors: readonly number[], n: number, shape: 'star' | 'chip' = 'chip', speed = 5, size = 0.2) {
    const pool = shape === 'star' ? this.stars : this.chips;
    if (save.set.quality === 'low') n = Math.ceil(n * 0.6);
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), s = rand(0.3, 1) * speed; pool.emit(x, y, z, Math.sin(a) * s, rand(0.2, 1) * speed, Math.cos(a) * s, rand(0.4, 0.9), size * rand(0.6, 1.2), pick(colors), 14); }
  }
  /** 천천히 떠오르는 입자 (연기, 먼지, 잎) */
  puff(x: number, y: number, z: number, color: number, n = 1, size = 0.35, up = 1.2) { for (let i = 0; i < n; i++) this.chips.emit(x + rand(-.4, .4), y, z + rand(-.4, .4), rand(-.6, .6), rand(.4, 1) * up, rand(-.6, .6), rand(.5, 1), size * rand(.6, 1.2), color, 0); }
  ring(x: number, z: number, r: number, color: number, dur = 0.45, y = 0.15) {
    let a = this.rings.find(q => q.t >= q.dur);
    if (!a) { if (this.rings.length > 16) return; const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); a = { m: new THREE.Mesh(this.ringGeo, mat), mat, t: 0, dur: 0, from: 0, to: 0, op: 0.8 }; this.scene.add(a.m); this.rings.push(a); }
    a.mat.color.set(color); a.m.position.set(x, y, z); Object.assign(a, { t: 0, dur, from: 0.3, to: r }); a.m.visible = true;
  }
  /** 솟구치는 속성 기둥 (바닥 고리 + 위로 뿜는 입자) */
  pillar(x: number, z: number, r: number, c1: number, c2: number, n = 14) {
    if (save.set.quality === 'low') n = Math.ceil(n * 0.5);
    this.ring(x, z, r, c1, 0.4, 0.2);
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), d = rand(0, r * 0.6); this.chips.emit(x + Math.sin(a) * d, 0.2, z + Math.cos(a) * d, rand(-.5, .5), rand(5, 11), rand(-.5, .5), rand(0.35, 0.7), rand(0.15, 0.32), i % 3 ? c1 : c2, 6); }
  }
  impact(x: number, y: number, z: number, color: number, size: number) {
    let a = this.hits.find(q => q.t >= q.dur);
    if (!a) { if (this.hits.length > 12) return; const mat = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false }); a = { m: new THREE.Sprite(mat), mat, t: 0, dur: 0, from: 0, to: 0, op: 1 }; this.scene.add(a.m); this.hits.push(a); }
    a.mat.color.set(color); (a.mat as THREE.SpriteMaterial).rotation = rand(0, 6); a.m.position.set(x, y, z); Object.assign(a, { t: 0, dur: 0.2, from: size * 0.4, to: size }); a.m.visible = true;
  }
  text(x: number, y: number, z: number, s: string, color: string, size = 24, crit = false) { if (this.texts.length > 40) this.texts.shift(); this.texts.push({ x, y, z, s, color, size, t: 0, crit, dx: rand(-22, 22) }); }
  private warn(kind: 'c' | 'l'): Warn {
    let w = this.warns.find(q => q.t >= q.dur && q.kind === kind);
    if (!w) {
      const o = new THREE.Group(), geo = kind === 'c' ? this.discGeo : this.rectGeo, mk = (op: number) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: op, depthWrite: false }));
      const outer = mk(0.28), inner = mk(0.42); inner.position.y = 0.01; o.add(outer, inner); this.scene.add(o); this.warns.push(w = { o, inner, t: 0, dur: 0, kind });
    }
    w.t = 0; w.o.visible = true; return w;
  }
  /** 위험 예고 원 / 직선 */
  warnCircle(x: number, z: number, r: number, dur: number) { const w = this.warn('c'); w.dur = dur; w.o.position.set(x, 0.09, z); w.o.scale.set(r, 1, r); }
  warnLine(x: number, z: number, yaw: number, len: number, width: number, dur: number) { const w = this.warn('l'); w.dur = dur; w.o.position.set(x, 0.09, z); w.o.rotation.y = yaw; w.o.scale.set(width, 1, len); }
  clearWarns() { for (const w of this.warns) { w.t = w.dur; w.o.visible = false; } }
  shake(v: number) { if (save.set.shake) this.shakeV = Math.max(this.shakeV, v); }
  update(dt: number) {
    this.stars.update(dt); this.chips.update(dt); this.shakeV = Math.max(0, this.shakeV - dt * 2.2 * Math.max(0.4, this.shakeV * 2));
    for (const l of [this.rings, this.hits]) for (const a of l) if (a.t < a.dur) { a.t += dt; const u = Math.min(1, a.t / a.dur), e = 1 - (1 - u) ** 3; a.m.scale.setScalar(a.from + (a.to - a.from) * e); a.mat.opacity = a.op * (1 - u); a.m.visible = u < 1; }
    for (const w of this.warns) if (w.t < w.dur) { w.t += dt; const u = Math.min(1, w.t / w.dur); if (w.kind === 'c') w.inner.scale.set(u, 1, u); else w.inner.scale.set(1, 1, u); w.o.visible = u < 1; }
    for (let i = this.texts.length - 1; i >= 0; i--) if ((this.texts[i].t += dt) > 0.95) this.texts.splice(i, 1);
  }
}
