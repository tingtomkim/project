import { Geo, shade } from '../core/geo';
import { TAU } from '../core/util';
import type { Species } from './DinosaurData';
import type { Rig } from './DinosaurRig';

/** 도시 맵의 적: 군인 · 장갑차 · 탱크 · 헬리콥터 (+ 보스 거대 전차)
 *  공룡과 같은 뼈대(몸·머리·꼬리·다리·팔)에 맞춰 만들어 같은 애니메이션을 쓴다. 앞은 +Z */
const W = 0xfffaf0, K = 0x1b1410, SKIN = 0xf2c9a0, MET = 0x9aa7b5, DARK = 0x3a3f45;
const tiny = () => new Geo().box(0.01, 0.01, 0.01, 0).build();
const eyes = (g: Geo, x: number, y: number, z: number, r: number) => { for (const s of [-1, 1]) g.ball(r, r * 1.15, r * 0.6, W, s * x, y, z).ball(r * 0.55, r * 0.7, r * 0.4, K, s * x, y, z + r * 0.4).ball(r * 0.18, r * 0.18, r * 0.1, W, s * (x + r * 0.2), y + r * 0.3, z + r * 0.6); };
const wheel = (r: number, w: number) => new Geo().cyl(r, r, w, 0x2b2b2b, 0, 0, 0, 0, 0, Math.PI / 2, 12).cyl(r * 0.5, r * 0.5, w + 0.02, 0xc9d2da, 0, 0, 0, 0, 0, Math.PI / 2, 8).build();
const base = { hatP: [0, 0.5, 0] as [number, number, number], hatS: 1, backP: [0, 1.5, 0] as [number, number, number], backS: [1, 1, 1] as [number, number, number], backTilt: 0 };

function soldier(s: Species): Rig {
  const [m, , a] = s.colors, d = shade(m, -0.2);
  const body = new Geo().box(0.62, 0.66, 0.4, m, 0, 1.08, 0).box(0.64, 0.12, 0.42, 0x4a3a2a, 0, 0.78, 0).box(0.66, 0.4, 0.44, d, 0, 1.12, 0.01, 0, 0, 0, 0.2)
    .ball(0.06, 0.06, 0.04, 0xffc42e, 0.16, 1.24, 0.23).box(0.14, 0.12, 0.06, a, -0.17, 1.0, 0.23);
  for (let i = 0; i < 5; i++) body.ball(0.09, 0.07, 0.03, i % 2 ? a : shade(m, 0.15), -0.22 + i * 0.11, 0.9 + (i % 3) * 0.12, -0.21);
  const head = new Geo().ball(0.3, 0.3, 0.29, SKIN, 0, 0.26, 0.02).ball(0.35, 0.22, 0.36, m, 0, 0.36, 0).cyl(0.37, 0.37, 0.05, d, 0, 0.33, 0, 0, 0, 0, 14)
    .ball(0.06, 0.04, 0.04, 0xe08070, 0, 0.17, 0.3).box(0.16, 0.03, 0.03, 0x8a4a3a, 0, 0.1, 0.27);
  eyes(head, 0.11, 0.25, 0.25, 0.065);
  const pack = new Geo().box(0.5, 0.56, 0.3, d, 0, 0, -0.12).box(0.46, 0.14, 0.22, a, 0, 0.32, -0.12).cyl(0.08, 0.08, 0.48, 0x6b4a2a, 0, -0.32, -0.12, 0, 0, Math.PI / 2).build();
  const leg = new Geo().box(0.22, 0.5, 0.24, d, 0, -0.25, 0).box(0.24, 0.16, 0.34, K, 0, -0.66, 0.05).box(0.2, 0.2, 0.22, d, 0, -0.48, 0).build();
  const arm = new Geo().box(0.17, 0.42, 0.17, m, 0, 0.21, 0).ball(0.1, 0.1, 0.1, SKIN, 0, 0.44, 0)
    .box(0.1, 0.9, 0.14, DARK, 0, 0.58, 0.1).box(0.12, 0.18, 0.18, 0x6b4a2a, 0, 0.18, 0.12).box(0.06, 0.18, 0.08, DARK, 0, 0.45, 0.22).cyl(0.035, 0.035, 0.3, K, 0, 1.12, 0.1);
  return {
    body: body.build(), head: head.build(), tail: pack, tail2: tiny(), arm: arm.build(), armL: new Geo().box(0.17, 0.42, 0.17, m, 0, -0.18, 0).ball(0.1, 0.1, 0.1, SKIN, 0, -0.42, 0).build(),
    legs: [{ g: leg, p: [0.15, 0.78, 0] }, { g: leg, p: [-0.15, 0.78, 0] }],
    headP: [0, 1.38, 0.02], tailP: [0, 1.1, -0.2], tail2P: [0, 0, 0], armP: [0.4, 1.3, 0.05], armLen: 0.5, height: 2.0, ...base,
  };
}
function apc(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.22);
  const body = new Geo().box(1.6, 0.8, 2.5, m, 0, 0.85, 0).box(1.5, 0.5, 0.7, d, 0, 0.75, 1.3, 0.5).box(1.64, 0.14, 2.3, d, 0, 0.5, 0, 0, 0, 0, 0.2)
    .box(1.2, 0.36, 0.06, 0x7fc8ff, 0, 1.08, 1.24, -0.2).box(1.66, 0.08, 0.4, a, 0, 1.0, -0.4);
  eyes(body, 0.32, 1.08, 1.28, 0.16);
  for (const x of [-1, 1]) body.ball(0.1, 0.1, 0.05, 0xfff3a0, x * 0.6, 0.75, 1.62).box(0.04, 0.3, 1.6, b, x * 0.82, 0.9, -0.2);
  const tur = new Geo().cyl(0.48, 0.55, 0.36, d, 0, 0.15, 0, 0, 0, 0, 12).box(0.2, 0.2, 0.3, d, 0, 0.18, 0.45).cyl(0.07, 0.07, 1.0, DARK, 0, 0.2, 0.9, Math.PI / 2).cyl(0.06, 0.06, 0.4, 0x5a5a5a, 0.3, 0.45, -0.2);
  const wh = wheel(0.38, 0.28), legs = ([[-1, 1], [1, 1], [-1, -1], [1, -1]] as const).map(([x, z]) => ({ g: wh, p: [x * 0.82, 0.38, z * 0.82] as [number, number, number] }));
  return { body: body.build(), head: tur.build(), tail: new Geo().cyl(0.3, 0.3, 0.16, 0x2b2b2b, 0, 0, 0, Math.PI / 2).build(), tail2: tiny(), arm: tiny(), legs, headP: [0, 1.25, -0.2], tailP: [0, 0.95, -1.32], tail2P: [0, 0, 0], armP: [0.3, 1, 0.6], armLen: 0.1, height: 1.9, ...base };
}
function tank(s: Species): Rig {
  const [m, b, a] = s.colors, d = shade(m, -0.22);
  const body = new Geo().box(1.9, 0.6, 2.7, m, 0, 0.8, 0).box(1.7, 0.4, 0.8, d, 0, 0.75, 1.3, 0.6).box(1.96, 0.1, 2.5, a, 0, 1.1, 0, 0, 0, 0, 0.2);
  for (const x of [-1, 1]) { body.box(0.5, 0.6, 2.9, 0x3a3a3a, x * 0.95, 0.42, 0, 0, 0, 0, 0.45); for (let i = 0; i < 5; i++) body.cyl(0.2, 0.2, 0.52, 0x6b6b6b, x * 0.95, 0.32, -1.1 + i * 0.55, 0, 0, Math.PI / 2); }
  eyes(body, 0.4, 0.92, 1.5, 0.17);
  const tur = new Geo().box(1.2, 0.55, 1.3, m, 0, 0.25, -0.05, 0, 0, 0, 0.4).box(0.5, 0.15, 0.5, d, 0.25, 0.58, -0.2).cyl(0.11, 0.13, 1.9, b, 0, 0.3, 1.4, Math.PI / 2).cyl(0.16, 0.16, 0.25, DARK, 0, 0.3, 2.35, Math.PI / 2)
    .cyl(0.03, 0.03, 0.8, K, -0.4, 0.9, -0.4).box(0.24, 0.16, 0.02, a, -0.28, 1.2, -0.4);
  const legs = ([-1, 1] as const).map(x => ({ g: new Geo().box(0.12, 0.3, 0.6, 0x4a4a4a, 0, 0, 0).build(), p: [x * 1.24, 0.5, 0.9] as [number, number, number] }));
  return { body: body.build(), head: tur.build(), tail: new Geo().box(1.2, 0.3, 0.3, d, 0, 0, 0).cyl(0.12, 0.12, 0.3, 0x2b2b2b, 0.4, 0.1, -0.2, Math.PI / 2).build(), tail2: tiny(), arm: tiny(), legs, headP: [0, 1.15, -0.15], tailP: [0, 0.85, -1.4], tail2P: [0, 0, 0], armP: [0.3, 1, 0.6], armLen: 0.1, height: 2.0, ...base };
}
function heli(s: Species): Rig {
  const [m, b, a] = s.colors, H = 2.6;
  const body = new Geo().ball(0.85, 0.75, 1.2, m, 0, H, 0).ball(0.62, 0.5, 0.5, 0x7fc8ff, 0, H + 0.2, 0.78).box(1.6, 0.08, 0.2, K, 0, H - 0.6, 0.3).box(1.6, 0.08, 0.2, K, 0, H - 0.6, -0.4)
    .cyl(0.25, 0.25, 0.4, a, 0, H + 0.8, 0);
  for (const x of [-1, 1]) body.box(0.08, 0.06, 1.8, DARK, x * 0.8, H - 1.0, 0).box(0.06, 0.45, 0.06, DARK, x * 0.8, H - 0.8, 0.3).box(0.06, 0.45, 0.06, DARK, x * 0.8, H - 0.8, -0.4)
    .cyl(0.14, 0.14, 0.7, b, x * 0.95, H - 0.3, 0.2, Math.PI / 2);
  eyes(body, 0.26, H + 0.25, 1.12, 0.15);
  const rotor = new Geo().cyl(0.12, 0.12, 0.12, K, 0, 0, 0); for (let i = 0; i < 4; i++) rotor.box(2.6, 0.05, 0.22, DARK, Math.sin(i * TAU / 4) * 1.3, 0.04, Math.cos(i * TAU / 4) * 1.3, 0, i * TAU / 4 + Math.PI / 2, 0, 0.2);
  const boom = new Geo().cyl(0.14, 0.3, 2.1, m, 0, 0, -1.0, Math.PI / 2).box(0.08, 0.6, 0.4, a, 0, 0.25, -2.0);
  const tr = new Geo().cyl(0.06, 0.06, 0.08, K, 0, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 2; i++) tr.box(0.04, 0.9, 0.1, DARK, 0.06, 0, 0, i * Math.PI / 2, 0, 0, 0.2);
  return { body: body.build(), head: rotor.build(), tail: boom.build(), tail2: tr.build(), arm: tiny(), legs: [], headP: [0, H + 1.02, 0], tailP: [0, H + 0.1, -0.7], tail2P: [0.1, 0.3, -2.1], armP: [0.3, H, 0.6], armLen: 0.1, height: H + 1.2, ...base };
}
export function unitRig(s: Species): Rig {
  return s.plan === 'soldier' ? soldier(s) : s.plan === 'car' ? apc(s) : s.plan === 'heli' ? heli(s) : tank(s);
}
