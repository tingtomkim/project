import * as T from 'three';
import { RAINBOW, MISSION } from '../../data/learn';
import type { Game } from '../core/Game';

const N = 46;

/** 무지개 변신: 발자국 무지개길, 하늘 무지개, 몸 색 변화, 빨라짐, 경험치 2배 */
export class Rainbow {
  group = new T.Group(); t = 0;
  private trail: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; private pos: T.BufferAttribute;
  private hist: { x: number; z: number; h: number; w: number; y: number }[] = []; private acc = 0; private hue = 0;
  private arch = new T.Group(); private archMat: T.MeshBasicMaterial[] = []; private col = new T.Color();
  constructor(private g: Game) {
    const geo = new T.BufferGeometry(), col: number[] = [], idx: number[] = [];
    this.pos = new T.BufferAttribute(new Float32Array(N * 14 * 3), 3); this.pos.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < N; i++) for (let b = 0; b < 7; b++) { this.col.set(RAINBOW[b]); for (let k = 0; k < 2; k++) col.push(this.col.r, this.col.g, this.col.b); if (i < N - 1) { const a = i * 14 + b * 2, c = a + 14; idx.push(a, a + 1, c, c, a + 1, c + 1); } }
    geo.setAttribute('position', this.pos); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
    this.trail = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })); this.trail.frustumCulled = false; this.trail.renderOrder = 1; this.trail.visible = false;
    RAINBOW.forEach((c, i) => { const m = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false }); this.archMat.push(m); this.arch.add(new T.Mesh(new T.TorusGeometry(92 - i * 4, 2.1, 6, 64, Math.PI), m)); });
    this.arch.visible = false; this.group.add(this.trail, this.arch);
  }
  get active() { return this.t > 0; }
  get ratio() { return Math.max(0, this.t / MISSION.rainbowSec); }
  start() {
    const p = this.g.player, yaw = this.g.cam.yaw; this.t = MISSION.rainbowSec; this.hist = [];
    this.arch.position.set(p.x + Math.sin(yaw) * 130, -4, p.z + Math.cos(yaw) * 130); this.arch.rotation.y = yaw; this.arch.visible = true;
    RAINBOW.forEach((c, i) => this.g.fx.ring(p.x, p.z, p.H * (1.5 + i * .7), c, .6 + i * .12));
  }
  update(dt: number) {
    const p = this.g.player, on = this.active; this.t = Math.max(0, this.t - dt);
    const fade = on ? Math.min(1, this.t, MISSION.rainbowSec - this.t) : 0;
    for (const m of this.archMat) m.opacity += (fade * .6 - m.opacity) * Math.min(1, dt * 3);
    this.arch.visible = this.archMat[0].opacity > .01;
    p.rainbowMul = on ? 1.3 : 1;
    if (on) {
      this.hue = (this.hue + dt * .55) % 1; this.col.setHSL(this.hue, 1, .5).multiplyScalar(.45); p.model.tint(this.col);
      if (Math.random() < dt * 40) this.g.fx.sparks(p.x, p.y + p.H * .5, p.z, 2, .2 + p.H * .08, RAINBOW[Math.floor(Math.random() * 7)], p.H * 1.2, 1.2, 2);
      if (this.t === 0) p.model.tint(this.col.set(0));
    }
    // 무지개길
    this.acc += dt;
    if (this.acc > .05) { this.acc = 0; if (on) this.hist.unshift({ x: p.x, z: p.z, h: p.heading, w: p.H * .75, y: .1 + p.y }); else this.hist.pop(); if (this.hist.length > N) this.hist.length = N; }
    const n = this.hist.length; this.trail.visible = n > 1; if (n < 2) return;
    for (let i = 0; i < N; i++) {
      const q = i === 0 && on ? { x: p.x, z: p.z, h: p.heading, w: p.H * .75, y: .1 + p.y } : this.hist[Math.min(i, n - 1)], w = q.w * (1 - i / N * .5), cx = Math.cos(q.h), cz = -Math.sin(q.h);
      for (let b = 0; b < 7; b++) for (let k = 0; k < 2; k++) { const o = ((b + k) / 7 * 2 - 1) * w; this.pos.setXYZ(i * 14 + b * 2 + k, q.x + cx * o, q.y, q.z + cz * o); }
    }
    this.pos.needsUpdate = true;
  }
  clear() { if (this.t > 0) this.g.player?.model.tint(this.col.set(0)); this.t = 0; this.hist = []; this.trail.visible = false; this.arch.visible = false; for (const m of this.archMat) m.opacity = 0; if (this.g.player) this.g.player.rainbowMul = 1; }
}
