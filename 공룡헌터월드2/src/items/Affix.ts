import type { StatusId } from '../skills/SkillData';

/**
 * 무기·방어구 속성 옵션. 매직 등급부터 확률로 하나 붙는다 (노멀은 없음).
 * 기본 공격의 넉백도 이제 옵션(💨 넉백)이 있어야 생긴다.
 */
export type AffixId = 'fire' | 'thunder' | 'poison' | 'ice' | 'knock' | 'stun' | 'dark' | 'vamp';
export interface Affix { k: AffixId; g: number }
export interface AffixDef { name: string; icon: string; css: string; status: StatusId | null; desc: string }
export const AFFIX: Record<AffixId, AffixDef> = {
  fire: { name: '화염', icon: '🔥', css: '#ff8a3a', status: 'burn', desc: '화염 추가 피해 · 확률로 화상 (지속 피해)' },
  thunder: { name: '감전', icon: '⚡', css: '#c79cff', status: 'shock', desc: '번개 추가 피해 · 확률로 감전 (옆 적에게 튐)' },
  poison: { name: '독', icon: '☠️', css: '#7ad64a', status: 'poison', desc: '독 추가 피해 · 확률로 중독 (긴 지속 피해)' },
  ice: { name: '빙결', icon: '❄️', css: '#8fe0ff', status: 'slow', desc: '얼음 추가 피해 · 확률로 느려짐' },
  knock: { name: '넉백', icon: '💨', css: '#e8e0c8', status: null, desc: '공격하면 적을 밀쳐내요' },
  stun: { name: '기절', icon: '💫', css: '#d8a060', status: 'stun', desc: '대지 추가 피해 · 확률로 기절' },
  dark: { name: '약화', icon: '🌑', css: '#a06ad8', status: 'weak', desc: '암흑 추가 피해 · 확률로 적 공격력 약화' },
  vamp: { name: '흡혈', icon: '🩸', css: '#ff5a6a', status: null, desc: '준 피해의 일부만큼 체력 회복' },
};
export const AFFIX_IDS = Object.keys(AFFIX) as AffixId[];
/** 등급별 옵션이 붙을 확률: 노멀 0 · 매직 35% · 레어 55% · 유니크 75% · 레전드 100% */
export const AFFIX_CHANCE = [0, 0.35, 0.55, 0.75, 1];
/** 등급이 높을수록 세다: 추가 피해 %, 상태 이상 확률, 넉백 세기, 흡혈 % */
export const affixPow = (g: number) => ({
  dmg: [0, 0.08, 0.12, 0.17, 0.24][g] ?? 0.24, chance: [0, 0.15, 0.2, 0.26, 0.33][g] ?? 0.33,
  kb: [0, 0.7, 0.9, 1.1, 1.4][g] ?? 1.4, vamp: [0, 0.03, 0.04, 0.055, 0.075][g] ?? 0.075,
});
/** 새로 얻은 무기·방어구의 옵션 (없으면 null = 굴렸지만 안 붙음) */
export function rollAffix(grade: number, rnd = Math.random): Affix | null {
  return rnd() < (AFFIX_CHANCE[grade] ?? 1) ? { k: AFFIX_IDS[Math.floor(rnd() * AFFIX_IDS.length)], g: grade } : null;
}
/** 등급이 오르면: 옵션이 있으면 세지고, 없으면 새로 굴린다 */
export const upAffix = (a: Affix | null | undefined, grade: number) => a ? { k: a.k, g: Math.max(a.g, grade) } : rollAffix(grade);
export function affixText(a: Affix | null | undefined) {
  if (!a) return '';
  const D = AFFIX[a.k], P = affixPow(a.g);
  const v = a.k === 'knock' ? `세기 ${P.kb.toFixed(1)}` : a.k === 'vamp' ? `피해의 ${Math.round(P.vamp * 100)}% 회복` : `+${Math.round(P.dmg * 100)}% · ${D.status ? `${Math.round(P.chance * 100)}% 확률` : ''}`;
  return `<span class="affix" style="--ac:${D.css}">${D.icon} ${D.name} <small>${v}</small></span>`;
}
