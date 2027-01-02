import * as THREE from 'three';
import { Geo, shade } from '../core/geo';
import { TAU } from '../core/util';
import type { Species } from './DinosaurData';
import { unitRig } from './UnitRig';

type V3 = [number, number, number];
export interface Rig {
  body: THREE.BufferGeometry; head: THREE.BufferGeometry; tail: THREE.BufferGeometry; tail2: THREE.BufferGeometry;
  legs: { g: THREE.BufferGeometry; p: V3 }[]; arm: THREE.BufferGeometry; armL?: THREE.BufferGeometry;
  headP: V3; tailP: V3; tail2P: V3; armP: V3; armLen: number; height: number;
  /** 투구 자리(머리 기준)와 크기, 갑옷 자리(몸 기준)·크기·기울기 */
  hatP: V3; hatS: number; backP: V3; backS: V3; backTilt: number;
}
const WHITE = 0xfffaf0, BLACK = 0x1b1410;

function eyes(g: Geo, x: number, y: number, z: number, r: number) {
  for (const s of [-1, 1]) {
    g.ball(r, r * 1.15, r, WHITE, s * x, y, z);
    g.ball(r * 0.6, r * 0.78, r * 0.6, BLACK, s * (x + r * 0.34), y, z + r * 0.52);
    g.ball(r * 0.2, r * 0.2, r * 0.2, WHITE, s * (x + r * 0.5), y + r * 0.42, z + r * 0.95);
  }
}
function leg(m: number, d: number, w: number, h: number, foot: number) {
  const g = new Geo().box(w, h * 0.75, w * 1.25, m, 0, -h * 0.28, 0).box(w * 0.75, h * 0.5, w * 0.8, d, 0, -h * 0.7, -0.02)
    .box(w * 1.05, 0.2, foot, d, 0, -h + 0.1, foot * 0.2);
  for (const s of [-0.3, 0, 0.3]) g.box(w * 0.24, 0.1, 0.14, WHITE, s * w, -h + 0.06, foot * 0.7);
  return g.build();
}
const arm = (m: number, d: number, w: number, len: number) =>
  new Geo().box(w, len, w, m, 0, len / 2, 0).box(w * 1.35, w * 1.2, w * 1.35, d, 0, len, 0).build();

/** 스피노 모양을 빌리지만 등 돛은 없는 공룡 */
const NO_SAIL = ['baryo', 'sucho'];
/** 두 발 공룡 (육식 + 조각류) */
function biped(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.look ?? s.id;
  const herb = s.plan === 'ornitho', raptor = ['veloci', 'utah', 'deino'].includes(id);
  const HS: Record<string, number> = { trex: 1.3, giga: 1.2, tarbo: 1.25, carno: 1.08, allo: 1.12, spino: 0.95 };
  const SN: Record<string, number> = { spino: 0.85, trex: 0.5, carno: 0.34, pachy: 0.28, para: 0.55 };
  const hs = HS[id] ?? (raptor ? 0.92 : herb ? 0.95 : 1), sn = SN[id] ?? (raptor ? 0.52 : 0.48);
  const w = raptor ? 0.7 : herb ? 0.9 : id === 'giga' || id === 'trex' ? 1.0 : 0.86, legH = 0.95;
  const body = new Geo().box(w, 0.9, 1.3, m, 0, 1.22, 0, -0.28).box(w * 0.82, 0.6, 1.05, b, 0, 1.05, 0.17, -0.28);
  if (['allo', 'tarbo', 'trex', 'veloci', 'igua'].includes(id)) for (let i = 0; i < 3; i++) body.box(w * 1.03, 0.34, 0.13, a, 0, 1.5 + i * 0.09, -0.38 + i * 0.34, -0.28);
  if (id === 'spino' && !NO_SAIL.includes(s.id)) for (let i = 0; i < 7; i++) { const h = [0.5, 0.85, 1.15, 1.3, 1.15, 0.85, 0.5][i]; body.box(0.12, h, 0.2, i % 2 ? a : shade(a, 0.3), 0, 1.5 + h / 2 + i * 0.04, -0.6 + i * 0.2); }
  if (id === 'giga') for (let i = 0; i < 5; i++) body.cone(0.14, 0.38, a, 0, 1.68 + i * 0.07, -0.5 + i * 0.25, -0.3);
  if (id === 'tarbo') for (const x of [-0.26, 0.26]) for (let i = 0; i < 3; i++) body.cone(0.1, 0.3, a, x, 1.68 + i * 0.08, -0.4 + i * 0.36);
  if (id === 'carno') for (let i = 0; i < 8; i++) body.ball(0.07, 0.06, 0.07, a, (i % 2 ? 1 : -1) * w * 0.45, 1.3 + (i % 3) * 0.12, -0.5 + i * 0.13);
  if (id === 'para') body.box(w * 1.02, 0.5, 0.5, a, 0, 1.42, -0.3, -0.28);
  if (id === 'pachy') for (let i = 0; i < 4; i++) body.ball(0.12, 0.08, 0.12, a, i % 2 ? .2 : -.2, 1.66, -0.4 + i * 0.22);
  if (id === 'trex') {
    // 근육질 허벅지 · 옆구리 줄무늬 · 등 비늘 돌기
    for (const x of [-1, 1]) { body.ball(0.36, 0.42, 0.46, shade(m, -0.08), x * w * 0.44, 1.0, -0.12); for (let i = 0; i < 4; i++) body.box(0.05, 0.5 - i * 0.06, 0.1, d, x * w * 0.51, 1.25, -0.42 + i * 0.26, -0.28, 0, x * 0.12); }
    for (let i = 0; i < 6; i++) body.ball(0.07, 0.06, 0.09, shade(m, -0.15), 0, 1.72 - i * 0.03, -0.55 + i * 0.22);
  }

  const hw = 0.82 * hs, hy = 0.52, hz = 0.3, head = new Geo();
  head.box(0.5 * (raptor ? 0.85 : 1), 0.85, 0.5, m, 0, 0.12, 0.02, 0.35).box(0.4, 0.6, 0.2, b, 0, 0.1, 0.26, 0.35);
  head.box(hw, 0.66 * hs, 0.75 * hs, m, 0, hy, hz);
  const sz = hz + 0.34 * hs + sn / 2 - 0.06;
  if (herb) {
    head.box(hw * 0.86, 0.36 * hs, sn, id === 'para' ? m : shade(m, 0.12), 0, hy - 0.08, sz).box(hw * 0.92, 0.22, 0.2, 0xd8b35a, 0, hy - 0.14, sz + sn / 2).box(hw * 0.7, 0.14, sn, b, 0, hy - 0.28 * hs, sz - 0.04);
  } else {
    head.box(hw * 0.84, 0.38 * hs, sn, m, 0, hy - 0.04, sz).box(hw * 0.72, 0.16 * hs, sn * 0.95, b, 0, hy - 0.31 * hs, sz - 0.03);
    for (const x of [-1, 1]) {
      head.ball(0.04, 0.04, 0.03, BLACK, x * 0.12 * hs, hy + 0.1 * hs, sz + sn / 2);
      for (let i = 0; i < 3; i++) head.cone(0.045 * hs, 0.15 * hs, WHITE, x * hw * 0.36, hy - 0.25 * hs, sz - sn * 0.3 + i * sn * 0.3, Math.PI);
    }
  }
  eyes(head, hw * 0.4, hy + 0.17 * hs, hz + 0.28 * hs, 0.15 * Math.max(hs, 1));
  // 케라토사우루스: 코 위 뿔 (눈 위 뿔은 carno 모양에서 물려받음)
  if (s.id === 'cerato') head.ball(0.1, 0.06, 0.16, 0xf4e6c8, 0, hy + 0.15 * hs, sz + sn * 0.2).cone(0.1, 0.42, 0xf4e6c8, 0, hy + 0.34 * hs, sz + sn * 0.24, 0.25, 0, 0, 6);
  const top = hy + 0.33 * hs;
  switch (id) {
    case 'trex':
      for (const x of [-1, 1]) {
        head.box(0.26, 0.12, 0.36, a, x * 0.3, top, hz + 0.25, 0, 0, x * -0.2); // 눈썹 뼈
        head.ball(0.16, 0.14, 0.2, shade(m, -0.1), x * hw * 0.47, hy - 0.12 * hs, hz + 0.1); // 턱 근육
        for (let i = 0; i < 5; i++) head.cone(0.04 * hs, 0.12 * hs, 0xfff4d6, x * hw * 0.3, hy - 0.22 * hs, sz - sn * 0.4 + i * sn * 0.2, Math.PI); // 윗니
        for (let i = 0; i < 4; i++) head.cone(0.035 * hs, 0.1 * hs, 0xfff4d6, x * hw * 0.26, hy - 0.26 * hs, sz - sn * 0.3 + i * sn * 0.22); // 아랫니
        head.box(0.05, 0.03, 0.22, d, x * hw * 0.3, hy + 0.13 * hs, sz - 0.05); // 주둥이 주름
      }
      break;
    case 'carno': for (const x of [-1, 1]) head.cone(0.15, 0.55, 0xf4e6c8, x * 0.42, top + 0.2, hz + 0.1, 0, 0, x * -0.6); break;
    case 'allo': for (const x of [-1, 1]) head.cone(0.15, 0.32, 0xe4552b, x * 0.25, top + 0.1, hz + 0.3, 0.2, 0, x * -0.15, 4); break;
    case 'dilo':
      for (const x of [-1, 1]) head.cyl(0.36, 0.36, 0.08, a, x * 0.18, top + 0.1, hz + 0.1, 0, 0, Math.PI / 2 + x * 0.25, 12);
      for (let i = -3; i <= 3; i++) head.cone(0.2, 0.75, i % 2 ? 0xf0b429 : a, Math.sin(i * 0.5) * 0.6, 0.2 + Math.cos(i * 0.5) * 0.45, -0.12, -0.3, 0, -i * 0.5, 4);
      break;
    case 'veloci': for (let i = 0; i < 3; i++) head.cone(0.09, 0.4, a, 0, top + 0.06 - i * 0.12, hz - 0.2 - i * 0.16, -0.9, 0, 0, 4); break;
    case 'utah': for (let i = 0; i < 4; i++) for (const x of [-1, 1]) head.cone(0.1, 0.5, i % 2 ? a : WHITE, x * 0.18, top - i * 0.16, hz - 0.2 - i * 0.12, -1.1, 0, x * -0.3, 4); break;
    case 'deino': for (let i = 0; i < 5; i++) head.cone(0.13, 0.55 - i * 0.05, a, 0, top + 0.18 - i * 0.15, hz + 0.15 - i * 0.17, -0.2 - i * 0.2, 0, 0, 4); break;
    case 'spino': head.cone(0.14, 0.3, a, 0, top + 0.08, hz + 0.1, -0.4, 0, 0, 5); break;
    case 'giga': for (const x of [-1, 1]) head.cone(0.12, 0.34, a, x * 0.3, top + 0.08, hz + 0.05, -0.6); break;
    case 'tarbo': for (let i = 0; i < 3; i++) head.cone(0.1, 0.26, a, 0, top + 0.06, hz - 0.1 + i * 0.24); break;
    case 'para': for (let i = 0; i < 4; i++) head.box(0.28 - i * 0.02, 0.28, 0.42, i % 2 ? a : shade(a, 0.35), 0, top + 0.02 + i * 0.16, hz - 0.2 - i * 0.28, 0.5); break;
    case 'igua': for (let i = 0; i < 3; i++) head.cone(0.09, 0.2, a, 0, top, hz - 0.15 - i * 0.14); break;
    case 'pachy':
      head.ball(0.42, 0.42, 0.42, a, 0, top + 0.02, hz + 0.02);
      for (let i = 0; i < 9; i++) { const t = i / 8 * Math.PI * 1.5 + 0.8; head.cone(0.07, 0.18, WHITE, Math.sin(t) * -0.46, top - 0.04, hz + Math.cos(t) * 0.46); }
      break;
  }
  const tail = new Geo().box(w * 0.66, 0.55, 0.95, m, 0, 0, -0.35, 0.12).box(w * 0.5, 0.3, 0.8, b, 0, -0.15, -0.32, 0.12);
  const tl = raptor ? 1.3 : 1.1, tail2 = new Geo().cone(w * 0.28, tl, m, 0, 0, -tl / 2 + 0.1, -Math.PI / 2);
  if (raptor) for (let i = -2; i <= 2; i++) tail2.box(0.13, 0.05, 0.6, i % 2 ? a : b, i * 0.16, 0.02, -tl + 0.1, 0, i * -0.28);
  if (id === 'spino' && !NO_SAIL.includes(s.id)) for (let i = 0; i < 3; i++) tail.box(0.1, 0.4 - i * 0.1, 0.2, a, 0, 0.38 - i * 0.04, -0.1 - i * 0.24);
  const aw = herb ? 0.24 : raptor ? 0.2 : 0.22, al = herb ? 0.55 : raptor ? 0.5 : 0.42;
  const armL = new Geo().box(aw, al, aw, m, 0, -al / 2, 0.06, -0.3).box(aw * 1.2, aw, aw * 1.3, d, 0, -al, 0.14);
  if (id === 'igua') armL.cone(0.1, 0.42, WHITE, 0, -al + 0.22, 0.2);
  if (raptor) for (let i = 0; i < 3; i++) armL.box(0.05, 0.4, 0.16, i % 2 ? a : b, 0.1, -0.18 - i * 0.12, -0.12, 0.5);
  if (id === 'trex') for (const x of [-1, 1]) armL.cone(0.035, 0.12, 0xfff4d6, x * 0.05, -al - 0.06, 0.24, 2.2); // 작은 앞발톱
  const lg = leg(m, d, raptor ? 0.28 : 0.38, legH, 0.5);
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lg, p: [-w * 0.4, legH, -0.05] }, { g: lg, p: [w * 0.4, legH, -0.05] }],
    arm: arm(m, d, aw, al), armL: armL.build(), headP: [0, 1.6, 0.48], tailP: [0, 1.12, -0.6], tail2P: [0, 0, -0.72], armP: [w * 0.56, 1.3, 0.42], armLen: al, height: 2.7,
    hatP: [0, hy + 0.3 * hs, hz + 0.02], hatS: hs * 0.95, backP: [0, 1.64, -0.12], backS: [w, 1, 1.2], backTilt: -0.28,
  };
}
/** 네 발 공룡: 오른쪽 앞발로 무기를 든다 */
function quad(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.look ?? s.id, flat = id === 'anky';
  const w = flat ? 1.45 : 1.15, h = flat ? 0.75 : 1.0, legH = flat ? 0.62 : 0.8, by = legH + h * 0.36;
  const body = new Geo().box(w, h, 1.75, m, 0, by, 0, -0.08).box(w * 0.85, h * 0.6, 1.5, b, 0, by - h * 0.25, 0.05, -0.08);
  if (id === 'stego') for (let i = 0; i < 6; i++) for (const x of [-1, 1]) {
    const ph = [0.4, 0.62, 0.8, 0.85, 0.65, 0.42][i];
    body.cyl(ph * 0.62, ph * 0.62, 0.1, i % 2 ? a : shade(a, 0.25), x * 0.2, by + h / 2 + ph * 0.36, 0.7 - i * 0.28 + x * 0.06, 0, 0, Math.PI / 2 - x * 0.18, 5);
  }
  if (flat) {
    body.box(w * 1.05, 0.4, 1.6, d, 0, by + 0.3, -0.05, 0, 0, 0, 0.45);
    for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) body.cone(0.16, 0.26, b, c * 0.42, by + 0.6, 0.5 - r * 0.38, 0, 0, 0, 5);
    for (let r = 0; r < 4; r++) for (const x of [-1, 1]) body.cone(0.14, 0.45, WHITE, x * 0.85, by + 0.12, 0.6 - r * 0.4, 0, 0, x * -Math.PI / 2, 6);
  }
  if (id === 'trike') for (let i = 0; i < 3; i++) body.box(w * 1.02, 0.3, 0.2, a, 0, by + h * 0.37, -0.5 + i * 0.4);
  if (id === 'proto') for (let i = 0; i < 4; i++) body.box(0.3, 0.12, 0.2, a, 0, by + h * 0.52, -0.55 + i * 0.35);
  const HS: Record<string, number> = { trike: 1.15, proto: 1.1, stego: 0.75 };
  const head = new Geo(), hs = HS[id] ?? 0.95, hw = 0.85 * hs, hz = 0.35;
  head.box(0.6, 0.6, 0.6, m, 0, 0, -0.05);
  head.box(hw, 0.72 * hs, 0.8 * hs, m, 0, 0.12, hz).box(hw * 0.7, 0.44 * hs, 0.45 * hs, shade(m, 0.12), 0, 0, hz + 0.52 * hs).box(hw * 0.5, 0.36 * hs, 0.25, 0xd8b35a, 0, -0.04, hz + 0.78 * hs, 0.2);
  eyes(head, hw * 0.42, 0.26 * hs, hz + 0.28 * hs, 0.15);
  if (id === 'trike' || id === 'proto') {
    const fr = id === 'trike' ? 0.85 : 0.65;
    head.cyl(fr, fr * 0.9, 0.16, a, 0, 0.5, -0.05, Math.PI / 2 - 0.35, 0, 0, 14).cyl(fr * 0.72, fr * 0.7, 0.18, b, 0, 0.52, 0, Math.PI / 2 - 0.35, 0, 0, 14);
    if (id === 'trike') {
      for (const x of [-1, 1]) head.cone(0.14, 0.95, WHITE, x * 0.3, 0.75, 0.75, 0.85, 0, x * -0.1);
      head.cone(0.13, 0.42, WHITE, 0, 0.35, hz + 0.75, 0.4);
      for (let i = -4; i <= 4; i++) head.cone(0.09, 0.2, WHITE, Math.sin(i * 0.36) * 0.88, 0.5 + Math.cos(i * 0.36) * 0.86, -0.3, -0.3, 0, -i * 0.36);
    } else head.cone(0.1, 0.16, b, 0, 0.3, hz + 0.6);
  }
  if (flat) for (const x of [-1, 1]) head.cone(0.14, 0.4, WHITE, x * 0.45, 0.4, 0.15, -0.4, 0, x * -0.7).cone(0.1, 0.26, WHITE, x * 0.46, -0.05, 0.2, 0, 0, x * -1.6);
  const tail = new Geo().box(w * 0.5, h * 0.5, 0.9, m, 0, 0, -0.3, -0.1).box(w * 0.4, h * 0.25, 0.8, b, 0, -0.14, -0.28, -0.1), tail2 = new Geo();
  if (flat) tail2.cyl(0.12, 0.2, 0.8, m, 0, 0, -0.3, -Math.PI / 2).ball(0.42, 0.32, 0.36, d, 0, 0.02, -0.85).ball(0.2, 0.2, 0.2, b, 0.3, 0.05, -0.85).ball(0.2, 0.2, 0.2, b, -0.3, 0.05, -0.85);
  else tail2.cone(w * 0.22, 0.95, m, 0, 0, -0.4, -Math.PI / 2);
  if (id === 'stego') {
    for (const x of [-1, 1]) for (const z of [0.35, 0.65]) tail2.cone(0.09, 0.6, WHITE, x * 0.25, 0.16, -z, -0.5, 0, x * -1);
    for (let i = 0; i < 3; i++) tail.cyl(0.2, 0.2, 0.09, a, 0, 0.36 - i * 0.03, -i * 0.28, 0, 0, Math.PI / 2, 5);
  }
  const lg = leg(m, d, 0.36, legH, 0.42), x = w * 0.38, al = 0.5;
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lg, p: [-x, legH, -0.6] }, { g: lg, p: [x, legH, -0.6] }, { g: lg, p: [x, legH, 0.6] }],
    arm: arm(m, d, 0.32, al), headP: [0, by + 0.28, 0.85], tailP: [0, by, -0.85], tail2P: [0, 0, -0.7], armP: [w * 0.56, by - 0.05, 0.75], armLen: al, height: id === 'stego' ? 2.4 : 2.1,
    hatP: [0, 0.12 + 0.36 * hs, hz + 0.08], hatS: hs, backP: [0, by + h / 2 - 0.02, 0], backS: [w, 1, 1.55], backTilt: -0.08,
  };
}
/** 목 긴 공룡 */
function sauropod(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.look ?? s.id;
  const w = id === 'diplo' ? 0.98 : id === 'apato' ? 1.4 : 1.15, legH = id === 'brachio' ? 1.1 : 0.9, by = legH + 0.4;
  const tilt = id === 'brachio' ? -0.26 : 0;
  const body = new Geo().box(w, 1.15, 1.8, m, 0, by, 0, tilt, 0, 0, 0.4).box(w * 0.85, 0.7, 1.5, b, 0, by - 0.28, 0.05, tilt);
  if (id === 'diplo') for (let i = 0; i < 5; i++) body.cone(0.1, 0.3, a, 0, by + 0.66, 0.6 - i * 0.3);
  if (id === 'apato') for (let i = 0; i < 6; i++) body.ball(0.17, 0.1, 0.17, a, i % 2 ? 0.35 : -0.35, by + 0.54, 0.6 - i * 0.25);
  if (id === 'brachio') for (let i = 0; i < 3; i++) body.box(w * 1.02, 0.4, 0.18, a, 0, by + 0.42 + i * 0.08, -0.45 + i * 0.4, tilt);
  const n = id === 'brachio' ? 6 : id === 'diplo' ? 5 : 4, ang = id === 'brachio' ? 0.28 : id === 'diplo' ? 0.75 : 0.6, nw = id === 'apato' ? 0.62 : id === 'diplo' ? 0.38 : 0.46;
  const head = new Geo(); let y = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const k = 1 - i * 0.07, t = ang * (1 - i * 0.06);
    head.box(nw * k, 0.6, nw * k, i % 2 && id !== 'apato' ? shade(m, -0.1) : m, 0, y + 0.2, z, t).box(nw * k * 0.7, 0.5, 0.14, b, 0, y + 0.2 - Math.sin(t) * nw * 0.4, z + Math.cos(t) * nw * k * 0.46, t);
    y += Math.cos(t) * 0.46; z += Math.sin(t) * 0.46;
  }
  y += 0.15;
  head.box(0.66, 0.54, 0.64, m, 0, y, z + 0.15).box(0.52, 0.34, 0.42, shade(m, 0.15), 0, y - 0.06, z + 0.55);
  eyes(head, 0.27, y + 0.12, z + 0.36, 0.14);
  if (id === 'brachio') head.ball(0.17, 0.24, 0.24, a, 0, y + 0.3, z + 0.2);
  if (id === 'diplo') for (let i = 0; i < n; i++) head.cone(0.07, 0.24, a, 0, 0.4 + i * 0.36, -0.12 + i * 0.28);
  if (id === 'apato') head.ball(0.2, 0.1, 0.2, a, 0, y + 0.28, z + 0.12);
  const tl = id === 'diplo' ? 2.4 : 1.2, tw = id === 'apato' ? 0.72 : 0.5;
  const tail = new Geo().box(tw, tw, 1.1, m, 0, -0.05, -0.4, -0.15).box(tw * 0.8, tw * 0.5, 0.9, b, 0, -0.2, -0.4, -0.15);
  const tail2 = new Geo().cone(tw * 0.42, tl, m, 0, -0.1, -tl / 2 + 0.1, -Math.PI / 2);
  if (id === 'diplo') for (let i = 0; i < 4; i++) tail2.cone(0.07, 0.2, a, 0, 0.12 - i * 0.02, -0.1 - i * 0.35);
  const lg = leg(m, d, 0.42, legH, 0.44), x = w * 0.36;
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lg, p: [-x, legH, -0.6] }, { g: lg, p: [x, legH, -0.6] }, { g: lg, p: [x, legH, 0.62] }],
    arm: arm(m, d, 0.36, 0.55), headP: [0, by + 0.3, 0.72], tailP: [0, by + 0.05, -0.85], tail2P: [0, -0.1, -0.85], armP: [w * 0.56, by, 0.75], armLen: 0.55, height: by + y + 0.6,
    hatP: [0, y + 0.25, z + 0.15], hatS: 0.78, backP: [0, by + 0.56, 0], backS: [w, 1, 1.6], backTilt: tilt,
  };
}
/** 익룡: 두 발로 서서 큰 날개를 편 모습. 날개는 몸에 붙이고, 걷는 동안 살짝 들썩인다 */
function flyer(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.id, big = id === 'quetzal', micro = id === 'microrap';
  const legH = 1.0, by = legH + 0.35, ws = big ? 1.5 : id === 'ptera' ? 1.25 : 1;
  const body = new Geo().ball(0.42, 0.42, 0.6, m, 0, by, 0).ball(0.32, 0.3, 0.45, b, 0, by - 0.12, 0.08);
  // 날개 막: 팔뼈 + 얇은 막 (양쪽)
  for (const x of [-1, 1]) {
    body.box(1.7 * ws, 0.06, 0.16, d, x * (0.3 + 0.85 * ws), by + 0.28, 0.05, 0, 0, x * -0.18);
    body.box(1.5 * ws, 0.04, 0.9, micro ? 0x1a2a5a : shade(m, 0.08), x * (0.25 + 0.75 * ws), by + 0.2, -0.38, 0, 0, x * -0.16);
    body.box(0.6 * ws, 0.04, 0.5, b, x * (0.3 + 1.2 * ws), by + 0.12, -0.2, 0, 0, x * -0.16);
    if (micro) for (let i = 0; i < 4; i++) body.box(0.5, 0.04, 0.12, i % 2 ? 0x6ad0ff : 0x4a8aff, x * (0.4 + i * 0.35), by + 0.24, -0.82);
  }
  const head = new Geo().box(0.28, 0.5, 0.28, m, 0, 0.2, 0, 0.5).ball(0.3, 0.28, 0.34, m, 0, 0.5, 0.2);
  const beak = id === 'dimorph' ? 0.55 : id === 'guidra' ? 0.7 : micro ? 0.35 : big ? 1.3 : 1.0;
  head.cone(0.14, beak, id === 'guidra' ? m : 0xf0c060, 0, 0.44, 0.35 + beak / 2, Math.PI / 2);
  if (id === 'dimorph') head.box(0.32, 0.3, 0.4, 0xf0c060, 0, 0.42, 0.5);
  if (id === 'guidra') for (let i = 0; i < 6; i++) for (const x of [-1, 1]) head.cone(0.025, 0.16, WHITE, x * 0.08, 0.34, 0.5 + i * 0.1, Math.PI);
  if (id === 'ptera') head.cone(0.16, 0.9, a, 0, 0.72, -0.35, -1.9);
  if (big) head.cyl(0.3, 0.3, 0.05, a, 0, 0.78, 0.1, 0, Math.PI / 2, 0, 10);
  if (id === 'guidra') head.box(0.04, 0.3, 0.6, a, 0, 0.7, 0.35);
  eyes(head, 0.17, 0.6, 0.32, 0.1);
  const tail = new Geo().cone(0.14, 0.5, m, 0, 0, -0.25, -Math.PI / 2), tail2 = new Geo();
  if (micro || id === 'dimorph') tail2.cone(0.06, 0.9, m, 0, 0, -0.45, -Math.PI / 2).box(0.3, 0.04, 0.22, a, 0, 0, -0.9);
  else tail2.ball(0.05, 0.05, 0.05, m, 0, 0, 0);
  const lg = leg(m, d, 0.2, legH, 0.35);
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lg, p: [-0.18, legH, 0] }, { g: lg, p: [0.18, legH, 0] }],
    arm: arm(m, d, 0.16, 0.45), headP: [0, by + 0.25, 0.45], tailP: [0, by, -0.55], tail2P: [0, 0, -0.45], armP: [0.42, by, 0.3], armLen: 0.45, height: by + 1.1,
    hatP: [0, 0.78, 0.2], hatS: 0.6, backP: [0, by + 0.38, -0.05], backS: [0.8, 1, 0.9], backTilt: 0,
  };
}
/** 해양 파충류·물고기: 긴 몸 + 지느러미 4개(다리처럼 파닥) + 꼬리지느러미 */
function marine(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.id;
  const neck = id === 'elasmo' ? 7 : id === 'plesio' ? 4 : 0, fish = id === 'dunkle' || id === 'ichthyo' || id === 'ophthal';
  const w = id === 'mosa' || id === 'plio' || id === 'krono' ? 1.05 : 0.85, len = id === 'mosa' ? 2.2 : 1.8, by = 0.75;
  const body = new Geo().ball(w * 0.6, 0.5, len * 0.5, m, 0, by, 0).ball(w * 0.5, 0.36, len * 0.44, b, 0, by - 0.18, 0.05);
  if (fish) body.cone(0.22, 0.6, m, 0, by + 0.55, 0, 0, 0, 0, 4);
  if (id === 'dunkle') body.box(w * 1.1, 0.75, 0.8, shade(m, -0.1), 0, by + 0.05, len * 0.35, 0, 0, 0, 0.5);
  for (let i = 0; i < 4; i++) body.box(0.1, 0.06, 0.2, a, 0, by + 0.5, -0.5 + i * 0.35);
  const head = new Geo(); let y = 0, z = 0;
  for (let i = 0; i < neck; i++) { head.box(0.28, 0.28, 0.5, i % 2 ? shade(m, -0.08) : m, 0, y, z + 0.2, -0.35); y += 0.18; z += 0.44; }
  const hl = id === 'ichthyo' ? 0.9 : id === 'lioplu' || id === 'plio' || id === 'krono' ? 1.0 : id === 'mosa' ? 1.05 : 0.6;
  const hw = id === 'dunkle' ? 0.9 : neck ? 0.42 : 0.66;
  head.box(hw, hw * 0.75, hl, id === 'dunkle' ? 0x8a8a8a : m, 0, y + 0.1, z + hl / 2).box(hw * 0.85, hw * 0.3, hl * 0.9, b, 0, y - 0.14, z + hl / 2);
  if (id !== 'dunkle' && id !== 'ophthal') for (const x of [-1, 1]) for (let i = 0; i < 4; i++) head.cone(0.04, 0.14, WHITE, x * hw * 0.38, y - 0.08, z + 0.2 + i * hl * 0.2, Math.PI);
  if (id === 'dunkle') for (const x of [-1, 1]) head.box(0.08, 0.3, 0.3, 0xf0f0e0, x * 0.28, y - 0.15, z + hl - 0.05);
  eyes(head, hw * 0.36, y + 0.3, z + hl * 0.35, id === 'ophthal' ? 0.22 : 0.13);
  const tail = new Geo().cone(w * 0.36, 1.0, m, 0, 0, -0.45, -Math.PI / 2), tail2 = new Geo();
  tail2.box(0.08, 0.9, 0.5, a, 0, 0.15, -0.2, 0.3).box(0.08, 0.6, 0.45, a, 0, -0.25, -0.2, -0.4);
  const fin = new Geo().box(0.55, 0.08, 0.32, d, 0.22, -0.55, 0, 0, 0, -0.35).build();
  const x = w * 0.5;
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: fin, p: [-x, by, -0.5] }, { g: fin, p: [x, by, -0.5] }, { g: fin, p: [x, by, 0.5] }],
    arm: arm(m, d, 0.22, 0.45), headP: [0, by + 0.1, len * 0.42], tailP: [0, by, -len * 0.45], tail2P: [0, 0, -0.9], armP: [w * 0.62, by, 0.55], armLen: 0.45, height: by + 0.9 + neck * 0.18,
    hatP: [0, y + hw * 0.5, z + hl * 0.4], hatS: hw * 0.9, backP: [0, by + 0.45, 0], backS: [w, 1, len * 0.7], backTilt: 0,
  };
}
/** 두족류 껍데기: 암모나이트(나선) · 카메로케라스(긴 원뿔) · 디플로모케라스(클립 모양) + 촉수 */
function shell(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), id = s.id, by = 0.9;
  const body = new Geo();
  if (id === 'ammon') {
    for (let i = 0; i < 9; i++) { const t = i / 9 * TAU * 1.3, r = 0.75 - i * 0.065; body.ball(0.42 - i * 0.03, 0.42 - i * 0.03, 0.34, i % 2 ? m : shade(m, 0.12), 0, by + 0.55 + Math.cos(t) * r * 0.6, -0.2 + Math.sin(t) * r * 0.6); }
    for (let i = 0; i < 6; i++) body.box(0.5, 0.05, 0.05, a, 0, by + 0.2 + i * 0.2, -0.1 - (i % 2) * 0.1);
  } else if (id === 'camero') {
    for (let i = 0; i < 6; i++) body.cyl(0.42 - i * 0.06, 0.36 - i * 0.06, 0.45, i % 2 ? m : shade(m, 0.12), 0, by + 0.1, -0.2 - i * 0.42, Math.PI / 2, 0, 0, 10);
    body.cone(0.08, 0.5, a, 0, by + 0.1, -2.9, -Math.PI / 2);
  } else {
    body.cyl(0.3, 0.3, 1.2, m, 0, by + 0.2, -0.7, Math.PI / 2, 0, 0, 10).cyl(0.26, 0.26, 1.0, shade(m, 0.1), 0, by + 0.8, -0.6, Math.PI / 2, 0, 0, 10);
    body.ball(0.32, 0.32, 0.32, m, 0, by + 0.5, -1.3).ball(0.26, 0.26, 0.26, m, 0, by + 0.5, 0.0);
    for (let i = 0; i < 4; i++) body.cyl(0.32, 0.32, 0.04, a, 0, by + 0.2, -0.3 - i * 0.28, Math.PI / 2, 0, 0, 10);
  }
  const head = new Geo().ball(0.42, 0.36, 0.34, b, 0, 0, 0.05);
  eyes(head, 0.2, 0.12, 0.28, 0.13);
  const tent = new Geo(); for (let i = 0; i < 3; i++) tent.cyl(0.06, 0.03, 0.9, b, (i - 1) * 0.12, -0.45, 0.2, 0.3);
  const tail = new Geo().ball(0.05, 0.05, 0.05, m, 0, 0, 0), tail2 = new Geo().ball(0.05, 0.05, 0.05, m, 0, 0, 0);
  const lg = tent.build();
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lg, p: [-0.2, by - 0.1, 0.35] }, { g: lg, p: [0.2, by - 0.1, 0.35] }, { g: lg, p: [0, by - 0.1, 0.45] }],
    arm: new Geo().cyl(0.07, 0.05, 0.5, d, 0, 0.25, 0, 0, 0, 0, 6).build(), headP: [0, by - 0.05, 0.3], tailP: [0, by, -0.5], tail2P: [0, 0, -0.2], armP: [0.35, by, 0.35], armLen: 0.5, height: id === 'ammon' ? by + 1.2 : by + 0.9,
    hatP: [0, 0.32, 0.05], hatS: 0.7, backP: [0, by + (id === 'ammon' ? 1.05 : 0.45), -0.3], backS: [0.8, 1, 0.9], backTilt: 0,
  };
}
/** 삼엽충: 납작한 세 갈래 몸 + 작은 다리 여럿 */
function bug(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.25), by = 0.45;
  const body = new Geo().ball(0.75, 0.25, 0.95, m, 0, by, 0);
  for (let i = 0; i < 7; i++) { body.box(1.35 - i * 0.08, 0.12, 0.12, i % 2 ? b : shade(m, 0.1), 0, by + 0.18, 0.5 - i * 0.17); body.box(0.3, 0.16, 0.13, a, 0, by + 0.24, 0.5 - i * 0.17); }
  const head = new Geo().ball(0.78, 0.22, 0.42, shade(m, 0.08), 0, 0, 0);
  for (const x of [-1, 1]) { head.cone(0.08, 0.6, m, x * 0.62, -0.02, -0.4, -Math.PI / 2 - 0.3, 0, x * 0.3); head.ball(0.12, 0.14, 0.12, 0x2a2a2a, x * 0.3, 0.16, 0.08); }
  eyes(head, 0.3, 0.2, 0.2, 0.09);
  const tail = new Geo().ball(0.3, 0.12, 0.3, m, 0, 0, -0.1), tail2 = new Geo().ball(0.04, 0.04, 0.04, m, 0, 0, 0);
  const lg = new Geo(); for (let i = 0; i < 3; i++) lg.box(0.9, 0.05, 0.05, d, 0, -0.3, -0.25 + i * 0.25); const lgb = lg.build();
  return {
    body: body.build(), head: head.build(), tail: tail.build(), tail2: tail2.build(),
    legs: [{ g: lgb, p: [0, by + 0.05, -0.3] }, { g: lgb, p: [0, by + 0.05, 0.2] }],
    arm: arm(m, d, 0.1, 0.35), headP: [0, by + 0.05, 0.85], tailP: [0, by, -0.9], tail2P: [0, 0, -0.2], armP: [0.55, by + 0.1, 0.6], armLen: 0.35, height: 1.0,
    hatP: [0, 0.2, 0], hatS: 0.6, backP: [0, by + 0.28, 0], backS: [1.2, 1, 1.2], backTilt: 0,
  };
}
const rigs = new Map<string, Rig>();
export function getRig(s: Species) {
  let r = rigs.get(s.id);
  if (!r) rigs.set(s.id, r = s.unit ? unitRig(s) : s.plan === 'quad' ? quad(s) : s.plan === 'sauropod' ? sauropod(s) : s.plan === 'flyer' ? flyer(s) : s.plan === 'marine' ? marine(s) : s.plan === 'shell' ? shell(s) : s.plan === 'bug' ? bug(s) : biped(s));
  return r;
}
let starGeo: THREE.BufferGeometry | null = null;
export function getStarGeo() {
  if (!starGeo) {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 1, t = i / 10 * TAU, x = Math.sin(t) * r, y = Math.cos(t) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
    starGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); starGeo.translate(0, 0, -0.15);
  }
  return starGeo;
}
