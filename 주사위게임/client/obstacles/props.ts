/** 장애물·도착점·장식 모델. 모두 코드로 만든 로우폴리 */
import * as T from 'three';
import { GeoBuilder } from '../characters/GeoBuilder';
import { gradient } from '../characters/MonsterModel';

export const toonMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: gradient });
export const glowMat = new T.MeshBasicMaterial({ vertexColors: true });
export const mesh = (b: GeoBuilder, shadow = true) => { const m = new T.Mesh(b.build(), [toonMat, glowMat]); m.castShadow = shadow; m.receiveShadow = true; return m; };
const G = () => new GeoBuilder(true);
export interface Prop { o: T.Group; jaw?: T.Object3D; spin?: T.Object3D; bob?: boolean; tick?: (t: number) => void }
const group = (...m: T.Object3D[]) => { const g = new T.Group(); g.add(...m); return g; };
const eyes = (b: GeoBuilder, x: number, y: number, z: number, r: number) => { for (const s of [-1, 1]) b.sph(r, 0xffffff, s * x, y, z).sph(r * .55, 0x1a1a22, s * x, y, z + r * .6); };

export function croc(): Prop {
  const b = G().ell(.42, .3, .85, 0x4d9a48).ell(.34, .22, .78, 0xe8e2a0, 0, -.1, .05).ell(.22, .2, .6, 0x4d9a48, 0, -.02, -1).ell(.1, .12, .4, 0x4d9a48, 0, 0, -1.5);
  for (let i = 0; i < 6; i++) b.cone(.1, .22, 0x2f6e36, 0, .3 - Math.abs(i - 2) * .03, .4 - i * .33, {}, 5);
  for (const x of [-.4, .4]) for (const z of [-.4, .45]) b.sph(.15, 0x3f8040, x, -.2, z);
  b.ell(.3, .12, .55, 0x4d9a48, 0, -.08, 1.05);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cone(.045, .13, 0xffffff, s * .2, .05, .85 + i * .18, {}, 5);
  const j = new T.Group(); j.position.set(0, .05, .6);
  const jb = G().ell(.32, .14, .62, 0x57ab50, 0, .08, .45).ell(.22, .04, .5, 0xd8506a, 0, -.02, .45); eyes(jb, .16, .26, .1, .13);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) jb.cone(.045, .13, 0xffffff, s * .2, -.05, .25 + i * .18, { r: [Math.PI, 0, 0] }, 5);
  j.add(mesh(jb)); const o = group(mesh(b), j); o.scale.setScalar(.95);
  return { o, jaw: j, tick: t => { j.rotation.x = -.15 - Math.max(0, Math.sin(t * 3)) * .4; } };
}
export function horse(): Prop {
  const c = 0xb5713f, m = 0x5d3318, b = G().ell(.32, .34, .62, c, 0, .85, 0).ell(.2, .42, .24, c, 0, 1.25, .55, { r: [.5, 0, 0] }).ell(.17, .17, .34, c, 0, 1.55, .8, { r: [.35, 0, 0] }).ell(.15, .14, .14, 0xe9c9a0, 0, 1.45, 1.08);
  for (const s of [-1, 1]) b.cone(.07, .2, c, s * .1, 1.8, .62).sph(.06, 0x1a1a22, s * .15, 1.6, .9);
  for (let i = 0; i < 5; i++) b.ell(.08, .17, .12, m, 0, 1.75 - i * .17, .5 - i * .07);
  b.ell(.09, .4, .12, m, 0, .75, -.7, { r: [.35, 0, 0] }).box(.5, .08, .45, 0xe0484e, 0, 1.18, -.05);
  for (const x of [-.18, .18]) for (const z of [-.38, .38]) b.cyl(.09, .08, .7, c, x, .35, z).cyl(.1, .1, .12, m, x, .06, z);
  return { o: group(mesh(b)), bob: true };
}
function gift(): Prop {
  const b = new GeoBuilder().box(.7, .6, .7, 0xff5f8f, 0, .3).box(.78, .18, .78, 0xff8fb2, 0, .66).box(.16, .78, .8, 0xffe066, 0, .39).box(.8, .78, .16, 0xffe066, 0, .39).tor(.16, .06, 0xffe066, -.15, .86, 0).tor(.16, .06, 0xffe066, .15, .86, 0);
  const o = group(mesh(b)); return { o, spin: o, bob: true };
}
function qblock(): Prop {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d')!;
  c.fillStyle = '#7b4be0'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#ffe066'; c.lineWidth = 12; c.strokeRect(8, 8, 112, 112); c.fillStyle = '#ffe066'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 70);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.BoxGeometry(.8, .8, .8), new T.MeshToonMaterial({ map: tx, gradientMap: gradient })); m.position.y = .6; m.castShadow = true;
  const o = group(m); return { o, spin: o, bob: true };
}
function sewer(): Prop {
  const b = G().cyl(.82, .82, .06, 0x111318, 0, .03, 0, {}, 20).tor(.82, .1, 0x6b7078, 0, .06, 0, { r: [Math.PI / 2, 0, 0] }).cyl(.6, .6, .08, 0x8a9098, .95, .3, -.5, { r: [0, 0, 1.1] }, 18);
  for (let i = 0; i < 3; i++) b.sph(.09, 0x8fd14f, -.3 + i * .3, .12, .1 - i * .15, { glow: true });
  return { o: group(mesh(b)) };
}
function banana(): Prop {
  const b = G();
  for (let i = 0; i < 4; i++) { const a = i * 1.57; b.ell(.13, .07, .42, i % 2 ? 0xffe14d : 0xffd12e, Math.sin(a) * .35, .1, Math.cos(a) * .35, { r: [.25, a, 0] }); }
  b.cyl(.06, .12, .4, 0xffe14d, 0, .3).cyl(.07, .07, .08, 0x6b4a1e, 0, .52); return { o: group(mesh(b)) };
}
function icePatch(): Prop { const b = G().cyl(.86, .9, .07, 0xbfefff, 0, .04, 0, {}, 14).ell(.5, .04, .16, 0xffffff, -.1, .09, -.2, { r: [0, .5, 0], glow: true }).cone(.14, .4, 0xd8f7ff, .6, .2, .4, { smooth: false }, 5).cone(.1, .28, 0xd8f7ff, .45, .15, .58, { smooth: false }, 5); return { o: group(mesh(b)) }; }
function slideTop(): Prop { const b = new GeoBuilder(); for (const x of [-.4, .4]) b.cyl(.06, .06, 1.2, 0xe0484e, x, .6, .3); for (let i = 0; i < 3; i++) b.box(.8, .08, .1, 0xffffff, 0, .25 + i * .3, .3); return { o: group(mesh(b)) }; }
function sign(): Prop { const b = new GeoBuilder().cyl(.06, .07, 1.1, 0x8a5a34, -.6, .55, -.4).box(.8, .4, .08, 0x62d26f, -.5, 1.1, -.4).cone(.3, .35, 0x62d26f, .05, 1.1, -.4, { r: [0, 0, -1.57], s: [1, 1, .3] }, 4); return { o: group(mesh(b)) }; }
// ---- 바다
function rock(): Prop { const b = new GeoBuilder().ico(.55, 0x7d8794, 0, .1, 0, {}, 1).ico(.38, 0x929ca8, .4, 0, .2).ico(.3, 0x6b7480, -.42, 0, .1).ell(.3, .08, .2, 0x6fae5c, 0, .6, 0); return { o: group(mesh(b)) }; }
function jelly(): Prop {
  const b = G().add(new T.SphereGeometry(.5, 16, 8, 0, 6.29, 0, 1.6), 0xff9be8, 0, .35, 0, { glow: true }); eyes(b, .17, .5, .4, .1);
  for (let i = 0; i < 6; i++) { const a = i * 1.05; b.cyl(.05, .02, .6, 0xd86fe0, Math.cos(a) * .32, .05, Math.sin(a) * .32); }
  return { o: group(mesh(b)), bob: true };
}
function whirl(): Prop {
  const b = G(); for (let i = 0; i < 4; i++) b.add(new T.TorusGeometry(.95 - i * .22, .07, 6, 24, 5), i % 2 ? 0x2f8fd0 : 0xdff6ff, 0, .12 - i * .05, 0, { r: [Math.PI / 2, 0, i * 1.3], glow: true });
  const m = mesh(b, false); return { o: group(m), spin: m };
}
export function boat(): Prop { const b = new GeoBuilder().box(.9, .3, 1.6, 0xb5713f, 0, .15, 0).box(.6, .28, .5, 0xb5713f, 0, .17, 1).box(.95, .08, 1.65, 0xfff4da, 0, .32, 0).cyl(.05, .05, 1.8, 0x8a5a34, 0, 1.1, .2).tri([.02, .6, .15, .02, 1.95, .15, .02, .6, -.75, .02, .6, .15, .02, .6, -.75, .02, 1.95, .15], 0xff6b5a); return { o: group(mesh(b)), bob: true }; }
export function dolphin(): Prop {
  const b = G().ell(.35, .38, .95, 0x5aa9e6, 0, .25, 0).ell(.28, .28, .85, 0xeaf6ff, 0, .14, .06).ell(.12, .1, .3, 0x5aa9e6, 0, .18, 1.05).cone(.18, .45, 0x3f8ccc, 0, .72, -.1, { r: [-.5, 0, 0], s: [.4, 1, 1] }).ell(.5, .05, .2, 0x3f8ccc, 0, .28, -1.05);
  for (const s of [-1, 1]) b.sph(.06, 0x111122, s * .28, .34, .62).ell(.3, .04, .14, 0x3f8ccc, s * .42, .1, .3, { r: [0, 0, s * -.4] });
  return { o: group(mesh(b)), bob: true };
}
function turtle(): Prop {
  const b = G().ell(.7, .38, .8, 0x4f9a55, 0, .15, 0).tor(.7, .09, 0xe8d58a, 0, .1, 0, { r: [Math.PI / 2, 0, 0] }).sph(.25, 0x8fd07a, 0, .22, .95); eyes(b, .11, .34, 1.1, .07);
  for (let i = 0; i < 6; i++) b.cyl(.17, .2, .06, 0x387a42, Math.sin(i * 1.05) * .38, .44, Math.cos(i * 1.05) * .42, {}, 6);
  for (const x of [-.75, .75]) for (const z of [-.5, .5]) b.ell(.32, .06, .18, 0x8fd07a, x, .05, z, { r: [0, x * z > 0 ? -.5 : .5, 0] });
  return { o: group(mesh(b)), bob: true };
}
export function log(): Prop { const b = G(); for (let i = -1; i <= 1; i++) b.cyl(.2, .2, 1.5, i ? 0x9a6a3e : 0xb07c48, i * .38, .1, 0, { r: [1.57, 0, 0] }, 10); b.box(1.2, .08, .1, 0xe8d5a0, 0, .3, .45).box(1.2, .08, .1, 0xe8d5a0, 0, .3, -.45); return { o: group(mesh(b)), bob: true }; }
/** 칸 종류 -> 모델. 새 장애물은 여기에 추가 */
export const PROPS: Record<string, () => Prop> = { croc, horse, bonus: gift, event: qblock, sewer, trap: banana, ice: icePatch, slide: slideTop, short: sign, rock, jelly, whirl, boat, dolphin, turtle, drift: log };

export function outhouse(): T.Group {
  const b = new GeoBuilder().box(3.4, .25, 3.2, 0xcfd8dc, 0, .12, 0).box(.18, 3, 2.6, 0x4fb3e8, -1.4, 1.7, -.2).box(.18, 3, 2.6, 0x4fb3e8, 1.4, 1.7, -.2).box(3, 3, .18, 0x7fcdf5, 0, 1.7, -1.4).box(3.5, .2, 3.2, 0xff7043, 0, 3.3, -.1).box(2.6, .3, 2.4, 0xff8a5c, 0, 3.5, -.1);
  const p = G().cyl(.5, .36, .6, 0xffffff, 0, .55, -.3, {}, 16).tor(.48, .11, 0xffffff, 0, .9, -.25, { r: [1.57, 0, 0] }).cyl(.38, .38, .04, 0x7fd8ff, 0, .88, -.25, { glow: true }, 16).ell(.55, .6, .1, 0xf4f7f9, 0, 1.35, -.72).box(1.1, .7, .4, 0xffffff, 0, 1.3, -1.05).cyl(.12, .12, .3, 0xffffff, .9, 1.3, -1.1, { r: [0, 0, 1.57] });
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const c = cv.getContext('2d')!;
  c.fillStyle = '#fff9ea'; c.beginPath(); c.roundRect(4, 4, 248, 88, 22); c.fill(); c.fillStyle = '#e8590c'; c.font = '58px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('화장실', 128, 52);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
  const s = new T.Mesh(new T.PlaneGeometry(2.8, 1.05), new T.MeshBasicMaterial({ map: tx, transparent: true })); s.position.set(0, 4.3, .9);
  const g = group(mesh(b), mesh(p), s); g.userData.sign = s; return g;
}
export function palm(b: GeoBuilder, x: number, z: number, h = 2.6) {
  for (let i = 0; i < 5; i++) b.cyl(.14, .18, h / 5 + .06, i % 2 ? 0x9a6a3e : 0x8a5c34, x + i * i * .025, .3 + i * h / 5, z);
  for (let i = 0; i < 7; i++) { const a = i * .9; b.ell(.2, .06, .8, i % 2 ? 0x4cb85a : 0x3da34d, x + .4 + Math.sin(a) * .6, h + .25, z + Math.cos(a) * .6, { r: [.35, a, 0] }); }
  b.sph(.15, 0x6b4420, x + .5, h, z + .1).sph(.15, 0x6b4420, x + .3, h, z + .2);
}
export function island(): T.Group {
  const b = new GeoBuilder(true).cyl(3.6, 4.6, .9, 0xf7dfa0, 0, -.2, 0, {}, 24).cyl(2, 2.6, .4, 0x7ccf6a, 0, .35, -.6, {}, 18);
  palm(b, -1.6, -.8, 3); palm(b, 1.5, -1.2, 2.4);
  b.box(.9, .5, .6, 0x9a5a2a, 1.6, .5, .8).box(.95, .2, .65, 0xffcf3a, 1.6, .8, .8).cyl(.05, .05, 2.2, 0x8a5a34, 0, 1.3, -1.5).box(.9, .5, .05, 0xff5252, .48, 2.1, -1.5);
  return group(mesh(b));
}
export interface SharkModel { o: T.Group; jaw: T.Object3D; tail: T.Object3D }
export function shark(): SharkModel {
  const c = 0x5f7fa0, b = G().ell(.95, .9, 2.1, c).ell(.8, .65, 1.9, 0xf2f6fa, 0, -.32, .12).cone(.6, 1.5, 0x4d6b8c, 0, 1.2, -.1, { r: [-.5, 0, 0], s: [.3, 1, 1] }, 8).ell(.7, .5, .7, c, 0, .22, 1.7);
  for (const s of [-1, 1]) b.ell(.85, .08, .4, 0x4d6b8c, s * 1.15, -.35, .3, { r: [0, s * .4, s * -.35] }).sph(.22, 0xffffff, s * .55, .4, 1.75).sph(.12, 0x111111, s * .6, .4, 1.93).ell(.28, .07, .1, 0x2c3f54, s * .55, .62, 1.85, { r: [0, 0, s * .5] });
  for (let i = -3; i <= 3; i++) b.cone(.11, .28, 0xffffff, i * .17, -.22, 2.15 - Math.abs(i) * .08, { r: [Math.PI, 0, 0] }, 5);
  const jaw = new T.Group(); jaw.position.set(0, -.35, 1.1);
  const j = G().ell(.62, .2, .95, 0xf2f6fa, 0, -.1, .5).ell(.48, .1, .75, 0xb8304a, 0, .05, .5);
  for (let i = -3; i <= 3; i++) j.cone(.1, .25, 0xffffff, i * .15, .12, 1.15 - Math.abs(i) * .09, {}, 5);
  jaw.add(mesh(j));
  const tail = new T.Group(); tail.position.z = -1.8;
  tail.add(mesh(G().ell(.35, .4, .8, c, 0, 0, -.4).ell(.12, .95, .32, 0x4d6b8c, 0, .5, -1.1, { r: [-.5, 0, 0] }).ell(.12, .55, .25, 0x4d6b8c, 0, -.4, -1, { r: [.6, 0, 0] })));
  return { o: group(mesh(b), jaw, tail), jaw, tail };
}
/** 장식용 나무·집·꽃 */
export function tree(b: GeoBuilder, x: number, z: number, k: number, hue: number) { b.cyl(.16 * k, .22 * k, .9 * k, 0x8a5a34, x, .45 * k, z).ico(.85 * k, hue, x, 1.5 * k, z, { smooth: true }, 2).ico(.55 * k, hue, x + .5 * k, 1.2 * k, z + .2 * k, { smooth: true }, 1); }
export function house(b: GeoBuilder, x: number, z: number, c: number, roof: number) { b.box(2.4, 1.7, 2, c, x, .85, z).cone(2, 1.2, roof, x, 2.3, z, { r: [0, .785, 0], smooth: false }, 4).box(.5, .9, .1, 0x8a5a34, x, .45, z + 1.02).box(.45, .45, .1, 0xbfe9ff, x - .75, 1, z + 1.02).box(.45, .45, .1, 0xbfe9ff, x + .75, 1, z + 1.02); }
export function flower(b: GeoBuilder, x: number, z: number, c: number) { b.cyl(.03, .03, .3, 0x4a9a4a, x, .15, z, {}, 5).ico(.14, c, x, .34, z, {}, 1).sph(.07, 0xffe066, x, .42, z, {}, 6); }
