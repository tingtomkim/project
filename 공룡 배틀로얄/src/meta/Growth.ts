/** 골드로 하는 성장: 능력치 찍기, 스킬 바꾸기 */
import { REGIONS, upSum, type UpKey } from '../game/Regions';
import { SKILLS } from '../skills/SkillData';
import { META } from './MetaConfig';
import { topRegion } from './MapProgress';
import type { Profile } from './Profile';

const top = (p: Profile) => topRegion(p.maps.main);
export const upCap = (p: Profile) => REGIONS[top(p)].cap;
/** 이미 n 개를 찍었을 때 다음 1개의 값: 100개마다 비싸진다 */
export const upCost = (n: number) => META.up[Math.min(META.up.length - 1, Math.floor(n / 100))];
/** 다음 k 개의 값. 한도를 넘으면 null */
export function upPrice(p: Profile, k = 1) { const n = upSum(p.up); if (n + k > upCap(p)) return null; let g = 0; for (let i = 0; i < k; i++) g += upCost(n + i); return g; }
export function buyUp(p: Profile, key: UpKey, k = 1) { const g = upPrice(p, k); if (g === null || p.gold < g) return false; p.gold -= g; p.up[key] += k; return true; }

export const SKILL_REGION = 2;
export const canReroll = (p: Profile) => top(p) >= SKILL_REGION;
export const skillOf = (p: Profile, id: string) => { const k = p.owned[id]?.skill; return k && SKILLS[k] ? k : id; };
/** 지금과 다른 스킬 하나로 무작위로 바꾼다 */
export function reroll(p: Profile, id: string, rnd = Math.random): string | null {
  const o = p.owned[id]; if (!o || !canReroll(p) || p.gold < META.reroll) return null; const now = skillOf(p, id), l = Object.keys(SKILLS).filter(k => k !== now), k = l[Math.floor(rnd() * l.length)];
  p.gold -= META.reroll; o.skill = k === id ? undefined : k; return k;
}
