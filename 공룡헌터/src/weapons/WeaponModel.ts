import * as THREE from 'three';
import { Geo, sharedMat } from '../core/geo';
import { GRADES, weaponById } from './WeaponData';

const GD = 0xffc42e, GD2 = 0xffe27a, GD3 = 0xd99a1a, BN = 0xfff3d6, WD = 0x8a5a2b, GR = 0x4f9f3a, H = Math.PI / 2;
const each = (n: number, f: (i: number, s: number, c: number) => void, step = 6.2832 / n) => { for (let i = 0; i < n; i++) f(i, Math.sin(i * step), Math.cos(i * step)); };

/** 모든 무기는 손잡이가 원점, +Y 방향으로 길게 뻗는다 */
const BUILD: Record<string, (g: Geo) => void> = {
  meat: g => { g.cyl(.1, .1, 1, BN, 0, .3).ball(.17, .15, .15, BN, .09, -.15).ball(.17, .15, .15, BN, -.09, -.15).ball(.46, .66, .46, 0xa8432c, 0, 1.2).ball(.34, .18, .34, 0xe07a5f, 0, 1.72).ball(.15, .1, .15, BN, 0, 1.86); },
  bone: g => { g.cyl(.15, .13, 1.6, BN, 0, .8); for (const s of [-1, 1]) g.ball(.28, .28, .24, BN, s * .22, 1.72).ball(.18, .18, .16, BN, s * .14, -.08); },
  rib: g => { g.cyl(.12, .12, 1.9, 0xe9d7ae, 0, .85); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(.55 - i * .05, .13, .16, i % 2 ? BN : 0xc9573f, s * .3, .65 + i * .27, 0, 0, 0, s * .45).cone(.08, .25, BN, s * (.58 - i * .04), .86 + i * .27, 0, 0, 0, s * -.4); },
  fish: g => {
    g.box(.5, .34, .1, 0x2f7fb5, 0, -.02).cyl(.2, .12, .5, 0x3f95cf, 0, .3).ball(.36, .72, .26, 0x3f95cf, 0, 1.05).ball(.28, .6, .27, 0xd9f1ff, .12, 1.0, 0).cone(.2, .5, 0x2f7fb5, -.38, 1.1, 0, 0, 0, .9, 4).cone(.12, .3, 0x2f7fb5, .4, .9, 0, 0, 0, -2, 4).ball(.14, .09, .12, 0xff8f8f, .02, 1.78);
    for (const s of [-1, 1]) g.ball(.1, .1, .06, 0xffffff, .04, 1.45, s * .18).ball(.06, .06, .05, 0x111111, .05, 1.46, s * .22);
  },
  sausage: g => {
    g.cyl(.09, .1, 1.5, WD, 0, .6).cyl(.32, .32, .9, 0xd9513f, 0, 1.5, 0, 0, 0, H, 12);
    for (const s of [-1, 1]) g.ball(.3, .32, .32, 0xd9513f, s * .46, 1.5).cone(.1, .2, 0x9a2f24, s * .82, 1.5, 0, 0, 0, s * H);
    for (const s of [-.3, 0, .3]) g.box(.1, .06, .5, 0xffd23a, s, 1.83, 0, 0, .5);
  },
  burger: g => {
    g.cyl(.09, .1, .8, WD, 0, .1); let y = .5;
    for (const [c, h] of [[0xe0a050, .16], [0x6fbf3f, .08], [0x7a3b1f, .16], [0xffd23a, .07], [0xd9452f, .1], [0xe0a050, .12], [0x6fbf3f, .08], [0x7a3b1f, .16], [0xffd23a, .07]]) { g.cyl(.4, .4, h, c, 0, y + h / 2, 0, 0, 0, 0, 12); y += h + .02; }
    g.ball(.42, .34, .42, 0xe0a050, 0, y + .04); each(6, (_, s, c) => g.ball(.04, .05, .04, BN, s * .25, y + .3, c * .25));
  },
  drum: g => { g.cyl(.09, .09, .9, BN, 0, .2).ball(.15, .14, .14, BN, .09, -.22).ball(.15, .14, .14, BN, -.09, -.22).cyl(.38, .12, .6, 0xc9742c, 0, .8).ball(.46, .5, .46, 0xc9742c, 0, 1.25).ball(.3, .3, .3, 0xe89a4a, .16, 1.38, .16); },
  shark: g => { g.cyl(.22, .1, 1.9, 0x6b7a8a, 0, .85).ball(.24, .2, .24, 0x8fa0b0, 0, 1.8).cyl(.14, .14, .2, 0xd9452f, 0, .35); for (let k = 0; k < 5; k++) each(4, (_, s, c) => g.cone(.1, .34, 0xffffff, s * .3, .7 + k * .24, c * .3, c * H, 0, -s * H, 5)); },
  spear: g => { g.cyl(.09, .09, 2, BN, 0, .75).ball(.13, .12, .12, BN, .08, -.28).ball(.13, .12, .12, BN, -.08, -.28).ball(.17, .15, .15, BN, .12, 1.75).ball(.17, .15, .15, BN, -.12, 1.75).cone(.24, .8, 0xf4ead0, 0, 2.15, 0, 0, 0, 0, 5).cyl(.13, .13, .16, 0xd9452f, 0, 1.55).box(.1, .4, .04, 0xd9452f, .15, 1.35, 0, 0, 0, .3); },
  kebab: g => { g.cyl(.06, .06, 2.4, 0xd8b98a, 0, .95).cone(.07, .25, 0xd8b98a, 0, 2.25); [0x9a3f28, 0x5fae3a, 0xb5532f, 0xf0d23a, 0x9a3f28, 0xd9452f].forEach((c, i) => g.box(.52 - (i % 2) * .14, .22, .52 - (i % 2) * .14, c, 0, .62 + i * .26, 0, 0, i * .5)); },
  grass: g => { each(12, (i, s, c) => { const r = .08 + (i % 4) * .05; g.cone(.12, 1.5 + (i % 3) * .25, i % 2 ? 0x4fae3a : 0x86d957, s * r, 1.0, c * r, c * .16, 0, -s * .16, 4); }, 2.4); g.cyl(.15, .12, .5, 0x3a8a34, 0, .1).cyl(.2, .2, .16, 0xffd23a, 0, .42); },
  branch: g => { g.cyl(.2, .1, 1.8, WD, 0, .75).cyl(.06, .09, .6, WD, .3, 1.15, 0, 0, 0, -.8).cyl(.05, .08, .5, WD, -.25, .9, 0, 0, 0, .8).ball(.3, .24, .3, GR, .52, 1.4).ball(.22, .18, .22, 0x6fbf4a, -.45, 1.12).ball(.34, .28, .34, GR, 0, 1.78).ball(.24, .2, .24, 0x6fbf4a, .16, 1.95, .12); },
  carrot: g => { g.cyl(.34, .06, 1.6, 0xff8427, 0, .75, 0, 0, 0, 0, 10).ball(.34, .16, .34, 0xff8427, 0, 1.55); for (let i = 0; i < 4; i++) g.cyl(.2 + i * .05, .19 + i * .05, .03, 0xd9661a, 0, .55 + i * .25); each(5, (_, s, c) => g.cone(.1, .55, GR, s * .12, 1.88, c * .12, c * .4, 0, -s * .4, 4)); },
  pumpkin: g => { g.cyl(.1, .1, 1.3, WD, 0, .4).cyl(.07, .11, .3, 0x4f7f2f, 0, 1.92, 0, 0, 0, .2); each(7, (i, s, c) => g.ball(.3, .46, .3, i % 2 ? 0xff8a1f : 0xf07a12, s * .3, 1.4, c * .3)); for (const s of [-1, 1]) g.cone(.11, .16, 0x3a1a08, s * .17, 1.5, .58, 0, 0, 0, 3); g.box(.36, .09, .06, 0x3a1a08, 0, 1.25, .58); },
  banana: g => { for (let i = 0; i < 7; i++) { const t = (i - 3) * .2, r = .2 - Math.abs(i - 3) * .03; g.cyl(r, r, .36, 0xffdf33, Math.cos(t) * 1.3 - 1.25, .85 + Math.sin(t) * 1.45, 0, 0, 0, t, 6); } g.cyl(.07, .09, .25, 0x6a5218, -.27, -.2, 0, 0, 0, -.6).cyl(.06, .09, .16, 0x6a5218, -.28, 1.85, 0, 0, 0, .7); },
  sunflower: g => { g.cyl(.08, .1, 1.7, GR, 0, .6).cone(.16, .5, 0x6fbf4a, .22, .6, 0, 0, 0, -1, 4).cone(.16, .5, 0x6fbf4a, -.22, .8, 0, 0, 0, 1, 4); each(12, (i, s, c) => g.ball(.12, .28, .06, i % 2 ? 0xffd21f : 0xffb81f, s * .5, 1.65 + c * .5, 0, 0, 0, -i * 6.2832 / 12)); g.cyl(.36, .36, .2, 0x6b3f1a, 0, 1.65, 0, H, 0, 0, 14); },
  cactus: g => { g.cyl(.26, .2, 1.5, 0x3f9f4f, 0, .95).ball(.26, .24, .26, 0x3f9f4f, 0, 1.7).cyl(.1, .1, .5, WD).cyl(.12, .12, .35, 0x57b565, .36, 1.0, 0, 0, 0, 1.4).cyl(.12, .12, .4, 0x57b565, .48, 1.2).ball(.14, .14, .14, 0xff6f9f, .48, 1.45).cyl(.11, .11, .3, 0x57b565, -.34, 1.25, 0, 0, 0, 1.4).cyl(.11, .11, .3, 0x57b565, -.45, 1.4).ball(.17, .12, .17, 0xff6f9f, 0, 1.95); each(16, (i, s, c) => g.cone(.03, .16, 0xfffbe0, s * .28, .5 + i * .075, c * .28, c * H, 0, -s * H, 4), 2.4); },
  mushroom: g => { g.cyl(.16, .2, 1.4, 0xfff1dc, 0, .55).ball(.6, .42, .6, 0xdf3b35, 0, 1.4).cyl(.5, .42, .12, 0xffe0c9, 0, 1.1, 0, 0, 0, 0, 14).ball(.15, .07, .15, 0xffffff, 0, 1.81); each(6, (_, s, c) => g.ball(.12, .07, .12, 0xffffff, s * .42, 1.64, c * .42)); },
  corn: g => { g.cyl(.2, .27, 1.2, 0xffd633, 0, 1.15, 0, 0, 0, 0, 10).ball(.2, .24, .2, 0xffd633, 0, 1.76).cyl(.1, .1, .5, GR, 0, .1); for (let k = 0; k < 4; k++) each(10, (i, s, c) => g.ball(.075, .08, .06, i % 3 ? 0xffe366 : 0xffc91f, s * .25, .85 + k * .26, c * .25)); each(4, (i, s, c) => g.cone(.2, 1, i % 2 ? GR : 0x7fc957, s * .22, .65, c * .22, c * .25, 0, -s * .25, 4)); },
  axe: g => { g.cyl(.09, .11, 1.9, WD, 0, .75).cyl(.13, .13, .28, 0xc9a06a, 0, 1.45).box(.9, .5, .22, 0x9a9a94, .3, 1.62, 0, 0, 0, .1, .3).box(.3, .56, .26, 0x7a7a74, -.05, 1.62, 0); },
  icicle: g => { g.cyl(.08, .08, 1.6, 0x8fd0f5, 0, .5).cone(.26, 1.2, 0xdff4ff, 0, 1.9, 0, 0, 0, 0, 6); each(5, (i, s, c) => g.cone(.08, .45, i % 2 ? 0xffffff : 0xbfe8ff, s * .16, 1.45, c * .16, c * .5, 0, -s * .5, 5)); },
  lava: g => { g.cyl(.11, .13, 1.5, 0x3d3432, 0, .5).ball(.55, .5, .5, 0x3d3432, 0, 1.55); for (let i = 0; i < 4; i++) g.box(.06, .5, .04, 0xff6a1f, -.3 + i * .2, 1.55, .47, 0, 0, i * .5); each(5, (_, s, c) => g.ball(.09, .09, .09, 0xffb03a, s * .5, 1.7, c * .45)); },
  feather: g => { g.cyl(.08, .09, 1.0, WD, 0, .3); [0xff5a5a, 0xffa53a, 0xffe03a, 0x6cc04a, 0x5fb2ff, 0xa56bff].forEach((c, i) => g.ball(.16, .7, .05, c, (i - 2.5) * .16, 1.35, 0, 0, 0, (i - 2.5) * -.22)); g.ball(.16, .16, .12, 0xffc42e, 0, .82); },
  gold: g => {
    g.cyl(.1, .1, .7, 0x8a5a2b, 0, .05).ball(.14, .14, .14, GD, 0, -.32).box(.9, .14, .22, GD, 0, .42).ball(.12, .12, .1, 0xff2a4a, 0, .42, .1);
    for (const s of [-1, 1]) g.cone(.1, .3, GD2, s * .5, .45, 0, 0, 0, s * 1.2);
    g.box(.36, 1.7, .08, GD2, 0, 1.35).cone(.18, .35, GD2, 0, 2.37, 0, 0, 0, 0, 4).box(.1, 1.5, .1, GD, 0, 1.3);
    g.box(.5, .32, .3, GD, 0, .72, 0).box(.42, .14, .26, 0xfff0a0, 0, .58, .02); for (const s of [-1, 1]) g.ball(.05, .05, .04, 0x2b1d14, s * .12, .78, .15);
  },
  root: g => { g.cyl(.17, .11, .9, 0x6e4624, 0, .35, 0, 0, 0, .1).cyl(.25, .17, .8, 0x7d522c, -.02, 1.05, 0, 0, 0, -.15).ball(.34, .34, .34, 0x6e4624, .05, 1.5); each(6, (i, s, c) => g.cone(.12, .7, i % 2 ? 0x8f6237 : 0x6e4624, s * .34, 1.72, c * .34, c * .9, 0, -s * .9, 5)); g.cone(.14, .5, GR, .28, .75, 0, 0, 0, -1.1, 4).cone(.1, .3, 0x6fbf4a, -.24, .95, 0, 0, 0, 1.1, 4); },
};
const cache = new Map<string, THREE.BufferGeometry>();
function geo(id: string) { let g = cache.get(id); if (!g) { const b = new Geo(); BUILD[id](b); cache.set(id, g = b.build()); } return g; }

let halo: THREE.Texture | null = null;
export function haloTex() {
  if (!halo) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d')!, r = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    halo = new THREE.CanvasTexture(c);
  }
  return halo;
}
const bandGeo = new THREE.TorusGeometry(0.17, 0.05, 6, 14);
const bandMats = GRADES.map(g => new THREE.MeshBasicMaterial({ color: g.color }));
const haloMats = GRADES.map((g, i) => ({ c: g.color, o: 0.1 + i * 0.07, m: null as THREE.SpriteMaterial | null }));

export function makeWeapon(id: string, grade = 0) {
  const g = new THREE.Group(), m = new THREE.Mesh(geo(id), sharedMat);
  m.castShadow = true; g.add(m);
  if (weaponById(id).gold) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xffd23a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(2.4); sp.position.y = weaponById(id).len * 0.7; g.add(sp); }
  if (grade >= 1) { // 등급 띠 + 빛
    const band = new THREE.Mesh(bandGeo, bandMats[grade]); band.rotation.x = H; band.position.y = 0.36; g.add(band);
    if (grade >= 2) {
      const h = haloMats[grade]; h.m ??= new THREE.SpriteMaterial({ map: haloTex(), color: h.c, transparent: true, opacity: h.o, depthWrite: false, blending: THREE.AdditiveBlending });
      const sp = new THREE.Sprite(h.m); sp.scale.setScalar(1.2 + grade * 0.3); sp.position.y = weaponById(id).len * 0.72; g.add(sp);
    }
  }
  g.scale.setScalar(GRADES[grade].size * 1.1);
  return g;
}
