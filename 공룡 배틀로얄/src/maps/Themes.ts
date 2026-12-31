/** 맵 테마 10종과 회차별 분위기. 맵 레벨 10마다 테마가 바뀌고, 10종이 끝나면 분위기를 바꿔 반복한다 */
import type { PropKind } from './MapData';
import { REGIONS, regionOf } from '../game/Regions';

export type Weather = 'none' | 'leaf' | 'petal' | 'dust' | 'snow' | 'ember' | 'mist' | 'rain' | 'spark';
export interface ThemeDef {
  name: string; icon: string; desc: string; ground: [number, number, number]; sky: number; leaf: number; leaf2: number; rock: number;
  water: number; shore: number; pools: 'lake' | 'river' | 'ponds' | 'swamp' | 'none'; props: [PropKind, number][]; edge: PropKind[]; weather: Weather;
  music: { bpm: number; root: number; scale: 'major' | 'minor' | 'penta' | 'desert'; song: 'basic' | 'special' | 'menu' | 'kids' };
}
const t = (name: string, icon: string, desc: string, ground: [number, number, number], [sky, leaf, leaf2, rock, water, shore]: number[], pools: ThemeDef['pools'], props: [PropKind, number][], edge: PropKind[], weather: Weather, music: ThemeDef['music']): ThemeDef => ({ name, icon, desc, ground, sky, leaf, leaf2, rock, water, shore, pools, props, edge, weather, music });
const DETAIL: [PropKind, number][] = [['grass', 120], ['flower', 40], ['mushroom', 12]];
export const THEMES: ThemeDef[] = [
  t('초원', '🌿', '넓은 잔디밭과 호수, 작은 숲', [0x62ab45, 0x78c352, 0x92d564], [0xa9dcf2, 0x4fa03c, 0x74c24f, 0x9a9a94, 0x4ab8ec, 0xe0cd96], 'river', [['tree', 24], ['pine', 8], ['rock', 12], ['fossil', 4], ...DETAIL], ['tree', 'pine'], 'none', { bpm: 126, root: 62, scale: 'major', song: 'basic' }),
  t('정글', '🌴', '빽빽한 야자수와 구불구불한 강', [0x2f7d3b, 0x3d944a, 0x5bb05a], [0x9fd8b8, 0x1f7a3a, 0x3fa552, 0x6f7f6a, 0x3aa99a, 0xa8935c], 'river', [['palm', 30], ['tree', 14], ['bigTree', 3], ['rock', 8], ['reed', 40], ['grass', 150], ['flower', 30], ['mushroom', 20]], ['palm', 'tree'], 'leaf', { bpm: 118, root: 57, scale: 'penta', song: 'special' }),
  t('사막', '🏜️', '뜨거운 모래와 선인장, 오아시스', [0xd9a95a, 0xe6bd74, 0xf2d294], [0xf7dfae, 0x5d9a4a, 0x86b85e, 0xc48a56, 0x3fb7d6, 0xa8c46a], 'lake', [['cactus', 24], ['rock', 20], ['fossil', 9], ['palm', 5], ['bones', 6], ['grass', 24]], ['rock', 'cactus'], 'dust', { bpm: 112, root: 57, scale: 'desert', song: 'basic' }),
  t('도시', '🏙️', '건물과 가로등 사이의 추격전', [0x6d7480, 0x808894, 0x9aa2ae], [0xbfd3e6, 0x5fa05a, 0x84bf6e, 0x9aa0a8, 0x5aa9dd, 0xc9ced6], 'ponds', [['building', 12], ['lamp', 14], ['barrel', 12], ['tree', 10], ['block', 5], ['flower', 24]], ['building'], 'none', { bpm: 134, root: 60, scale: 'minor', song: 'special' }),
  t('빙하', '🧊', '얼음 기둥과 하얀 눈밭', [0xcfe6f2, 0xe0f0f8, 0xf6fbff], [0xd5ecfa, 0xe8f5fb, 0xffffff, 0x9fc4dc, 0x6fc6ee, 0xf4fbff], 'lake', [['iceSpike', 22], ['snowPine', 20], ['rock', 8], ['crystal', 5], ['bones', 3]], ['snowPine', 'iceSpike'], 'snow', { bpm: 104, root: 64, scale: 'major', song: 'menu' }),
  t('화산', '🌋', '붉게 끓는 용암과 검은 바위', [0x4a3a3c, 0x5c4848, 0x735a54], [0xe8a888, 0x6b4a3a, 0x8a5a40, 0x3a3034, 0xff6a1f, 0x2b2022], 'ponds', [['lavaRock', 24], ['deadTree', 14], ['rock', 10], ['bones', 6], ['crystal', 3]], ['lavaRock', 'rock'], 'ember', { bpm: 142, root: 52, scale: 'minor', song: 'special' }),
  t('늪지대', '🐸', '갈대와 웅덩이, 자욱한 안개', [0x4f6b3c, 0x5f7d46, 0x7a9658], [0xb9c8a2, 0x4d7040, 0x6f9250, 0x7c7f68, 0x5c7f5a, 0x4a4a2e], 'swamp', [['deadTree', 18], ['reed', 80], ['tree', 10], ['mushroom', 46], ['rock', 6], ['grass', 110]], ['deadTree', 'tree'], 'mist', { bpm: 98, root: 55, scale: 'minor', song: 'kids' }),
  t('고대 유적', '🏛️', '무너진 기둥과 석상의 비밀', [0x9a9468, 0xb0a97a, 0xc9c294], [0xe9dfc0, 0x6f8f4a, 0x92ac5e, 0xb8ad92, 0x58b0a8, 0xcdbf98], 'ponds', [['pillar', 22], ['statue', 6], ['rock', 12], ['tree', 8], ['fossil', 6], ['grass', 70], ['flower', 14]], ['pillar', 'tree'], 'petal', { bpm: 108, root: 59, scale: 'desert', song: 'menu' }),
  t('폭풍섬', '⛈️', '비바람이 몰아치는 바닷가', [0x4d7d72, 0x5f9385, 0x86ad92], [0x8fa3b5, 0x2f6f5a, 0x4d8f70, 0x66717c, 0x2f7fb0, 0xc9bd94], 'lake', [['palm', 18], ['rock', 18], ['deadTree', 8], ['barrel', 8], ['reed', 30], ['grass', 80]], ['palm', 'rock'], 'rain', { bpm: 138, root: 54, scale: 'minor', song: 'basic' }),
  t('공룡 왕국', '👑', '수정과 깃발이 빛나는 왕의 땅', [0x6a5aa8, 0x7f6fc0, 0xa394dc], [0xd9c9ff, 0xf28fc0, 0xffc1e0, 0xc9a94f, 0x6fd8ff, 0xffe39a], 'ponds', [['crystal', 18], ['banner', 12], ['statue', 7], ['pillar', 8], ['tree', 10], ['flower', 70]], ['crystal', 'banner'], 'spark', { bpm: 130, root: 60, scale: 'major', song: 'special' }),
];
/** 회차마다 달라지는 하늘·빛·지형물·날씨 */
export interface Mood { name: string; tint: number; mix: number; sky: number; skyMix: number; sun: number; light: number; fog: [number, number]; add: [PropKind, number][]; swap: Partial<Record<PropKind, PropKind>>; weather?: Weather; tempo: number; key: number }
const m = (name: string, tint: number, mix: number, sky: number, skyMix: number, sun: number, light: number, fog: [number, number], add: [PropKind, number][], swap: Mood['swap'], tempo: number, key: number, weather?: Weather): Mood => ({ name, tint, mix, sky, skyMix, sun, light, fog, add, swap, weather, tempo, key });
export const MOODS: Mood[] = [
  m('맑은 날', 0xffffff, 0, 0xffffff, 0, 0xfff1d6, 1, [55, 130], [], {}, 1, 0),
  m('붉은 노을', 0xd8583a, 0.34, 0xff9a62, 0.62, 0xffb070, 0.95, [48, 118], [['lamp', 8], ['rock', 8]], { tree: 'pine', pine: 'tree' }, 0.92, -2, 'petal'),
  m('신비한 안개', 0x9fb8c8, 0.36, 0xdfe8ee, 0.72, 0xe4f0ff, 0.85, [26, 78], [['mushroom', 40], ['crystal', 7]], { tree: 'deadTree', rock: 'crystal' }, 0.84, 3, 'mist'),
  m('고대 화석', 0xc8a878, 0.42, 0xf0dcb0, 0.5, 0xffe6b8, 1, [55, 130], [['fossil', 14], ['bones', 12], ['pillar', 6]], { flower: 'grass', tree: 'rock' }, 0.96, -5, 'dust'),
  m('별빛 밤', 0x2c3a78, 0.42, 0x232c5c, 0.8, 0xa9b8ff, 0.78, [42, 110], [['lamp', 16], ['crystal', 9]], { grass: 'flower' }, 0.9, 5, 'spark'),
  m('꽃 축제', 0xffb0d0, 0.24, 0xffd9ec, 0.5, 0xfff4e0, 1.06, [55, 130], [['flower', 90], ['banner', 9], ['lolly', 7]], { rock: 'block', deadTree: 'tree' }, 1.08, 2, 'petal'),
];
const ch = (c: number, s: number) => (c >> s) & 255;
export const mixHex = (a: number, b: number, k: number) => [16, 8, 0].reduce((o, s) => o | (Math.round(ch(a, s) + (ch(b, s) - ch(a, s)) * k) << s), 0);
/** 7회차부터는 같은 분위기라도 색을 한 번 더 돌린다 */
const spin = (c: number, n: number) => { if (!n) return c; const [r, g, b] = [ch(c, 16), ch(c, 8), ch(c, 0)], k = Math.min(0.75, 0.22 * n), q = n % 2 ? [g, b, r] : [b, r, g]; return mixHex(c, (q[0] << 16) | (q[1] << 8) | q[2], k); };

export const PER_THEME = 10, PER_CYCLE = 100;
export interface Place { level: number; theme: number; cycle: number; def: ThemeDef; mood: Mood; name: string; region: number }
/** 지역 분위기: 4번째·5번째 지역은 어떤 테마든 색과 날씨를 덧입힌다 */
const ZONE: ({ tint: number; mix: number; sky: number; skyMix: number; water: number; weather: Weather; light: number } | null)[] = [null, null, null, { tint: 0x7a5236, mix: 0.45, sky: 0xc98a52, skyMix: 0.6, water: 0x6f7f3a, weather: 'dust', light: 0.95 }, { tint: 0x4a0f12, mix: 0.62, sky: 0x4a0d10, skyMix: 0.8, water: 0xff5a14, weather: 'ember', light: 0.92 }];
/** 바퀴(지역)별 테마 이름: 초원 → 야생의 초원 → 위험한 초원 … 지옥 다음 바퀴부터는 숫자를 붙인다 */
export function themeName(theme: number, cycle: number) { const r = REGIONS[Math.min(cycle, REGIONS.length - 1)], n = cycle - REGIONS.length + 2; return `${r.pre ? r.pre + ' ' : ''}${THEMES[theme].name}${n > 1 ? ' ' + n : ''}`; }
/** kids: 유아용은 언제나 밝은 맵 */
export function placeAt(level: number, kids = false): Place {
  const lv = Math.max(1, Math.floor(level)), i = Math.floor((lv - 1) / PER_THEME), theme = i % THEMES.length, cycle = Math.floor(i / THEMES.length), def = THEMES[theme], mood = MOODS[cycle % MOODS.length];
  return { level: lv, region: kids ? 0 : regionOf(lv), theme, cycle, def, mood, name: themeName(theme, cycle) };
}
export interface MapLook { ground: number[]; sky: number; leaf: number; leaf2: number; rock: number; water: number; shore: number; sun: number; light: number; fog: [number, number]; weather: Weather }
export function lookAt(p: Place): MapLook {
  const { def: d, mood: o } = p, n = Math.floor(p.cycle / MOODS.length), c = (x: number, k = 1) => spin(mixHex(x, o.tint, o.mix * k), n);
  const base: MapLook = { ground: d.ground.map(x => c(x)), sky: spin(mixHex(d.sky, o.sky, o.skyMix), n), leaf: c(d.leaf, 1.1), leaf2: c(d.leaf2, 0.9), rock: c(d.rock, 0.7), water: c(d.water, 0.5), shore: c(d.shore, 0.7), sun: o.sun, light: o.light, fog: d.weather === 'mist' ? [Math.min(o.fog[0], 34), Math.min(o.fog[1], 92)] : o.fog, weather: o.weather ?? d.weather }, z = ZONE[p.region]; if (!z) return base;
  const q = (x: number, k = 1) => mixHex(x, z.tint, z.mix * k); return { ...base, ground: base.ground.map((x, i) => q(x, 1 - i * 0.12)), sky: mixHex(base.sky, z.sky, z.skyMix), leaf: q(base.leaf), leaf2: q(base.leaf2, 0.85), rock: q(base.rock, 0.8), water: mixHex(base.water, z.water, 0.8), shore: q(base.shore), light: base.light * z.light, weather: z.weather };
}
