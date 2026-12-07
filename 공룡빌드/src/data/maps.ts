/** herds = 무리 배치 [오브젝트 id, 무리 수, 한 무리 마릿수, 퍼지는 반경(m)] */
/** 맵 3종. zones = 중심에서의 거리 구간별 배치 목록 [오브젝트 id, 개수] */
export interface MapDef {
  id: string; name: string; era: string; icon: string; difficulty: string; stars: number; desc: string;
  unlock: number; xpMul: number; gravity: number; layout: 'wild' | 'city';
  sky: [number, number, number]; fog: number; sun: number; hemi: [number, number]; light: [number, number];
  ground: { base: string; patch: string[]; road: string; line: string; sand: string };
  zones: { r: [number, number]; free: [string, number][]; blocks?: [string, number][]; herds?: [string, number, number, number][]; road?: [string, number][]; corner?: string }[];
  enemies: null | { max: number; every: number; list: { id: string; from: number }[]; dmg: number; hp: number; regen: number; regenDelay: number; xpLoss: number; meteor: number; boss: string; bossEvery: number };
  music: { tempo: number; scale: number[]; root: number; wave: OscillatorType };
}
export const MAPS: MapDef[] = [
  { id: 'dino', name: '공룡 시대', era: '공룡 숲', icon: '🌋', difficulty: '유아', stars: 1,
    desc: '적이 없는 평화로운 공룡 숲. 마음껏 부수며 놀아요!', unlock: 1, xpMul: 1, gravity: 26, layout: 'wild',
    sky: [0x3fa9f5, 0xa5e3ff, 0xfff2cf], fog: 0xc9ecf2, sun: 0xfff1cf, hemi: [0xdcf3ff, 0xa5b880], light: [2.1, 1.9],
    ground: { base: '#7cc24f', patch: ['#8fd45c', '#6bb047', '#a0d868', '#5fa344'], road: '#d9bd84', line: '#e8d3a0', sand: '#e3cf96' },
    zones: [
      { r: [8, 75], herds: [['sheep', 5, 11, 5], ['pig', 5, 11, 5], ['goat', 5, 10, 5], ['rabbit', 3, 9, 4], ['sapling', 11, 17, 5], ['flower', 13, 34, 5], ['mushroom', 4, 9, 3.5], ['palm', 4, 12, 7]], free: [['fern', 430], ['flower', 110], ['mushroom', 60], ['egg', 42], ['rabbit', 26], ['babydino', 16], ['sheep', 8], ['palm', 60], ['rock', 34], ['bone', 22]] },
      { r: [75, 135], herds: [['palm', 8, 15, 9], ['deer', 4, 9, 7], ['cow', 4, 9, 7], ['sheep', 4, 12, 6], ['bigtree', 5, 10, 14], ['flower', 8, 30, 6]], free: [['fern', 130], ['flower', 60], ['egg', 20], ['deer', 18], ['babydino', 14], ['elephant', 8], ['palm', 80], ['rock', 45], ['bigtree', 95], ['boulder', 45], ['hut', 46]] },
      { r: [135, 200], herds: [['elephant', 5, 6, 11], ['bigtree', 8, 12, 16], ['cow', 4, 9, 8], ['hut', 4, 6, 13]], free: [['fern', 80], ['deer', 12], ['elephant', 10], ['bigtree', 110], ['boulder', 45], ['hut', 45], ['totem', 60], ['temple', 36]] },
      { r: [200, 252], free: [['bigtree', 60], ['totem', 30], ['temple', 38], ['spire', 46]] },
    ],
    enemies: null, music: { tempo: 112, scale: [0, 2, 4, 7, 9], root: 261.6, wave: 'triangle' } },
  { id: 'city', name: '현대 시대', era: '마을과 대도시', icon: '🏙️', difficulty: '초딩', stars: 2,
    desc: '경비 로봇과 탱크가 덤벼요! 도시를 부수며 싸우세요.', unlock: 8, xpMul: 1.3, gravity: 26, layout: 'city',
    sky: [0x2f7fe0, 0x8cc9ff, 0xffe3c4], fog: 0xcfe2f2, sun: 0xfff0d8, hemi: [0xe4f0ff, 0xc4bfae], light: [1.9, 2.3],
    ground: { base: '#86bf60', patch: ['#95cc6c', '#78b055', '#8fc766'], road: '#5b6069', line: '#f4e9b0', sand: '#c9cbc4' },
    zones: [
      { r: [8, 68], herds: [['sheep', 5, 11, 5], ['pig', 5, 11, 5], ['goat', 4, 10, 5], ['sapling', 10, 16, 5], ['flower', 12, 34, 5], ['cow', 3, 8, 6], ['tree', 4, 12, 6]], free: [['grass', 400], ['flower', 90], ['hydrant', 40], ['trash', 46], ['rabbit', 24], ['sheep', 14], ['cow', 8], ['tree', 55], ['rock', 24], ['bench', 34]] },
      { r: [68, 125], herds: [['pig', 4, 8, 4], ['goat', 4, 8, 4], ['flower', 6, 24, 4]], free: [['grass', 90]], blocks: [['house', 90], ['shop', 34], ['tree', 60], ['cow', 8], ['bigtree2', 30]], road: [['car', 60], ['truck', 14]], corner: 'lamp' },
      { r: [125, 190], free: [['deer', 8]], blocks: [['apartment', 62], ['shop', 46], ['bigtree2', 34]], road: [['car', 55], ['bus', 26], ['truck', 22]], corner: 'signal' },
      { r: [190, 252], free: [], blocks: [['skyscraper', 70], ['apartment', 40]], road: [['car', 40], ['bus', 26]], corner: 'lamp' },
    ],
    enemies: { max: 4, every: 5, list: [{ id: 'wolfmob', from: 1 }, { id: 'robot', from: 5 }, { id: 'tank', from: 12 }, { id: 'heli', from: 18 }], dmg: .055, hp: 1, regen: .025, regenDelay: 4, xpLoss: 0, meteor: 0, boss: 'megabot', bossEvery: 140 },
    music: { tempo: 126, scale: [0, 2, 4, 5, 7, 9, 11], root: 220, wave: 'square' } },
  { id: 'space', name: '미래 & 우주 시대', era: '외계 행성 기지', icon: '🚀', difficulty: '성인', stars: 3,
    desc: '운석이 쏟아지고 외계 군단이 몰려온다. 아주 어려움!', unlock: 20, xpMul: 1.8, gravity: 15, layout: 'city',
    sky: [0x070420, 0x2a1258, 0x8a2f7a], fog: 0x3a1a58, sun: 0xd9c4ff, hemi: [0xc9c4ff, 0x9a7ab0], light: [2.1, 2.6],
    ground: { base: '#7d5f8e', patch: ['#8b6a9c', '#725681', '#946fa0'], road: '#3a406a', line: '#34e7ff', sand: '#8a5a7a' },
    zones: [
      { r: [8, 68], herds: [['slime', 10, 12, 5], ['xsapling', 10, 16, 5], ['xflower', 12, 32, 5], ['xshroom', 5, 10, 4], ['xtree', 4, 12, 6], ['crystal', 4, 8, 6]], free: [['xgrass', 380], ['xflower', 90], ['xshroom', 60], ['slime', 34], ['pod', 44], ['xtree', 55], ['crystal', 40]] },
      { r: [68, 125], herds: [['slime', 6, 10, 5], ['xflower', 6, 24, 4]], free: [['xgrass', 80], ['slime', 14]], blocks: [['dome', 90], ['lab', 36], ['xtree', 50], ['solar', 40]], road: [['hover', 60], ['rover', 20]], corner: 'xlamp' },
      { r: [125, 190], free: [], blocks: [['xtower', 64], ['lab', 40], ['dish', 34]], road: [['hover', 50], ['rover', 40]], corner: 'xlamp' },
      { r: [190, 252], free: [], blocks: [['skyspire', 62], ['rocket', 24], ['xtower', 36]], road: [['hover', 40]], corner: 'xlamp' },
    ],
    enemies: { max: 8, every: 2.6, list: [{ id: 'bug', from: 1 }, { id: 'ufo', from: 4 }, { id: 'mech', from: 12 }], dmg: .1, hp: 1.5, regen: .008, regenDelay: 6, xpLoss: .2, meteor: 5, boss: 'overlord', bossEvery: 110 },
    music: { tempo: 100, scale: [0, 3, 5, 7, 10], root: 174.6, wave: 'sawtooth' } },
];
export const mapById = (id: string) => MAPS.find(m => m.id === id) ?? MAPS[0];
