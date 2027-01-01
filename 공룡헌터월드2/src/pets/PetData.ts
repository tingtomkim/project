import type { MatId } from '../items/Item';
import { GRADES } from '../weapons/WeaponData';

/** 펫이 올려 주는 능력치 */
export type PetStat = 'hp' | 'atk' | 'def' | 'crit' | 'spd';
export const PET_STAT_NAME: Record<PetStat, string> = { hp: '체력', atk: '공격력', def: '방어력', crit: '크리티컬', spd: '이동 속도' };
export type PetKind = 'buff' | 'atk';
export interface PetDef {
  id: string; name: string; kind: PetKind; look: string; desc: string;
  /** 버프형: 첫 번째가 주 능력치, 나머지는 레어 이상에서 차례로 열린다 */
  stats: PetStat[];
  /** 공격형: 레어 이상에서 쓰는 기술 */
  skill?: { name: string; fx: 'ring' | 'quake' | 'sonic'; range: number };
  recipe: Partial<Record<MatId, number>>;
}
const b = (id: string, name: string, look: string, stats: PetStat[], desc: string, recipe: PetDef['recipe']): PetDef => ({ id, name, kind: 'buff', look, stats, desc, recipe });
const a = (id: string, name: string, look: string, skill: PetDef['skill'], desc: string, recipe: PetDef['recipe']): PetDef => ({ id, name, kind: 'atk', look, stats: [], skill, desc, recipe });

export const PETS: PetDef[] = [
  b('pTrike', '아기 트리케라톱스', 'trike', ['hp', 'def', 'atk', 'crit', 'spd'], '곁에 있으면 튼튼해져요', { leaf: 12, hide: 4, scale: 4 }),
  b('pTrex', '아기 티라노', 'trex', ['atk', 'crit', 'hp', 'def', 'spd'], '곁에 있으면 힘이 세져요', { meat: 12, bone: 6, scale: 6 }),
  b('pAnky', '아기 안킬로', 'anky', ['def', 'hp', 'atk', 'crit', 'spd'], '곁에 있으면 단단해져요', { stone: 14, hide: 6, scale: 6 }),
  b('pVeloci', '아기 벨로키랍토르', 'veloci', ['crit', 'atk', 'spd', 'hp', 'def'], '급소를 잘 찾게 도와줘요', { fish: 10, bone: 8, scale: 8 }),
  b('pPara', '아기 파라사우롤로푸스', 'para', ['spd', 'hp', 'def', 'atk', 'crit'], '노래를 불러 발이 빨라져요', { fruit: 10, petal: 8, scale: 8 }),
  a('pDilo', '아기 딜로포사우루스', 'dilo', { name: '독침 소나기', fx: 'ring', range: 4 }, '작은 발톱으로 콕콕 할퀴어요', { meat: 10, mushroom: 6, scale: 6 }),
  a('pUtah', '아기 유타랍토르', 'utah', { name: '회오리 발톱', fx: 'ring', range: 4.5 }, '아주 빠르게 물어뜯어요', { meat: 12, bone: 8, scale: 8 }),
  a('pPachy', '아기 파키케팔로', 'pachy', { name: '박치기 지진', fx: 'quake', range: 4.5 }, '머리로 쿵! 들이받아요', { stone: 12, corn: 8, scale: 8 }),
  a('pSpino', '아기 스피노', 'spino', { name: '꼬마 포효', fx: 'sonic', range: 5 }, '꼬리로 철썩 때려요', { fish: 14, metal: 6, scale: 10 }),
  a('pGiga', '아기 기가노토', 'giga', { name: '대왕 발구르기', fx: 'quake', range: 5.5 }, '작지만 제일 힘이 세요', { meat: 16, metal: 10, scale: 14 }),
];
export const petById = (id: string) => PETS.find(p => p.id === id);
export interface OwnedPet { grade: number; lv: number; dup: number }

/** 등급별 주 능력치 % (노멀·매직은 하나만, 레어 이상은 여러 개를 함께 올린다) */
export const PET_MAIN = [4, 7, 10, 13, 17];
/** 레어=+1개, 유니크=+2개, 레전드=모두. 보조 능력치는 주 능력치의 절반 */
export const PET_SUBS = [0, 0, 1, 2, 4];
const lvK = (lv: number) => 1 + lv * 0.1;
/** 버프형 펫 보너스 (% 단위) */
export function petBuff(d: PetDef, o: OwnedPet): Partial<Record<PetStat, number>> {
  if (d.kind !== 'buff') return {};
  const k = lvK(o.lv), r: Partial<Record<PetStat, number>> = { [d.stats[0]]: PET_MAIN[o.grade] * k };
  for (const s of d.stats.slice(1, 1 + PET_SUBS[o.grade])) r[s] = PET_MAIN[o.grade] * 0.5 * k;
  return r;
}
/** 공격형 펫: 한 번 물 때 주인 공격력의 몇 배인지 */
export const PET_HIT = [0.25, 0.35, 0.5, 0.7, 1];
export const petHit = (o: OwnedPet) => PET_HIT[o.grade] * lvK(o.lv);
/** 레어 이상: 기술 재사용 시간(초). 유니크 이상은 기절도 건다 */
export const petSkillCd = (o: OwnedPet) => o.grade < 2 ? 0 : [0, 0, 8, 7, 6][o.grade];
export const petStun = (o: OwnedPet) => o.grade >= 3 ? 0.9 : 0;
export function petInfo(d: PetDef, o: OwnedPet) {
  if (d.kind === 'buff') return Object.entries(petBuff(d, o)).map(([s, v]) => `${PET_STAT_NAME[s as PetStat]} +${(v as number).toFixed(1)}%`).join(' · ');
  const sk = petSkillCd(o);
  return `공격력의 ${Math.round(petHit(o) * 100)}%로 공격${sk ? ` · ${sk}초마다 기술 「${d.skill!.name}」${petStun(o) ? ' (기절)' : ''}` : ' · 레어부터 기술을 써요'}`;
}
export const gradeName = (g: number) => GRADES[g].name;
