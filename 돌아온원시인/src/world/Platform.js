import * as THREE from 'three';
import { Geo, mesh, shade } from '../core/Geo.js';
import { seeded } from '../core/util.js';

/**
 * 발판 종류
 *  ground : 단단한 땅 블록 (옆이 막히고, 위에 설 수 있다)
 *  oneWay : 아래에서 뚫고 올라갈 수 있는 얇은 발판 (나뭇가지·다리·바위 턱). S+점프로 내려간다
 *  moving : oneWay 이면서 좌우로 움직인다 (강 위의 통나무)
 */
const STYLE = {
  grass: { top: 0x6dbb3c, top2: 0x8fd14f, side: 0x7a5030, side2: 0x5c3a22, stone: 0x8d8478 },
  rock: { top: 0x7fae4a, top2: 0x98c15c, side: 0x8a8580, side2: 0x6c6862, stone: 0xa09a92 },
  cave: { top: 0x5a4c44, top2: 0x6b5a50, side: 0x3e3330, side2: 0x2e2624, stone: 0x5d524c },
  sand: { top: 0xd9c28a, top2: 0xe6d29c, side: 0xa77d4f, side2: 0x8a6440, stone: 0x9a8b78 },
  ash: { top: 0x5b4f4a, top2: 0x6e605a, side: 0x3d3532, side2: 0x2b2523, stone: 0x4a403c },
  snow: { top: 0xf4f8fb, top2: 0xe2edf5, side: 0x8a8f9a, side2: 0x6c717c, stone: 0xb5bcc6 },
  canyon: { top: 0xc8844e, top2: 0xd8955e, side: 0xa0603a, side2: 0x80482a, stone: 0xb07050 },
};

export class Platform {
  constructor(o) {
    Object.assign(this, { oneWay: false, style: 'grass', bottom: null, kind: 'ground', dx: 0 }, o);
    if (!this.oneWay && this.bottom == null) this.bottom = this.top - 30;
    this.base = { x0: this.x0, x1: this.x1 };
  }
  get w() { return this.x1 - this.x0; }
  get cx() { return (this.x0 + this.x1) / 2; }
  /** 움직이는 발판 */
  update(t) {
    if (!this.move) return;
    const m = this.move, off = Math.sin(t * (Math.PI * 2) / m.period + (m.phase ?? 0)) * m.amp;
    const nx0 = this.base.x0 + off; this.dx = nx0 - this.x0; this.x0 = nx0; this.x1 = this.base.x1 + off;
    if (this.mesh) { this.mesh.position.x = off; this.mesh.position.y = Math.sin(t * 2.1 + this.base.x0) * 0.06; this.mesh.rotation.x = Math.sin(t * 1.7 + this.base.x0) * 0.04; }
  }
  build(scene) {
    const g = new Geo(), r = seeded(Math.floor(this.x0 * 31 + this.top * 7) + 99);
    if (this.kind === 'ground') groundBlock(g, this, r);
    else if (this.kind === 'branch') branch(g, this, r);
    else if (this.kind === 'bridge') bridge(g, this);
    else if (this.kind === 'ledge') ledge(g, this, r);
    else if (this.kind === 'log') log(g, this);
    else return;
    this.mesh = mesh(g); this.mesh.castShadow = this.kind !== 'ground'; scene.add(this.mesh);
  }
}

function groundBlock(g, p, r) {
  const s = STYLE[p.style] ?? STYLE.grass, w = p.w, cx = p.cx, H = 9, D = 7, cz = -1;
  g.box(w, H, D, s.side, cx, p.top - H / 2, cz, 0, 0, 0, 0.02);
  // 윗면 (풀·이끼) 살짝 튀어나오게
  g.box(w + 0.2, 0.35, D + 0.2, s.top, cx, p.top - 0.15, cz, 0, 0, 0, 0.3);
  // 앞면 장식: 돌·뿌리·흙 무늬
  for (let x = p.x0 + 0.6; x < p.x1 - 0.4; x += 1.1 + r() * 1.4) {
    const y = p.top - 0.8 - r() * 3;
    if (r() < 0.5) g.rock(0.18 + r() * 0.25, s.stone, x, y, cz + D / 2 + 0.02, 0.6);
    else g.box(0.5 + r() * 0.8, 0.12, 0.06, s.side2, x, y, cz + D / 2 + 0.02, 0, 0, (r() - 0.5) * 0.6, 0.3);
    if (p.style === 'grass' && r() < 0.35) g.cyl(0.05, 0.03, 1 + r(), 0x8a6238, x + 0.3, p.top - 0.7, cz + D / 2 + 0.03, 0, 0, (r() - 0.5) * 1.2, 5);
  }
  // 풀 덤불 (윗면 앞쪽 가장자리)
  if (p.style !== 'cave') for (let x = p.x0 + 0.3; x < p.x1; x += 0.35 + r() * 0.5) {
    const z = cz + D / 2 - 0.1 - r() * 0.3;
    g.cone(0.09 + r() * 0.06, 0.3 + r() * 0.3, r() < 0.5 ? s.top2 : s.top, x, p.top + 0.12, z, (r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.5, 4);
  }
  else for (let x = p.x0 + 0.5; x < p.x1; x += 1.2 + r() * 2) g.rock(0.15 + r() * 0.2, s.stone, x, p.top + 0.05, cz + D / 2 - 0.4 - r() * 2, 0.7);
}
function branch(g, p, r) {
  const w = p.w, cx = p.cx, y = p.top - 0.22;
  g.cyl(0.24, 0.28, w, 0x7a4f2a, cx, y, 0, 0, 0, Math.PI / 2, 9);
  for (let i = 0; i < Math.ceil(w); i++) g.torus(0.27, 0.03, 0x5e3b1c, p.x0 + 0.4 + i * (w - 0.8) / Math.max(1, Math.ceil(w) - 1), y, 0, 0, Math.PI / 2, 0);
  // 끝의 잎뭉치
  for (const ex of [p.x0, p.x1]) for (let i = 0; i < 4; i++) g.ball(0.45 + r() * 0.25, 0.32, 0.45, shade(0x4f9a3a, (r() - 0.5) * 0.3), ex + (r() - 0.5) * 0.8, y + 0.2 + r() * 0.3, (r() - 0.5) * 0.8);
  // 덩굴 한두 가닥
  g.cyl(0.03, 0.03, 1.2, 0x3e7d2a, cx + (r() - 0.5) * w * 0.6, y - 0.7, 0.2, 0, 0, 0, 4);
}
function bridge(g, p) {
  const w = p.w, n = Math.round(w / 0.55);
  for (let i = 0; i < n; i++) g.box(0.48, 0.14, 2, i % 2 ? 0x9a6a3c : 0x8a5c32, p.x0 + 0.28 + i * (w - 0.56) / (n - 1), p.top - 0.07, 0, 0, 0, (i % 3 - 1) * 0.02, 0.2);
  for (const z of [-0.95, 0.95]) {
    g.cyl(0.035, 0.035, w, 0xd8c08a, p.cx, p.top + 0.85, z, 0, 0, Math.PI / 2, 5);
    for (let x = p.x0; x <= p.x1 + 0.01; x += w / 4) g.cyl(0.08, 0.09, 1.3, 0x6e4524, x, p.top + 0.3, z, 0, 0, 0, 6);
  }
}
function ledge(g, p, r) {
  const st = STYLE[p.style] ?? STYLE.rock, w = p.w, cx = p.cx;
  g.box(w, 0.55, 2.2, st.side, cx, p.top - 0.28, -0.2, 0, 0, 0, 0.35);
  g.box(w + 0.1, 0.16, 2.3, st.top, cx, p.top - 0.06, -0.2, 0, 0, 0, 0.4);
  for (let i = 0; i < 3; i++) g.rock(0.22 + r() * 0.2, st.side2, p.x0 + r() * w, p.top - 0.55 - r() * 0.2, -0.2 + (r() - 0.5), 0.8);
}
function log(g, p) {
  const w = p.w;
  g.cyl(0.36, 0.36, w, 0x8a5a2e, p.cx, p.top - 0.36, 0, 0, 0, Math.PI / 2, 10);
  g.cyl(0.3, 0.3, 0.02, 0xd9b07a, p.x0 - 0.005, p.top - 0.36, 0, 0, 0, Math.PI / 2, 10).cyl(0.3, 0.3, 0.02, 0xd9b07a, p.x1 + 0.005, p.top - 0.36, 0, 0, 0, Math.PI / 2, 10);
  g.ball(0.18, 0.1, 0.18, 0x6dbb3c, p.cx + 0.4, p.top - 0.02, 0.1);
}

/** 막는 바위·문 (부서지는 것 포함) */
export class Solid {
  constructor(o) { Object.assign(this, { alive: true, hp: 1, maxHp: 1, kind: 'wall', shake: 0 }, o); this.maxHp = this.hp; }
  build(scene) {
    const g = new Geo(), r = seeded(Math.floor(this.x0 * 13) + 5), w = this.x1 - this.x0, h = this.y1 - this.y0, cx = (this.x0 + this.x1) / 2;
    if (this.kind === 'boulder') {
      g.rock(h * 0.42, 0x8b8178, cx, this.y0 + h * 0.36, 0, 1.05);
      g.rock(h * 0.3, 0x7a716a, cx - w * 0.2, this.y0 + h * 0.75, 0.3, 0.9);
      g.rock(h * 0.22, 0x9a9088, cx + w * 0.25, this.y0 + h * 0.2, 0.6, 0.9);
      for (let i = 0; i < 4; i++) g.box(0.08, 0.5 + r() * 0.6, 0.05, 0x4e4540, cx + (r() - 0.5) * w * 0.8, this.y0 + h * (0.3 + r() * 0.5), h * 0.4, 0, 0, (r() - 0.5) * 1.4, 0.2);
      for (let i = 0; i < 5; i++) g.ball(0.3, 0.12, 0.3, 0x6a9a3a, cx + (r() - 0.5) * w, this.y0 + h * (0.6 + r() * 0.35), (r() - 0.5) * 1.5);
    } else if (this.kind === 'bossgate') {
      for (let y = this.y0; y < this.y1; y += 1.1) for (let i = 0; i < 2; i++) g.rock(0.75 + r() * 0.3, shade(0x6f665e, (r() - 0.5) * 0.2), cx + (i - 0.5) * 1.1 + (r() - 0.5) * 0.3, y + 0.5, (r() - 0.5) * 1.2, 0.85);
      g.box(0.25, this.y1 - this.y0, 0.25, 0x4e342e, cx - 1, (this.y0 + this.y1) / 2, 1.2, 0, 0, 0, 0.2);
    } else {
      g.box(w, h, 4, 0x5a504a, cx, (this.y0 + this.y1) / 2, -0.5, 0, 0, 0, 0.1);
    }
    this.mesh = mesh(g); scene.add(this.mesh); this.cx = cx;
  }
  update(dt) {
    if (!this.mesh) return;
    if (this.shake > 0) { this.shake -= dt; this.mesh.position.x = Math.sin(this.shake * 60) * 0.08 * Math.min(1, this.shake * 5); }
    else this.mesh.position.x = 0;
  }
}
export { STYLE };
