import { CFG } from '../config/gameConfig';
import { persist, save } from '../save/SaveManager';
import { weaponById, weaponPower, type WeaponDef } from '../weapons/WeaponData';
import { speciesById } from '../characters/DinosaurData';
import { activePets, dinoStats, heroLv, starMul } from '../meta/Meta';
import { cpOf, heroStats } from '../meta/Power';
import { PET_HIT, petBuff, petById, type PetDef, type PetStat } from '../pets/PetData';
import { MATS, type MatId } from './Item';
import { rollAffix, upAffix, type Affix } from './Affix';
import { STAR_MAX, rollStar, setBonus, starMatCost, type BStat, type Bonus } from './Bonus';
import { gearById, gearStat, type GearDef, type Slot } from '../gear/GearData';

type Cost = Partial<Record<MatId, number>>;
const entries = (c: Cost) => Object.entries(c) as [MatId, number][];
export const matCount = (m: MatId) => save.mats[m] ?? 0;
export function addMat(m: MatId, n = 1) { save.mats[m] = matCount(m) + n; persist(); }

/** 무기 획득. 중복이면 등급 상승 또는 강화 재료(dup)가 된다 */
export function addWeapon(id: string, grade: number): 'new' | 'grade' | 'dup' {
  const o = save.weapons[id]; let r: 'new' | 'grade' | 'dup';
  if (!o) { save.weapons[id] = { grade, lv: 0, dup: 0, fx: rollAffix(grade) }; r = 'new'; }
  else if (grade > o.grade) { o.grade = grade; o.dup++; o.fx = upAffix(o.fx, grade); r = 'grade'; }
  else { o.dup += 1 + grade; r = 'dup'; }
  persist(); return r;
}
export function equip(id: string) { if (!save.weapons[id]) return false; save.weapon = id; persist(); return true; }
/** 무기는 어느 공룡이나 쓸 수 있다 (인자는 예전 코드와의 호환용) */
export const equipped = (_diet?: unknown) => { const id = save.weapon; return { def: weaponById(id), own: save.weapons[id] }; };
export const ownPower = (d: WeaponDef) => Math.round(weaponPower(d, save.weapons[d.id] ?? { grade: 0, lv: 0 }));

const afford = (c: Cost) => entries(c).every(([m, n]) => matCount(m) >= n);
function pay(c: Cost) { for (const [m, n] of entries(c)) save.mats[m] = matCount(m) - n; }
export const canCraft = (d: WeaponDef) => afford(d.recipe);
export function craft(id: string, grade: number) { const d = weaponById(id); if (!canCraft(d)) return null; pay(d.recipe); return addWeapon(id, grade); }

// 강화: 중복 무기 또는 (제작 재료 + 비늘)로 가능
export const dupCost = (lv: number) => 1 + Math.floor(lv / 2);
export function matCost(d: WeaponDef, lv: number): Cost {
  const r: Cost = {};
  for (const [m, n] of entries(d.recipe)) r[m] = Math.ceil(n * (0.6 + lv * 0.3));
  r.scale = (r.scale ?? 0) + 1 + lv; return r;
}
export const canUpDup = (id: string) => { const o = save.weapons[id]; return !!o && o.lv < CFG.maxWeaponLv && o.dup >= dupCost(o.lv); };
export const canUpMat = (id: string) => { const o = save.weapons[id]; return !!o && o.lv < CFG.maxWeaponLv && afford(matCost(weaponById(id), o.lv)); };
export function upgrade(id: string, how: 'dup' | 'mat') {
  if (how === 'dup' ? !canUpDup(id) : !canUpMat(id)) return false;
  const o = save.weapons[id];
  if (how === 'dup') o.dup -= dupCost(o.lv); else pay(matCost(weaponById(id), o.lv));
  o.lv++; persist(); return true;
}
export const costHtml = (c: Cost) => entries(c).map(([m, n]) => `<span class="cost${matCount(m) >= n ? '' : ' lack'}" title="${MATS[m].name}">${MATS[m].icon}${matCount(m)}/${n}</span>`).join('');

// ── 투구·갑옷 ──
/** 장비 획득. 중복이면 등급 상승 또는 강화 재료(dup) */
export function addGear(id: string, grade: number): 'new' | 'grade' | 'dup' {
  const o = save.gear[id]; let r: 'new' | 'grade' | 'dup';
  if (!o) { save.gear[id] = { grade, lv: 0, dup: 0, fx: rollAffix(grade) }; r = 'new'; }
  else if (grade > o.grade) { o.grade = grade; o.dup++; o.fx = upAffix(o.fx, grade); r = 'grade'; }
  else { o.dup += 1 + grade; r = 'dup'; }
  persist(); return r;
}
export function wear(slot: Slot, id: string) { if (id && !save.gear[id]) return false; save.wear[slot] = id; persist(); return true; }
export const worn = (slot: Slot) => { const id = save.wear[slot], d = id ? gearById(id) : undefined; return d && save.gear[id] ? { def: d, own: save.gear[id] } : null; };
/** 비교용 점수: 방어력 + 체력/4 */
export const gearScore = (d: GearDef, o = save.gear[d.id] ?? { grade: 0, lv: 0 }) => { const s = gearStat(d, o); return s.def + s.hp / 4; };
export const canCraftGear = (d: GearDef) => afford(d.recipe);
export function craftGear(id: string, grade: number) { const d = gearById(id); if (!d || !canCraftGear(d)) return null; pay(d.recipe); return addGear(id, grade); }
export function gearMatCost(d: GearDef, lv: number): Cost { const r: Cost = {}; for (const [m, n] of entries(d.recipe)) r[m] = Math.ceil(n * (0.6 + lv * 0.3)); r.scale = (r.scale ?? 0) + 1 + lv; return r; }
export const canUpGearDup = (id: string) => { const o = save.gear[id]; return !!o && o.lv < CFG.maxWeaponLv && o.dup >= dupCost(o.lv); };
export const canUpGearMat = (id: string) => { const o = save.gear[id], d = gearById(id); return !!o && !!d && o.lv < CFG.maxWeaponLv && afford(gearMatCost(d, o.lv)); };
export function upgradeGear(id: string, how: 'dup' | 'mat') {
  if (how === 'dup' ? !canUpGearDup(id) : !canUpGearMat(id)) return false;
  const o = save.gear[id]; if (how === 'dup') o.dup -= dupCost(o.lv); else pay(gearMatCost(gearById(id)!, o.lv));
  o.lv++; persist(); return true;
}
/** 입은 장비의 방어력·체력 합 */
export function gearBonus() { let def = 0, hp = 0; for (const s of ['helmet', 'armor'] as const) { const w = worn(s); if (w) { const v = gearStat(w.def, w.own); def += v.def; hp += v.hp; } } return { def, hp }; }

// ── 펫 ──
export function addPet(id: string, grade: number): 'new' | 'grade' | 'dup' {
  const o = save.pets[id]; let r: 'new' | 'grade' | 'dup';
  if (!o) { save.pets[id] = { grade, lv: 0, dup: 0 }; r = 'new'; }
  else if (grade > o.grade) { o.grade = grade; o.dup++; r = 'grade'; }
  else { o.dup += 1 + grade; r = 'dup'; }
  persist(); return r;
}
export const canCraftPet = (d: PetDef) => afford(d.recipe);
export function craftPet(id: string, grade: number) { const d = petById(id); if (!d || !canCraftPet(d)) return null; pay(d.recipe); return addPet(id, grade); }
export const petMatCost = (d: PetDef, lv: number): Cost => { const r: Cost = {}; for (const [m, n] of entries(d.recipe)) r[m] = Math.ceil(n * (0.5 + lv * 0.3)); r.scale = (r.scale ?? 0) + 2 + lv; return r; };
export const canUpPetDup = (id: string) => { const o = save.pets[id]; return !!o && o.lv < CFG.maxWeaponLv && o.dup >= dupCost(o.lv); };
export const canUpPetMat = (id: string) => { const o = save.pets[id], d = petById(id); return !!o && !!d && o.lv < CFG.maxWeaponLv && afford(petMatCost(d, o.lv)); };
export function upgradePet(id: string, how: 'dup' | 'mat') {
  if (how === 'dup' ? !canUpPetDup(id) : !canUpPetMat(id)) return false;
  const o = save.pets[id]; if (how === 'dup') o.dup -= dupCost(o.lv); else pay(petMatCost(petById(id)!, o.lv));
  o.lv++; persist(); return true;
}
/** 데리고 간 버프형 펫들의 보너스 합 (%) */
export function petBonus() {
  const r: Record<PetStat, number> = { hp: 0, atk: 0, def: 0, crit: 0, spd: 0 };
  for (const id of activePets(save)) { const d = petById(id); if (d) for (const [k, v] of Object.entries(petBuff(d, save.pets[id]))) r[k as PetStat] += v as number; }
  return r;
}
/** 공격형 펫들의 공격 기여 (전투력 계산용, 1.2초에 한 번 무는 것을 주인 공격의 절반 정도로 본다) */
export const petAtkShare = () => activePets(save).reduce((t, id) => { const d = petById(id), o = save.pets[id]; return t + (d?.kind === 'atk' ? PET_HIT[o.grade] * (1 + o.lv * 0.1) * 0.5 : 0); }, 0);

/** 저장된 성장치를 반영한 플레이어 능력치 */
// ── 무기·장비 별 1~5 (별마다 새 능력치) · 세트 ──
type Kind = 'weapon' | 'gear';
const ownOf = (k: Kind, id: string) => k === 'weapon' ? save.weapons[id] : save.gear[id];
const defOf = (k: Kind, id: string) => k === 'weapon' ? weaponById(id) : gearById(id)!;
export const starsOf = (k: Kind, id: string) => ownOf(k, id)?.sb?.length ?? 0;
export const itemStarCost = (k: Kind, id: string) => { const d = defOf(k, id); return starMatCost(d.recipe, starsOf(k, id), !!d.gold); };
export const canItemStar = (k: Kind, id: string) => !!ownOf(k, id) && starsOf(k, id) < STAR_MAX && afford(itemStarCost(k, id));
export function itemStar(k: Kind, id: string): Bonus | null {
  if (!canItemStar(k, id)) return null; const o = ownOf(k, id)!; pay(itemStarCost(k, id));
  const b = rollStar(o.sb ?? [], !!defOf(k, id).gold); (o.sb ??= []).push(b); persist(); return b;
}
/** 낀 무기·장비의 별 능력치 + 세트 효과 (%) */
export function equipBonus() {
  const r: Record<BStat, number> = { hp: 0, atk: 0, def: 0, crit: 0, spd: 0 }, add = (l?: Bonus[]) => { for (const [s, v] of l ?? []) r[s] += v; };
  add(save.weapons[save.weapon]?.sb); for (const s of ['helmet', 'armor'] as const) { const w = worn(s); if (w) add(w.own.sb); }
  for (const x of activeSets()) add(x.bonus);
  return r;
}
/** 지금 낀 무기·투구·갑옷의 속성 옵션들 */
export const activeAffixes = (): Affix[] => [save.weapons[save.weapon]?.fx, worn('helmet')?.own.fx, worn('armor')?.own.fx].filter((a): a is Affix => !!a);
export const activeSets = () => setBonus(save.weapon, worn('helmet')?.def.id ?? '', worn('armor')?.def.id ?? '');
export function playerStats(dinoId: string) {
  const a = petBonus(), b = equipBonus();
  return heroStats(speciesById(dinoId), heroLv(save), dinoStats(save, dinoId), gearBonus(), starMul(save, dinoId), { hp: a.hp + b.hp, atk: a.atk + b.atk, def: a.def + b.def, crit: a.crit + b.crit, spd: a.spd + b.spd });
}
/** 지금 공룡·무기·장비·펫으로 계산한 전투력 */
export function combatPower(dinoId = save.dino) { const e = equipped(); return cpOf(playerStats(dinoId), weaponPower(e.def, e.own ?? { grade: 0, lv: 0 }), petAtkShare()); }
