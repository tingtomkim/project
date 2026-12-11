import data from '../data/dinosaurs.json';

/** 공룡 20종 설정 (data/dinosaurs.json). 새 공룡은 JSON 에 한 줄 추가하면 된다 */
export const DINOSAURS = data;
const BY = new Map(DINOSAURS.map((d) => [d.id, d]));
export const dinoById = (id) => BY.get(id) ?? BY.get('trike');
export const RARITY_NAME = { common: '흔함', uncommon: '고급', rare: '희귀', epic: '영웅', legendary: '전설' };
