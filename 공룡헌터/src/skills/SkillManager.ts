import type { SaveData } from '../save/SaveManager';
import { WORLD1 } from '../config/edition';
import { EVO, MAX_SKILL_LV, SKILLS, UNLOCK, evolveCost, skillById, skillsOf, upgradeCost, type Cost, type SkillDef } from './SkillData';

// ───────── 공룡 레벨 (스킬 해금) ─────────
export const DINO_MAX = 30;
/** 다음 레벨까지 경험치. Lv.5 ≈ 4판, Lv.10 ≈ 15판, Lv.20 ≈ 55판 (그 공룡으로 사냥) */
export const dinoNeed = (lv: number) => 30 + 20 * lv;
export const dinoLv = (p: SaveData, id: string) => WORLD1 ? DINO_MAX : p.owned[id]?.lv ?? 1;
/** 사냥을 마치면 그 공룡이 경험치를 받는다. 새로 열린 슬롯 번호들을 돌려준다 */
export function addDinoXp(p: SaveData, id: string, n: number): number[] {
  const o = p.owned[id]; if (!o) return [];
  o.lv ??= 1; o.xp ??= 0; const lv0 = o.lv; o.xp += n;
  while (o.lv < DINO_MAX && o.xp >= dinoNeed(o.lv)) { o.xp -= dinoNeed(o.lv); o.lv++; }
  if (o.lv >= DINO_MAX) o.xp = 0;
  return [2, 3].filter(s => UNLOCK[s - 1] > lv0 && UNLOCK[s - 1] <= o.lv!);
}
/** 사냥 한 판의 공룡 경험치: 잡은 수 + 보스 보너스 */
export const huntDinoXp = (kills: number, boss: boolean) => Math.round(kills * 0.8) + (boss ? 25 : 0);

// ───────── 해금 · 장착 ─────────
export const slotOpen = (p: SaveData, dino: string, slot: number) => WORLD1 || dinoLv(p, dino) >= UNLOCK[slot - 1];
export const ownSkill = (p: SaveData, id: string) => p.skills[id] ?? { lv: 1 };
export const skillLv = (p: SaveData, id: string) => Math.max(1, Math.min(MAX_SKILL_LV, p.skills[id]?.lv ?? 1));
export const skillEvo = (p: SaveData, id: string) => !!p.skills[id]?.evo;
/** 이 공룡이 전투에 들고 가는 스킬 3개 (슬롯 1은 고정, 2·3은 바꿀 수 있다) */
export function equippedSkills(p: SaveData, dino: string): [SkillDef, SkillDef, SkillDef] {
  const base = skillsOf(dino), o = p.owned[dino];
  const pick = (slot: 2 | 3, id?: string) => { const d = id ? skillById(id) : undefined; return d && d.slot === slot && canUseSkill(p, d) ? d : base[slot - 1]; };
  return [base[0], pick(2, o?.sk2), pick(3, o?.sk3)];
}
/** 다른 공룡의 스킬은 그 공룡을 가졌고, 그 공룡에게서 그 슬롯이 열려 있어야 쓸 수 있다 */
export const canUseSkill = (p: SaveData, d: SkillDef) => WORLD1 || (!!p.owned[d.dinosaurId] && slotOpen(p, d.dinosaurId, d.slot));
/** 슬롯에 낄 수 있는 스킬 목록 (같은 슬롯 종류만) */
export const candidates = (p: SaveData, slot: 2 | 3) => SKILLS.filter(s => s.slot === slot && canUseSkill(p, s));
export function equipSkill(p: SaveData, dino: string, slot: 2 | 3, id: string) {
  const o = p.owned[dino], d = skillById(id); if (!o || !d || d.slot !== slot || !canUseSkill(p, d)) return false;
  const own = d.dinosaurId === dino; if (slot === 2) o.sk2 = own ? undefined : id; else o.sk3 = own ? undefined : id; return true;
}

// ───────── 강화 (확정) ─────────
const hasCost = (p: SaveData, c: Cost) => p.coins >= c.coins && (['sk1', 'sk2', 'sk3', 'sk4', 'evo'] as const).every(k => (p.mats[k] ?? 0) >= (c[k] ?? 0));
const payCost = (p: SaveData, c: Cost) => { p.coins -= c.coins; for (const k of ['sk1', 'sk2', 'sk3', 'sk4', 'evo'] as const) if (c[k]) p.mats[k] = (p.mats[k] ?? 0) - c[k]!; };
export const costOk = hasCost;
export const canUpgradeSkill = (p: SaveData, id: string) => skillLv(p, id) < MAX_SKILL_LV && hasCost(p, upgradeCost(skillLv(p, id)));
export function upgradeSkill(p: SaveData, id: string) {
  if (!canUpgradeSkill(p, id)) return false; const lv = skillLv(p, id); payCost(p, upgradeCost(lv));
  p.skills[id] = { ...ownSkill(p, id), lv: lv + 1 }; return true;
}
// ───────── 진화: Lv.10 + 공룡 Lv.20 + 진화석 + 골드 ─────────
export const evolveReady = (p: SaveData, id: string) => { const d = skillById(id); return !!d && !skillEvo(p, id) && skillLv(p, id) >= MAX_SKILL_LV && dinoLv(p, d.dinosaurId) >= EVO.dinoLv; };
export const canEvolve = (p: SaveData, id: string) => evolveReady(p, id) && hasCost(p, evolveCost());
export function evolveSkill(p: SaveData, id: string) { if (!canEvolve(p, id)) return false; payCost(p, evolveCost()); p.skills[id] = { ...ownSkill(p, id), evo: true }; return true; }
