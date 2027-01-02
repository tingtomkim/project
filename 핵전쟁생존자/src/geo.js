// 색 입힌 도형을 하나로 합쳐 그리기 횟수를 줄이는 도구 + 글자판 + 사람
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const MAT = new T.MeshLambertMaterial({ vertexColors: true });
export const GLOW = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const base = {
  box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 12), cone: new T.ConeGeometry(1, 1, 8),
  ball: new T.IcosahedronGeometry(1, 1), cap: new T.CapsuleGeometry(1, 1, 3, 10), smooth: new T.SphereGeometry(1, 14, 10),
};
for (const k in base) { base[k].deleteAttribute('uv'); if (base[k].index) base[k] = base[k].toNonIndexed(); }
const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color();

export class Geo {
  list = [];
  add(kind, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    const g = base[kind].clone(); m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(sx, sy, sz)); g.applyMatrix4(m);
    c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3)); this.list.push(g); return this;
  }
  // 바닥 가운데가 (x, y, z) 인 상자
  box(color, x, y, z, w, h, d, ry = 0) { return this.add('box', color, x, y + h / 2, z, w, h, d, 0, ry); }
  cyl(color, x, y, z, r, h, rx = 0, rz = 0) { return this.add('cyl', color, x, y + h / 2, z, r, h, r, rx, 0, rz); }
  ball(color, x, y, z, r, ry = r) { return this.add('ball', color, x, y, z, r, ry, r); }
  mesh(mat = MAT, cast = true) {
    if (!this.list.length) return new T.Group();
    const o = new T.Mesh(mergeGeometries(this.list), mat); this.list = []; o.castShadow = cast && mat === MAT; o.receiveShadow = mat === MAT; return o;
  }
}

export function label(text, { bg = '#1a1614', fg = '#fff3dc', size = 1, top = true } = {}) {
  const cv = document.createElement('canvas'), x = cv.getContext('2d'), F = '44px Jua, "Malgun Gothic", sans-serif'; x.font = F;
  const w = Math.ceil(x.measureText(text).width) + 44; cv.width = w; cv.height = 68; x.font = F;
  x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, 64, 16); x.fill(); x.fillStyle = fg; x.textBaseline = 'middle'; x.fillText(text, 22, 37);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: !top, transparent: true, fog: false, toneMapped: false })); s.scale.set(w / 68 * size, size, 1); s.renderOrder = 9; return s;
}
export function dispose(root) {
  root.traverse(o => { o.geometry?.dispose(); if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); } });
}

// 사람: 팔다리가 움직이는 단순한 인형
export class Person {
  constructor({ shirt = 0x2f6f8f, hair = 0x3a2a20, pants = 0x3b4350, skin = 0xf0c39c, pack = 0, hat = 0, scarf = 0, long = false }) {
    const root = this.root = new T.Group(), part = (g, x, y) => { const o = g.mesh(); o.position.set(x, y, 0); root.add(o); return o; };
    const b = new Geo().add('cap', shirt, 0, 1.0, 0, 0.27, 0.34, 0.2).add('smooth', skin, 0, 1.68, 0, 0.27, 0.29, 0.27)
      .add('smooth', hair, 0, 1.77, -0.05, 0.3, 0.26, 0.29).add('box', skin, 0, 1.66, 0.27, 0.06, 0.07, 0.06);
    for (const s of [-1, 1]) b.add('smooth', 0x1c1715, s * 0.1, 1.7, 0.25, 0.033, 0.045, 0.02);
    if (long) b.add('cap', hair, 0, 1.55, -0.2, 0.2, 0.2, 0.1);
    if (hat) b.add('cyl', hat, 0, 1.92, 0, 0.3, 0.16, 0.3).add('cyl', hat, 0, 1.85, 0.16, 0.25, 0.04, 0.25);
    if (scarf) b.add('cyl', scarf, 0, 1.44, 0, 0.24, 0.16, 0.22).add('box', scarf, 0, 1.6, 0.18, 0.44, 0.17, 0.2);
    if (pack) b.add('box', pack, 0, 1.08, -0.32, 0.46, 0.58, 0.28).add('box', 0x3a3324, 0, 1.0, -0.48, 0.32, 0.24, 0.08).add('cyl', 0x8a6f4c, 0, 1.44, -0.33, 0.1, 0.5, 0.1, 0, 0, Math.PI / 2);
    this.body = part(b, 0, 0);
    const arm = () => new Geo().add('cap', shirt, 0, -0.14, 0, 0.085, 0.17, 0.085).add('cap', skin, 0, -0.4, 0, 0.07, 0.1, 0.07);
    const leg = () => new Geo().add('cap', pants, 0, -0.26, 0, 0.11, 0.24, 0.11).add('box', 0x2b211c, 0, -0.6, 0.05, 0.18, 0.13, 0.3);
    this.al = part(arm(), -0.36, 1.32); this.ar = part(arm(), 0.36, 1.32); this.ll = part(leg(), -0.14, 0.68); this.lr = part(leg(), 0.14, 0.68);
    this.t = Math.random() * 6; this.face = 0;
  }
  // mode: '' | 'search' | 'down' | 'pedal' | 'lie' | 'wave'
  update(dt, speed = 0, mode = '') {
    this.t += dt * (speed > 0.2 ? 4 + speed * 1.5 : 2);
    const s = Math.sin(this.t), w = speed > 0.2 ? Math.min(1, 0.35 + speed * 0.1) : 0;
    this.ll.rotation.x = s * w; this.lr.rotation.x = -s * w; this.al.rotation.x = -s * w; this.ar.rotation.x = s * w; this.al.rotation.z = -0.12; this.ar.rotation.z = 0.12;
    this.body.position.y = w ? Math.abs(s) * 0.05 : Math.sin(this.t) * 0.012;
    if (mode === 'search') { this.al.rotation.x = -1.3 + Math.sin(this.t * 6) * 0.35; this.ar.rotation.x = -1.3 - Math.sin(this.t * 6) * 0.35; }
    if (mode === 'pedal') { this.ll.rotation.x = -0.8 + Math.sin(this.t * 4) * 0.5; this.lr.rotation.x = -0.8 - Math.sin(this.t * 4) * 0.5; this.al.rotation.x = this.ar.rotation.x = -1.1; }
    if (mode === 'wave') { this.ar.rotation.x = 0; this.ar.rotation.z = 2.5 + Math.sin(this.t * 4) * 0.35; }
    this.root.rotation.set(mode === 'down' || mode === 'lie' ? -Math.PI / 2 : 0, this.face, 0, 'YXZ');
  }
  turn(a, dt) { let d = (a - this.face + Math.PI * 3) % (Math.PI * 2) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; this.face += d * Math.min(1, dt * 12); }
}
