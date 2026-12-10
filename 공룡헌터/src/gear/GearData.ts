import type { Geo } from '../core/geo';
import type { MatId } from '../items/Item';
import { GRADES } from '../weapons/WeaponData';

/** 투구·갑옷. 공룡 모양이 보이도록 머리 위·등 위에 "걸치는" 크기로 만든다.
 *  투구: 머리 꼭대기가 원점, 지름 약 0.9.  갑옷: 등 꼭대기가 원점, 몸 너비 1 · 길이 1 기준 (공룡마다 늘려 씌운다) */
export type Slot = 'helmet' | 'armor';
export interface GearDef { id: string; slot: Slot; name: string; def: number; hp: number; desc: string; recipe: Partial<Record<MatId, number>>; gold?: boolean; build: (g: Geo) => void }
export const SLOT_NAME: Record<Slot, string> = { helmet: '투구', armor: '갑옷' };

const TAU = Math.PI * 2, BN = 0xfff3d6, K = 0x2b1d14, W = 0xffffff, GOLD = 0xffc42e, GOLD2 = 0xffe27a, GOLD3 = 0xd99a1a;
const each = (n: number, f: (i: number, s: number, c: number) => void, off = 0) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + off; f(i, Math.sin(a), Math.cos(a)); } };
// 투구 부품
const dome = (g: Geo, c: number, r = 0.44, h = 0.3, y = 0) => g.ball(r, h, r, c, 0, y, 0);
const brim = (g: Geo, c: number, r = 0.58, y = -0.02) => g.cyl(r, r, 0.05, c, 0, y, 0, 0, 0, 0, 16);
const horns = (g: Geo, c: number, s = 1) => { for (const x of [-1, 1]) g.cone(0.09 * s, 0.42 * s, c, x * 0.36, 0.2, 0, 0, 0, x * -0.7); };
// 갑옷 부품
const plate = (g: Geo, c: number, c2: number, l = 1) => { g.box(0.96, 0.16, l, c, 0, 0, 0, 0, 0, 0, 0.4); for (const x of [-1, 1]) g.box(0.09, 0.46, l * 0.8, c2, x * 0.5, -0.2, 0, 0, 0, x * 0.18); };
const shoulders = (g: Geo, c: number) => { for (const x of [-1, 1]) g.ball(0.24, 0.16, 0.26, c, x * 0.48, 0.03, 0.36); };

const h = (id: string, name: string, def: number, hp: number, desc: string, recipe: GearDef['recipe'], build: (g: Geo) => void, gold = false): GearDef => ({ id, slot: 'helmet', name, def, hp, desc, recipe, build, gold });
const a = (id: string, name: string, def: number, hp: number, desc: string, recipe: GearDef['recipe'], build: (g: Geo) => void, gold = false): GearDef => ({ id, slot: 'armor', name, def, hp, desc, recipe, build, gold });

export const GEAR: GearDef[] = [
  // ── 투구 20 + 황금 ──
  h('hBone', '뼈다귀 투구', 3, 12, '뿔 달린 튼튼한 뼈 투구', { bone: 4 }, g => { dome(g, BN); g.cyl(0.45, 0.45, 0.08, 0xd9452f, 0, 0.02, 0, 0, 0, 0, 14); horns(g, BN); }),
  h('hMeat', '고기 모자', 2, 16, '맛있는 냄새가 솔솔', { meat: 4 }, g => { dome(g, 0xb5462f, 0.44, 0.32); g.ball(0.3, 0.14, 0.3, 0xe07a5f, 0, 0.2, 0).cyl(0.05, 0.05, 0.55, BN, 0, 0.42, 0, 0, 0, 1.2).ball(0.09, 0.08, 0.08, BN, 0.27, 0.53, 0).ball(0.09, 0.08, 0.08, BN, -0.27, 0.3, 0); }),
  h('hPot', '냄비 투구', 4, 8, '부엌에서 빌려 온 냄비', { stone: 4 }, g => { g.cyl(0.44, 0.42, 0.34, 0xb8c0c8, 0, 0.13, 0, 0, 0, 0, 14).cyl(0.47, 0.47, 0.05, 0x8a939c, 0, 0.3, 0, 0, 0, 0, 14).ball(0.07, 0.06, 0.07, K, 0, 0.36, 0); for (const x of [-1, 1]) g.box(0.2, 0.06, 0.08, K, x * 0.54, 0.2, 0); }),
  h('hPumpkin', '호박 투구', 4, 14, '할로윈 느낌 호박 머리', { pumpkin: 4 }, g => { each(7, (i, s, c) => g.ball(0.2, 0.26, 0.2, i % 2 ? 0xff8a1f : 0xf07a12, s * 0.27, 0.12, c * 0.27)); g.cyl(0.05, 0.07, 0.2, 0x4f7f2f, 0, 0.42, 0, 0, 0, 0.3).ball(0.18, 0.03, 0.1, 0x57a33c, 0.16, 0.36, 0, 0, 0, 0.4); }),
  h('hFlower', '꽃 화관', 1, 22, '꽃향기가 체력을 지켜 줘요', { petal: 5 }, g => { g.cyl(0.44, 0.44, 0.06, 0x57a33c, 0, 0.03, 0, 0, 0, 0, 16); each(9, (i, s, c) => { g.ball(0.12, 0.08, 0.12, [0xff7fb5, 0xffd93a, W][i % 3], s * 0.44, 0.08, c * 0.44).ball(0.05, 0.05, 0.05, 0xffb03a, s * 0.44, 0.13, c * 0.44); }); }),
  h('hLeaf', '나뭇잎 모자', 2, 14, '숲속 친구들의 모자', { leaf: 5 }, g => { dome(g, 0x4fa03c, 0.36, 0.22); each(6, (i, s, c) => g.cone(0.14, 0.5, i % 2 ? 0x74c24f : 0x4fae3a, s * 0.22, 0.24, c * 0.22, c * 0.5, 0, -s * 0.5, 4)); }),
  h('hMushroom', '버섯 모자', 3, 16, '통통 튀는 버섯 갓', { mushroom: 4 }, g => { g.cyl(0.46, 0.4, 0.08, 0xffe0c9, 0, -0.02, 0, 0, 0, 0, 14); g.ball(0.52, 0.32, 0.52, 0xdf3b35, 0, 0.08, 0); each(6, (_, s, c) => g.ball(0.08, 0.05, 0.08, W, s * 0.34, 0.3, c * 0.34)); g.ball(0.1, 0.06, 0.1, W, 0, 0.4, 0); }),
  h('hShell', '소라 투구', 5, 10, '바닷가에서 주운 소라껍데기', { fish: 4, stone: 2 }, g => { g.cone(0.4, 0.75, 0xffb5c8, 0, 0.3, 0, 0, 0, 0, 10); for (let i = 0; i < 4; i++) g.cyl(0.36 - i * 0.08, 0.38 - i * 0.08, 0.05, 0xff8fae, 0, 0.05 + i * 0.16, 0, 0.15, 0, 0, 10); g.ball(0.05, 0.05, 0.05, W, 0, 0.7, 0); }),
  h('hViking', '바이킹 투구', 6, 12, '용감한 바다 전사의 투구', { stone: 4, bone: 3 }, g => { dome(g, 0x9aa7b5, 0.45, 0.32); g.cyl(0.46, 0.46, 0.08, 0x6b4a2a, 0, 0.02, 0, 0, 0, 0, 14).box(0.07, 0.3, 0.06, 0x6b4a2a, 0, 0.14, 0.43); for (const x of [-1, 1]) g.cone(0.1, 0.38, BN, x * 0.45, 0.22, 0, 0, 0, x * -1.1).cone(0.07, 0.3, BN, x * 0.66, 0.42, 0, 0, 0, x * -0.2); }),
  h('hKnight', '기사 투구', 7, 10, '반짝이는 철 투구와 빨간 깃털', { stone: 6, hide: 2 }, g => { g.cyl(0.42, 0.45, 0.46, 0xc9d2da, 0, 0.18, 0, 0, 0, 0, 14).box(0.5, 0.05, 0.06, K, 0, 0.22, 0.43).ball(0.43, 0.15, 0.43, 0xdfe6ec, 0, 0.41, 0); each(5, (i) => g.ball(0.1, 0.1, 0.1, 0xe0403a, 0, 0.55 + Math.sin(i * 0.5) * 0.12, 0.2 - i * 0.12)); }),
  h('hCowboy', '카우보이 모자', 3, 18, '들판의 멋쟁이', { hide: 3, wool: 2 }, g => { brim(g, 0x8a5a2b, 0.7); g.cyl(0.32, 0.38, 0.34, 0x9a6a3a, 0, 0.18, 0, 0, 0, 0, 12).cyl(0.39, 0.39, 0.07, K, 0, 0.06, 0, 0, 0, 0, 12).ball(0.3, 0.06, 0.3, 0x8a5a2b, 0, 0.35, 0); }),
  h('hPirate', '해적 모자', 4, 16, '해골 무늬 선장 모자', { hide: 3, fish: 2 }, g => { g.box(0.95, 0.12, 0.55, K, 0, 0.06, 0, 0, 0, 0, 0.5).cyl(0.36, 0.42, 0.34, 0x22202a, 0, 0.22, 0, 0, 0, 0, 12).ball(0.11, 0.1, 0.05, W, 0, 0.24, 0.39).ball(0.025, 0.03, 0.02, K, 0.04, 0.25, 0.43).ball(0.025, 0.03, 0.02, K, -0.04, 0.25, 0.43); }),
  h('hChef', '요리사 모자', 2, 20, '하얀 구름 같은 모자', { wool: 4 }, g => { g.cyl(0.36, 0.4, 0.28, W, 0, 0.12, 0, 0, 0, 0, 12); for (const [x, z] of [[0.15, 0.12], [-0.15, 0.12], [0.15, -0.12], [-0.15, -0.12]]) g.ball(0.24, 0.22, 0.24, W, x, 0.38, z); g.ball(0.26, 0.24, 0.26, W, 0, 0.48, 0); }),
  h('hHard', '공사장 안전모', 6, 10, '단단한 노란 헬멧과 불빛', { stone: 5, corn: 2 }, g => { dome(g, 0xffcf1f, 0.45, 0.32); brim(g, 0xf0b81a, 0.56); g.box(0.12, 0.1, 0.8, 0xf0b81a, 0, 0.3, 0, 0, 0, 0, 0.5).cyl(0.09, 0.09, 0.1, 0xfff8b0, 0, 0.18, 0.44, Math.PI / 2); }),
  h('hSamurai', '사무라이 투구', 8, 8, '금빛 초승달 장식', { hide: 3, stone: 4, scale: 2 }, g => { dome(g, 0x2b2b3a, 0.46, 0.3); for (const x of [-1, 1]) g.box(0.24, 0.2, 0.36, 0x3a3a4f, x * 0.45, -0.04, -0.02, 0, 0, x * 0.5); for (const x of [-1, 1]) g.cone(0.06, 0.5, GOLD, x * 0.18, 0.42, 0.34, 0.2, 0, x * -0.5, 5); }),
  h('hBucket', '양동이 투구', 4, 12, '거꾸로 쓴 파란 양동이', { stone: 3, fish: 2 }, g => { g.cyl(0.38, 0.46, 0.5, 0x3fa0e0, 0, 0.2, 0, 0, 0, 0, 14).cyl(0.47, 0.47, 0.05, 0x2a7ab5, 0, -0.04, 0, 0, 0, 0, 14); for (const x of [-1, 1]) g.box(0.05, 0.05, 0.05, 0x9aa7b5, x * 0.44, 0.1, 0); }),
  h('hMelon', '수박 투구', 4, 18, '시원한 수박 반쪽', { fruit: 4 }, g => { g.cyl(0.47, 0.47, 0.05, 0xff5a5a, 0, -0.01, 0, 0, 0, 0, 16); g.ball(0.47, 0.36, 0.47, 0x2f9f3a, 0, 0, 0); each(6, (_, s, c) => g.box(0.06, 0.34, 0.08, 0x1f6f2a, s * 0.4, 0.12, c * 0.4, c * 0.3, 0, -s * 0.3)); }),
  h('hCorn', '옥수수 모자', 3, 16, '노랑 알갱이 뾰족 모자', { corn: 4 }, g => { g.cone(0.38, 0.8, 0xffd633, 0, 0.35, 0, 0, 0, 0, 10); for (let k = 0; k < 3; k++) each(8, (i, s, c) => g.ball(0.05, 0.05, 0.04, i % 2 ? 0xffe366 : 0xffc91f, s * (0.3 - k * 0.08), 0.14 + k * 0.2, c * (0.3 - k * 0.08))); each(4, (i, s, c) => g.cone(0.14, 0.5, 0x57a33c, s * 0.36, 0.0, c * 0.36, -c * 1.9, 0, s * 1.9, 4)); }),
  h('hPropeller', '프로펠러 모자', 2, 18, '빙글빙글 날 것 같아요', { branch: 3, petal: 3 }, g => { each(4, (i, s, c) => g.ball(0.44, 0.3, 0.44, [0xff5a5a, 0xffd93a, 0x5fb2ff, 0x6cc04a][i], 0, 0, 0, 0, i * 1.57)); g.cyl(0.03, 0.03, 0.25, K, 0, 0.38, 0).box(0.9, 0.03, 0.1, 0xff5a5a, 0, 0.5, 0, 0, 0.6).box(0.9, 0.03, 0.1, 0x5fb2ff, 0, 0.5, 0, 0, -0.97); }),
  h('hParty', '파티 고깔', 2, 20, '오늘은 신나는 날!', { petal: 3, corn: 2 }, g => { for (let i = 0; i < 4; i++) g.cyl(0.32 - i * 0.08, 0.4 - i * 0.08, 0.2, [0x5fb2ff, 0xffd93a, 0xff6b9f, 0x6cc04a][i], 0, 0.1 + i * 0.2, 0, 0, 0, 0, 12); g.ball(0.12, 0.12, 0.12, W, 0, 0.88, 0); }),
  h('hGold', '황금 용왕 투구', 13, 55, '세상에서 가장 강한 황금 투구! 금화로만 만들 수 있어요', { gold: 25, scale: 15, bone: 6 }, g => {
    dome(g, GOLD, 0.47, 0.34); g.cyl(0.48, 0.48, 0.1, GOLD3, 0, 0.03, 0, 0, 0, 0, 16);
    each(7, (_, s, c) => g.cone(0.07, 0.3, GOLD2, s * 0.4, 0.22, c * 0.4, c * 0.2, 0, -s * 0.2, 5));
    for (const x of [-1, 1]) g.cone(0.11, 0.55, GOLD2, x * 0.42, 0.3, -0.05, 0, 0, x * -0.6).box(0.04, 0.32, 0.4, W, x * 0.5, 0.15, -0.15, 0.3, 0, x * 0.5).box(0.04, 0.24, 0.32, GOLD2, x * 0.55, 0.3, -0.25, 0.5, 0, x * 0.6);
    g.ball(0.09, 0.09, 0.06, 0xff2a4a, 0, 0.16, 0.44).ball(0.06, 0.06, 0.04, 0x4ad0ff, 0.2, 0.1, 0.4).ball(0.06, 0.06, 0.04, 0x4ad0ff, -0.2, 0.1, 0.4);
  }, true),

  // ── 갑옷 20 + 황금 ──
  a('aLeaf', '나뭇잎 조끼', 2, 20, '풀잎을 엮어 만든 가벼운 조끼', { leaf: 6 }, g => { plate(g, 0x4fa03c, 0x74c24f); for (let i = 0; i < 4; i++) for (const x of [-1, 1]) g.cone(0.14, 0.45, i % 2 ? 0x74c24f : 0x3f8f34, x * 0.25, 0.1, 0.35 - i * 0.24, -1.3, 0, x * -0.3, 4); }),
  a('aBark', '나무껍질 갑옷', 4, 18, '단단한 나무껍질', { branch: 6 }, g => { plate(g, 0x7d5230, 0x6b4526); for (let i = 0; i < 5; i++) g.box(0.9, 0.06, 0.08, 0x5a3a20, 0, 0.09, -0.4 + i * 0.2); }),
  a('aBone', '뼈 갑옷', 5, 14, '갈비뼈처럼 생긴 갑옷', { bone: 6 }, g => { g.cyl(0.08, 0.08, 1.05, BN, 0, 0.06, 0, Math.PI / 2); for (let i = 0; i < 5; i++) for (const x of [-1, 1]) g.box(0.52, 0.1, 0.1, BN, x * 0.27, -0.02, -0.4 + i * 0.2, 0, 0, x * -0.5); }),
  a('aHide', '가죽 조끼', 4, 22, '포근하고 질긴 가죽', { hide: 5 }, g => { plate(g, 0x9a6a3a, 0x7d5230); g.box(1.0, 0.1, 0.12, K, 0, -0.02, 0.3).box(0.14, 0.12, 0.14, GOLD, 0, -0.02, 0.32); }),
  a('aWool', '털 망토', 2, 30, '뭉게뭉게 따뜻한 털', { wool: 6 }, g => { for (let i = 0; i < 3; i++) for (let k = -1; k <= 1; k++) g.ball(0.26, 0.2, 0.26, i % 2 ? 0xf4efe6 : W, k * 0.3, 0.02, -0.34 + i * 0.34); for (const x of [-1, 1]) g.ball(0.16, 0.26, 0.36, W, x * 0.48, -0.18, 0); }),
  a('aTurtle', '거북 등딱지', 7, 16, '거북처럼 단단해요', { stone: 5, fish: 3 }, g => { g.ball(0.6, 0.3, 0.64, 0x4f8f3a, 0, -0.02, 0); for (const [x, z] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3], [0, 0.45], [0, -0.45]]) g.cyl(0.16, 0.16, 0.06, 0x7fbf5a, x, 0.2 - Math.hypot(x, z) * 0.15, z, 0, 0, 0, 6); g.cyl(0.62, 0.62, 0.06, 0xd9c58f, 0, -0.08, 0, 0, 0, 0, 18); }),
  a('aScale', '공룡 비늘 갑옷', 6, 20, '반짝이는 비늘을 이어 붙였어요', { scale: 6, hide: 2 }, g => { for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) g.ball(0.2, 0.08, 0.16, r % 2 ? 0x36b5a8 : 0x4fd0c0, c * 0.3 + (r % 2) * 0.15, 0.02, -0.36 + r * 0.24); for (const x of [-1, 1]) g.box(0.08, 0.36, 0.7, 0x2a8a80, x * 0.5, -0.18, 0, 0, 0, x * 0.18); }),
  a('aCactus', '선인장 갑옷', 6, 14, '닿으면 따끔해요', { cactus: 6 }, g => { plate(g, 0x3f9f4f, 0x57b565); each(10, (i) => g.cone(0.04, 0.22, 0xfffbe0, ((i % 3) - 1) * 0.3, 0.16, -0.4 + Math.floor(i / 3) * 0.28)); g.ball(0.1, 0.08, 0.1, 0xff6f9f, 0, 0.12, 0.4); }),
  a('aPumpkin', '호박 갑옷', 5, 20, '묵직한 호박 껍질', { pumpkin: 5 }, g => { for (let i = 0; i < 4; i++) g.ball(0.5, 0.18, 0.16, i % 2 ? 0xff8a1f : 0xf07a12, 0, 0, -0.36 + i * 0.24); for (const x of [-1, 1]) g.box(0.08, 0.36, 0.7, 0xe0700f, x * 0.5, -0.16, 0, 0, 0, x * 0.18); }),
  a('aCorn', '옥수수 갑옷', 4, 22, '알갱이가 톡톡', { corn: 5, leaf: 2 }, g => { plate(g, 0xffd633, 0x57a33c); for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) g.ball(0.07, 0.06, 0.07, (r + c) % 2 ? 0xffe366 : 0xffc91f, c * 0.18, 0.1, -0.33 + r * 0.22); }),
  a('aKnight', '기사 갑옷', 9, 14, '번쩍번쩍 철 갑옷', { stone: 8, hide: 2 }, g => { plate(g, 0xc9d2da, 0xaab4bf); shoulders(g, 0xdfe6ec); g.box(0.12, 0.04, 0.6, 0xe0403a, 0, 0.1, 0).box(0.5, 0.04, 0.12, 0xe0403a, 0, 0.1, 0.1); }),
  a('aSamurai', '사무라이 갑옷', 10, 12, '빨간 칠을 한 겹겹 갑옷', { hide: 4, stone: 5, scale: 3 }, g => { for (let i = 0; i < 4; i++) g.box(0.98 - i * 0.04, 0.1, 0.26, i % 2 ? 0xb52a2a : 0xd9452f, 0, 0.02 - i * 0.02, 0.34 - i * 0.24, 0, 0, 0, 0.3); shoulders(g, 0x2b2b3a); for (const x of [-1, 1]) g.box(0.06, 0.4, 0.6, GOLD, x * 0.5, -0.16, 0, 0, 0, x * 0.2); }),
  a('aCape', '영웅 망토', 3, 28, '바람에 펄럭이는 빨간 망토', { wool: 4, petal: 3 }, g => { g.cyl(0.42, 0.46, 0.1, 0xb52a2a, 0, 0.04, 0.42, 0, 0, 0, 14).box(0.92, 0.06, 1.05, 0xe0403a, 0, 0.02, -0.12, -0.12).box(0.15, 0.12, 0.08, GOLD, 0, 0.08, 0.5); for (const x of [-1, 1]) g.box(0.06, 0.5, 0.9, 0xc93030, x * 0.48, -0.22, -0.15, 0, 0, x * 0.15); }),
  a('aLife', '구명조끼', 3, 26, '물에 둥둥 떠요', { hide: 3, fish: 2 }, g => { for (const x of [-1, 1]) g.box(0.44, 0.24, 0.9, 0xff7a1f, x * 0.25, 0.02, 0, 0, 0, x * -0.1, 0.5); for (let i = 0; i < 2; i++) g.box(1.02, 0.06, 0.07, K, 0, 0.1, -0.2 + i * 0.4); }),
  a('aPillow', '베개 갑옷', 2, 34, '푹신푹신 아프지 않아요', { wool: 5 }, g => { for (const z of [-0.25, 0.25]) g.box(0.95, 0.2, 0.45, 0xfdf6ff, 0, 0.02, z, 0, 0, 0, 0.6); g.box(1.0, 0.04, 0.95, 0xffb5d8, 0, -0.08, 0, 0, 0, 0, 0.3); }),
  a('aCookie', '쿠키 갑옷', 4, 22, '초코칩이 콕콕 박힌 쿠키', { fruit: 3, corn: 3 }, g => { g.cyl(0.58, 0.6, 0.14, 0xd9a05a, 0, 0, 0, 0, 0, 0, 16); each(8, (i, s, c) => g.ball(0.07, 0.05, 0.07, 0x4a2a14, s * (0.2 + (i % 2) * 0.2), 0.08, c * (0.2 + (i % 2) * 0.2))); }),
  a('aIce', '얼음 갑옷', 8, 16, '차갑고 단단한 얼음', { stone: 5, fish: 4 }, g => { plate(g, 0xbfe8ff, 0x8fd0f5); each(6, (i, s, c) => g.cone(0.08, 0.36, i % 2 ? W : 0x9fdcff, s * 0.28, 0.2, c * 0.3, 0, 0, 0, 5)); }),
  a('aLava', '용암 갑옷', 9, 18, '뜨거운 화산 돌 갑옷', { stone: 6, scale: 3 }, g => { plate(g, 0x3d3432, 0x2a2220); for (let i = 0; i < 4; i++) g.box(0.06, 0.02, 0.7, 0xff6a1f, -0.3 + i * 0.2, 0.09, 0, 0, i * 0.4); each(3, (i) => g.cone(0.08, 0.28, 0xffb03a, (i - 1) * 0.3, 0.2, -0.3)); }),
  a('aRainbow', '무지개 갑옷', 6, 24, '알록달록 행운의 갑옷', { petal: 4, fruit: 2, corn: 2 }, g => { [0xff5a5a, 0xffa53a, 0xffe03a, 0x6cc04a, 0x5fb2ff, 0xa56bff].forEach((c, i) => g.box(0.96, 0.14, 0.17, c, 0, 0, -0.42 + i * 0.17, 0, 0, 0, 0.3)); }),
  a('aSaddle', '기사 안장', 5, 24, '누가 올라탈 것 같은 멋진 안장', { hide: 5, branch: 3 }, g => { g.box(1.0, 0.04, 0.95, 0xd9452f, 0, -0.04, 0, 0, 0, 0, 0.3).box(0.6, 0.16, 0.6, 0x8a5a2b, 0, 0.06, 0, 0, 0, 0, 0.5).cyl(0.06, 0.08, 0.22, 0x6b4526, 0, 0.2, 0.26); for (const x of [-1, 1]) g.box(0.04, 0.5, 0.06, K, x * 0.48, -0.25, 0).box(0.14, 0.05, 0.12, 0x9aa7b5, x * 0.48, -0.5, 0); }),
  a('aGold', '황금 용왕 갑옷', 18, 80, '세상에서 가장 강한 황금 갑옷! 금화로만 만들 수 있어요', { gold: 30, scale: 20, hide: 6 }, g => {
    plate(g, GOLD, GOLD3); shoulders(g, GOLD2);
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) g.box(0.04, 0.42 - i * 0.08, 0.5 - i * 0.08, i % 2 ? W : GOLD2, x * (0.32 + i * 0.12), 0.25 + i * 0.06, -0.15 - i * 0.05, 0.5, 0, x * (0.7 + i * 0.25));
    g.ball(0.12, 0.08, 0.12, 0xff2a4a, 0, 0.1, 0.2).ball(0.07, 0.05, 0.07, 0x4ad0ff, 0.25, 0.09, -0.2).ball(0.07, 0.05, 0.07, 0x4ad0ff, -0.25, 0.09, -0.2);
  }, true),
];
export const gearById = (id: string) => GEAR.find(x => x.id === id);
export const gearOf = (slot: Slot) => GEAR.filter(x => x.slot === slot);
export interface OwnedGear { grade: number; lv: number; dup: number }
/** 등급·강화 반영 방어력과 체력 */
export const gearStat = (d: GearDef, o: { grade: number; lv: number }) => { const k = GRADES[o.grade].mul * (1 + o.lv * 0.12); return { def: d.def * k, hp: d.hp * k }; };
