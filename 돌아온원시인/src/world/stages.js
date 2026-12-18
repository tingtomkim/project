import { JUNGLE } from './JungleWorld.js';

/**
 * 스테이지 목록. 스테이지 1 은 정글 월드, 2~6 은 같은 모양의 데이터로 만든 새 월드.
 * 모든 스테이지는 x 324 부터 보스 지역(324~372)과 가족 동굴(372~404)로 끝난다 (가족 동굴 연출 좌표가 같다).
 * env: 하늘·나무·물 색 같은 배경 설정 (world/Environment.js 의 envOf 참고)
 */
const tail = (s) => {
  const { bossStyle = 'sand', boss, ...o } = s;
  return {
    ...o,
    bounds: [-12, 404],
    sections: [...o.sections, { name: '보스 지역', x0: 324, x1: 372, music: 'boss' }, { name: '가족이 기다리는 동굴', x0: 372, x1: 404, music: 'family' }],
    ground: [...o.ground, [324, 372, 0, bossStyle], [372, 406, 0, 'rock']],
    ledges: [...o.ledges, [338, 342, 3.2, 'ledge', 'rock'], [352, 356, 3.2, 'ledge', 'rock']],
    logs: o.logs ?? [],
    solids: [...o.solids, { x0: 369, x1: 371.4, y0: 0, y1: 9, kind: 'bossgate', hp: 999 }, { x0: 403, x1: 406, y0: 0, y1: 12, kind: 'wall', hp: 999 }],
    water: o.water ?? [], vines: o.vines ?? [],
    checkpoints: [...o.checkpoints, 326, 374],
    foodLines: [...o.foodLines, ['apple', 338.5, 341.5, 4.2, 3, 0.2], ['banana', 352.5, 355.5, 4.2, 3, 0.2], ['meat', 376, 380, 1.0, 3, 0.5]],
    crates: [...o.crates, [334, 0, 'stones'], [362, 0, 'food']],
    stonePiles: [...o.stonePiles, [328, 0]],
    boss: { species: boss, grade: 3, x: 352, range: [328, 366], trigger: 330 },
    family: { cave: 392, wife: 394.5, baby: 396.2, fire: 391, trigger: 384 },
  };
};

// ── 스테이지 2: 불타는 화산 ──
const VOLCANO = tail({
  id: 'volcano', name: '불타는 화산', icon: '🌋', seed: 2, bossStyle: 'ash', boss: 'trex',
  sections: [
    { name: '화산 기슭', x0: -12, x1: 52, music: 'jungle' },
    { name: '용암 강', x0: 52, x1: 104, music: 'jungle' },
    { name: '흑요석 언덕', x0: 104, x1: 172, music: 'jungle' },
    { name: '불꽃 공룡 둥지', x0: 172, x1: 252, music: 'jungle' },
    { name: '용암 동굴', x0: 252, x1: 324, music: 'cave' },
  ],
  ground: [
    [-14, 40, 0, 'ash'], [40, 56, 0.8, 'ash'],
    [104, 130, 0, 'ash'], [130, 138, 1.6, 'ash'], [138, 146, 3.2, 'ash'], [146, 154, 1.6, 'ash'], [154, 198, 0, 'ash'],
    [198, 214, 0.8, 'sand'], [214, 252, 0, 'sand'],
    [252, 268, 0, 'cave'], [272, 284, 0.4, 'cave'], [284, 292, 1.8, 'cave'], [292, 300, 0.4, 'cave'], [300, 324, 0, 'cave'],
  ],
  ledges: [
    [59, 62, 0.2, 'ledge', 'ash'], [65, 68, 0.8, 'ledge', 'ash'], [79, 82, 0.4, 'ledge', 'ash'], [85, 88, 1.4, 'ledge', 'ash'], [98.5, 101.5, 0.4, 'ledge', 'ash'],
    [140, 144, 5.6, 'ledge', 'ash'], [186, 190, 3.0, 'ledge', 'ash'], [222, 226, 3.4, 'ledge', 'ash'],
    [268.5, 271.5, 0.2, 'ledge', 'cave'], [286, 290, 4.0, 'ledge', 'cave'],
  ],
  logs: [[71.5, 74.5, -0.3, 2, 3.6], [91, 94, -0.3, 2.2, 4]],
  solids: [{ x0: 240, x1: 243.4, y0: 0, y1: 5.6, kind: 'boulder', hp: 14 }],
  water: [{ x0: 56, x1: 104, y: -1.1 }],
  ceiling: { x0: 252, x1: 324, y: 6.4 },
  checkpoints: [2, 52, 106, 174, 254],
  signs: [
    { x: 4, text: '뜨거운 화산 지대!\n용암에 빠지지 않게 조심해요' },
    { x: 53, text: '용암 위 바위를 밟고 건너요\n떠다니는 통나무도 있어요' },
    { x: 235, text: '바위가 길을 막았어요\n공룡 기술이나 무기로 부숴요' },
    { x: 256, text: '용암 동굴… 불빛을 따라가요' },
  ],
  dinos: [
    ['raptor', 0, 24, 14, 38], ['dilo', 1, 118, 106, 128], ['pachy', 1, 165, 156, 196], ['raptor', 1, 205, 199, 213],
    ['carno', 1, 228, 215, 238], ['dilo', 2, 262, 254, 267], ['pachy', 1, 310, 301, 322],
  ],
  foodLines: [
    ['apple', 8, 13, 1.2, 4, 0.5], ['meat', 20, 26, 1.0, 3, 0.6], ['berry', 30, 37, 1.0, 5, 1.0], ['banana', 43, 50, 1.8, 4, 0.6],
    ['berry', 59.5, 61.5, 1.2, 2, 0.3], ['apple', 65.5, 67.5, 1.8, 2, 0.3], ['berry', 79.5, 81.5, 1.4, 2, 0.3], ['banana', 85.5, 87.5, 2.4, 2, 0.3], ['apple', 99, 101, 1.4, 2, 0.3],
    ['meat', 108, 114, 1.0, 3, 0.8], ['berry', 131, 137, 2.6, 4, 0.6], ['apple', 139, 145, 4.2, 4, 0.6], ['mushroom', 147, 153, 2.6, 3, 0.3], ['berry', 160, 170, 1.0, 6, 1.2],
    ['banana', 186.5, 189.5, 4.0, 3, 0.3], ['apple', 199, 213, 1.8, 6, 1.0], ['grass', 216, 221, 0.9, 3, 0.2], ['meat', 222.5, 225.5, 4.4, 2, 0.2],
    ['mushroom', 256, 262, 0.9, 4, 0.2], ['berry', 273, 282, 1.4, 5, 0.6], ['mushroom', 285, 291, 2.8, 3, 0.2], ['meat', 303, 309, 1.0, 3, 0.6], ['apple', 314, 320, 1.0, 3, 0.8],
  ],
  foods: [['fruit', 141, 6.6], ['fruit', 92.5, 1.6], ['fruit', 289, 5.0], ['meat', 106, 1.0], ['meat', 174, 1.0]],
  crates: [[17, 0, 'food'], [34, 0, 'stones'], [110, 0, 'food'], [126, 0, 'woodSpear'], [168, 0, 'stones'], [208, 0.8, 'food'], [232, 0, 'food'], [276, 0.4, 'stones'], [306, 0, 'food']],
  chests: [[143, 5.6, 'stoneSpear'], [287.5, 4.0, 'fireSpear']],
  pedestals: [[46, 0.8, 'club']],
  stonePiles: [[9, 0], [106, 0], [176, 0], [254, 0]],
  env: {
    sky: [0xd9643a, 0xf6c59a], dusk: [0x7a2a3a, 0xff9a6a], sun: [0xffd0a0, 0xff8a50], light: 0.95,
    mountains: 0x5a4a4a, hills: 0x4a3c38, volcano: 20, cloud: 0x9a8c88,
    trees: { dead: 0.6, spire: 0.4 }, leaf: null, trunk: 0x4a3a30, fern: null, flowers: false, front: 0.3, rockColor: 0x5a4e4a, bossRock: 0x6a4a3a,
    river: { deep: 0xd9480f, light: 0xffc04d, bed: 0x3a1a10, fish: false, fall: null },
    rocks: [[100, 170], [176, 250]], nests: [[205, -3.6, 1], [226, -4, 0.9]],
    butterflies: false, birds: false, leavesFall: false, embers: true,
  },
});

// ── 스테이지 3: 얼음 설원 ──
const SNOW = tail({
  id: 'snow', name: '얼음 설원', icon: '❄️', seed: 3, bossStyle: 'snow', boss: 'therizino',
  sections: [
    { name: '눈 덮인 숲', x0: -12, x1: 52, music: 'jungle' },
    { name: '얼음 언덕', x0: 52, x1: 124, music: 'jungle' },
    { name: '얼어붙은 강', x0: 124, x1: 168, music: 'jungle' },
    { name: '털공룡 골짜기', x0: 168, x1: 252, music: 'jungle' },
    { name: '얼음 동굴', x0: 252, x1: 324, music: 'cave' },
  ],
  ground: [
    [-14, 30, 0, 'snow'], [30, 40, 0.8, 'snow'], [40, 52, 1.6, 'snow'], [52, 58, 0.8, 'snow'], [58, 70, 0, 'snow'],
    [70, 78, 1.4, 'rock'], [78, 84, 2.8, 'rock'], [84, 96, 1.4, 'rock'], [96, 124, 0, 'snow'],
    [166, 200, 0, 'snow'], [200, 212, 1.0, 'snow'], [212, 252, 0, 'snow'],
    [252, 270, 0, 'cave'], [270, 276, 1.2, 'cave'], [276, 282, 2.4, 'cave'], [282, 288, 1.2, 'cave'], [292, 324, 0, 'cave'],
  ],
  ledges: [
    [61, 65, 3.0, 'branch'], [78, 86, 7.4, 'branch'], [100, 104, 3.2, 'branch'],
    [133, 136, 0.2, 'ledge', 'snow'], [146, 149, 0.4, 'ledge', 'snow'], [152, 155, 1.0, 'ledge', 'snow'],
    [180, 184, 3.2, 'branch'], [218, 222, 3.4, 'branch'],
    [289, 291, 0.6, 'ledge', 'cave'], [296, 300, 3.6, 'ledge', 'cave'],
  ],
  logs: [[127, 130, -0.4, 1.8, 3.6], [139.5, 142.5, -0.4, 2, 4], [159, 162, -0.4, 2, 3.4]],
  solids: [{ x0: 236, x1: 239.4, y0: 0, y1: 5.6, kind: 'boulder', hp: 14 }],
  water: [{ x0: 124, x1: 166, y: -1.1 }],
  ceiling: { x0: 252, x1: 324, y: 6.6 },
  vines: [{ x: 77, y0: 1.4, y1: 8.0 }],
  checkpoints: [2, 54, 98, 168, 254],
  signs: [
    { x: 4, text: '꽁꽁 언 설원!\n눈길을 따라 집으로 가요' },
    { x: 75, text: '↑ 덩굴을 타고 올라가면\n보물이 있어요' },
    { x: 121, text: '얼음 강에 빠지지 않게!\n떠다니는 통나무를 밟아요' },
    { x: 232, text: '바위가 길을 막았어요\n공룡 기술이나 무기로 부숴요' },
  ],
  dinos: [
    ['pachy', 0, 22, 6, 29], ['stego', 1, 64, 59, 69], ['anky', 1, 110, 98, 122], ['pachy', 1, 184, 168, 198],
    ['anky', 2, 226, 213, 234], ['stego', 1, 246, 241, 251], ['therizino', 1, 305, 293, 322],
  ],
  foodLines: [
    ['berry', 6, 12, 1.0, 4, 0.6], ['apple', 20, 26, 1.2, 4, 0.6], ['meat', 31, 38, 1.8, 3, 0.6], ['banana', 42, 50, 2.6, 5, 0.8],
    ['apple', 61.5, 64.5, 4.0, 3, 0.3], ['berry', 71, 76, 2.4, 3, 0.4], ['berry', 80, 85, 8.4, 5, 0.5], ['meat', 86, 94, 2.4, 3, 0.4],
    ['apple', 100.5, 103.5, 4.2, 3, 0.3], ['mushroom', 108, 116, 1.0, 4, 0.6],
    ['berry', 133.5, 135.5, 1.2, 2, 0.2], ['banana', 146.5, 148.5, 1.4, 2, 0.2], ['apple', 152.5, 154.5, 2.0, 2, 0.2],
    ['meat', 170, 176, 1.0, 3, 0.6], ['apple', 180.5, 183.5, 4.2, 3, 0.2], ['berry', 201, 211, 2.0, 5, 1.0], ['grass', 213, 217, 0.9, 3, 0.2], ['meat', 218.5, 221.5, 4.4, 2, 0.2],
    ['mushroom', 256, 262, 0.9, 3, 0.2], ['berry', 271, 281, 2.4, 5, 1.0], ['mushroom', 293, 295, 0.9, 2, 0.2], ['meat', 304, 312, 1.0, 4, 0.6],
  ],
  foods: [['fruit', 79, 8.4], ['fruit', 141, 1.6], ['fruit', 298, 4.8], ['meat', 56, 1.8], ['meat', 168, 1.0]],
  crates: [[16, 0, 'food'], [36, 0.8, 'stones'], [66, 0, 'food'], [92, 1.4, 'woodSpear'], [118, 0, 'stones'], [190, 0, 'food'], [228, 0, 'food'], [266, 0, 'stones'], [316, 0, 'food']],
  chests: [[102, 3.2, 'stoneSpear'], [298, 3.6, 'fireSpear']],
  pedestals: [[84.5, 7.4, 'club']],
  stonePiles: [[9, 0], [60, 0], [170, 0], [254, 0]],
  env: {
    sky: [0x9cc4e8, 0xe8f2fa], dusk: [0x8a9ed0, 0xf6d8e0], sun: [0xffffff, 0xffd8c0],
    mountains: 0xc8d6e6, hills: 0xdde8f0, volcano: null, cloud: 0xffffff,
    trees: { pine: 0.75, dead: 0.25 }, leaf: 0x2f5a46, trunk: 0x5a4030, fern: null, flowers: false, front: 0.35, rockColor: 0xaab4c0, bossRock: 0xb8c4d0,
    river: { deep: 0x2a6a9a, light: 0xcfefff, bed: 0x6a8aa0, fish: false, fall: null },
    rocks: [[60, 120]], nests: [[176, -3.4, 1], [230, -4, 0.8]],
    butterflies: false, leavesFall: false, snow: true,
  },
});

// ── 스테이지 4: 야자수 해변 ──
const BEACH = tail({
  id: 'beach', name: '야자수 해변', icon: '🏝️', seed: 4, bossStyle: 'sand', boss: 'spino',
  sections: [
    { name: '야자수 해변', x0: -12, x1: 60, music: 'jungle' },
    { name: '파도치는 바다', x0: 60, x1: 126, music: 'jungle' },
    { name: '산호 바위섬', x0: 126, x1: 196, music: 'jungle' },
    { name: '조개 해안', x0: 196, x1: 258, music: 'jungle' },
    { name: '바다 동굴', x0: 258, x1: 324, music: 'cave' },
  ],
  ground: [
    [-14, 60, 0, 'sand'], [76, 86, 0.6, 'sand'], [115, 121, 0.6, 'sand'],
    [126, 146, 0, 'sand'], [146, 154, 1.4, 'rock'], [154, 160, 2.8, 'rock'], [160, 168, 1.4, 'rock'], [168, 210, 0, 'sand'], [222, 258, 0, 'sand'],
    [258, 276, 0, 'cave'], [280, 294, 0.4, 'cave'], [294, 300, 1.6, 'cave'], [300, 324, 0, 'cave'],
  ],
  ledges: [
    [20, 24, 3.0, 'branch'], [40, 44, 3.2, 'branch'],
    [62.5, 65.5, 0.2, 'ledge', 'rock'], [95.5, 98.5, 0.4, 'ledge', 'rock'], [102, 105, 1.2, 'ledge', 'rock'], [123, 125.5, 0.4, 'ledge', 'rock'],
    [158, 166, 8.4, 'branch'], [210, 222, 0, 'bridge'], [228, 232, 3.2, 'branch'],
    [276.5, 279.5, 0.2, 'ledge', 'cave'], [303, 307, 3.8, 'ledge', 'cave'],
  ],
  logs: [[69, 72, -0.4, 2, 3.8], [89, 92, -0.4, 1.8, 3.4], [108, 111, -0.4, 2.2, 4.2]],
  solids: [{ x0: 244, x1: 247.4, y0: 0, y1: 5.6, kind: 'boulder', hp: 14 }],
  water: [{ x0: 60, x1: 126, y: -1.1 }, { x0: 210, x1: 222, y: -1.1 }],
  ceiling: { x0: 258, x1: 324, y: 6.4 },
  vines: [{ x: 157, y0: 2.8, y1: 9.0 }],
  checkpoints: [2, 57, 128, 198, 260],
  signs: [
    { x: 4, text: '파도 소리가 들리는 해변!\n바다를 건너 집으로 가요' },
    { x: 54, text: '바다에 빠지지 않게!\n바위와 통나무를 밟아요' },
    { x: 152, text: '↑ 덩굴 위 야자나무에\n보물이 숨어 있어요' },
    { x: 240, text: '바위가 길을 막았어요\n공룡 기술이나 무기로 부숴요' },
  ],
  dinos: [
    ['compy', 1, 30, 10, 50], ['dilo', 0, 80, 77, 85], ['para', 1, 138, 128, 145], ['dilo', 1, 178, 169, 195],
    ['para', 1, 200, 197, 209], ['spino', 1, 236, 224, 243], ['dilo', 2, 268, 260, 275], ['spino', 1, 312, 301, 322],
  ],
  foodLines: [
    ['banana', 6, 12, 1.2, 4, 0.6], ['apple', 20.5, 23.5, 4.0, 3, 0.3], ['berry', 28, 36, 1.0, 5, 0.8], ['banana', 40.5, 43.5, 4.2, 3, 0.3], ['meat', 48, 56, 1.0, 4, 0.8],
    ['berry', 63, 65, 1.2, 2, 0.2], ['apple', 77, 85, 1.6, 5, 1.0], ['banana', 96, 98, 1.4, 2, 0.2], ['berry', 102.5, 104.5, 2.2, 2, 0.2], ['apple', 116, 120, 1.6, 3, 0.6],
    ['meat', 130, 140, 1.0, 4, 0.8], ['berry', 147, 153, 2.4, 3, 0.4], ['banana', 161, 167, 2.4, 3, 0.4], ['apple', 159, 165, 9.4, 4, 0.4], ['berry', 172, 190, 1.0, 6, 1.0],
    ['grass', 200, 206, 0.9, 3, 0.2], ['apple', 211, 221, 1.0, 5, 1.2], ['meat', 228.5, 231.5, 4.2, 2, 0.2], ['berry', 234, 240, 1.0, 4, 0.6],
    ['mushroom', 262, 272, 0.9, 4, 0.2], ['berry', 281, 292, 1.4, 5, 0.8], ['banana', 303.5, 306.5, 4.8, 3, 0.2], ['meat', 310, 318, 1.0, 4, 0.6],
  ],
  foods: [['fruit', 90.5, 1.4], ['fruit', 165, 9.4], ['fruit', 283, 3.6], ['meat', 124, 1.4]],
  crates: [[16, 0, 'food'], [46, 0, 'stones'], [82, 0.6, 'food'], [134, 0, 'woodSpear'], [184, 0, 'stones'], [226, 0, 'food'], [240, 0, 'food'], [270, 0, 'stones'], [316, 0, 'food']],
  chests: [[162, 8.4, 'stoneSpear'], [305, 3.8, 'fireSpear']],
  pedestals: [[118, 0.6, 'club']],
  stonePiles: [[9, 0], [128, 0], [198, 0], [262, 0]],
  env: {
    sky: [0x3fb6f0, 0xd8f4ff], dusk: [0xf08a6a, 0xffd8a0],
    mountains: 0x8ac0d8, hills: 0x6ab0a0, volcano: null,
    trees: { palm: 0.8, jungle: 0.2 }, leaf: 0x4caf50, fern: 0x6abf4f, flowers: true, front: 0.4, rockColor: 0x9a8f85,
    river: { deep: 0x0f6fa8, light: 0x8ae8f0, bed: 0xd9c28a, fish: true, fall: null },
    rocks: [[126, 200]], nests: [[204, -3.4, 1], [232, -4, 0.8]],
    butterflies: false, leavesFall: false,
  },
});

// ── 스테이지 5: 붉은 바위 협곡 ──
const CANYON = tail({
  id: 'canyon', name: '붉은 바위 협곡', icon: '🏜️', seed: 5, bossStyle: 'canyon', boss: 'carno',
  sections: [
    { name: '붉은 바위 길', x0: -12, x1: 56, music: 'jungle' },
    { name: '하늘 절벽', x0: 56, x1: 124, music: 'jungle' },
    { name: '흔들다리 협곡', x0: 124, x1: 167, music: 'jungle' },
    { name: '익룡 둥지', x0: 167, x1: 258, music: 'jungle' },
    { name: '깊은 굴', x0: 258, x1: 324, music: 'cave' },
  ],
  ground: [
    [-14, 30, 0, 'canyon'], [30, 36, 1.2, 'canyon'], [36, 46, 2.4, 'canyon'], [46, 56, 1.2, 'canyon'], [56, 62, 0, 'canyon'],
    [68, 80, 0, 'canyon'], [80, 86, 1.6, 'canyon'], [86, 92, 3.2, 'canyon'], [92, 98, 1.6, 'canyon'], [98, 124, 0, 'canyon'],
    [140, 146, 0.6, 'canyon'], [167, 196, 0, 'canyon'], [196, 204, 1.4, 'canyon'], [204, 258, 0, 'canyon'],
    [258, 272, 0, 'cave'], [276, 290, 0, 'cave'], [290, 296, 1.4, 'cave'], [296, 302, 2.6, 'cave'], [302, 308, 1.4, 'cave'], [308, 324, 0, 'cave'],
  ],
  ledges: [
    [64, 66, 0.2, 'ledge', 'canyon'], [90, 99, 9.6, 'ledge', 'canyon'], [108, 112, 3.2, 'ledge', 'canyon'], [114, 118, 5.2, 'ledge', 'canyon'],
    [124, 140, 0, 'bridge'], [146, 160, 0.6, 'bridge'], [162, 165, 1.4, 'ledge', 'canyon'],
    [210, 214, 3.2, 'ledge', 'canyon'], [216, 220, 5.0, 'ledge', 'canyon'], [222, 226, 6.8, 'ledge', 'canyon'],
    [272.5, 275.5, 0.3, 'ledge', 'cave'], [282, 286, 3.6, 'ledge', 'cave'],
  ],
  solids: [{ x0: 244, x1: 247.4, y0: 0, y1: 5.6, kind: 'boulder', hp: 14 }],
  ceiling: { x0: 258, x1: 324, y: 6.4 },
  vines: [{ x: 89, y0: 3.2, y1: 10.2 }],
  checkpoints: [2, 58, 120, 169, 260],
  signs: [
    { x: 4, text: '붉은 바위 협곡!\n낭떠러지에 떨어지지 않게 조심해요' },
    { x: 87, text: '↑ 덩굴을 타고 절벽 위로!' },
    { x: 121, text: '흔들다리를 건너요\n아래는 까마득한 낭떠러지!' },
    { x: 240, text: '바위가 길을 막았어요\n공룡 기술이나 무기로 부숴요' },
  ],
  dinos: [
    ['raptor', 0, 20, 6, 29], ['pachy', 1, 72, 69, 79], ['raptor', 1, 110, 100, 122], ['carno', 1, 180, 168, 195],
    ['ptera', 1, 215, 205, 240], ['pachy', 2, 232, 206, 242], ['carno', 1, 286, 277, 289], ['raptor', 2, 314, 309, 322],
  ],
  foodLines: [
    ['apple', 6, 12, 1.2, 4, 0.6], ['berry', 16, 26, 1.0, 5, 1.0], ['banana', 31, 35, 2.0, 3, 0.3], ['meat', 37, 45, 3.2, 4, 0.6], ['berry', 47, 55, 2.0, 4, 0.4],
    ['apple', 64.2, 65.8, 1.2, 2, 0.2], ['berry', 70, 78, 1.0, 4, 0.6], ['banana', 81, 85, 2.4, 3, 0.3], ['apple', 87, 91, 4.0, 3, 0.3], ['berry', 91, 98, 10.6, 6, 0.4],
    ['meat', 108.5, 111.5, 4.2, 2, 0.2], ['apple', 114.5, 117.5, 6.2, 3, 0.2], ['banana', 126, 138, 1.0, 6, 1.2], ['berry', 147, 159, 1.6, 6, 1.2],
    ['meat', 170, 178, 1.0, 3, 0.6], ['apple', 184, 194, 1.0, 5, 0.8], ['grass', 198, 202, 2.2, 3, 0.2], ['berry', 210.5, 213.5, 4.2, 3, 0.2], ['banana', 216.5, 219.5, 6.0, 3, 0.2], ['meat', 230, 238, 1.0, 3, 0.6],
    ['mushroom', 262, 270, 0.9, 4, 0.2], ['berry', 277, 288, 1.4, 5, 0.8], ['mushroom', 297, 301, 3.4, 3, 0.2], ['meat', 310, 318, 1.0, 4, 0.6],
  ],
  foods: [['fruit', 223, 7.8], ['fruit', 143, 1.6], ['fruit', 285.5, 4.6], ['meat', 57, 1.0]],
  crates: [[14, 0, 'food'], [44, 2.4, 'stones'], [76, 0, 'food'], [104, 0, 'woodSpear'], [118, 0, 'stones'], [190, 0, 'food'], [236, 0, 'food'], [268, 0, 'stones'], [318, 0, 'food']],
  chests: [[97, 9.6, 'stoneSpear'], [283.5, 3.6, 'fireSpear']],
  pedestals: [[225.2, 6.8, 'club']],
  stonePiles: [[9, 0], [100, 0], [170, 0], [260, 0]],
  env: {
    sky: [0xe8a060, 0xfbe0b0], dusk: [0xb04a50, 0xffb080], sun: [0xffe0b0, 0xff9a60],
    mountains: 0xb07050, hills: 0xa0603a, volcano: null, cloud: 0xfff0e0,
    trees: { spire: 0.6, pine: 0.2, dead: 0.2 }, leaf: 0x5a8a3a, trunk: 0x6a4a30, fern: 0x8aa040, flowers: false, front: 0.3, rockColor: 0xb0704a, bossRock: 0xa0603a,
    rocks: [[60, 240]], nests: [[208, -3.4, 1], [230, -4, 0.9]],
    butterflies: false, leavesFall: false,
  },
});

// ── 스테이지 6: 고대 공룡의 밤숲 ──
const ANCIENT = tail({
  id: 'ancient', name: '고대 공룡의 밤숲', icon: '🌙', seed: 6, bossStyle: 'grass', boss: 'ancient',
  sections: [
    { name: '거대 고사리 숲', x0: -12, x1: 60, music: 'jungle' },
    { name: '거인 나무', x0: 60, x1: 134, music: 'jungle' },
    { name: '별빛 늪', x0: 134, x1: 186, music: 'jungle' },
    { name: '고대 공룡 서식지', x0: 186, x1: 258, music: 'jungle' },
    { name: '수정 동굴', x0: 258, x1: 324, music: 'cave' },
  ],
  ground: [
    [-14, 40, 0, 'grass'], [40, 48, 1.0, 'grass'], [48, 76, 0, 'grass'], [76, 84, 1.6, 'rock'], [84, 92, 3.2, 'rock'], [92, 100, 1.6, 'rock'], [100, 134, 0, 'grass'],
    [150, 158, 0.6, 'grass'],
    [186, 204, 0, 'grass'], [204, 214, 0.8, 'grass'], [214, 258, 0, 'grass'],
    [258, 274, 0, 'cave'], [274, 280, 1.4, 'cave'], [280, 290, 0, 'cave'], [290, 296, 1.2, 'cave'], [296, 302, 2.4, 'cave'], [302, 324, 0, 'cave'],
  ],
  ledges: [
    [65, 73, 6.4, 'branch'], [75, 80, 8.4, 'branch'], [110, 114, 3.2, 'branch'], [118, 122, 4.8, 'branch'],
    [136.5, 139.5, 0.2, 'ledge', 'rock'], [167.5, 170.5, 0.4, 'ledge', 'rock'], [174, 177, 1.2, 'ledge', 'rock'],
    [196, 200, 3.2, 'branch'], [226, 230, 3.6, 'branch'], [284, 288, 3.4, 'ledge', 'cave'],
  ],
  logs: [[143, 146, -0.4, 2, 3.8], [161, 164, -0.4, 2, 3.6], [180, 183, -0.4, 1.6, 3.2]],
  solids: [{ x0: 246, x1: 249.4, y0: 0, y1: 5.6, kind: 'boulder', hp: 14 }],
  water: [{ x0: 134, x1: 186, y: -1.1 }],
  ceiling: { x0: 258, x1: 324, y: 6.4 },
  vines: [{ x: 64, y0: 0, y1: 7.0 }],
  checkpoints: [2, 61, 132, 188, 260],
  signs: [
    { x: 4, text: '별빛이 비치는 고대의 숲…\n아주 큰 공룡들이 살아요' },
    { x: 61.5, text: '↑ 덩굴을 타고\n거인 나무 위로!' },
    { x: 130, text: '별빛 늪에 빠지지 않게!\n통나무와 작은 섬을 밟아요' },
    { x: 242, text: '바위가 길을 막았어요\n공룡 기술이나 무기로 부숴요' },
  ],
  dinos: [
    ['iguano', 0, 24, 6, 38], ['brachio', 1, 54, 49, 59], ['iguano', 1, 108, 101, 130], ['dilo', 0, 154, 151, 157],
    ['trex', 1, 196, 187, 203], ['brachio', 2, 222, 215, 244], ['allo', 1, 240, 232, 245], ['trex', 1, 310, 303, 322],
  ],
  foodLines: [
    ['berry', 6, 12, 1.0, 4, 0.6], ['apple', 16, 24, 1.2, 4, 0.8], ['banana', 28, 36, 1.0, 4, 0.8], ['meat', 41, 47, 2.0, 3, 0.4], ['berry', 50, 58, 1.0, 4, 0.8],
    ['apple', 66, 72, 7.4, 4, 0.4], ['berry', 75.5, 79.5, 9.4, 3, 0.3], ['banana', 77, 83, 2.6, 3, 0.3], ['meat', 85, 91, 4.2, 3, 0.4], ['berry', 93, 99, 2.6, 3, 0.3],
    ['apple', 110.5, 113.5, 4.2, 3, 0.2], ['banana', 118.5, 121.5, 5.8, 3, 0.2], ['mushroom', 124, 132, 1.0, 4, 0.6],
    ['berry', 137, 139, 1.2, 2, 0.2], ['apple', 151, 157, 1.6, 4, 0.8], ['banana', 168, 170, 1.4, 2, 0.2], ['berry', 174.5, 176.5, 2.2, 2, 0.2],
    ['meat', 188, 194, 1.0, 3, 0.6], ['apple', 196.5, 199.5, 4.2, 3, 0.2], ['berry', 205, 213, 1.8, 4, 0.8], ['grass', 216, 222, 0.9, 3, 0.2], ['meat', 226.5, 229.5, 4.6, 2, 0.2],
    ['mushroom', 262, 272, 0.9, 4, 0.2], ['berry', 281, 289, 1.0, 4, 0.6], ['mushroom', 297, 301, 3.4, 3, 0.2], ['meat', 306, 316, 1.0, 4, 0.6],
  ],
  foods: [['fruit', 79.5, 9.6], ['fruit', 162.5, 1.6], ['fruit', 287.5, 4.4], ['meat', 100, 2.6]],
  crates: [[14, 0, 'food'], [38, 0, 'stones'], [70, 0, 'food'], [104, 0, 'woodSpear'], [128, 0, 'stones'], [192, 0, 'food'], [236, 0, 'food'], [268, 0, 'stones'], [318, 0, 'food']],
  chests: [[77, 8.4, 'stoneSpear'], [285, 3.4, 'fireSpear']],
  pedestals: [[208, 0.8, 'club']],
  stonePiles: [[9, 0], [102, 0], [188, 0], [262, 0]],
  env: {
    sky: [0x1a2350, 0x3a4a7a], dusk: [0x2a1a4a, 0x5a3a6a], sun: [0xb0c0ff, 0xd0b0ff], light: 0.75,
    mountains: 0x2a3560, hills: 0x1f4a3a, volcano: 110, cloud: 0x8090b0,
    trees: { giant: 0.45, jungle: 0.4, palm: 0.15 }, leaf: 0x2a6a4a, trunk: 0x4a3424, fern: 0x3a8a5a, flowers: true, front: 0.5, rockColor: 0x6a7a80,
    river: { deep: 0x1a4a3a, light: 0x5aa08a, bed: 0x2a3a2a, fish: false },
    rocks: [[100, 134]], nests: [[192, -3.4, 1.2], [220, -4, 1]],
    birds: false, fireflies: true,
  },
});

export const STAGES = [{ icon: '🌴', ...JUNGLE }, VOLCANO, SNOW, BEACH, CANYON, ANCIENT];
export const stageOf = (i) => STAGES[Math.max(0, Math.min(STAGES.length - 1, i | 0))];
