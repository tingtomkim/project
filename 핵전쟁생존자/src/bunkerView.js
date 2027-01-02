// 2부 벙커 단면도: 시설, 물품, 사람이 실제 상태대로 보입니다.
import * as T from 'three';
import { Geo, GLOW, Person, dispose } from './geo.js';
import { ROLES } from './data.js';
import { forecast, radiation } from './shelter.js';

const SPOT = { rest: [-5.6, 0.2], farm: [5.5, 0.9], fix: [0.4, 0.4], power: [-2.3, 0.6] };
export class BunkerView {
  constructor(scene) {
    this.root = new T.Group(); scene.add(this.root); this.rigs = {}; this.t = 0;
    const g = new Geo();
    g.box(0x6b543f, 0, -9, -1, 60, 9, 10).box(0x6b543f, -19.3, 0, -1, 22, 6, 10).box(0x6b543f, 19.3, 0, -1, 22, 6, 10).box(0x7a6148, 0, 5.3, -1, 60, 2.4, 10).box(0x6f665a, 0, 7.7, -1, 60, 0.3, 10);
    for (let k = 0; k < 40; k++) g.ball([0x8a7458, 0x5a4634][k % 2], (k * 7.3 % 52) - 26, k % 2 ? 5.8 + k % 5 * 0.35 : -0.7 - k % 7 * 0.35, 4, 0.16 + k % 4 * 0.07);
    g.box(0x8c877d, 0, -0.3, -1, 16.6, 0.3, 8).box(0x7d8a86, 0, 0, -4.6, 16, 5, 0.3).box(0x716d66, -8.15, 0, -1, 0.3, 5.3, 8).box(0x716d66, 8.15, 0, -1, 0.3, 5.3, 8).box(0x716d66, 0, 5, -1, 16.6, 0.35, 8);
    g.box(0x5f6d6a, 0, 0, -4.42, 16, 1.2, 0.05); for (const x of [-4, 0, 4]) g.box(0x66736f, x, 0, -4.4, 0.25, 5, 0.12);
    g.cyl(0xa0683a, 0, 4.5, -4.1, 0.12, 0.01).add('cyl', 0xa0683a, 0, 4.55, -4.1, 0.1, 15.8, 0.1, 0, 0, Math.PI / 2).add('cyl', 0x586460, 0, 4.2, -4.15, 0.07, 15.8, 0.07, 0, 0, Math.PI / 2);
    // 출입 해치와 사다리
    g.box(0x3d4441, 2.9, 4.7, -2.6, 1.8, 0.4, 1.8); for (const s of [-0.4, 0.4]) g.box(0xb58a35, 2.9 + s, 0, -3.3, 0.1, 5, 0.1); for (let k = 0; k < 9; k++) g.box(0xb58a35, 2.9, 0.4 + k * 0.5, -3.3, 0.8, 0.08, 0.08);
    // 작업대, 라디오 자리
    g.box(0x8a5d38, 0.4, 0.8, -1, 2.4, 0.12, 1.1); for (const a of [-1, 1]) g.box(0x5b4130, 0.4 + a * 1.05, 0, -1, 0.12, 0.8, 0.9); g.box(0x5d6668, 1.1, 0.92, -1.2, 0.4, 0.3, 0.3).box(0xc9412f, 0, 0.92, -0.8, 0.5, 0.08, 0.12);
    // 폐허가 된 지상
    for (let k = 0; k < 17; k++) { const x = -26 + k * 3.3; g.box([0x4a3f3a, 0x5a4a40, 0x3e3835][k % 3], x, 8, -3.5 - k % 3, 2.3, 1.5 + (k * 53 % 7) * 0.75, 2); }
    this.root.add(g.mesh());
    this.lights = [-4, 4].map(x => { const b = new Geo().box(0xffe2a6, 0, 0, 0, 1.8, 0.1, 0.4).mesh(GLOW); b.position.set(x, 4.85, -0.8); b.material = new T.MeshBasicMaterial({ color: 0xffe2a6 }); this.root.add(b); const l = new T.PointLight(0xffd79a, 34, 15, 1.7); l.position.set(x, 4.1, 0.6); this.root.add(l); return { b, l }; });
    this.red = new T.PointLight(0xff3a20, 0, 18, 1.5); this.red.position.set(0, 4, 1); this.root.add(this.red);
    this.ash = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(240).map((_, i) => i % 3 === 0 ? Math.random() * 44 - 22 : i % 3 === 1 ? 8 + Math.random() * 9 : Math.random() * 6 - 2), 3)), new T.PointsMaterial({ color: 0xcfc4b4, size: 0.13 })); this.root.add(this.ash);
  }
  sync(s) {
    this.s = s; const key = JSON.stringify([s.build, s.broken, Object.values(s.res).map(Math.ceil)]);
    if (key !== this.key) { this.key = key; if (this.fac) { dispose(this.fac); this.fac.removeFromParent(); } this.fac = this.facilities(s); this.root.add(this.fac); }
    const here = s.people.filter(p => !p.away); for (const k in this.rigs) if (!here.some(p => p.role === k)) { dispose(this.rigs[k].root); this.rigs[k].root.removeFromParent(); delete this.rigs[k]; }
    const n = {}; for (const p of here) {
      const r = this.rigs[p.role] ??= Object.assign(new Person({ ...ROLES[p.role], long: p.role === 'family', hat: p.role === 'engineer' ? 0xf0b429 : p.role === 'soldier' ? 0x4d5a2f : 0 }), { x: 2.9, z: -1.6 });
      if (!r.root.parent) this.root.add(r.root); const i = n[p.job] = (n[p.job] ?? -1) + 1, q = SPOT[p.job]; r.job = p.job; r.i = i; r.sick = p.sick || p.hurt; r.tx = q[0] + (p.job === 'rest' ? i * 1.25 - 0.6 : i * 0.95); r.tz = q[1] + (i % 2) * 0.8;
    }
  }
  facilities(s) {
    const o = new T.Group(), g = new Geo(), L = new Geo(), B = s.build, R = s.res;
    // 침대
    for (let k = 0; k < (B.bed > 1 ? 2 : 1); k++) { const y = k * 1.5, c = B.bed ? [0, 0x3f7690, 0x9a4f3c, 0xc08a2d][B.bed] : 0x7b6b52; if (B.bed) g.box(0x6a4a32, -6.6, y + 0.35, -3.2, 2.3, 0.15, 1.5); g.box(0xe6dcc6, -6.6, y + (B.bed ? 0.5 : 0), -3.2, 2.2, 0.16, 1.4).box(c, -6.3, y + (B.bed ? 0.64 : 0.1), -3.2, 1.6, 0.14, 1.42).box(0xfff8e8, -7.4, y + (B.bed ? 0.66 : 0.14), -3.2, 0.45, 0.16, 0.9); }
    if (B.bed) for (const a of [-1.15, 1.15]) for (const b of [-0.7, 0.7]) g.box(0x4f3826, -6.6 + a, 0, -3.2 + b, 0.1, B.bed > 1 ? 2.7 : 0.8, 0.1);
    // 발전기
    if (B.gen) { const c = s.broken.gen ? 0x4b4644 : 0xc25a2a; g.box(0x3c4040, -2.4, 0, -3.2, 2.2, 0.25, 1.4).box(c, -2.4, 0.25, -3.2, 1.3 + B.gen * 0.22, 0.6 + B.gen * 0.28, 1.1).cyl(0x2b2b2b, -3.2, 0.8 + B.gen * 0.3, -3.3, 0.12, 1.8).box(0x23292a, -2.2, 0.5, -2.62, 0.7, 0.4, 0.05); (s.broken.gen ? g : L).box(s.broken.gen ? 0x772a20 : 0x7dffb0, -2.4, 0.6, -2.58, 0.14, 0.14, 0.04); }
    g.add('cyl', 0x2b2b2b, -2.3, 0.45, -0.35, 0.42, 0.1, 0.42, 0, 0, Math.PI / 2).box(0xc9412f, -2.3, 0.5, 0.3, 0.1, 0.1, 1.3).box(0x2b2b2b, -2.3, 0.95, 0.75, 0.25, 0.1, 0.4).box(0xc9412f, -2.3, 0.1, 0.75, 0.08, 0.85, 0.08).box(0x2b2b2b, -2.3, 1.2, -0.05, 0.7, 0.07, 0.07).box(0xc9412f, -2.3, 0.5, 0, 0.08, 0.7, 0.08);
    // 배터리 잔량
    for (let k = 0; k < 6; k++) (k < R.power / 6 ? L : g).box(k < R.power / 6 ? 0xffc93c : 0x333736, -0.9 + k * 0.24, 2.2, -4.35, 0.18, 0.7, 0.1);
    // 정수기
    if (B.pur) { const c = s.broken.pur ? 0x5d6260 : 0x4fa3bd; for (let k = 0; k < B.pur; k++) g.cyl(0xd6dcd8, 4.6 + k * 0.85, 0, -3.6, 0.38, 0.35).cyl(c, 4.6 + k * 0.85, 0.35, -3.6, 0.34, 1.5).cyl(0xd6dcd8, 4.6 + k * 0.85, 1.85, -3.6, 0.38, 0.2); }
    // 농장
    if (B.farm) for (let k = 0; k < B.farm; k++) { const z = -1.9 + k * 0.9 - (B.farm > 2 ? 0.6 : 0), dead = s.broken.farm; g.box(0x7a5232, 6, 0, z, 3, 0.45, 0.7).box(0x3a2a1e, 6, 0.45, z, 2.8, 0.05, 0.55); for (let i = 0; i < 6; i++) { const x = 4.85 + i * 0.46; g.add('cone', dead ? 0x8a7a45 : 0x5fa23e, x, 0.72, z, 0.2, 0.5, 0.2); if (!dead && i % 2) g.ball(0xe2452f, x + 0.12, 0.75, z + 0.16, 0.1); } if (!dead && !k) L.box(0xd59bff, 6, 2.6, -1.6, 3, 0.06, 0.15); }
    // 창고 선반: 남은 물과 식량만큼
    g.box(0x5b4a38, -5.1, 2.55, -4.2, 4.6, 0.08, 0.7).box(0x5b4a38, 0.9, 1.4, -4.2, 2.2, 0.08, 0.6);
    for (let k = 0; k < Math.min(18, Math.ceil(R.water / 2)); k++) g.cyl(0x6bbbe0, -7.1 + k % 9 * 0.27, 2.63, -4.35 + Math.floor(k / 9) * 0.3, 0.1, 0.36);
    for (let k = 0; k < Math.min(20, Math.ceil(R.food / 2)); k++) g.cyl([0xc9412f, 0xe0b23c, 0x5f9150][k % 3], -4.5 + k % 5 * 0.3, 2.63 + Math.floor(k / 10) * 0.24, -4.35 + Math.floor(k / 5) % 2 * 0.3, 0.12, 0.22);
    for (let k = 0; k < Math.min(4, R.medkit); k++) g.box(0xf2f2ee, 0.1 + k * 0.45, 1.48, -4.2, 0.38, 0.3, 0.3).box(0xd23a2e, 0.1 + k * 0.45, 1.53, -4.04, 0.2, 0.07, 0.02).box(0xd23a2e, 0.1 + k * 0.45, 1.47 + 0.05, -4.04, 0.07, 0.2, 0.02);
    for (let k = 0; k < Math.min(6, R.parts / 2); k++) g.box([0x8a8f8c, 0xb58a35][k % 2], 1.9 + k % 3 * 0.35, Math.floor(k / 3) * 0.3, -0.3, 0.3, 0.28, 0.3, k);
    if (R.radio) g.box(0x7a3b2c, -0.2, 0.92, -1.25, 0.6, 0.4, 0.25).box(0xe7ddc8, -0.3, 1, -1.11, 0.25, 0.22, 0.02).box(0x222222, 0.05, 1.3, -1.25, 0.03, 0.7, 0.03);
    o.add(g.mesh(), L.mesh(GLOW)); return o;
  }
  update(dt) {
    const s = this.s; if (!s) return; this.t += dt; const lit = s.res.power > 0;
    for (const { b, l } of this.lights) { const f = lit ? (Math.sin(this.t * 31) > 0.985 ? 0.5 : 1) : 0; l.intensity = 34 * f + (lit ? 0 : s.res.light ? 9 : 2); b.material.color.setHex(f > 0.6 ? 0xffe2a6 : 0x4a453c); } this.red.intensity = lit ? 0 : 14 + Math.sin(this.t * 4) * 9;
    for (const k in this.rigs) {
      const r = this.rigs[k], dx = r.tx - r.x, dz = r.tz - r.z, d = Math.hypot(dx, dz); let v = 0, mode = '';
      if (d > 0.08) { v = 2.4; const q = Math.min(d, v * dt); r.x += dx / d * q; r.z += dz / d * q; r.turn(Math.atan2(dx, dz), dt); }
      else { mode = { farm: 'search', fix: 'search', power: 'pedal' }[r.job] || ''; if (r.job === 'power' && r.i) mode = 'search'; r.turn(r.job === 'rest' ? 0.3 : Math.PI, dt); }
      let y = 0; if (d <= 0.08 && r.job === 'power' && !r.i) y = 0.4; r.root.position.set(r.x, y, d <= 0.08 && r.job === 'power' && !r.i ? 0.75 : r.z); r.update(dt, v, mode); if (r.sick && !v) r.root.rotation.x = 0.25;
    }
    const a = this.ash.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 0.8; if (y < 8) y += 9; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(this.t + i) * dt * 0.3); } a.needsUpdate = true; this.ash.material.opacity = radiation(s) / 100;
  }
  cam(c) { const A = c.aspect, t = Math.tan(c.fov * Math.PI / 360), d = Math.max(8.8 / (t * A), 5.6 / t) + 2; c.position.set(0, 4.3 + d * 0.06, d); c.lookAt(0, c.aspect < 1.3 ? 3.5 : 3.9, 0); }
  dispose() { dispose(this.root); this.root.removeFromParent(); }
}
