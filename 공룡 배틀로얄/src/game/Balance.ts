/** 장기 성장·난이도 수치 모음. 경기 규칙 수치는 GameConfig.ts */
import { clamp } from '../core/util';
import { regionOf } from './Regions';

/** 별 하나가 오를 때마다 더해지는 값 (작게 유지해 별 5개도 질 수 있게 한다) */
export const STAR = { max: 5, speed: 0.003, swift: 0.006, sta: 5, regen: 0.04, cd: 0.03, skill: 0.05 };
/** 성장 단계가 되는 레벨과 잠금 해제 */
export const UNLOCK = { skill1: 30, skill2: 40, ult: 50 };

/** 상대 공룡이 쓸 수 있는 기술 (맵 레벨 기준)
 *  0: 걷기만 (맵 LV.1~30) · 1: 달리기 (LV.31~, 평화의 숲) · 2: 달리기 + 스킬 1개(순간 가속) (야생의 숲~)
 *  3: 모든 스킬·궁극 능력 (위험한 밀림~) · 죽음의 계곡부터는 상대가 내 능력치·별을 그대로 따라온다 */
export const FOE = { runFrom: 31, dashRegion: 1, allRegion: 2, mirrorRegion: 3 };
export const foeTier = (mapLevel: number) => { const r = regionOf(mapLevel); return r >= FOE.allRegion ? 3 : r >= FOE.dashRegion ? 2 : mapLevel >= FOE.runFrom ? 1 : 0; };
export const foeMirror = (mapLevel: number) => regionOf(mapLevel) >= FOE.mirrorRegion;
/** 맵 난이도: 맵 레벨과 내 공룡의 별에 따라 0(쉬움)~1(최고)로 아주 조금씩 오른다 */
export const MAP_DIFF = { perLevel: 0.0045, levelCap: 0.7, perStar: 0.05, speed: [0.95, 1.0], think: [1.35, 0.8], hunt: [0.8, 1.15], foeStar: [1, 3.4] };
export function difficultyOf(mapLevel: number, star: number) {
  const v = clamp(Math.min(MAP_DIFF.levelCap, mapLevel * MAP_DIFF.perLevel) + (star - 1) * MAP_DIFF.perStar, 0, 1), mix = ([a, b]: number[]) => a + (b - a) * v;
  return { v, speed: mix(MAP_DIFF.speed), think: mix(MAP_DIFF.think), hunt: mix(MAP_DIFF.hunt), star: mix(MAP_DIFF.foeStar) };
}
/** 상대 공룡의 개체 차이: 대부분 보통, 일부 조금 낮거나 높고, 높은 개체는 한 판에 1~2마리만 */
export const POWER = { low: 0.18, up: 0.15, high: [1, 2], value: { low: -1, normal: 0, up: 1, high: 2 } };
export type PowerTier = keyof typeof POWER.value;
/** 상대 n 마리의 능력 등급 (순서는 부르는 쪽에서 섞지 않아도 된다) */
export function rollPowers(n: number, rnd = Math.random): PowerTier[] {
  const hi = Math.min(n, n < 8 ? 1 : POWER.high[0] + Math.floor(rnd() * (POWER.high[1] - POWER.high[0] + 1))), out: PowerTier[] = [];
  for (let i = 0; i < n; i++) { const q = rnd(); out.push(i < hi ? 'high' : q < POWER.low ? 'low' : q < POWER.low + POWER.up ? 'up' : 'normal'); }
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
