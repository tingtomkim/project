export const CFG = {
  worldR: 44,
  population: 10,          // 맵에 동시에 있는 일반 공룡 수
  huntGoal: 20,            // 맵 하나에 나오는 일반 공룡 수. 모두 잡으면 바로 보스
  comboWindow: 2.3,
  critMul: 1.9,
  reviveTime: 3.5,
  maxAttackers: 3,         // 동시에 공격하는 적 수 제한
  aiFarDist: 24,           // 이보다 멀면 AI 갱신 빈도를 낮춤
  maxWeaponLv: 10,
};
export type AtkKind = 'slash' | 'smash' | 'spin';
/** 기본 공격 3종: dur 동작 시간, hits 판정 시점(0~1), mul 피해 배율 */
export const ATTACKS: Record<AtkKind, { name: string; dur: number; hits: number[]; mul: number; kb: number; arc: number; reach: number; cd: number }> = {
  slash: { name: '일반 공격', dur: 0.38, hits: [0.45], mul: 1, kb: 7, arc: 2.5, reach: 1, cd: 0 },
  smash: { name: '강한 공격', dur: 0.85, hits: [0.6], mul: 2.3, kb: 15, arc: 1.9, reach: 1.15, cd: 1.6 },
  spin: { name: '회전 공격', dur: 0.75, hits: [0.22, 0.48, 0.74], mul: 0.75, kb: 8, arc: 7, reach: 1.15, cd: 3.2 },
};
export const xpNeed = (lv: number) => 40 + 30 * lv;
/** 사냥 경험치: 헌터 레벨이 맵 레벨을 조금 뒤따라가도록 (tests/meta.ts) */
export const xpKill = (lv: number) => 6 + Math.round(lv * 1.5);
export const xpBoss = (lv: number) => 40 + lv * 8;
/** 헌터 레벨은 (지금까지 오른 맵 레벨 + 5)까지만: 레벨 노가다 대신 공룡·무기·장비·펫을 키우게 한다 */
export const LV_OVER = 5;
/** 처음엔 일반 공격만. 헌터 레벨 20부터 기술이 하나씩 열린다 */
export const SKILL_LV = { slash: 1, smash: 20, spin: 30, special: 40 } as const;
export const SKILL_NAME = { slash: '일반 공격', smash: '강한 공격', spin: '회전 공격', special: '특수 능력' } as const;

/** 보스 카운트: 맵에 들어가고 3~5분 뒤 보스 등장 (대부분 5분) */
export const bossTime = (rnd = Math.random) => rnd() < 0.7 ? 300 : Math.round(180 + rnd() * 120);
