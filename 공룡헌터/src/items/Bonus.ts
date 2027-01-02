import type { MatId } from './Item';

/** 별·세트가 주는 추가 능력치 (펫 버프와 같은 % 단위) */
export type BStat = 'hp' | 'atk' | 'def' | 'crit' | 'spd';
export const BSTAT_NAME: Record<BStat, string> = { hp: '체력', atk: '공격력', def: '방어력', crit: '크리티컬', spd: '속도' };
export const BSTATS: BStat[] = ['atk', 'hp', 'def', 'crit', 'spd'];
export type Bonus = [BStat, number];
export const bonusText = (b: Bonus) => `${BSTAT_NAME[b[0]]} +${b[1]}%`;

// ───────── 별 1~5 ─────────
export const STAR_MAX = 5;
/** 별 n번째(1~5)에 붙는 새 능력치의 크기 (%) */
export const STAR_VAL = [3, 4, 5, 6, 8];
/** 별 올리기: 새 능력치 하나를 무작위로 받는다 (이미 붙은 것과 겹치면 한 번 더 굴린다) */
export function rollStar(have: Bonus[], gold = false, rnd = Math.random): Bonus {
  let s = BSTATS[Math.floor(rnd() * BSTATS.length)];
  if (have.some(b => b[0] === s)) s = BSTATS[Math.floor(rnd() * BSTATS.length)];
  return [s, Math.round(STAR_VAL[Math.min(STAR_MAX - 1, have.length)] * (gold ? 1.5 : 1))];
}
/** 별 올리기 재료: 만들기 재료 × (0.8 + 0.4 × 지금 별) + 비늘, 별 3개째부터 금화 조금 (황금 장비는 금화 대신 비늘을 더) */
export function starMatCost(recipe: Partial<Record<MatId, number>>, stars: number, gold = false): Partial<Record<MatId, number>> {
  const r: Partial<Record<MatId, number>> = {};
  for (const [m, n] of Object.entries(recipe) as [MatId, number][]) if (m !== 'gold') r[m] = Math.ceil(n * (0.8 + 0.4 * stars) * (gold ? 0.15 : 1));
  r.scale = (r.scale ?? 0) + 6 * (stars + 1) * (gold ? 2 : 1);
  if (stars >= 2) r.gold = (r.gold ?? 0) + 5 * (stars - 1);
  return r;
}

// ───────── 세트 ─────────
export interface SetDef { id: string; name: string; weapon: string; helmet?: string; armor: string; two: Bonus[]; three: Bonus[] }
const S = (id: string, name: string, weapon: string, helmet: string | undefined, armor: string, two: Bonus[], three: Bonus[]): SetDef => ({ id, name, weapon, helmet, armor, two, three });
/** 무기 + 투구 + 갑옷. 2개면 2세트 효과, 3개 모두면 3세트 효과까지 */
export const SETS: SetDef[] = [
  S('bone', '원시 뼈 세트', 'bone', 'hBone', 'aBone', [['atk', 8]], [['atk', 8], ['crit', 8]]),
  S('hunter', '사냥꾼 세트', 'meat', 'hMeat', 'aHide', [['hp', 8]], [['hp', 8], ['atk', 8]]),
  S('pumpkin', '호박 축제 세트', 'pumpkin', 'hPumpkin', 'aPumpkin', [['hp', 8]], [['hp', 8], ['def', 10]]),
  S('leaf', '풀잎 숲 세트', 'grass', 'hLeaf', 'aLeaf', [['spd', 8]], [['spd', 8], ['hp', 8]]),
  S('wood', '나무 거인 세트', 'root', 'hMushroom', 'aBark', [['def', 10]], [['def', 10], ['hp', 8]]),
  S('sea', '바다 세트', 'shark', 'hShell', 'aTurtle', [['def', 10]], [['def', 10], ['crit', 8]]),
  S('pirate', '해적 세트', 'fish', 'hPirate', 'aScale', [['crit', 8]], [['crit', 8], ['spd', 8]]),
  S('desert', '사막 세트', 'cactus', 'hCowboy', 'aCactus', [['crit', 8]], [['crit', 8], ['atk', 8]]),
  S('farm', '농장 세트', 'corn', 'hFlower', 'aCorn', [['hp', 10]], [['hp', 10], ['spd', 8]]),
  S('knight', '기사 세트', 'spear', 'hKnight', 'aKnight', [['atk', 8]], [['atk', 8], ['def', 10]]),
  S('viking', '바이킹 세트', 'axe', 'hViking', 'aSamurai', [['atk', 10]], [['atk', 10], ['crit', 8]]),
  S('gold', '황금 용왕 세트', 'gold', 'hGold', 'aGold', [['atk', 15], ['hp', 15], ['def', 15]], [['crit', 10], ['spd', 10]]),
];
export const setOf = (id: string) => SETS.find(s => s.weapon === id || s.helmet === id || s.armor === id);
/** 지금 낀 무기·투구·갑옷으로 맞춘 세트 효과 */
export function setBonus(weapon: string, helmet: string, armor: string) {
  const out: { set: SetDef; n: number; bonus: Bonus[] }[] = [];
  for (const s of SETS) {
    const n = +(s.weapon === weapon) + +(!!s.helmet && s.helmet === helmet) + +(s.armor === armor);
    if (n >= 2) out.push({ set: s, n, bonus: [...s.two, ...(n >= 3 ? s.three : [])] });
  }
  return out;
}
export const setPieces = (s: SetDef) => [s.weapon, s.helmet, s.armor].filter(Boolean) as string[];
