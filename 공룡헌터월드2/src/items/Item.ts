export type MatId = 'stone' | 'branch' | 'leaf' | 'petal' | 'pumpkin' | 'carrot' | 'mushroom' | 'wool' | 'hide' | 'meat' | 'bone' | 'fish' | 'cactus' | 'fruit' | 'corn' | 'scale' | 'metal' | 'gold' | 'sk1' | 'sk2' | 'sk3' | 'sk4' | 'evo';
export const MATS: Record<MatId, { name: string; icon: string }> = {
  stone: { name: '돌 조각', icon: '🧱' }, branch: { name: '나뭇가지', icon: '🎋' }, leaf: { name: '풀잎', icon: '🌿' }, petal: { name: '꽃잎', icon: '🌸' },
  pumpkin: { name: '호박', icon: '🎃' }, carrot: { name: '당근', icon: '🥕' }, mushroom: { name: '버섯', icon: '🍄' }, wool: { name: '털', icon: '🧶' },
  hide: { name: '가죽', icon: '🧤' }, meat: { name: '고기', icon: '🥩' }, bone: { name: '뼈', icon: '🦴' }, fish: { name: '생선', icon: '🐟' },
  cactus: { name: '선인장', icon: '🌵' }, fruit: { name: '바나나', icon: '🍌' }, corn: { name: '옥수수', icon: '🌽' }, scale: { name: '공룡 비늘', icon: '💠' },
  metal: { name: '고철', icon: '🔩' }, gold: { name: '금화', icon: '🏅' },
  // 스킬 성장 재료
  sk1: { name: '일반 스킬 강화석', icon: '🔹' }, sk2: { name: '고급 스킬 강화석', icon: '🔷' }, sk3: { name: '희귀 스킬 강화석', icon: '🔶' }, sk4: { name: '전설 스킬 강화석', icon: '🌟' }, evo: { name: '신화 진화석', icon: '🌈' },
};
export const MAT_IDS = Object.keys(MATS) as MatId[];
