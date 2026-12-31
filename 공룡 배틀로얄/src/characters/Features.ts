import { Geo, shade } from '../core/geo';

/** 추가 부위를 붙일 자리. top·hz·hw 는 머리 꼭대기 높이·앞뒤·너비, front·fy 는 주둥이 끝, by 는 등 높이, len 은 등 길이의 절반 */
export interface Ctx { body: Geo; head: Geo; tail: Geo; tail2: Geo; arm: Geo | null; w: number; hs: number; hw: number; top: number; hz: number; front: number; fy: number; by: number; len: number; rise: number; m: number; b: number; a: number; d: number }
const W = 0xfffaf0, K = 0x1b1410, HORN = 0xf4e6c8, S2 = [-1, 1];
/** 등을 따라 t(-1 뒤 ~ 1 앞) 위치 */
const back = (c: Ctx, n: number, f: (z: number, y: number, u: number, i: number) => void) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) : 0.5, z = -c.len + u * c.len * 2; f(z, c.by + z * c.rise, u, i); } };
const frill = (c: Ctx, r: number, ry: number, y: number, rim: (x: number, y: number, a: number, i: number) => void, n: number) => {
  c.head.cyl(r, r * 0.9, 0.16, c.a, 0, y, -0.08, Math.PI / 2 - 0.3, 0, 0, 16).cyl(r * 0.72, r * 0.7, 0.18, c.b, 0, y + 0.02, -0.03, Math.PI / 2 - 0.3, 0, 0, 16);
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.9; rim(Math.sin(a) * r, y + Math.cos(a) * r * ry, a, i); }
};
/** 새 공룡을 서로 다르게 보이게 하는 부위 모음 */
export const FEAT: Record<string, (c: Ctx) => void> = {
  // 무늬
  stripes: c => back(c, 4, (z, y) => c.body.box(c.w * 1.03, 0.3, 0.1, c.a, 0, y - 0.12, z * 0.8)),
  bands: c => back(c, 3, (z, y) => c.body.box(c.w * 1.04, 0.42, 0.2, c.a, 0, y - 0.16, z * 0.7)),
  backBands: c => back(c, 4, (z, y) => c.body.box(c.w * 0.8, 0.12, 0.22, c.a, 0, y + 0.02, z)),
  spots: c => back(c, 8, (z, y, _, i) => c.body.ball(0.1, 0.09, 0.12, c.a, (i % 2 ? 1 : -1) * c.w * (0.3 + (i % 3) * 0.08), y - 0.06 - (i % 3) * 0.1, z)),
  bumps: c => back(c, 9, (z, y, _, i) => c.body.ball(0.08, 0.1, 0.08, shade(c.a, 0.2), (i % 3 - 1) * c.w * 0.3, y + 0.02, z)),
  mask: c => { for (const s of S2) c.head.ball(0.2, 0.16, 0.1, K, s * c.hw * 0.36, c.top - 0.2, c.hz + c.hs * 0.26); },
  neckBand: c => c.head.cyl(0.42, 0.46, 0.14, c.a, 0, 0.02, 0.05, 0.35, 0, 0, 12),
  ringTail: c => { for (let i = 0; i < 4; i++) c.tail2.cyl(0.17 - i * 0.03, 0.19 - i * 0.03, 0.12, i % 2 ? c.b : c.a, 0, 0.01, -0.1 - i * 0.26, Math.PI / 2, 0, 0, 10); },
  // 등
  ridge: c => back(c, 6, (z, y) => c.body.cone(0.1, 0.24, c.a, 0, y + 0.1, z, -0.3)),
  tailRidge: c => { for (let i = 0; i < 4; i++) c.tail2.cone(0.07, 0.22, c.a, 0, 0.18 - i * 0.03, -0.05 - i * 0.24, -0.3); },
  tallRidge: c => back(c, 8, (z, y, u) => c.body.box(0.2, 0.62 - Math.abs(u - 0.6) * 0.4, 0.2, u > 0.5 ? c.a : shade(c.a, -0.15), 0, y + 0.2, z)),
  neckRidge: c => { for (let i = 0; i < 3; i++) c.head.box(0.16, 0.36, 0.16, c.a, 0, 0.1 + i * 0.22, -0.26 - i * 0.02); for (let i = 0; i < 3; i++) c.tail.box(0.14, 0.34 - i * 0.08, 0.18, c.a, 0, 0.36 - i * 0.04, -0.1 - i * 0.26); },
  lowSail: c => back(c, 7, (z, y, u, i) => c.body.box(0.12, 0.3 + Math.sin(u * Math.PI) * 0.36, 0.2, i % 2 ? c.a : shade(c.a, 0.3), 0, y + 0.16, z)),
  bigSail: c => { back(c, 8, (z, y, u, i) => c.body.box(0.13, 0.55 + Math.sin(u * Math.PI) * 0.75, 0.19, i % 2 ? c.a : shade(c.a, 0.35), 0, y + 0.36, z)); for (let i = 0; i < 3; i++) c.tail.box(0.11, 0.5 - i * 0.13, 0.2, c.a, 0, 0.4 - i * 0.05, -0.08 - i * 0.24); },
  backFeather: c => { back(c, 6, (z, y, _, i) => { for (const s of [-1, 0, 1]) c.body.cone(0.08, 0.34, i % 2 ? c.a : shade(c.m, 0.25), s * 0.18, y + 0.06, z, -0.9, 0, s * -0.4, 4); }); },
  backSpikes: c => { for (const s of S2) back(c, 4, (z, y) => c.body.cone(0.13, 0.5, HORN, s * 0.42, y + 0.16, z, 0, 0, s * -0.4, 6)); },
  osteo: c => { for (const s of [-1, 0, 1]) back(c, 5, (z, y, _, i) => c.body.ball(0.15, 0.13, 0.15, i % 2 ? c.a : HORN, s * c.w * 0.3, y + 0.02 - Math.abs(s) * 0.08, z)); },
  nodoBands: c => back(c, 5, (z, y, _, i) => c.body.box(c.w * 0.98, 0.16, 0.24, i % 2 ? c.a : shade(c.a, 0.35), 0, y + 0.08, z)),
  kentroPlates: c => { for (const s of S2) back(c, 6, (z, y, u) => u > 0.45 ? c.body.cyl(0.28, 0.28, 0.09, c.a, s * 0.18, y + 0.2, z, 0, 0, Math.PI / 2 - s * 0.2, 5) : c.body.cone(0.1, 0.85, HORN, s * 0.2, y + 0.36, z, -0.35, 0, s * -0.22, 6)); },
  shoulderSpike: c => { for (const s of S2) c.body.cone(0.13, 0.9, HORN, s * (c.w * 0.5 + 0.3), c.by - 0.3, c.len * 0.75, 0.3, 0, s * -1.7, 6); },
  // 꼬리
  tailSpikes: c => { for (const s of S2) for (let i = 0; i < 3; i++) c.tail2.cone(0.08, 0.62, HORN, s * 0.22, 0.22, -0.05 - i * 0.26, -0.5, 0, s * -0.8, 6); },
  tailFan: c => { for (let i = -2; i <= 2; i++) c.tail2.box(0.16, 0.05, 0.6, i % 2 ? c.a : c.b, i * 0.16, 0.04, -1, 0, i * -0.32); },
  tailFeather: c => { for (let i = -1; i <= 1; i++) c.tail2.cone(0.14, 0.75, i ? c.a : c.b, i * 0.14, 0.12, -0.75, -1.9, 0, i * 0.3, 4); },
  club: c => c.tail2.cyl(0.13, 0.2, 0.8, c.m, 0, 0, -0.3, -Math.PI / 2).ball(0.58, 0.3, 0.4, c.a, 0, 0.02, -0.92).ball(0.22, 0.24, 0.24, HORN, 0.42, 0.06, -0.92).ball(0.22, 0.24, 0.24, HORN, -0.42, 0.06, -0.92),
  // 팔
  armFeather: c => { if (c.arm) for (let i = 0; i < 4; i++) c.arm.box(0.05, 0.42, 0.17, i % 2 ? c.a : c.b, 0.1, -0.14 - i * 0.12, -0.14, 0.5); },
  bigThumb: c => { c.arm?.cone(0.1, 0.5, HORN, 0, -0.55, 0.32, 1.9, 0, 0, 6); },
  longClaws: c => { if (c.arm) for (const s of [-1, 0, 1]) c.arm.cone(0.07, 1.05, HORN, s * 0.12, -0.95, 0.42, 2.7, 0, s * 0.12, 6); },
  // 얼굴
  beak: c => c.head.cone(c.hw * 0.34, 0.34, 0xe0a93b, 0, c.fy - 0.03, c.front + 0.06, Math.PI / 2 + 0.25, 0, 0, 7),
  duckBill: c => c.head.box(c.hw * 1.12, 0.15, 0.42, 0xd8b35a, 0, c.fy - 0.1, c.front + 0.02, 0.1).box(c.hw * 0.95, 0.1, 0.36, shade(0xd8b35a, -0.25), 0, c.fy - 0.22, c.front),
  blunt: c => c.head.box(0.6, 0.44, 0.34, shade(c.m, 0.15), 0, c.fy + 0.08, c.front - 0.02).ball(0.2, 0.17, 0.17, c.a, 0, c.fy + 0.34, c.front - 0.08),
  chin: c => { for (const s of [-1, 0, 1]) c.head.cone(0.07, 0.2, c.a, s * 0.16, c.fy - 0.34 * c.hs, c.front - 0.2, Math.PI); },
  cheekFrill: c => { for (const s of S2) for (let i = 0; i < 3; i++) c.head.cone(0.09, 0.34, c.a, s * c.hw * 0.52, c.top - 0.2 - i * 0.18, c.hz - 0.25, -0.6, 0, s * -1.1, 4); },
  bigEyes: c => { for (const s of S2) c.head.ball(0.2, 0.23, 0.18, W, s * c.hw * 0.42, c.top - 0.14, c.hz + 0.26 * c.hs).ball(0.12, 0.16, 0.12, K, s * c.hw * 0.5, c.top - 0.13, c.hz + 0.26 * c.hs + 0.1).ball(0.045, 0.045, 0.045, W, s * c.hw * 0.54, c.top - 0.06, c.hz + 0.26 * c.hs + 0.2); },
  eyelid: c => { for (const s of S2) c.head.ball(0.2, 0.08, 0.2, c.a, s * c.hw * 0.42, c.top + 0.03, c.hz + 0.24 * c.hs).cone(0.13, 0.36, HORN, s * c.hw * 0.52, c.top + 0.04, c.hz - 0.2, -0.4, 0, s * -0.9); },
  // 뿔·볏
  noseHorn: c => c.head.cone(0.15, 0.55, HORN, 0, c.fy + 0.36 * c.hs, c.front - 0.18, -0.15, 0, 0, 8),
  noseHornQ: c => c.head.cone(0.11, 0.34, HORN, 0, c.fy + 0.38, c.front - 0.2, 0.3),
  bigNoseHorn: c => c.head.cone(0.17, 1.0, HORN, 0, c.fy + 0.66, c.front - 0.2, 0.15),
  noseBoss: c => c.head.ball(0.34, 0.24, 0.32, c.a, 0, c.fy + 0.32, c.front - 0.24).ball(0.16, 0.12, 0.16, shade(c.a, 0.3), 0.14, c.fy + 0.48, c.front - 0.16).ball(0.14, 0.12, 0.14, shade(c.a, -0.2), -0.13, c.fy + 0.48, c.front - 0.3),
  noseCrest: c => c.head.box(0.1, 0.24, 0.36, c.a, 0, c.top + 0.02, c.hz + 0.3),
  browHorn: c => { for (const s of S2) c.head.cone(0.11, 0.32, c.a, s * c.hw * 0.36, c.top + 0.08, c.hz + 0.2, 0.1, 0, s * -0.35); },
  browHorns: c => { for (const s of S2) c.head.cone(0.14, 1.15, HORN, s * 0.3, c.top + 0.46, c.hz + 0.3, 0.6, 0, s * -0.12); },
  cheekHorn: c => { for (const s of S2) c.head.cone(0.1, 0.46, HORN, s * c.hw * 0.68, -0.05, c.hz, 0, 0, s * -1.9); },
  browRed: c => { for (const s of S2) c.head.box(0.24, 0.13, 0.4, c.a, s * c.hw * 0.32, c.top + 0.01, c.hz + 0.2, 0, 0, s * -0.2); },
  domeHorn: c => c.head.ball(0.3, 0.12, 0.3, c.a, 0, c.top, c.hz + 0.08).cone(0.17, 0.42, HORN, 0, c.top + 0.22, c.hz + 0.1),
  casque: c => c.head.box(0.16, 0.6, 0.5, c.a, 0, c.top + 0.18, c.hz + 0.1, -0.2).box(0.18, 0.2, 0.34, shade(c.a, 0.4), 0, c.top + 0.46, c.hz + 0.02, -0.2),
  headFeather: c => { for (let i = 0; i < 5; i++) c.head.cone(0.1, 0.62 - i * 0.05, i % 2 ? c.a : W, (i - 2) * 0.12, c.top + 0.2, c.hz - 0.12, -0.5, 0, (2 - i) * 0.3, 4); },
  helmet: c => c.head.cyl(0.52, 0.52, 0.16, c.a, 0, c.top + 0.1, c.hz - 0.05, 0, 0, Math.PI / 2, 18).cyl(0.32, 0.32, 0.18, shade(c.a, 0.4), 0, c.top + 0.12, c.hz - 0.05, 0, 0, Math.PI / 2, 16),
  comb: c => { for (let i = 0; i < 4; i++) c.head.ball(0.09, 0.2 - Math.abs(i - 1.5) * 0.04, 0.13, 0xe03131, 0, c.top + 0.1, c.hz + 0.26 - i * 0.18); },
  smallCrest: c => c.head.box(0.5, 0.18, 0.16, c.a, 0, c.top + 0.05, c.hz + 0.22, -0.3),
  styraFrill: c => frill(c, 0.62, 1, 0.5, (x, y, a, i) => c.head.cone(0.1, i === 0 || i === 6 ? 0.45 : 1.05, HORN, x * 1.35, 0.5 + (y - 0.5) * 1.55, -0.28, -0.3, 0, -a, 7), 7),
  pachyrFrill: c => { frill(c, 0.74, 1, 0.5, (x, y, a) => c.head.ball(0.12, 0.12, 0.08, shade(c.a, 0.35), x, y, -0.2, 0, 0, -a), 9); for (const s of S2) c.head.cone(0.12, 0.62, HORN, s * 0.36, 1.42, -0.34, -0.3, 0, s * -0.7); },
  pentaFrill: c => { c.head.cyl(0.92, 0.7, 0.17, c.a, 0, 0.95, -0.3, Math.PI / 2 - 0.3, 0, 0, 18).cyl(0.3, 0.3, 0.2, 0xffd23a, -0.36, 1.05, -0.26, Math.PI / 2 - 0.3, 0, 0, 12).cyl(0.3, 0.3, 0.2, 0xffd23a, 0.36, 1.05, -0.26, Math.PI / 2 - 0.3, 0, 0, 12); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; c.head.cone(0.1, 0.24, HORN, Math.sin(a) * 0.96, 0.95 + Math.cos(a) * 0.92, -0.56, -0.3, 0, -a); } },
};
export const applyFeatures = (list: string[] | undefined, c: Ctx) => { for (const k of list ?? []) { const f = FEAT[k]; if (!f) throw new Error('없는 부위: ' + k); f(c); } };
