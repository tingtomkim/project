import type { Diet } from '../characters/DinosaurData';
import type { MatId } from '../items/Item';

export const GRADES = [
  { name: '노멀', color: 0xffffff, css: '#fffdf2', mul: 1, size: 1 },
  { name: '매직', color: 0x3f8cff, css: '#4f9dff', mul: 1.25, size: 1.06 },
  { name: '레어', color: 0xffd23a, css: '#ffd93a', mul: 1.55, size: 1.12 },
  { name: '유니크', color: 0xb76bff, css: '#cf9cff', mul: 1.95, size: 1.2 },
  { name: '레전드', color: 0xff7a1f, css: '#ff8a2a', mul: 2.5, size: 1.3 },
];
export type PropKind = 'rock' | 'tree' | 'fruitTree' | 'grass' | 'flower' | 'pumpkin' | 'carrot' | 'mushroom' | 'cactus' | 'fossil' | 'corn' | 'burntTree' | 'fishPool' | 'bench' | 'hydrant' | 'vending' | 'car' | 'lamp' | 'crate' | 'trash' | 'chest' | 'bigTree';
export type CritterKind = 'goat' | 'cow' | 'rabbit' | 'boar' | 'camel' | 'bird' | 'person' | 'dog' | 'cat' | 'chick';
export type SourceKind = PropKind | CritterKind;

export interface WeaponDef {
  id: string; name: string; diet: Diet; power: number; speed: number; kb: number; reach: number;
  len: number; fx: number[]; desc: string; from: SourceKind[]; recipe: Partial<Record<MatId, number>>; gold?: boolean;
}
const w = (id: string, name: string, diet: Diet, [power, speed, kb, reach]: number[], len: number, fx: number[], desc: string, from: SourceKind[], recipe: Partial<Record<MatId, number>>): WeaponDef =>
  ({ id, name, diet, power, speed, kb, reach, len, fx, desc, from, recipe });

const MEAT = [0xb5462f, 0xff8f6b, 0xfff0d8], BONE = [0xfff8e6, 0xe8dcc0, 0xd9c9a0];
export const WEAPONS: WeaponDef[] = [
  // [공격력, 공격속도, 넉백, 사거리]
  w('meat', '거대한 고기 몽둥이', 'carn', [10, 1.0, 1.0, 1.0], 1.9, MEAT, '맛있는 냄새가 나는 기본 무기', ['cow'], { meat: 4 }),
  w('bone', '대형 뼈다귀', 'carn', [11, 1.1, 0.9, 1.05], 1.95, BONE, '가볍고 단단해요', ['rock', 'fossil'], { bone: 4, stone: 2 }),
  w('rib', '공룡 갈비뼈 몽둥이', 'carn', [13, 0.95, 1.1, 1.1], 2.0, BONE, '넓적한 갈비로 쓸어버려요', ['fossil'], { bone: 6, meat: 2 }),
  w('fish', '거대한 생선 몽둥이', 'carn', [11, 1.25, 0.9, 1.0], 1.9, [0x4aa3d8, 0xc9ecff, 0xffffff], '철썩! 미끄러지듯 빨라요', ['fishPool', 'bird'], { fish: 4 }),
  w('sausage', '소시지 망치', 'carn', [16, 0.8, 1.5, 0.95], 1.9, [0xe0584a, 0xff9d84, 0xffd23a], '탱글탱글 넉백이 강해요', ['goat', 'boar'], { meat: 5, branch: 3 }),
  w('burger', '햄버거 몽둥이', 'carn', [15, 0.9, 1.2, 1.1], 2.1, [0xe8a04a, 0x6fbf3f, 0xffd23a, 0xd9452f], '겹겹이 쌓은 묵직한 맛', ['cow'], { meat: 5, hide: 2 }),
  w('drum', '닭다리 곤봉', 'carn', [12, 1.15, 1.0, 0.95], 1.8, [0xc9772f, 0xffc27a, 0xfff8e6], '바삭하고 균형 잡힌 무기', ['bird', 'rabbit'], { meat: 3, bone: 2 }),
  w('shark', '상어 이빨 몽둥이', 'carn', [18, 0.85, 1.1, 1.0], 1.95, [0xffffff, 0x9aa7b5, 0xd9452f], '이빨이 잔뜩! 아주 강력해요', ['rock', 'fishPool'], { bone: 5, fish: 3, stone: 4 }),
  w('spear', '뼈다귀 창', 'carn', [13, 1.05, 0.8, 1.4], 2.5, BONE, '길어서 멀리까지 닿아요', ['fossil', 'burntTree', 'tree'], { bone: 5, branch: 4 }),
  w('kebab', '고기 꼬치 몽둥이', 'carn', [14, 1.1, 1.0, 1.2], 2.3, [0xb5462f, 0x6fbf3f, 0xffd23a], '고기와 채소가 꿰어 있어요', ['goat', 'camel', 'boar'], { meat: 4, branch: 2, scale: 2 }),

  w('grass', '거대한 풀 몽둥이', 'herb', [10, 1.1, 0.9, 1.0], 1.9, [0x5fbf3f, 0x9be36b, 0x2f8f3a], '싱그러운 기본 무기', ['grass'], { leaf: 5 }),
  w('branch', '나뭇가지 대형 몽둥이', 'herb', [12, 0.95, 1.45, 1.1], 2.1, [0x8a5a2b, 0x5fbf3f, 0x9be36b], '뒤로 멀리 밀어내요', ['tree', 'burntTree'], { branch: 5 }),
  w('carrot', '거대한 당근 곤봉', 'herb', [11, 1.35, 0.9, 1.0], 1.85, [0xff8a2a, 0xffb05a, 0x5fbf3f], '아삭! 아주 빨라요', ['carrot', 'rabbit'], { carrot: 4 }),
  w('pumpkin', '호박 망치', 'herb', [19, 0.75, 1.5, 1.0], 1.9, [0xff8a1f, 0xffc35a, 0x4f8f2f], '무겁고 강력한 한 방', ['pumpkin'], { pumpkin: 4, branch: 3 }),
  w('banana', '커다란 바나나 몽둥이', 'herb', [11, 1.4, 0.8, 1.05], 1.9, [0xffe03a, 0xfff3a0, 0x8a6a1f], '휙휙! 제일 빨라요', ['fruitTree'], { fruit: 4 }),
  w('sunflower', '해바라기 꽃 몽둥이', 'herb', [13, 1.1, 1.0, 1.15], 2.15, [0xffd21f, 0xff9f1f, 0x7a4a1f], '꽃잎이 흩날려요', ['flower'], { petal: 5, leaf: 3 }),
  w('cactus', '선인장 곤봉', 'herb', [15, 1.0, 1.1, 1.0], 1.9, [0x3f9f4f, 0x8fdf7f, 0xff6f9f], '따끔따끔 가시가 가득', ['cactus'], { cactus: 5 }),
  w('mushroom', '거대한 버섯 몽둥이', 'herb', [14, 0.95, 1.2, 1.0], 1.85, [0xe0403a, 0xffffff, 0xffd9c9], '퐁! 탄력 있게 튕겨요', ['mushroom'], { mushroom: 5 }),
  w('corn', '대형 옥수수 몽둥이', 'herb', [14, 1.1, 1.0, 1.1], 2.0, [0xffd93a, 0xfff2a0, 0x5fbf3f], '알갱이가 톡톡 튀어요', ['corn'], { corn: 4, leaf: 2 }),
  w('root', '나무뿌리 몽둥이', 'herb', [17, 0.85, 1.6, 1.15], 2.15, [0x7a4f2a, 0xa87a45, 0x5fbf3f], '넉백이 가장 강한 무기', ['tree', 'camel', 'fossil'], { branch: 6, stone: 4, wool: 2 }),
];
// 새 무기 4종 (어느 공룡이나 쓸 수 있다)
WEAPONS.push(
  w('axe', '원시인 돌도끼', 'carn', [16, 0.9, 1.3, 1.05], 2.0, [0x8a8a84, 0xc9c9c0, 0x8a5a2b], '돌을 묶어 만든 묵직한 도끼', ['rock', 'tree'], { stone: 6, branch: 4 }),
  w('icicle', '고드름 창', 'herb', [15, 1.1, 0.8, 1.35], 2.4, [0xbfe8ff, 0xffffff, 0x8fd0f5], '차갑고 길어서 멀리 찔러요', ['fishPool', 'rock'], { fish: 5, stone: 4, scale: 2 }),
  w('lava', '용암 바위 망치', 'carn', [21, 0.72, 1.6, 1.0], 2.0, [0x3d3432, 0xff6a1f, 0xffd23a], '뜨겁고 아주 무거운 한 방', ['rock', 'burntTree'], { stone: 8, scale: 4, bone: 3 }),
  w('feather', '무지개 깃털 부채', 'herb', [13, 1.45, 1.1, 1.15], 2.0, [0xff5a5a, 0xffd93a, 0x5fb2ff], '팔랑팔랑! 제일 빠른 부채', ['bird', 'flower'], { petal: 6, wool: 3, scale: 2 }),
);
// 최강 황금 무기 (도감 마지막 25번째). 떨어지지 않고 보스가 주는 금화를 오래 모아 만든다 (하루 5판이면 약 36일, 3판이면 약 60일)
WEAPONS.push({ ...w('gold', '황금 티라노 대검', 'carn', [38, 1.2, 1.5, 1.35], 2.5, [0xffc42e, 0xfff0a0, 0xffffff], '세상에서 가장 강한 황금 대검! 보스가 주는 금화를 모아 만들어요', [], { gold: 400, scale: 150, bone: 30 }), gold: true });
export const weaponById = (id: string) => WEAPONS.find(x => x.id === id) ?? WEAPONS[0];
export const START_WEAPON = 'meat';
/** sb: 별마다 받은 추가 능력치 (별 개수 = sb.length) */
export interface OwnedWeapon { grade: number; lv: number; dup: number; sb?: [import('../items/Bonus').BStat, number][]; /** 속성 옵션 (매직부터 확률) */ fx?: import('../items/Affix').Affix | null }
export const weaponPower = (d: WeaponDef, o: { grade: number; lv: number }) => d.power * GRADES[o.grade].mul * (1 + o.lv * 0.12);
