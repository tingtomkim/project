import type { GeoBuilder } from '../game/world/GeoBuilder';

export type Fall = 'pop' | 'topple' | 'collapse' | 'launch' | 'shatter';
export interface ObjDef {
  id: string; name: string; xp: number; hp: number; minLevel: number;
  r: number;                    // 원형 충돌 반경
  box?: [number, number];       // 사각 충돌(절반 크기) - 건물/차량
  h: number; fall: Fall; debris: number[]; tints?: number[]; jitter?: number;
  animal?: { speed: number };   // 동물: 파괴 대신 도망 -> 기절
  decor?: boolean;              // 작은 풀: 통과하며 밟음, 그림자 없음
  build(b: GeoBuilder): void;
}
const PASTEL = [0xffffff, 0xffe0d0, 0xd8ecff, 0xfff3c4, 0xe2ffd8, 0xf3dcff];
const CARS = [0xff6b5e, 0x5aa9ff, 0xffd34d, 0x7be07b, 0xffffff, 0xc58bff];
const D: ObjDef[] = [];
const def = (id: string, name: string, xp: number, hp: number, minLevel: number, r: number, h: number, fall: Fall, debris: number[], build: ObjDef['build'], extra: Partial<ObjDef> = {}) =>
  D.push({ id, name, xp, hp, minLevel, r, h, fall, debris, build, ...extra });

// ---------- 풀과 꽃 (아기) ----------
const blades = (b: GeoBuilder, cols: number[], n: number, h: number, glow = false) => {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; b.cone(.1, h * (.75 + (i % 3) * .2), cols[i % cols.length], Math.cos(a) * .18, h * .42, Math.sin(a) * .18, { r: [Math.sin(a) * .45, 0, -Math.cos(a) * .45], glow: glow && i % 2 === 0 }, 4); }
};
def('grass', '풀', 2, 1, 1, .45, .6, 'pop', [0x6fcf4a, 0x4fa83a], b => blades(b, [0x5fbf45, 0x7ad85a, 0x4aa338], 7, .7), { decor: true });
def('fern', '고사리', 2, 1, 1, .5, .7, 'pop', [0x4fbf6a, 0x3a9a50], b => {
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28, t = i % 2 ? .95 : .6; b.cone(.15, .75, i % 2 ? 0x46b05a : 0x66cc66, Math.sin(a) * .3, .3 + (i % 2 ? 0 : .12), Math.cos(a) * .3, { r: [Math.cos(a) * t, 0, -Math.sin(a) * t] }, 4); }
}, { decor: true });
def('flower', '꽃', 2, 1, 1, .4, .7, 'pop', [0xff7eb6, 0xffe14a], b => {
  for (const [x, z, c] of [[0, 0, 0xff6fa8], [.28, .15, 0xffd23f], [-.2, .24, 0xb98bff]] as const) {
    b.cyl(.03, .03, .5, 0x4aa338, x, .25, z, {}, 4);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; b.ico(.085, c, x + Math.cos(a) * .1, .53, z + Math.sin(a) * .1); }
    b.ico(.075, 0xfff0a0, x, .57, z);
  }
}, { decor: true });
def('mushroom', '버섯', 6, 8, 1, .45, .8, 'launch', [0xe8483f, 0xfff5e6], b => {
  b.cyl(.16, .22, .5, 0xfff1dc, 0, .25, 0).sph(.42, 0xe5483f, 0, .48, 0, { s: [1, .75, 1] }, 9);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.ico(.08, 0xffffff, Math.cos(a) * .29, .64, Math.sin(a) * .29); }
});
def('egg', '공룡알 둥지', 9, 14, 3, .7, .8, 'pop', [0xfff3d6, 0xb0824a], b => {
  b.tor(.5, .16, 0xa87b46, 0, .14, 0, { r: [Math.PI / 2, 0, 0] }, 10);
  for (const [x, z] of [[-.18, 0], [.2, .1], [0, -.22]]) b.ell(.2, .28, .2, 0xfff0cf, x, .36, z, {}, 8).ico(.06, 0x8fd06a, x, .5, z + .13);
});
def('hydrant', '소화전', 8, 14, 3, .4, .9, 'launch', [0xe83f3f, 0x7fd4ff], b => b.cyl(.2, .24, .7, 0xe23b36, 0, .35, 0).sph(.22, 0xe23b36, 0, .7, 0, {}, 8).box(.6, .16, .16, 0xffd24a, 0, .5, 0));
def('trash', '쓰레기통', 7, 10, 1, .4, .9, 'launch', [0x6f8f9a, 0xd0d0d0], b => b.cyl(.36, .3, .75, 0x4f8f8a, 0, .38, 0).cyl(.4, .4, .1, 0x3a6f6c, 0, .8, 0));
def('bench', '벤치', 12, 22, 5, .8, .8, 'shatter', [0xb5763d], b => b.box(1.5, .1, .5, 0xb5763d, 0, .45, 0).box(1.5, .45, .1, 0xc5864d, 0, .78, -.22).box(.1, .45, .45, 0x555555, -.6, .22, 0).box(.1, .45, .45, 0x555555, .6, .22, 0));

// ---------- 나무와 바위 (형 ~ 어른) ----------
def('palm', '작은 야자수', 15, 40, 10, .5, 3.2, 'topple', [0x4fbf4a, 0xa87b46], b => {
  for (let i = 0; i < 4; i++) b.cyl(.15, .2, .75, i % 2 ? 0xa8794a : 0x946739, i * i * .025, .37 + i * .7, 0, {}, 6);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; b.cone(.28, 1.5, i % 2 ? 0x4fbf4a : 0x3da53f, .25 + Math.cos(a) * .65, 2.95, Math.sin(a) * .65, { r: [Math.sin(a) * 1.95, 0, -Math.cos(a) * 1.95], s: [1, 1, .5] }, 4); }
  b.ico(.16, 0x7a4a22, .4, 2.8, .12).ico(.16, 0x7a4a22, .1, 2.8, -.12);
});
def('tree', '작은 나무', 15, 40, 10, .5, 3, 'topple', [0x5fbf45, 0x8a5a34], b => b.cyl(.16, .24, 1.2, 0x8a5a34, 0, .6, 0).ico(.95, 0x62bd48, 0, 1.9, 0, {}, 1).ico(.65, 0x78d25a, .4, 2.4, .2, {}, 1).ico(.55, 0x55ad40, -.45, 2.25, -.2, {}, 1), { tints: [0xffffff, 0xf0ffd0, 0xffe9c0] });
const bigTree = (b: GeoBuilder, c: number[]) => {
  b.cyl(.4, .75, 4.5, 0x7a4f2d, 0, 2.25, 0);
  b.ico(2.3, c[0], 0, 5.6, 0, {}, 1).ico(1.6, c[1], 1.4, 6.5, .5, {}, 1).ico(1.5, c[2], -1.5, 5.2, -.6, {}, 1).ico(1.3, c[1], -.2, 7.4, -.5, {}, 1);
};
def('bigtree', '큰 원시 나무', 30, 130, 18, 1, 8, 'topple', [0x3f9a3f, 0x7a4f2d], b => bigTree(b, [0x3f9f46, 0x57b84d, 0x358a3e]), { jitter: .3 });
def('bigtree2', '큰 나무', 30, 130, 18, 1, 8, 'topple', [0x5fb84a, 0x7a4f2d], b => bigTree(b, [0x5cb548, 0x74cb59, 0x4da040]), { tints: [0xffffff, 0xffe2b0, 0xe9ffd0] });
def('rock', '바위', 25, 60, 10, 1, 1.4, 'shatter', [0x9a9a94, 0x77776f], b => b.ico(1, 0x9d9c94, 0, .55, 0, { s: [1.1, .85, 1] }).ico(.5, 0x86857d, .75, .3, .3));
def('boulder', '거대 바위', 45, 170, 20, 2, 3, 'shatter', [0x8f8a80, 0x6f6a62], b => b.ico(2.1, 0x928c80, 0, 1.2, 0, { s: [1.05, .95, 1] }).ico(1, 0x7d776c, 1.5, .6, .8).box(1.3, .25, 1.1, 0x6fae4a, -.1, 3, 0, { r: [.1, .5, .05] }));
def('bone', '화석 뼈', 18, 46, 8, 1, 1.6, 'shatter', [0xf3ead2], b => { for (let i = 0; i < 4; i++) b.tor(.8 - i * .1, .09, 0xf0e6cc, 0, .1, i * .5 - .7, {}, 14); b.cyl(.09, .09, 2, 0xe4d8b8, 0, .9, 0, { r: [Math.PI / 2, 0, 0] }, 6); });

const sapling = (b: GeoBuilder, c: number[], glow = false) => b.cyl(.07, .1, .7, 0x8a5a34, 0, .35, 0, {}, 5).cone(.48, .8, c[0], 0, .85, 0, {}, 7).cone(.36, .7, c[1], 0, 1.3, 0, { glow }, 7);
def('sapling', '꼬마 나무', 5, 9, 1, .38, 1.6, 'topple', [0x5fbf45, 0x8a5a34], b => sapling(b, [0x4aa84a, 0x66c95a]), { tints: [0xffffff, 0xf4ffc8, 0xffdcb0, 0xffd0e0] });
def('xsapling', '꼬마 외계 나무', 5, 9, 1, .38, 1.6, 'topple', [0xb05aff, 0x5ef0ff], b => sapling(b, [0x8f3fd8, 0x5ee0d0], true));

// ---------- 동물 ----------
const critter = (b: GeoBuilder, c: number, belly: number, s: number, o: { ear?: number; horn?: boolean; leg?: number; neck?: number; trunk?: boolean; wool?: boolean }) => {
  const L = (o.leg ?? .35) * s;
  for (const [x, z] of [[-.22, .35], [.22, .35], [-.22, -.35], [.22, -.35]]) b.cyl(.08 * s, .09 * s, L, o.wool ? 0x444444 : c, x * s, L / 2, z * s, {}, 6);
  o.wool ? b.ico(.52 * s, c, 0, L + .32 * s, 0, { s: [.95, .9, 1.25] }, 1) : b.ell(.36 * s, .36 * s, .6 * s, c, 0, L + .25 * s, 0, {}, 9);
  const hy = L + (.5 + (o.neck ?? 0)) * s, hz = .6 * s;
  if (o.neck) b.cyl(.13 * s, .2 * s, o.neck * s + .3 * s, c, 0, hy - .25 * s, hz - .1 * s, { r: [.3, 0, 0] }, 7);
  b.sph(.28 * s, o.wool ? 0x4a4440 : c, 0, hy, hz, {}, 9).sph(.15 * s, belly, 0, hy - .07 * s, hz + .2 * s, {}, 7);
  for (const x of [-1, 1]) {
    b.sph(.055 * s, 0x111111, x * .15 * s, hy + .07 * s, hz + .2 * s, {}, 6);
    if (o.ear) b.ell(.07 * s, o.ear * s, .05 * s, c, x * .13 * s, hy + .2 * s + o.ear * s * .6, hz - .05 * s, { r: [0, 0, -x * .2] }, 6);
    if (o.horn) b.cone(.05 * s, .45 * s, 0xd8c39a, x * .16 * s, hy + .4 * s, hz - .05 * s, { r: [0, 0, -x * .5] }, 5);
    if (o.trunk) b.ell(.3 * s, .34 * s, .06 * s, c, x * .4 * s, hy, hz - .1 * s, { r: [0, x * .5, 0] }, 8).cone(.05 * s, .4 * s, 0xfff5df, x * .14 * s, hy - .2 * s, hz + .4 * s, { r: [1.4, 0, 0] }, 5);
  }
  if (o.trunk) b.cyl(.08 * s, .13 * s, .6 * s, c, 0, hy - .33 * s, hz + .3 * s, { r: [-.25, 0, 0] }, 7);
};
const ani = (speed: number) => ({ animal: { speed } });
def('rabbit', '토끼', 10, 6, 1, .4, .8, 'launch', [0xffffff], b => critter(b, 0xf6efe8, 0xffc9cf, .65, { ear: .28, leg: .2 }), ani(3.6));
def('babydino', '꼬마 공룡', 12, 10, 2, .45, 1, 'launch', [0x9be070], b => { critter(b, 0x8bd05a, 0xf4efb0, .75, { leg: .3, neck: .2 }); b.cone(.2, .9, 0x8bd05a, 0, .42, -.65, { r: [-1.5, 0, 0] }); }, ani(3.5));
def('pig', '돼지', 12, 9, 1, .55, .9, 'launch', [0xffb0bd], b => { critter(b, 0xffa9b8, 0xff8299, .9, { ear: .1, leg: .22 }); b.tor(.1, .03, 0xff8299, 0, .5, -.58, {}, 8); }, ani(3.2));
def('goat', '염소', 13, 9, 1, .5, 1.2, 'launch', [0xf0e6d8, 0x8a7a66], b => { critter(b, 0xe9ddc9, 0xd2c0a6, .9, { ear: .08, horn: true, leg: .42, neck: .08 }); b.cone(.07, .25, 0xfff8ea, 0, .58, .72, { r: [Math.PI, 0, 0] }, 5); }, ani(3.6));
def('sheep', '양', 14, 9, 1, .6, 1.1, 'launch', [0xffffff], b => critter(b, 0xfffaf0, 0x5a524c, .95, { ear: .08, leg: .35, wool: true }), ani(3.1));
def('deer', '사슴', 24, 22, 10, .7, 1.9, 'launch', [0xb98552], b => critter(b, 0xb97f4c, 0xf3e0c4, 1.2, { ear: .12, horn: true, leg: .6, neck: .25 }), ani(5.5));
def('cow', '소', 28, 22, 10, .9, 1.7, 'launch', [0xffffff, 0x333333], b => { critter(b, 0xfaf6f0, 0xffb9b9, 1.45, { ear: .08, horn: true, leg: .42 }); b.ico(.36, 0x3a3230, .36, 1.05, .15).ico(.3, 0x3a3230, -.38, 1.15, -.35); }, ani(3.8));
def('elephant', '코끼리', 80, 240, 20, 1.7, 3.4, 'launch', [0x9aa4b0], b => critter(b, 0x93a0ae, 0xb4bfca, 3, { leg: .4, trunk: true }), ani(4.2));
def('slime', '우주 슬라임', 10, 8, 1, .45, .8, 'launch', [0x5dffb0], b => b.ell(.45, .36, .45, 0x3fe0a0, 0, .33, 0, {}, 10).sph(.09, 0x10202a, -.15, .42, .36, {}, 6).sph(.09, 0x10202a, .15, .42, .36, {}, 6).cyl(.02, .02, .4, 0x3fe0a0, 0, .8, 0, {}, 4).ico(.09, 0xb7ffe0, 0, 1, 0, { glow: true }), ani(3.4));

// ---------- 도시 소품과 차량 ----------
def('lamp', '가로등', 22, 60, 10, .35, 5, 'topple', [0x777777, 0xfff2a0], b => b.cyl(.1, .16, 5, 0x5a636b, 0, 2.5, 0, {}, 6).box(1.4, .12, .16, 0x5a636b, .6, 5, 0).box(.5, .14, .26, 0xfff4b8, 1.1, 4.9, 0, { glow: true }));
def('signal', '신호등', 24, 70, 12, .35, 5, 'topple', [0x555555, 0xff4444, 0x44ff66], b => b.cyl(.12, .16, 5, 0x454b50, 0, 2.5, 0, {}, 6).box(2, .12, .12, 0x454b50, .9, 4.9, 0).box(.4, 1.1, .35, 0x2c3034, 1.7, 4.6, 0).sph(.13, 0xff4b4b, 1.7, 4.95, .18, { glow: true }, 6).sph(.13, 0xffd84b, 1.7, 4.6, .18, {}, 6).sph(.13, 0x4bff7a, 1.7, 4.25, .18, { glow: true }, 6));
const wheels = (b: GeoBuilder, w: number, zs: number[], r: number) => { for (const z of zs) for (const x of [-w, w]) b.cyl(r, r, .25, 0x2a2a2e, x, r, z, { r: [0, 0, Math.PI / 2] }, 10).cyl(r * .5, r * .5, .27, 0xc8ccd0, x, r, z, { r: [0, 0, Math.PI / 2] }, 8); };
def('car', '자동차', 50, 100, 15, 1.6, 1.5, 'launch', [0xff6b5e, 0x9fd0ff, 0x333333], b => {
  b.box(1.8, .6, 3.8, 0xffffff, 0, .65, 0).box(1.6, .6, 1.9, 0xffffff, 0, 1.2, -.2).box(1.64, .42, 1.6, 0x35506b, 0, 1.2, -.2).box(1.4, .42, 1.96, 0x35506b, 0, 1.2, -.2);
  wheels(b, .85, [-1.15, 1.15], .36);
  for (const x of [-.6, .6]) b.box(.32, .18, .06, 0xfff6c8, x, .72, 1.92, { glow: true }).box(.32, .18, .06, 0xff4040, x, .72, -1.92);
}, { tints: CARS, box: [.95, 1.95] });
def('truck', '트럭', 80, 170, 20, 2, 2.8, 'launch', [0xffffff, 0x4a7ad0], b => { b.box(2.2, 1.3, 1.6, 0x4a86e0, 0, 1.25, 2.1).box(2, .5, .1, 0x2c4660, 0, 1.6, 2.92).box(2.4, 2.1, 4, 0xffffff, 0, 1.75, -.8); wheels(b, 1.05, [2, -.6, -2.1], .5); }, { tints: PASTEL, box: [1.25, 3] });
def('bus', '버스', 120, 260, 22, 2.4, 3.2, 'launch', [0xffd23f, 0x9fd0ff], b => { b.box(2.5, 2.4, 8, 0xffffff, 0, 1.75, 0).box(2.56, .85, 7.2, 0x35506b, 0, 2.2, 0).box(2.3, .9, 8.06, 0x35506b, 0, 2.1, 0).box(2.2, .25, 2, 0xeeeeee, 0, 3.05, -1); for (const z of [-2.4, -.8, .8, 2.4]) b.box(2.6, .9, .15, 0xffffff, 0, 2.2, z); wheels(b, 1.15, [-2.6, 2.6], .5); }, { tints: [0xffd23f, 0x66c7ff, 0x8be07b, 0xff8f6b], box: [1.3, 4] });

// ---------- 건물 ----------
def('hut', '원시 오두막', 100, 220, 20, 2.4, 4, 'collapse', [0xc9a25e, 0x8a5a34], b => { b.cyl(2.2, 2.3, 2, 0xb98b56, 0, 1, 0, {}, 9).cone(3, 2.4, 0xd9b566, 0, 3.1, 0, {}, 9).box(1, 1.5, .2, 0x4a2f1c, 0, .75, 2.2); for (let i = 0; i < 6; i++) b.cyl(.09, .09, 2.2, 0x7a5230, Math.cos(i * 1.05) * 2.3, 1.1, Math.sin(i * 1.05) * 2.3, {}, 5); b.tor(.4, .08, 0xf4ecd8, 0, 2.2, 2.3, {}, 8); });
def('totem', '거대 석상', 150, 310, 24, 2, 7, 'topple', [0x9a968c, 0x7aa35c], b => { b.box(2.8, 4.4, 2.4, 0x98948a, 0, 2.2, 0).box(2.4, 2.4, 2.2, 0xa5a197, 0, 5.4, 0).box(2.8, .5, 2.6, 0x8a867c, 0, 6.2, 0).box(.6, 1.2, .7, 0xaeaaa0, 0, 5.1, 1.2); for (const x of [-.65, .65]) b.box(.5, .35, .1, 0x3a3833, x, 5.6, 1.12); b.box(1.2, .2, .1, 0x3a3833, 0, 4.5, 1.15).box(1.4, .15, 1.2, 0x6fae4a, .4, 6.5, 0); });
def('temple', '고대 신전', 300, 620, 30, 6, 11, 'collapse', [0xd8c08a, 0xa88d5c], b => { for (let i = 0; i < 5; i++) b.box(11 - i * 1.9, 1.8, 11 - i * 1.9, i % 2 ? 0xcdb27a : 0xdcc48e, 0, .9 + i * 1.8, 0); b.box(2, 9.3, 1.2, 0xb99c66, 0, 4.2, 3, { r: [-.5, 0, 0] }).box(3, 2.4, 3, 0xc7a968, 0, 10.2, 0).box(1, 1.6, .2, 0x3a2c1c, 0, 10, 1.5).box(3.6, .5, 3.6, 0xe0c88e, 0, 11.5, 0).ico(.6, 0x55ffd5, 0, 12.4, 0, { glow: true }); }, { box: [5.5, 5.5] });
def('spire', '화산 바위산', 1000, 1750, 40, 6.5, 26, 'collapse', [0x5a4a48, 0xff7a2a], b => {
  for (let i = 0; i < 5; i++) b.cyl(5 - i * 1.05, 6.8 - i * 1.1, 5.4, [0x5e4d4a, 0x6b5854, 0x554543][i % 3], (i % 2) * .4, 2.6 + i * 5, 0, { r: [0, i * .6, 0] }, 7);
  for (let i = 0; i < 4; i++) { const a = i * 1.57; b.box(.6, 10, .3, 0xff6a1f, Math.cos(a) * 3.3, 18, Math.sin(a) * 3.3, { r: [Math.sin(a) * .2, -a + Math.PI / 2, 0], glow: true }); }
  b.cyl(.7, .7, .3, 0xffc04a, .2, 25.5, 0, { glow: true });
});
def('house', '주택', 100, 220, 20, 3, 5.5, 'collapse', [0xf3e3c8, 0xd9574a, 0xb5763d], b => {
  b.box(5.4, 3, 5, 0xfdf3e0, 0, 1.5, 0);
  b.cone(4.35, 2.4, 0xd9574a, 0, 4.15, 0, { r: [0, Math.PI / 4, 0] }, 4);
  b.box(1, 2, .15, 0x8a5a34, -.9, 1, 2.52); for (const [x, z, ry] of [[1.2, 2.52, 0], [2.72, 0, 1], [-2.72, 0, 1]]) b.box(ry ? .1 : 1.2, 1.1, ry ? 1.3 : .1, 0x8fd2ff, x, 1.8, z).box(ry ? .14 : 1.3, .12, ry ? 1.4 : .14, 0xffffff, x, 1.8, z);
  b.box(.7, 1.6, .7, 0xb0604a, 1.5, 4.8, -.8);
}, { box: [2.7, 2.5], tints: PASTEL });
def('shop', '상점', 150, 310, 24, 3.4, 5, 'collapse', [0xffe0a8, 0xff6b6b, 0x9fd8ff], b => {
  b.box(6.4, 4.4, 5.6, 0xfff0d6, 0, 2.2, 0).box(6.8, .5, 6, 0xd9c7a8, 0, 4.5, 0).box(5, 1.9, .1, 0x7cc6f2, 0, 1.3, 2.82);
  for (let i = 0; i < 8; i++) b.box(.8, .12, 1.3, i % 2 ? 0xffffff : 0xff5d5d, -2.8 + i * .8, 2.75, 3.3, { r: [.35, 0, 0] });
  b.box(4, 1.1, .3, 0x3f7de0, 0, 5.2, 2.5); for (let i = 0; i < 4; i++) b.box(.5, .6, .1, 0xfff3a0, -1.2 + i * .8, 5.2, 2.68, { glow: true });
}, { box: [3.2, 2.8], tints: PASTEL });
const floors = (b: GeoBuilder, w: number, d: number, h: number, n: number, wall: number, win: number, y0 = 0, glowEvery = 0) => {
  b.box(w, h, d, wall, 0, y0 + h / 2, 0);
  const fh = h / n;
  for (let i = 0; i < n; i++) b.box(w + .12, fh * .5, d * .86, win, 0, y0 + fh * (i + .55), 0, { glow: !!glowEvery && i % glowEvery === 0 }).box(w * .86, fh * .5, d + .12, win, 0, y0 + fh * (i + .55), 0, { glow: !!glowEvery && i % glowEvery === 0 });
  for (const t of [-.22, .22]) b.box(w + .2, h, d * .05, wall, 0, y0 + h / 2, d * t).box(w * .05, h, d + .2, wall, w * t, y0 + h / 2, 0);
};
def('apartment', '아파트', 300, 620, 30, 6, 19, 'collapse', [0xf0e6d8, 0x9fc8e8, 0xc08a6a], b => { floors(b, 10, 9, 18, 7, 0xf3e9da, 0x5a86ad); b.box(10.6, .8, 9.6, 0xb77d5e, 0, 18.3, 0).box(2.4, 2, 2.4, 0xd8d0c4, 2, 19.6, 1).cyl(1, 1, 1.8, 0x8a7a6a, -2.5, 19.6, -1.5).box(3, 2.6, .3, 0x4a3a30, 0, 1.3, 4.6); }, { box: [5, 4.5], tints: PASTEL });
def('skyscraper', '고층 빌딩', 1000, 1750, 40, 7.5, 50, 'collapse', [0x8fb4d8, 0xd8e6f4, 0x556677], b => { floors(b, 13, 13, 32, 10, 0xc9d8e8, 0x2f5f96); floors(b, 10, 10, 12, 4, 0xd8e4f0, 0x3a70aa, 32); b.box(14, 2.4, 14, 0x7d8b9a, 0, 1.2, 0).box(6, 3, 6, 0xb0c0d0, 0, 45.5, 0).cyl(.1, .35, 9, 0xd0d8e0, 0, 51, 0, {}, 6).ico(.45, 0xff4b4b, 0, 55.5, 0, { glow: true }); }, { box: [7, 7], tints: [0xffffff, 0xd8ffe9, 0xffe6cf, 0xd9d4ff] });

// ---------- 우주 ----------
def('xgrass', '외계 풀', 2, 1, 1, .45, .6, 'pop', [0x53f2d0, 0xb06aff], b => blades(b, [0x2fae9c, 0x5ef5dc, 0x7d5ad0], 6, .75, true), { decor: true });
def('xflower', '발광 꽃', 2, 1, 1, .4, .8, 'pop', [0xff6af0, 0x6af5ff], b => { for (const [x, z, c] of [[0, 0, 0xff5ee8], [.25, .18, 0x5ef0ff]]) b.cyl(.03, .04, .6, 0x3a7f7a, x, .3, z, {}, 4).cone(.18, .25, c, x, .66, z, { r: [Math.PI, 0, 0], glow: true }, 5); }, { decor: true });
def('xshroom', '우주 버섯', 6, 8, 1, .45, .9, 'launch', [0x6a7dff, 0x9ffff0], b => b.cyl(.12, .18, .6, 0xcfc4ff, 0, .3, 0).sph(.42, 0x4a52d8, 0, .58, 0, { s: [1, .65, 1] }, 9).ico(.1, 0x7dfff0, .2, .78, .18, { glow: true }).ico(.09, 0x7dfff0, -.22, .76, .05, { glow: true }).ico(.08, 0x7dfff0, .02, .78, -.25, { glow: true }));
def('pod', '보급 상자', 9, 14, 3, .6, .9, 'launch', [0xc8d4e4, 0xff9a3c], b => b.box(.95, .8, .95, 0xbcc8da, 0, .42, 0).box(1, .14, 1, 0xff9a3c, 0, .42, 0).box(.3, .3, 1.02, 0x5ef0ff, 0, .5, 0, { glow: true }));
def('xtree', '외계 나무', 15, 40, 10, .5, 3.4, 'topple', [0xb05aff, 0x3adcc0], b => { b.cyl(.12, .28, 2.4, 0x3c3f7a, 0, 1.2, 0).ico(.85, 0x8f3fd8, 0, 2.7, 0, {}, 1).ico(.5, 0xb565f5, .5, 3.2, .2, {}, 1); for (let i = 0; i < 4; i++) b.ico(.13, 0x7dffe6, Math.cos(i * 1.6) * .8, 2.3 + i * .25, Math.sin(i * 1.6) * .8, { glow: true }); });
def('crystal', '수정 바위', 25, 60, 10, 1, 2, 'shatter', [0x5ee0ff, 0xb08aff], b => b.cone(.5, 2.4, 0x4fc4f0, 0, 1.1, 0, { glow: true }, 5).cone(.35, 1.6, 0x8f6af0, .5, .7, .2, { r: [0, 0, -.45] }, 5).cone(.35, 1.4, 0x6a8af0, -.45, .6, .1, { r: [.2, 0, .5] }, 5).ico(.75, 0x54406a, 0, .15, 0, { s: [1.3, .5, 1.3] }));
def('xlamp', '네온 기둥', 22, 60, 10, .35, 5, 'topple', [0x34e7ff, 0x334466], b => b.cyl(.15, .25, 4.6, 0x2c3560, 0, 2.3, 0, {}, 6).cyl(.22, .22, 1, 0x34e7ff, 0, 4.7, 0, { glow: true }, 6).tor(.5, .06, 0xff5ee8, 0, 4.7, 0, { r: [Math.PI / 2, 0, 0], glow: true }, 12));
def('hover', '호버카', 50, 100, 15, 1.6, 1.5, 'launch', [0x9fd0ff, 0xff5ee8], b => b.ell(1, .45, 2, 0xffffff, 0, .9, 0, {}, 10).ell(.7, .5, .9, 0x1e2d52, 0, 1.2, .1, {}, 9).box(1.5, .08, 3, 0x34e7ff, 0, .48, 0, { glow: true }).box(2.3, .12, .7, 0xe0e6f4, 0, .95, -1.3), { tints: CARS, box: [.95, 1.95] });
def('rover', '탐사 트럭', 100, 220, 20, 2.2, 3, 'launch', [0xe0e6f4, 0xff9a3c], b => { b.box(2.6, 1.6, 5, 0xe6ebf6, 0, 1.6, 0).box(2.4, .8, 1, 0x1e2d52, 0, 2, 2.1).box(2.64, .25, 5.04, 0xff9a3c, 0, 1.3, 0).cyl(.9, 1.1, .5, 0x8a94aa, 0, 2.6, -1).ico(.35, 0xff5050, 0, 3.1, -1, { glow: true }); wheels(b, 1.3, [-1.8, 0, 1.8], .6); }, { box: [1.4, 2.6] });
def('solar', '태양광 패널', 60, 130, 18, 1.8, 2.4, 'shatter', [0x2f5fd0, 0xc8d4e4], b => b.cyl(.15, .2, 1.8, 0x8a94aa, 0, .9, 0, {}, 6).box(3.4, .12, 2.2, 0x2a4fb8, 0, 1.9, 0, { r: [.5, 0, 0] }).box(3.5, .06, .1, 0x6affff, 0, 2, 0, { r: [.5, 0, 0], glow: true }));
def('dome', '우주 주택', 100, 220, 20, 2.8, 4, 'collapse', [0xdfe6f5, 0x34e7ff], b => b.cyl(2.8, 3, .8, 0x7680a0, 0, .4, 0, {}, 12).sph(2.6, 0xe3e9f7, 0, .8, 0, { s: [1, 1.1, 1] }, 14).tor(2.5, .12, 0x34e7ff, 0, 1.5, 0, { r: [Math.PI / 2, 0, 0], glow: true }).box(1.3, 1.8, .8, 0x2c3560, 0, .9, 2.5).cyl(.05, .05, 1.6, 0xcccccc, 0, 4, 0, {}, 4).ico(.16, 0xff5ee8, 0, 4.8, 0, { glow: true }), { tints: PASTEL });
def('lab', '우주 연구소', 150, 310, 24, 3.4, 5, 'collapse', [0xcdd6ee, 0xff5ee8], b => b.box(6.4, 3.6, 5.6, 0xd6def2, 0, 1.8, 0).box(6.5, .5, 5.7, 0x2c3560, 0, 2.2, 0).box(6.56, .16, 5.76, 0xff5ee8, 0, 2.2, 0, { glow: true }).cyl(1.6, 2, 1.2, 0xa8b4d0, 0, 4.2, 0, {}, 10).sph(1.5, 0x5ee0ff, 0, 4.8, 0, { glow: true }, 10).box(1.6, 2, .2, 0x1a2040, 0, 1, 2.8), { box: [3.2, 2.8] });
def('dish', '대형 안테나', 220, 450, 27, 3, 8, 'topple', [0xe0e6f4], b => b.cyl(.6, 1.4, 4.5, 0x8a94b4, 0, 2.2, 0).cone(3.6, 1.8, 0xe6ecfa, 0, 6, .6, { r: [2.3, 0, 0] }, 14).cyl(.08, .08, 2.6, 0x8a94b4, 0, 7, 1.6, { r: [.85, 0, 0] }, 5).ico(.35, 0xff5050, 0, 7.9, 2.6, { glow: true }));
def('xtower', '미래 아파트', 300, 620, 30, 6, 22, 'collapse', [0xaab6da, 0x34e7ff], b => { b.cyl(4.6, 5, 20, 0x8d99c4, 0, 10, 0, {}, 8); for (let i = 0; i < 7; i++) b.cyl(5.05, 5.05, .7, i % 2 ? 0x34e7ff : 0x1c2348, 0, 2.5 + i * 2.6, 0, { glow: i % 2 === 1 }, 8); b.cone(4.6, 3, 0xc5cdea, 0, 21.5, 0, {}, 8).tor(5.6, .3, 0xff5ee8, 0, 14, 0, { r: [Math.PI / 2, 0, 0], glow: true }); }, { box: [5, 5] });
def('skyspire', '초거대 우주 타워', 1000, 1750, 40, 7.5, 54, 'collapse', [0x7680b8, 0x34e7ff, 0xff5ee8], b => { b.cyl(3, 7.4, 44, 0x6a74aa, 0, 22, 0, {}, 8); for (let i = 0; i < 9; i++) { const R = 7.1 - i * .48; b.cyl(R, R, .6, i % 3 ? 0x34e7ff : 0xff5ee8, 0, 4 + i * 4.6, 0, { glow: true }, 8); } b.sph(4.4, 0xaab4e6, 0, 46, 0, { s: [1, .55, 1] }, 14).tor(6.2, .4, 0x34e7ff, 0, 46, 0, { r: [Math.PI / 2, 0, 0], glow: true }).cone(1, 9, 0xd0d8ff, 0, 52, 0); }, { box: [6.5, 6.5] });
def('rocket', '우주 로켓', 800, 1400, 38, 4, 34, 'topple', [0xffffff, 0xff5050, 0xffb03c], b => { b.cyl(3, 3, 22, 0xf4f6fc, 0, 14, 0, {}, 12).cone(3, 8, 0xe8483f, 0, 29, 0, {}, 12).cyl(3.05, 3.05, 1.4, 0xe8483f, 0, 18, 0, {}, 12).sph(1.2, 0x5ee0ff, 0, 22, 2.4, { glow: true }, 10).cyl(2, 2.8, 3, 0x555f7a, 0, 2, 0, {}, 10); for (let i = 0; i < 4; i++) b.box(.4, 8, 3.4, 0xe8483f, Math.sin(i * 1.57) * 3.8, 4.5, Math.cos(i * 1.57) * 3.8, { r: [0, i * 1.57, 0] }); });

// ---------- 공룡한글 ----------
def('hawk', '매', 14, 9, 1, .55, 1.6, 'launch', [0x8a5a34, 0xfff2dc], b => {
  b.ell(.24, .24, .45, 0x7a4f2d, 0, 1, 0, {}, 9).sph(.2, 0xfff2dc, 0, 1.14, .42, {}, 9).cone(.09, .22, 0xffb52e, 0, 1.1, .66, { r: [1.7, 0, 0] }, 5).box(.34, .05, .4, 0x5f3d22, 0, 1, -.55);
  for (const x of [-1, 1]) b.box(.75, .06, .42, 0x8a5a34, x * .5, 1.12, 0, { r: [0, 0, x * .3] }).box(.4, .05, .3, 0x5f3d22, x * 1.0, 1.26, -.04, { r: [0, 0, x * .25] }).sph(.045, 0x111111, x * .13, 1.2, .55, {}, 6).cone(.05, .16, 0xffb52e, x * .1, .74, .05, { r: [Math.PI, 0, 0] }, 4);
}, ani(3.6));
def('rhino', '코뿔소', 16, 9, 1, .75, 1.4, 'launch', [0x9aa4b0], b => { critter(b, 0x97a2b2, 0xb4bfcc, 1.25, { ear: .1, leg: .28 }); b.cone(.13, .55, 0xfff5df, 0, 1.16, 1.08, { r: [.45, 0, 0] }, 7).cone(.09, .28, 0xfff5df, 0, 1.28, .82, { r: [.2, 0, 0] }, 6); }, ani(3.2));
def('cherry', '벚나무', 15, 22, 5, .5, 3, 'topple', [0xffb7d0, 0x8a5a34], b => b.cyl(.16, .24, 1.3, 0x7a4a3a, 0, .65, 0).ico(.95, 0xffb7d0, 0, 1.95, 0, {}, 1).ico(.65, 0xffd0e0, .45, 2.45, .2, {}, 1).ico(.6, 0xff9fc2, -.5, 2.25, -.2, {}, 1));
const roof = (b: GeoBuilder, w: number, d: number, y: number, h: number, c = 0x39424e) => b.cone(1, h, c, 0, y + h / 2, 0, { r: [0, Math.PI / 4, 0], s: [w * .72, 1, d * .72] }, 4).box(w * 1.06, .22, d * 1.06, 0x2c343e, 0, y, 0);
def('hanok', '기와집', 100, 220, 20, 3, 4.6, 'collapse', [0x39424e, 0xf5ead2, 0x9a5a34], b => {
  b.box(5.8, .5, 5, 0xb5b0a4, 0, .25, 0).box(5, 2.3, 4.2, 0xfaf0dc, 0, 1.6, 0); roof(b, 6.6, 5.8, 2.9, 1.8);
  for (const x of [-2.4, -.8, .8, 2.4]) b.cyl(.15, .15, 2.4, 0x9a4a2a, x, 1.6, 2.2, {}, 7); for (const x of [-1.6, 0, 1.6]) b.box(1.1, 1.5, .1, 0xd9b27a, x, 1.4, 2.12);
}, { box: [2.9, 2.5] });
def('pagoda', '석탑', 300, 620, 30, 4.5, 13, 'collapse', [0xc9c2b2, 0x39424e, 0xd04a3a], b => { for (let i = 0; i < 4; i++) { const w = 7.6 - i * 1.5; b.box(w, 1.9, w, i % 2 ? 0x2f8f7a : 0xc8483a, 0, 1 + i * 3, 0); roof(b, w * 1.4, w * 1.4, 2 + i * 3, 1.1); } b.cyl(.1, .3, 2.2, 0xffcf3a, 0, 13.2, 0); }, { box: [4.2, 4.2] });
def('palace', '궁궐', 1000, 1750, 40, 8, 20, 'collapse', [0x39424e, 0xc8483a, 0x2f8f7a, 0xffcf3a], b => { b.box(15, 2.4, 12, 0xc9c2b2, 0, 1.2, 0).box(12, 5.4, 9, 0xfaf0dc, 0, 5, 0); for (let i = 0; i < 6; i++) b.cyl(.45, .45, 5.6, 0xc8483a, -5.5 + i * 2.2, 5, 4.8, {}, 8); b.box(13, .9, 10, 0x2f8f7a, 0, 8, 0); roof(b, 16, 13, 8.6, 3.2); b.box(8, 3, 5.6, 0xfaf0dc, 0, 12, 0).box(8.6, .7, 6.2, 0x2f8f7a, 0, 13.6, 0); roof(b, 11.5, 9, 14, 4.4); b.ico(.6, 0xffcf3a, 0, 18.8, 0, { glow: true }); }, { box: [7.5, 6] });
const candy = (b: GeoBuilder, s: number) => { b.cyl(.07 * s, .07 * s, 1.7 * s, 0xffffff, 0, .85 * s, 0, {}, 6); for (let i = 0; i < 3; i++) b.cyl((.72 - i * .22) * s, (.72 - i * .22) * s, (.22 + i * .05) * s, i % 2 ? 0xffffff : 0xff6fa8, 0, 2.1 * s, 0, { r: [Math.PI / 2, 0, 0] }, 18); };
def('lolli', '꼬마 사탕나무', 5, 9, 1, .38, 1.6, 'topple', [0xff6fa8, 0xffffff], b => candy(b, .6), { tints: [0xffffff, 0xfff0a0, 0xa0f0ff, 0xc0ffb0, 0xe0c0ff] });
def('lollipop', '사탕나무', 15, 22, 5, .5, 3.6, 'topple', [0xff6fa8, 0x8fe0ff], b => candy(b, 1.25), { tints: [0xffffff, 0xfff0a0, 0xa0f0ff, 0xc0ffb0, 0xe0c0ff] });
const dice = (b: GeoBuilder, s: number) => { b.box(s, s, s, 0xffffff, 0, s / 2, 0); const p = (x: number, y: number, z: number) => b.sph(s * .1, 0xe8483f, x * s, (y + .5) * s, z * s, { s: [z ? 1 : x && Math.abs(x) > .45 ? .3 : 1, y > .45 ? .3 : 1, Math.abs(z) > .45 ? .3 : 1] }, 8); p(0, .5, 0); for (const q of [-.25, .25]) { p(q, q, .5); p(.5, q, -q); p(-.5, q, q); p(q, -q, -.5); } p(-.5, 0, 0); };
def('dice', '주사위', 9, 9, 1, .6, 1, 'launch', [0xffffff, 0xe8483f], b => dice(b, 1), { tints: [0xffffff, 0xffe0a0, 0xc0e8ff, 0xffc8dc] });
def('bigdice', '왕주사위', 45, 130, 18, 2, 3.4, 'launch', [0xffffff, 0xe8483f], b => dice(b, 3.2), { tints: [0xffffff, 0xffe0a0, 0xc0e8ff, 0xffc8dc], box: [1.6, 1.6] });
def('cake', '케이크 집', 100, 220, 20, 2.8, 4.6, 'collapse', [0xfff0f4, 0xff8fb8, 0x9a5a34], b => { b.cyl(2.8, 2.8, 1.9, 0xd99a5a, 0, .95, 0, {}, 18).cyl(2.9, 2.9, .5, 0xffb0cc, 0, 1.95, 0, {}, 18).cyl(1.9, 1.9, 1.4, 0xfff0d8, 0, 2.9, 0, {}, 16).cyl(2, 2, .4, 0xff8fb8, 0, 3.6, 0, {}, 16); for (let i = 0; i < 8; i++) b.sph(.28, 0xff3b5c, Math.cos(i * .785) * 2.5, 2.35, Math.sin(i * .785) * 2.5, {}, 8); for (const x of [-.7, 0, .7]) b.cyl(.1, .1, .8, 0x8fe0ff, x, 4.2, 0, {}, 6).ico(.16, 0xffd23f, x, 4.75, 0, { glow: true }); b.box(1, 1.4, .2, 0x7a4a2a, 0, .7, 2.75); });
def('gift', '선물 탑', 150, 310, 24, 2.2, 6.5, 'topple', [0xff5d7a, 0x5ac8ff, 0xffd23f], b => { [[3.6, 0xff5d7a], [2.8, 0x5ac8ff], [2, 0x8be07b]].reduce((y, [s, c]) => { b.box(s, s * .8, s, c, 0, y + s * .4, 0).box(s + .06, s * .82, s * .2, 0xffe14a, 0, y + s * .4, 0).box(s * .2, s * .82, s + .06, 0xffe14a, 0, y + s * .4, 0); return y + s * .8; }, 0); for (const x of [-1, 1]) b.tor(.4, .12, 0xffe14a, x * .4, 7, 0, {}, 12); });
def('castle', '장난감 성', 300, 620, 30, 5, 15, 'collapse', [0xffd9ea, 0xb39aff, 0xffe14a], b => { b.box(8, 7, 8, 0xffe4f0, 0, 3.5, 0).box(2, 3, .3, 0x9a5a7a, 0, 1.5, 4.05); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(1.4, 1.4, 10, 0xfff4fa, x * 4, 5, z * 4, {}, 12).cone(1.9, 4, 0xb39aff, x * 4, 12, z * 4, {}, 12); b.cyl(2, 2, 5, 0xffd0e4, 0, 9, 0, {}, 12).cone(2.7, 5, 0xff8fb8, 0, 14, 0, {}, 12).ico(.4, 0xffe14a, 0, 16.8, 0, { glow: true }); }, { box: [4.9, 4.9] });
def('clock', '시계탑', 1000, 1750, 40, 5, 36, 'collapse', [0xd9b27a, 0x8a6a44, 0xffcf3a], b => { b.box(8, 26, 8, 0xd2aa72, 0, 13, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(1.2, 30, 1.2, 0xb88d58, x * 3.8, 15, z * 3.8); for (let i = 0; i < 4; i++) b.box(8.3, .5, 8.3, 0x9a7444, 0, 4 + i * 5, 0); b.box(9, 7, 9, 0xe0bd88, 0, 28, 0); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, s = Math.sin(a), c = Math.cos(a); b.cyl(3, 3, .3, 0xfffbe8, s * 4.6, 28, c * 4.6, { r: [Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0], glow: true }, 20).box(i % 2 ? .4 : .3, 2.2, i % 2 ? .3 : .4, 0x222222, s * 4.75, 29, c * 4.75); } b.cone(7, 9, 0x3f6a5a, 0, 36, 0, { r: [0, Math.PI / 4, 0] }, 4).ico(.6, 0xffcf3a, 0, 41, 0, { glow: true }); }, { box: [4.6, 4.6] });

export const OBJECTS: Record<string, ObjDef> = Object.fromEntries(D.map(d => [d.id, d]));
