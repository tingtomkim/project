import { RARITY, SPECIES, speciesById } from '../characters/DinosaurData';
import { STAR } from '../game/Balance';
import { META } from './MetaConfig';
import { newOwned, type Profile } from './Profile';

type Rnd = () => number;
export const NEED = 2 ** META.merges; // 32
export const cardsOf = (p: Profile, id: string) => p.cards[id] ??= [0, 0, 0, 0, 0, 0];
/** 기본 카드로 환산한 보유량 */
export const valueOf = (p: Profile, id: string) => (p.cards[id] ?? []).reduce((s, n, i) => s + n * 2 ** i, 0);
export const starStage = (star: number) => star + 1; // 별 n → n+1 에 필요한 카드 단계
/** 앞으로 더 모아야 할 기본 카드 수 (해금 전: 해금까지, 해금 후: 별 5개까지) */
export function needOf(p: Profile, id: string) {
  const o = p.owned[id]; let n = NEED; if (o) { n = 0; for (let s = o.star; s < STAR.max; s++) n += 2 ** starStage(s); }
  return Math.max(0, n - valueOf(p, id));
}
export const lockedIds = (p: Profile) => p.order.filter(i => !p.owned[i]);
/** 지금 집중해서 찾는 공룡들 */
export const exploring = (p: Profile) => lockedIds(p).filter(i => needOf(p, i) > 0).slice(0, META.explore);
export const addCard = (p: Profile, id: string, n = 1, stage = 0) => { cardsOf(p, id)[stage] += n; };

/** 카드 한 장 뽑기. 꼭 필요한 공룡의 카드만 나오므로 한 종이 끝없이 쌓이거나 영영 안 나오는 일이 없다. 모두 모았으면 null(만능 카드) */
export function draw(p: Profile, rnd: Rnd = Math.random): string | null {
  const ex = exploring(p), locked = lockedIds(p).filter(i => needOf(p, i) > 0 && !ex.includes(i)), own = Object.keys(p.owned).filter(i => needOf(p, i) > 0), q = rnd();
  const pool = [q < META.draw.explore ? ex : q < META.draw.explore + META.draw.locked ? locked : own, ex, locked, own].find(x => x.length); if (!pool) return null;
  const w = pool.map(i => RARITY[speciesById(i).rarity].weight); let k = rnd() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < pool.length; i++) if ((k -= w[i]) <= 0) return pool[i];
  return pool[pool.length - 1];
}
/** 이 공룡의 카드를 어디까지 합칠 수 있는가 (해금 뒤에는 다음 별에 쓰는 단계까지만) */
export const maxStage = (p: Profile, id: string) => { const o = p.owned[id]; return !o ? META.merges : o.star >= STAR.max ? 0 : starStage(o.star); };
export const canMerge = (p: Profile, id: string, stage: number) => stage >= 0 && stage < maxStage(p, id) && (p.cards[id]?.[stage] ?? 0) >= 2;
/** 같은 공룡, 같은 단계 카드 2장 → 다음 단계 1장. 다섯 번째 머지에 성공하면 해금된다 */
export function merge(p: Profile, id: string, stage: number): { ok: boolean; stage: number; unlocked: boolean } {
  if (!canMerge(p, id, stage)) return { ok: false, stage, unlocked: false };
  const c = cardsOf(p, id); c[stage] -= 2; const to = stage + 1;
  if (to === META.merges && !p.owned[id]) { p.owned[id] = newOwned(); return { ok: true, stage: to, unlocked: true }; }
  c[to]++; return { ok: true, stage: to, unlocked: false };
}
export const mergeables = (p: Profile) => SPECIES.filter(s => [0, 1, 2, 3, 4].some(k => canMerge(p, s.id, k))).map(s => s.id);
/** 할 수 있는 머지를 낮은 단계부터 모두 한다 */
export function mergeAll(p: Profile, id: string) { let n = 0, unlocked = false; for (let k = 0; k < META.merges; k++) while (canMerge(p, id, k)) { n++; if (merge(p, id, k).unlocked) { unlocked = true; break; } } return { n, unlocked }; }

/** 별 올리기: 해금과 별개. 별+1 단계로 합친 카드 1장과 골드가 든다 */
export function starCost(p: Profile, id: string) { const o = p.owned[id]; return !o || o.star >= STAR.max ? null : { stage: starStage(o.star), gold: META.star[o.star + 1] }; }
export const canStar = (p: Profile, id: string) => { const c = starCost(p, id); return !!c && (p.cards[id]?.[c.stage] ?? 0) >= 1 && p.gold >= c.gold; };
export function starUp(p: Profile, id: string) { if (!canStar(p, id)) return false; const c = starCost(p, id)!; cardsOf(p, id)[c.stage]--; p.gold -= c.gold; p.owned[id].star++; return true; }

/** 만능 카드를 원하는 공룡의 기본 카드로 바꾼다. 필요한 만큼만 쓴다 */
export function useWild(p: Profile, id: string, n: number) { const k = Math.min(n, p.wild, needOf(p, id)); if (k > 0) { p.wild -= k; addCard(p, id, k); } return Math.max(0, k); }
/** 별 5개 공룡에게 남은 카드는 만능 카드로 */
export const surplus = (p: Profile, id: string) => p.owned[id]?.star === STAR.max ? Math.floor(valueOf(p, id) / META.recycle) : 0;
export function recycle(p: Profile, id: string) { const n = surplus(p, id); if (n) { p.wild += n; const left = valueOf(p, id) % META.recycle; p.cards[id] = [left, 0, 0, 0, 0, 0]; } return n; }
/** 원하는 공룡을 탐사 목록 맨 앞으로 */
export function wish(p: Profile, id: string) { if (p.owned[id] || !p.order.includes(id)) return; p.order = [id, ...p.order.filter(i => i !== id)]; }
