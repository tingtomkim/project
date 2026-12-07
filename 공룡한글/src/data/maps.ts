/** 마을 3곳. zones = 중심에서의 거리 구간별 배치 목록 [오브젝트 id, 개수] */
/** herds = 무리 배치 [오브젝트 id, 무리 수, 한 무리 마릿수, 퍼지는 반경(m)] */
export interface MapDef {
  id: string; name: string; era: string; icon: string; difficulty: string; desc: string;
  unlock: number; xpMul: number; gravity: number; layout: 'wild' | 'city';
  sky: [number, number, number]; fog: number; sun: number; hemi: [number, number]; light: [number, number];
  ground: { base: string; patch: string[]; road: string; line: string; sand: string };
  zones: { r: [number, number]; free: [string, number][]; blocks?: [string, number][]; herds?: [string, number, number, number][]; road?: [string, number][]; corner?: string }[];
  /** 공룡한글에는 적이 없다. 넣고 싶으면 공룡빌드의 maps.ts 를 참고 */
  enemies: null | { max: number; every: number; list: { id: string; from: number }[]; dmg: number; hp: number; regen: number; regenDelay: number; xpLoss: number; meteor: number; boss: string; bossEvery: number };
  music: { tempo: number; scale: number[]; root: number; wave: OscillatorType };
}
export const MAPS: MapDef[] = [
  { id: 'hangul', name: '한글 마을', era: '기와집과 벚꽃 숲', icon: '가', difficulty: '가나다', desc: '가나다, ㄱㄴㄷ, 낱말을 찾아 먹어요', unlock: 1, xpMul: 1, gravity: 26, layout: 'wild',
    sky: [0x4aa8f0, 0xb0e4ff, 0xffe6ee], fog: 0xdcecf2, sun: 0xfff1cf, hemi: [0xe8f6ff, 0xb0c088], light: [2.1, 1.9],
    ground: { base: '#86c95a', patch: ['#98d968', '#76b94e', '#a8de74', '#f0b8cc'], road: '#e2c894', line: '#e8d3a0', sand: '#ead8a4' },
    zones: [
      { r: [8, 75], herds: [['flower', 12, 32, 5], ['sheep', 6, 10, 5], ['hawk', 6, 7, 5], ['rhino', 6, 6, 5], ['pig', 4, 9, 5], ['goat', 4, 9, 5], ['rabbit', 4, 9, 4], ['sapling', 10, 14, 5], ['mushroom', 5, 9, 3.5], ['cherry', 4, 8, 7]], free: [['grass', 320], ['flower', 60], ['rabbit', 8], ['cherry', 30], ['rock', 18]] },
      { r: [75, 135], herds: [['cherry', 10, 12, 9], ['rhino', 5, 7, 7], ['hawk', 5, 8, 7], ['sheep', 5, 12, 6], ['deer', 4, 9, 7], ['cow', 4, 9, 7], ['flower', 8, 30, 6], ['pig', 4, 9, 5], ['hanok', 8, 6, 14]], free: [['grass', 120], ['rock', 35], ['bigtree2', 60], ['boulder', 30], ['sapling', 40]] },
      { r: [135, 200], herds: [['hanok', 8, 6, 14], ['elephant', 4, 6, 11], ['bigtree2', 8, 12, 16], ['sheep', 4, 10, 8], ['rhino', 4, 7, 8], ['flower', 6, 24, 6]], free: [['grass', 80], ['boulder', 30], ['totem', 46], ['pagoda', 34]] },
      { r: [200, 252], herds: [['sheep', 4, 10, 8], ['rhino', 3, 7, 8], ['flower', 5, 24, 6]], free: [['bigtree2', 50], ['totem', 24], ['pagoda', 34], ['palace', 34]] },
    ],
    enemies: null, music: { tempo: 104, scale: [0, 2, 5, 7, 9], root: 261.6, wave: 'triangle' } },
  { id: 'number', name: '숫자 마을', era: '사탕과 주사위 나라', icon: '123', difficulty: '1 2 3', desc: '숫자를 찾고, 세고, 더해 봐요', unlock: 1, xpMul: 1, gravity: 24, layout: 'wild',
    sky: [0x8f9bff, 0xd0c8ff, 0xffe0f0], fog: 0xf0e0f4, sun: 0xfff4e0, hemi: [0xfff2ff, 0xd0c4a8], light: [1.8, 2.1],
    ground: { base: '#a5dcc0', patch: ['#b4e8cc', '#f5c6dc', '#c9e6a8', '#fbe3a4'], road: '#fbe0b4', line: '#ffffff', sand: '#ffd4e4' },
    zones: [
      { r: [8, 75], herds: [['flower', 11, 32, 5], ['lolli', 12, 13, 5], ['sheep', 5, 11, 5], ['pig', 5, 11, 5], ['rabbit', 5, 10, 4], ['slime', 4, 9, 4], ['dice', 6, 7, 5], ['lollipop', 4, 9, 7]], free: [['grass', 260], ['flower', 60], ['dice', 24], ['lollipop', 24], ['mushroom', 30]] },
      { r: [75, 135], herds: [['lollipop', 10, 12, 9], ['cake', 8, 6, 12], ['sheep', 5, 12, 6], ['pig', 5, 12, 6], ['rabbit', 4, 10, 5], ['flower', 8, 30, 6], ['cow', 3, 9, 7]], free: [['grass', 100], ['bigdice', 50], ['dice', 20], ['lolli', 50]] },
      { r: [135, 200], herds: [['cake', 8, 6, 13], ['sheep', 5, 10, 8], ['pig', 4, 10, 8], ['flower', 6, 24, 6], ['elephant', 3, 6, 11]], free: [['bigdice', 50], ['gift', 60], ['castle', 34]] },
      { r: [200, 252], herds: [['sheep', 4, 10, 8], ['pig', 3, 10, 8], ['flower', 5, 24, 6]], free: [['gift', 30], ['castle', 36], ['rocket', 40]] },
    ],
    enemies: null, music: { tempo: 118, scale: [0, 2, 4, 7, 9], root: 293.7, wave: 'triangle' } },
  { id: 'abc', name: 'ABC 영어 마을', era: '빨간 버스와 시계탑', icon: 'ABC', difficulty: 'ABC', desc: '알파벳과 영어 단어를 찾아요', unlock: 1, xpMul: 1, gravity: 26, layout: 'city',
    sky: [0x2f7fe0, 0x8cc9ff, 0xffe3c4], fog: 0xcfe2f2, sun: 0xfff0d8, hemi: [0xe4f0ff, 0xc4bfae], light: [1.9, 2.3],
    ground: { base: '#86bf60', patch: ['#95cc6c', '#78b055', '#8fc766'], road: '#6a707a', line: '#f4e9b0', sand: '#d2cdbc' },
    zones: [
      { r: [8, 68], herds: [['flower', 11, 32, 5], ['sheep', 5, 11, 5], ['pig', 5, 11, 5], ['goat', 4, 10, 5], ['rabbit', 5, 10, 4], ['sapling', 10, 14, 5], ['tree', 4, 10, 6], ['cow', 3, 8, 6]], free: [['grass', 320], ['flower', 60], ['hydrant', 36], ['trash', 30], ['tree', 30], ['rock', 12], ['bench', 30]] },
      { r: [68, 125], herds: [['pig', 4, 8, 4], ['sheep', 4, 8, 4], ['rabbit', 4, 8, 4], ['flower', 6, 24, 4]], free: [['grass', 90]], blocks: [['house', 100], ['shop', 40], ['tree', 60], ['bigtree2', 30]], road: [['car', 66], ['truck', 14]], corner: 'lamp' },
      { r: [125, 190], herds: [['pig', 3, 8, 4], ['sheep', 3, 8, 4], ['flower', 5, 24, 4]], free: [['deer', 8]], blocks: [['apartment', 60], ['shop', 50], ['clock', 10], ['bigtree2', 30]], road: [['car', 60], ['bus', 34], ['truck', 14]], corner: 'signal' },
      { r: [190, 252], herds: [['sheep', 3, 8, 4], ['flower', 4, 24, 4]], free: [], blocks: [['skyscraper', 50], ['clock', 24], ['apartment', 36]], road: [['car', 46], ['bus', 30]], corner: 'lamp' },
    ],
    enemies: null, music: { tempo: 122, scale: [0, 2, 4, 5, 7, 9, 11], root: 220, wave: 'triangle' } },
];
export const mapById = (id: string) => MAPS.find(m => m.id === id) ?? MAPS[0];
