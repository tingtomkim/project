import type { Diet } from '../characters/DinosaurData';
export type FoodDiet = Diet | 'gold';
export interface FoodKind { id: string; name: string; diet: FoodDiet; size: number; color: string }
const f = (id: string, name: string, diet: FoodDiet, size: number, color: string): FoodKind => ({ id, name, diet, size, color });
export const FOODS: FoodKind[] = [
  f('grass', '풀', 'herb', 1.0, '#6fcf4a'), f('apple', '사과', 'herb', 0.95, '#f03a2f'), f('mushroom', '버섯', 'herb', 1.0, '#e8574a'), f('carrot', '당근', 'herb', 1.05, '#ff8427'), f('banana', '바나나', 'herb', 1.05, '#ffdf33'),
  f('watermelon', '수박', 'herb', 1.2, '#2f9a45'), f('pumpkin', '호박', 'herb', 1.2, '#ff8a1f'), f('grape', '포도', 'herb', 0.95, '#8a4fc9'), f('flower', '꽃', 'herb', 1.0, '#ff7fb5'), f('cabbage', '양배추', 'herb', 1.1, '#a4dc72'),
  f('raw', '생고기', 'carn', 1.05, '#e2342f'), f('bone', '뼈다귀', 'carn', 1.0, '#fff6e0'), f('drum', '닭다리', 'carn', 1.05, '#c9822f'), f('beef', '소고기', 'carn', 1.15, '#a82c2c'), f('pork', '돼지고기', 'carn', 1.05, '#ff9db0'),
  f('fish', '생선', 'carn', 1.1, '#4a9be0'), f('rib', '갈비', 'carn', 1.1, '#8f4526'), f('sausage', '소시지', 'carn', 1.0, '#c9543a'), f('ham', '햄', 'carn', 1.1, '#f0868a'), f('chunk', '고기 덩어리', 'carn', 1.25, '#9c5a2c'),
  f('gold', '황금 먹이', 'gold', 1.25, '#ffd23a'),
];
export const HERB = FOODS.filter(x => x.diet === 'herb'), CARN = FOODS.filter(x => x.diet === 'carn'), GOLD = FOODS[FOODS.length - 1];
export const foodsOf = (d: Diet) => d === 'herb' ? HERB : CARN;
