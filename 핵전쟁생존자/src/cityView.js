// 도시를 3D로 그리기
import * as T from 'three';
import { Geo, GLOW, label, dispose } from './geo.js';
import { B, R, N, SIZE } from './world.js';

const SIGN = { mart: ['마트', '#c9372c'], pharm: ['약국', '#1f7a4d'], army: ['군수품 창고', '#4d5a2f'], tool: ['철물점', '#b0641a'] };
const WALLC = { mart: 0xd8cdb8, pharm: 0xdfe5dc, army: 0x6c7553, tool: 0xc8a06c, house: [0xd9b08c, 0xc98f77, 0xb9c0a8, 0xd8c69a] };
const ROOFC = { mart: 0x8f4036, pharm: 0x3c7a5a, army: 0x4b5339, tool: 0x8a5526, house: [0x8c3f30, 0x5d4a44, 0x6a5238, 0x46555c] };
const FLOOR = { mart: 0xb9b3a4, pharm: 0xc9d3cd, army: 0x77776a, tool: 0x8d7a62, house: 0xa9794f };
const of = (v, h) => Array.isArray(v) ? v[Math.floor(h * v.length)] : v;

export class CityView {
  constructor(world) {
    this.world = world; this.root = new T.Group(); this.fires = []; this.b = [];
    this.ground(); this.props(); world.buildings.forEach(b => this.building(b)); this.bunker();
  }
  ground() {
    const g = new Geo(), C = SIZE / 2;
    g.box(0x4b4d52, C, -0.5, C, SIZE, 0.5, SIZE);
    for (const [x, z, w, d] of [[C, -30, SIZE + 120, 60], [C, SIZE + 30, SIZE + 120, 60], [-30, C, 60, SIZE], [SIZE + 30, C, 60, SIZE]]) g.box(0x594c38, x, -0.5, z, w, 0.45, d);
    for (const c of this.world.blocks) {
      const x = c.x + B / 2, z = c.z + B / 2, yard = { homes: 0x6f8250, park: 0x62803f, bunker: 0x6b6a45, army: 0x7c7358, mart: 0x5a5551, shops: 0x8b8171, tower: 0x857d72 }[c.kind];
      g.box(0x9a9082, x, 0, z, B, 0.06, B); g.box(yard, x, 0, z, B - 2.4, 0.08, B - 2.4);
      if (c.kind === 'mart') for (let k = 0; k < 6; k++) g.box(0xcfc7b4, c.x + 3 + k * 4.4, 0.08, c.z + 23.5, 0.12, 0.02, 5);
      if (c.kind === 'homes') { g.box(0xa89a80, c.x + 7.5, 0.08, c.z + 1, 2, 0.02, 2); g.box(0xa89a80, c.x + 20.5, 0.08, c.z + 27, 2, 0.02, 2); }
      if (c.kind === 'park') g.add('cyl', 0x4f7480, x, 0.07, z + 1, 3.4, 0.08, 2.6);
    }
    for (let k = 0; k <= N; k++) for (let a = R + 2; a < SIZE - R; a += 4) {
      if ((a % (B + R)) < R) continue;
      const L = k * (B + R) + R / 2; g.box(0xc7a04a, L, 0, a, 0.16, 0.02, 1.8); g.box(0xc7a04a, a, 0, L, 1.8, 0.02, 0.16);
    }
    for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) for (let s = 0; s < 6; s++) { // 횡단보도
      g.box(0xb8b0a2, i * (B + R) + 1.2 + s * 1.1, 0, j * (B + R) + R + 1.3, 0.6, 0.025, 2); g.box(0xb8b0a2, j * (B + R) + R + 1.3, 0, i * (B + R) + 1.2 + s * 1.1, 2, 0.025, 0.6);
    }
    this.root.add(g.mesh(undefined, false));
    // 멀리 보이는 폐허 도시
    const f = new Geo();
    for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2, d = SIZE * 0.62 + 18 + (k * 37 % 30), h = 6 + (k * 53 % 24); const x = C + Math.cos(a) * d * 1.15, z = C + Math.sin(a) * d * 1.15; if (z < SIZE + 6) f.box([0x4a3f3a, 0x54463d, 0x3e3835][k % 3], x, 0, z, 6 + k % 5, h, 6 + k % 7); }
    this.root.add(f.mesh(undefined, false));
  }
  props() {
    const cell = {}; // 시야 밖은 그리지 않도록 구역별로 합침
    for (const p of this.world.props) {
      const key = `${Math.floor(p.x / 36)},${Math.floor(p.z / 36)}`, g = cell[key] ??= new Geo(), { x, z, v } = p;
      if (p.kind === 'tree') {
        const s = 0.85 + v * 0.5; g.cyl(0x5b4130, x, 0, z, 0.2 * s, 2 * s);
        const c = [0x5f7a35, 0x77803a, 0xa3742c, 0x4f6c38][Math.floor(v * 4)]; g.ball(c, x, 2.7 * s, z, 1.25 * s).ball(c, x + 0.6 * s, 2.2 * s, z + 0.3, 0.8 * s).ball(c, x - 0.6 * s, 2.3 * s, z - 0.2, 0.85 * s);
      } else if (p.kind === 'car' || p.kind === 'truck') {
        const t = p.kind === 'truck', c = p.burn ? 0x352f2c : t ? 0x56613a : [0xa63a2e, 0x3d6b86, 0xd1b04b, 0xd8d3c6, 0x5d6e62][Math.floor(v * 5)];
        const hor = p.hw > p.hd, L = (hor ? p.hw : p.hd) * 2, W = (hor ? p.hd : p.hw) * 2, bx = (col, a, y, l, h, ww) => hor ? g.box(col, x + a, y, z, l, h, ww) : g.box(col, x, y, z + a, ww, h, l);
        bx(c, 0, 0.35, L, t ? 0.7 : 0.55, W * 0.95); bx(0x22262a, t ? L * 0.3 : -0.1, t ? 1.05 : 0.9, t ? L * 0.28 : L * 0.5, t ? 0.85 : 0.5, W * 0.82); bx(c, t ? -L * 0.18 : -0.1, t ? 1.05 : 1.38, t ? L * 0.58 : L * 0.44, t ? 1.2 : 0.08, W * (t ? 0.95 : 0.78));
        for (const a of [-1, 1]) for (const s of [-1, 1]) { const wx = hor ? x + a * L * 0.32 : x + s * W * 0.45, wz = hor ? z + s * W * 0.45 : z + a * L * 0.32; hor ? g.cyl(0x181614, wx, 0.25, wz, 0.34, 0.22, Math.PI / 2) : g.cyl(0x181614, wx, 0.25, wz, 0.34, 0.22, 0, Math.PI / 2); }
        for (const s of [-1, 1]) hor ? g.box(0xffe2a0, x + L / 2, 0.55, z + s * W * 0.3, 0.06, 0.16, 0.28) : g.box(0xffe2a0, x + s * W * 0.3, 0.55, z + L / 2, 0.28, 0.16, 0.06);
        if (p.burn) this.fires.push({ x, z, y: 1.1 });
      } else if (p.kind === 'rubble') for (let k = 0; k < 9; k++) g.box([0x8a8077, 0x6f665f, 0x9a5a48][k % 3], x + Math.sin(k * 2.4 + v * 9) * 0.95, 0, z + Math.cos(k * 3.1) * 0.95, 0.5 + k % 3 * 0.3, 0.3 + (k * 7 % 5) * 0.18, 0.5 + k % 2 * 0.4, k);
      else if (p.kind === 'bench') g.box(0x8a5d38, x, 0.4, z, 2, 0.1, 0.5).box(0x8a5d38, x, 0.55, z - 0.25, 2, 0.4, 0.08).box(0x333, x - 0.8, 0, z, 0.1, 0.4, 0.45).box(0x333, x + 0.8, 0, z, 0.1, 0.4, 0.45);
      else for (let k = 0; k < 7; k++) g.add('cap', 0xa08c60, x - 1.15 + (k % 4) * 0.75 + (k > 3 ? 0.38 : 0), 0.22 + (k > 3 ? 0.36 : 0), z, 0.2, 0.3, 0.26, 0, 0, Math.PI / 2);
    }
    const lamp = new Geo(), bulb = new Geo();
    for (const c of this.world.blocks) for (const [a, b, s] of [[0.5, 9, -1], [B - 0.5, 19, 1]]) { const x = c.x + a, z = c.z + b; lamp.cyl(0x2e2c2b, x, 0, z, 0.08, 4.2).box(0x2e2c2b, x + s * 0.6, 4.1, z, 1.3, 0.1, 0.12); bulb.box(0xffcf7a, x + s * 1.1, 4.0, z, 0.4, 0.1, 0.22); }
    for (const k in cell) this.root.add(cell[k].mesh()); this.root.add(lamp.mesh(), bulb.mesh(GLOW));
  }
  building(b) {
    const G = new T.Group(), g = new Geo(), cx = b.x + b.w / 2, cz = b.z + b.d / 2, v = { b, tall: new T.Group(), roof: new T.Group(), open: 0 };
    if (b.type === 'tower') {
      const c = [0x8d8278, 0x77706f, 0x9a8468, 0x6d7674][Math.floor(b.hue * 4)]; g.box(c, cx, 0, cz, b.w, b.h, b.d).box(0x4a4440, cx, b.h, cz, b.w + 0.4, 0.4, b.d + 0.4).box(0x5b544f, cx - 4, b.h + 0.4, cz - 2, 4, 1.6, 4).box(0x2e2a28, cx, 0, b.z + b.d, 3, 2.4, 0.1);
      const lit = new Geo();
      for (let y = 1.2; y < b.h - 1; y += 2.2) for (let k = 0; k < 7; k++) { if (y < 2 && k === 3) continue; const on = (k * 7 + y * 13 + b.hue * 99) % 5 < 0.9; (on ? lit : g).box(on ? 0xffc566 : 0x2b3136, b.x + 1.9 + k * 2.7, y, b.z + b.d, 1.5, 1.2, 0.12); }
      v.tall.add(g.mesh(), lit.mesh(GLOW)); G.add(v.tall);
    } else {
      const wc = of(WALLC[b.type], b.hue), rc = of(ROOFC[b.type], b.hue);
      const fl = new Geo().box(FLOOR[b.type], cx, 0.08, cz, b.w, 0.04, b.d); G.add(fl.mesh(undefined, false));
      for (const s of b.walls) { g.box(wc, s.x + s.w / 2, 0, s.z + s.d / 2, s.w, b.h, s.d); g.box(rc, s.x + s.w / 2, 0, s.z + s.d / 2, s.w + 0.1, 0.5, s.d + 0.1); }
      // 창문
      for (const s of b.walls) { const hor = s.w > s.d, L = hor ? s.w : s.d; for (let a = 1.6; a < L - 1; a += 3) hor ? g.box(0x35505c, s.x + a, 1.2, s.z + s.d / 2, 1.2, 1.1, s.d + 0.08) : g.box(0x35505c, s.x + s.w / 2, 1.2, s.z + a, s.w + 0.08, 1.1, 1.2); }
      v.tall.add(g.mesh()); G.add(v.tall);
      const r = new Geo();
      if (b.type === 'house') { // 박공지붕
        const h = 1.9, L = b.w + 1, D = b.d / 2 + 0.6, a = Math.atan2(h, D), len = Math.hypot(h, D);
        for (const s of [-1, 1]) r.add('box', rc, cx, b.h + h / 2, cz + s * D / 2, L, 0.22, len + 0.15, s * a);
        for (const s of [-1, 1]) for (let k = 0; k < 5; k++) r.box(wc, cx + s * (b.w / 2 - 0.2), b.h + k * 0.3, cz, 0.36, 0.3, b.d * (1 - (k + 1) / 6.3) - 0.1);
        r.box(0x7a5548, cx + b.w * 0.25, b.h + 0.8, cz - 1.6, 0.9, 1.9, 0.9);
      } else {
        r.box(rc, cx, b.h, cz, b.w + 0.5, 0.35, b.d + 0.5).box(0x6b645c, cx, b.h + 0.35, cz, b.w - 0.6, 0.06, b.d - 0.6);
        for (const [a, c] of [[-0.25, -0.2], [0.28, 0.22]]) r.box(0x8f8a82, cx + b.w * a, b.h + 0.4, cz + b.d * c, 1.8, 0.9, 1.5).cyl(0x55504b, cx + b.w * a, b.h + 1.3, cz + b.d * c, 0.5, 0.08);
      }
      // 출입구 차양
      for (const s of b.doors) { const o = { n: [cx, b.z - 0.5, 3.8, 1.2], s: [cx, b.z + b.d + 0.5, 3.8, 1.2], w: [b.x - 0.5, cz, 1.2, 3.8], e: [b.x + b.w + 0.5, cz, 1.2, 3.8] }[s]; r.box(rc, o[0], 2.5, o[1], o[2], 0.16, o[3]); }
      v.roof.add(r.mesh());
      if (SIGN[b.type]) { const t = label(SIGN[b.type][0], { bg: SIGN[b.type][1], size: 1.7, top: false }); t.position.set(cx, b.h + 2, cz + b.d / 2); v.roof.add(t); }
      G.add(v.roof);
      const f = new Geo(); for (const s of b.furn) this.furniture(f, s); G.add(f.mesh());
    }
    this.root.add(G); this.b.push(v);
  }
  furniture(g, s) {
    const x = s.x + s.w / 2, z = s.z + s.d / 2, w = s.w, d = s.d, hor = w >= d, k = Math.round(x * 7 + z * 3);
    const goods = (y, n) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n - 0.5, c = [0xc9412f, 0x3f86a8, 0xe0b23c, 0x5f9150, 0xe9e2d0][(k + i * 3) % 5]; for (const q of [-0.24, 0.24]) g.box(c, hor ? x + a * w * 0.92 : x + q * w, y, hor ? z + q * d : z + a * d * 0.92, 0.3, 0.3, 0.3); } };
    const L = Math.max(w, d);
    if (s.look === 'shelf') { const c = 0x8f8a80; for (const y of [0.1, 0.65, 1.2]) { g.box(c, x, y, z, w, 0.08, d); goods(y + 0.08, Math.floor(L / 0.55)); } hor ? g.box(0x6d675f, x, 0, z, w, 1.6, 0.08) : g.box(0x6d675f, x, 0, z, 0.08, 1.6, d); }
    else if (s.look === 'rack') { for (const y of [0.3, 0.95, 1.5]) { g.box(0x50534e, x, y, z, w, 0.07, d); } goods(0.37, 2); goods(1.02, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0x3c3e3b, x + a * (w / 2 - 0.05), 0, z + b * (d / 2 - 0.05), 0.08, 1.6, 0.08); }
    else if (s.look === 'fridge') { g.box(0xdfe4e3, x, 0, z, w, 1.8, d); hor ? g.box(0x5d93a6, x, 0.4, z, w * 0.84, 1.2, d + 0.06) : g.box(0x5d93a6, x, 0.4, z, w + 0.06, 1.2, d * 0.84); }
    else if (s.look === 'crate') { g.box(0x7b6a3e, x, 0, z, w, 0.9, d).box(0x5b4e2c, x, 0.9, z, w + 0.06, 0.08, d + 0.06); g.box(0x8a7747, x - w * 0.18, 0.98, z, w * 0.45, 0.55, d * 0.8).box(0xd8c98e, x + w * 0.25, 0.98, z, w * 0.18, 0.2, d * 0.4); }
    else if (s.look === 'locker') { g.box(0x58707a, x, 0, z, w, 1.9, d); for (const a of [-0.25, 0.25]) hor ? g.box(0x6c8792, x + a * w, 0.1, z, w * 0.44, 1.7, d + 0.05) : g.box(0x6c8792, x, 0.1, z + a * d, w + 0.05, 1.7, d * 0.44); }
    else if (s.look === 'drawer') { g.box(0x8a5a35, x, 0, z, w, 1, d); for (const y of [0.1, 0.4, 0.7]) hor ? g.box(0xa9744a, x, y, z, w * 0.9, 0.24, d + 0.05) : g.box(0xa9744a, x, y, z, w + 0.05, 0.24, d * 0.9); g.box(0xe8c77a, x, 1, z, 0.3, 0.45, 0.3); }
    else if (s.look === 'sofa') g.box(0x8a4a3a, x, 0, z, w, 0.5, d).box(0x9d5a48, x, 0.5, z, w * (hor ? 1 : 0.4), 0.4, d * (hor ? 0.4 : 1));
    else g.box(0x9a6a40, x, 0.65, z, w, 0.1, d).box(0x7a5232, x, 0, z, 0.3, 0.65, 0.3).box(0xe7ddc8, x + 0.2, 0.75, z, 0.4, 0.05, 0.4);
  }
  bunker() {
    const { x, z } = this.world.bunker, g = new Geo(), y = z - 5.2;
    g.box(0x8a857b, x, 0, y, 6, 2.9, 4.6).box(0x6c675f, x, 2.9, y, 6.6, 0.4, 5.2).box(0x5f7036, x, 3.3, y - 0.3, 5.4, 0.3, 4).box(0x2a2624, x, 0, y + 2.3, 3.4, 2.5, 0.12);
    for (let k = -2; k < 3; k++) g.box(k % 2 ? 0x231f1d : 0xf0b429, x + k * 0.74, 2.5, y + 2.36, 0.74, 0.3, 0.1);
    g.cyl(0x77716a, x + 2, 3.3, y - 1, 0.3, 1.2).ball(0x77716a, x + 2, 4.6, y - 1, 0.45, 0.25).cyl(0x3a3634, x - 2.2, 3.3, y, 0.05, 3);
    this.root.add(g.mesh());
    const door = new Geo(); door.box(0x59665f, 0, 0, 0, 3.2, 2.4, 0.3).cyl(0xc9a13a, 0, 1.1, 0.2, 0.5, 0.1, Math.PI / 2).box(0x3e4843, 0, 1.15, 0.25, 0.9, 0.1, 0.1).box(0x3e4843, 0, 0.75, 0.25, 0.1, 0.9, 0.1);
    this.door = door.mesh(); this.door.position.set(x + 3.1, 0, y + 2.5); this.root.add(this.door);
    const ring = new T.Mesh(new T.RingGeometry(this.world.bunker.r - 0.3, this.world.bunker.r, 48), new T.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.75, depthWrite: false, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.12, z); this.root.add(ring); this.ring = ring;
    const s = label('지하 벙커', { bg: '#ffc93c', fg: '#231a12', size: 1.1, top: false }); s.position.set(x, 3.7, y + 2.7); this.root.add(s);
    this.lamp = new T.Mesh(new T.SphereGeometry(0.28, 10, 8), new T.MeshBasicMaterial({ color: 0xff4020 })); this.lamp.position.set(x - 2.2, 6.4, y); this.root.add(this.lamp);
  }
  // 건물 안에 있거나 뒤에 가려지면 지붕을 걷고 벽을 낮춤
  update(dt, px, pz, t) {
    for (const v of this.b) {
      const b = v.b, inX = px > b.x - 1 && px < b.x + b.w + 1, inside = b.type !== 'tower' && px > b.x - 0.2 && px < b.x + b.w + 0.2 && pz > b.z - 0.6 && pz < b.z + b.d + 0.6;
      const hid = inX && pz < b.z + 1 && b.z - pz < (b.h + 2) * 0.78; const to = inside || hid ? 1 : 0;
      if (v.open === to) continue;
      v.open = Math.abs(v.open - to) < 0.02 ? to : v.open + (to - v.open) * Math.min(1, dt * 9);
      v.tall.scale.y = 1 - v.open * (b.type === 'tower' ? 0.9 : 0.62); v.roof.visible = v.open < 0.35; v.roof.position.y = v.open * 3;
    }
    this.ring.material.opacity = 0.5 + Math.sin(t * 4) * 0.25; this.lamp.visible = t % 1 < 0.55;
  }
  dispose() { dispose(this.root); this.root.removeFromParent(); }
}
