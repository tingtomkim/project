// 타일 종류 (game-rules 12절 순서)

const RAW = [
  ['trex', 'dino', '티라노사우루스', 'T-Rex', '크고 힘센 육식 공룡이에요.', null],
  ['triceratops', 'dino', '트리케라톱스', 'Triceratops', '뿔이 세 개 달린 초식 공룡이에요.', null],
  ['brachiosaurus', 'dino', '브라키오사우루스', 'Brachiosaurus', '목이 아주 긴 거대한 공룡이에요.', null],
  ['stegosaurus', 'dino', '스테고사우루스', 'Stegosaurus', '등에 커다란 골판이 있어요.', null],
  ['velociraptor', 'dino', '벨로시랩터', 'Velociraptor', '작고 빠르고 영리한 공룡이에요.', null],
  ['pteranodon', 'dino', '프테라노돈', 'Pteranodon', '하늘을 나는 익룡이에요.', null],
  ['ankylosaurus', 'dino', '안킬로사우루스', 'Ankylosaurus', '꼬리에 단단한 곤봉이 있어요.', 'kid-3'],
  ['diplodocus', 'dino', '디플로도쿠스', 'Diplodocus', '꼬리가 채찍처럼 길어요.', 'kid-6'],
  ['parasaurolophus', 'dino', '파라사우롤로푸스', 'Parasaurolophus', '머리 볏으로 소리를 냈어요.', 'child-3'],
  ['pachycephalosaurus', 'dino', '파키케팔로사우루스', 'Pachycephalosaurus', '머리가 돌처럼 단단해요.', 'child-6'],
  ['spinosaurus', 'dino', '스피노사우루스', 'Spinosaurus', '등에 돛이 있고 물고기를 먹었어요.', 'child-10'],
  ['iguanodon', 'dino', '이구아노돈', 'Iguanodon', '엄지에 뾰족한 가시가 있어요.', 'adult-5'],
  ['egg', 'item', '공룡 알', 'Egg', '', null],
  ['footprint', 'item', '발자국', 'Footprint', '', null],
  ['fossil', 'item', '화석', 'Fossil', '', null],
  ['leaf', 'item', '나뭇잎', 'Leaf', '', null],
  ['bone', 'item', '공룡 뼈', 'Bone', '', null]
];

export const TILE_TYPES = Object.freeze(RAW.map(([id, kind, nameKo, nameEn, descKo, unlockStageId]) =>
  Object.freeze({ id, kind, nameKo, nameEn, descKo, unlockStageId })));

const BY_ID = new Map(TILE_TYPES.map(t => [t.id, t]));

export function getTileType(id) {
  return BY_ID.get(id);
}

export const DINO_IDS = Object.freeze(TILE_TYPES.filter(t => t.kind === 'dino').map(t => t.id));
export const ITEM_IDS = Object.freeze(TILE_TYPES.filter(t => t.kind === 'item').map(t => t.id));
export const BASE_DINO_IDS = Object.freeze(TILE_TYPES
  .filter(t => t.kind === 'dino' && t.unlockStageId === null).map(t => t.id));
