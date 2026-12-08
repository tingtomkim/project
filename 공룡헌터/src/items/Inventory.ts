import { CFG } from '../config/gameConfig';
import { persist, save } from '../save/SaveManager';
import { weaponById, weaponPower, type WeaponDef } from '../weapons/WeaponData';
import { speciesById, type Diet } from '../characters/DinosaurData';
import { MATS, type MatId } from './Item';

type Cost = Partial<Record<MatId, number>>;
const entries = (c: Cost) => Object.entries(c) as [MatId, number][];
export const matCount = (m: MatId) => save.mats[m] ?? 0;
export function addMat(m: MatId, n = 1) { save.mats[m] = matCount(m) + n; persist(); }

/** 무기 획득. 중복이면 등급 상승 또는 강화 재료(dup)가 된다 */
export function addWeapon(id: string, grade: number): 'new' | 'grade' | 'dup' {
  const o = save.weapons[id]; let r: 'new' | 'grade' | 'dup';
  if (!o) { save.weapons[id] = { grade, lv: 0, dup: 0 }; r = 'new'; }
  else if (grade > o.grade) { o.grade = grade; o.dup++; r = 'grade'; }
  else { o.dup += 1 + grade; r = 'dup'; }
  persist(); return r;
}
export function equip(id: string) { if (!save.weapons[id]) return false; save.equip[weaponById(id).diet] = id; persist(); return true; }
export const equipped = (diet: Diet) => { const id = save.equip[diet]; return { def: weaponById(id), own: save.weapons[id] }; };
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

/** 저장된 성장치를 반영한 플레이어 능력치 */
export function playerStats(dinoId: string) {
  const s = speciesById(dinoId), L = save.level - 1, st = save.stats;
  return { hp: Math.round(s.hp + L * 8 + st.hp * 22), atk: s.atk * (1 + L * 0.04 + st.atk * 0.07), def: s.def + L * 0.4 + st.def * 2, spd: s.spd * (1 + Math.min(st.spd, 12) * 0.03), crit: Math.min(0.6, s.crit + st.crit * 0.025) };
}
