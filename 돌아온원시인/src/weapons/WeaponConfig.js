import data from '../data/weapons.json';

/** 무기 설정: data/weapons.json 을 읽어 id 로 찾는다 */
export const WEAPONS = data;
export const RARITY = { common: { name: '흔함', color: '#cfd8dc' }, uncommon: { name: '고급', color: '#8bc34a' }, rare: { name: '희귀', color: '#42a5f5' }, epic: { name: '영웅', color: '#ab47bc' }, legendary: { name: '전설', color: '#ffb300' } };
const BY = new Map(WEAPONS.map((w) => [w.id, w]));
export const weaponById = (id) => BY.get(id) ?? BY.get('axe');
/** 근접 무기 목록 (돌멩이는 던지기 전용) */
export const MELEE = WEAPONS.filter((w) => w.id !== 'stone');
