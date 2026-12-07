import type { GeoBuilder } from '../game/world/GeoBuilder';

/** 공격하는 몹. 모델은 높이 약 1 기준으로 만들고, size(플레이어 키 대비)로 확대한다. */
export interface EnemyDef {
  id: string; name: string; ai: 'melee' | 'ranged' | 'fly' | 'boss';
  size: number; minSize: number;   // 크기 = max(minSize, 플레이어 키 * size)
  hits: number;                    // 몇 번 들이받아야 쓰러지는가
  speed: number;                   // 플레이어 걷기 속도 대비
  cd: number; dmg: number; shots: number; xp: number; color: number;
  build(b: GeoBuilder): void;
}
const E: EnemyDef[] = [
  { id: 'wolfmob', name: '들개', ai: 'melee', size: .55, minSize: .8, hits: 2, speed: .85, cd: 2, dmg: .8, shots: 0, xp: .05, color: 0x8a6a50,
    build: b => { b.box(.4, .36, .9, 0x7a6658, 0, .5, 0).box(.36, .34, .36, 0x86705f, 0, .72, .55).box(.2, .16, .28, 0x5a4a40, 0, .64, .82); for (const x of [-.14, .14]) { b.cone(.08, .2, 0x5a4a40, x, .97, .48).box(.07, .07, .04, 0xff4040, x, .78, .74, { glow: true }); for (const z of [-.32, .32]) b.box(.12, .4, .12, 0x66564a, x, .2, z); } b.cone(.1, .5, 0x66564a, 0, .65, -.62, { r: [-2, 0, 0] }); } },
  { id: 'robot', name: '경비 로봇', ai: 'melee', size: .75, minSize: 1, hits: 3, speed: .7, cd: 2.4, dmg: 1, shots: 0, xp: .07, color: 0x7fc4ff,
    build: b => { b.box(.6, .5, .42, 0x4f8fd8, 0, .52, 0).box(.42, .3, .36, 0xe6edf5, 0, .93, 0).box(.34, .1, .05, 0xff5050, 0, .95, .19, { glow: true }).cyl(.02, .02, .2, 0x888888, 0, 1.15, 0).ico(.05, 0xffd23f, 0, 1.26, 0, { glow: true }); for (const x of [-.4, .4]) b.box(.14, .5, .18, 0xe6edf5, x, .5, .05).sph(.13, 0xffb03c, x, .24, .1); b.cyl(.3, .34, .28, 0x3a4654, 0, .14, 0, {}, 10); } },
  { id: 'tank', name: '꼬마 탱크', ai: 'ranged', size: .7, minSize: 1.4, hits: 4, speed: .4, cd: 3, dmg: 1.1, shots: 1, xp: .1, color: 0x7fa35c,
    build: b => { b.box(1.2, .34, 1.6, 0x6f9a52, 0, .42, 0).cyl(.42, .5, .36, 0x84b062, 0, .76, -.1, {}, 10).cyl(.09, .1, 1.1, 0x55703e, 0, .8, .75, { r: [Math.PI / 2, 0, 0] }).cyl(.13, .13, .2, 0x3c4f2c, 0, .8, 1.3, { r: [Math.PI / 2, 0, 0] }); for (const x of [-.65, .65]) { b.box(.3, .42, 1.8, 0x35402c, x, .24, 0); for (const z of [-.6, -.2, .2, .6]) b.cyl(.16, .16, .32, 0x8a9480, x, .22, z, { r: [0, 0, Math.PI / 2] }); } b.cone(.22, .16, 0xff5050, 0, 1.02, -.1, {}, 5); } },
  { id: 'heli', name: '헬리콥터', ai: 'fly', size: .65, minSize: 1.3, hits: 3, speed: .75, cd: 2.6, dmg: .9, shots: 2, xp: .1, color: 0xffa03c,
    build: b => { b.ell(.4, .38, .62, 0xff9a3c, 0, .4, 0, {}, 10).ell(.32, .26, .3, 0x9fdcff, 0, .48, .4, {}, 8).box(.14, .14, 1, 0xff9a3c, 0, .48, -.85).box(.06, .42, .25, 0xe04848, 0, .62, -1.3).box(2.2, .04, .14, 0x444444, 0, .86, 0).box(.14, .04, 2.2, 0x444444, 0, .87, 0); for (const x of [-.3, .3]) b.box(.06, .06, 1, 0x444444, x, -.02, 0); } },
  { id: 'bug', name: '외계 벌레', ai: 'melee', size: .5, minSize: .8, hits: 2, speed: 1.1, cd: 1.5, dmg: .8, shots: 0, xp: .05, color: 0xb6ff3c,
    build: b => { b.ell(.36, .3, .5, 0x6a2f9a, 0, .45, -.2, {}, 9).sph(.26, 0x8a44c0, 0, .5, .4, {}, 8); for (const x of [-1, 1]) { b.sph(.09, 0xb6ff3c, x * .14, .6, .56, { glow: true }, 6).cone(.06, .4, 0xf0e0ff, x * .13, .38, .72, { r: [1.6, 0, x * .3] }); for (const z of [-.4, 0, .35]) b.box(.5, .06, .08, 0x4a1f70, x * .45, .34, z, { r: [0, 0, -x * .7] }); } } },
  { id: 'ufo', name: 'UFO', ai: 'fly', size: .6, minSize: 1.2, hits: 3, speed: .9, cd: 1.9, dmg: .9, shots: 3, xp: .09, color: 0xff4fd8,
    build: b => b.ell(.9, .2, .9, 0xb8c4e6, 0, .4, 0, {}, 16).sph(.42, 0x5ef0ff, 0, .5, 0, { glow: true }, 12).tor(.75, .06, 0xff4fd8, 0, .36, 0, { r: [Math.PI / 2, 0, 0], glow: true }) },
  { id: 'mech', name: '전투 메카', ai: 'ranged', size: .95, minSize: 1.8, hits: 5, speed: .5, cd: 2.2, dmg: 1.1, shots: 3, xp: .13, color: 0xff5a3c,
    build: b => { b.box(.7, .42, .55, 0x3c4468, 0, .78, 0).box(.4, .22, .2, 0xff5a3c, 0, .84, .25, { glow: true }); for (const x of [-1, 1]) b.cyl(.12, .14, .7, 0x6f7aa8, x * .5, .82, .15, { r: [Math.PI / 2, 0, 0] }).cyl(.08, .08, .1, 0xff5a3c, x * .5, .82, .52, { r: [Math.PI / 2, 0, 0], glow: true }).box(.18, .4, .22, 0x555f8a, x * .24, .42, -.05, { r: [.4, 0, 0] }).box(.16, .36, .18, 0x6f7aa8, x * .24, .2, 0, { r: [-.3, 0, 0] }).box(.26, .08, .42, 0x3c4468, x * .24, .04, .06); } },
  { id: 'megabot', name: '메가 로봇', ai: 'boss', size: 1.5, minSize: 3.2, hits: 26, speed: .6, cd: 2.8, dmg: 1.4, shots: 10, xp: 1, color: 0xff4040,
    build: b => { b.box(.62, .42, .42, 0xe8483f, 0, .6, 0).box(.5, .12, .44, 0xffd23f, 0, .42, 0).ico(.11, 0x5ef0ff, 0, .62, .2, { glow: true }, 1).box(.3, .24, .28, 0xe6edf5, 0, .95, 0).box(.24, .07, .04, 0x5ef0ff, 0, .97, .15, { glow: true }); for (const x of [-1, 1]) b.sph(.17, 0x3f6fd0, x * .43, .74, 0, {}, 8).box(.17, .4, .2, 0xe6edf5, x * .46, .5, .02).box(.22, .2, .26, 0xe8483f, x * .46, .26, .05).box(.18, .34, .22, 0x3f6fd0, x * .18, .2, 0).box(.24, .1, .36, 0xe6edf5, x * .18, .05, .05).cone(.06, .24, 0xffd23f, x * .12, 1.15, 0, { r: [0, 0, -x * .35] }); } },
  { id: 'overlord', name: '우주 대왕', ai: 'boss', size: 1.8, minSize: 4, hits: 46, speed: .8, cd: 2, dmg: 1.5, shots: 16, xp: 1, color: 0xff3cf0,
    build: b => { b.ell(.34, .4, .3, 0x3a1466, 0, .55, 0, {}, 12).sph(.27, 0x5a24a0, 0, .98, .02, {}, 12).sph(.15, 0xff3cf0, 0, 1, .2, { glow: true }, 10).sph(.07, 0xffffff, 0, 1, .32, { glow: true }, 8).tor(.5, .03, 0xff3cf0, 0, .6, 0, { r: [1.3, 0, 0], glow: true }); for (const x of [-1, 1]) { b.cone(.07, .5, 0xd8b0ff, x * .24, 1.25, 0, { r: [0, 0, -x * .5] }); for (let i = 0; i < 3; i++) b.cone(.09, .75, 0x4a1c80, x * (.4 + i * .06), .6 - i * .12, -.1 + i * .14, { r: [0, 0, -x * (2 + i * .3)] }); } for (let i = 0; i < 6; i++) b.cone(.1, .4, 0x2c0f50, Math.cos(i * 1.05) * .22, .14, Math.sin(i * 1.05) * .22, { r: [Math.PI, 0, 0] }); } },
];
export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(E.map(e => [e.id, e]));
