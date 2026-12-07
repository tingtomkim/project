/** 게임 밸런스 설정. 숫자만 바꾸면 난이도가 바뀐다. */
export const MAX_LEVEL = 50;

export const STAGES = [
  { name: '아기', from: 1, color: '#8fe388' },
  { name: '형', from: 10, color: '#5cc8ff' },
  { name: '어른', from: 20, color: '#ffb13d' },
  { name: '왕', from: 30, color: '#ffd84a' },
  { name: '신', from: 40, color: '#ff7df0' },
] as const;

export const stageOf = (lv: number) => Math.min(4, Math.floor(lv / 10));

/** 레벨 lv -> lv+1 에 필요한 경험치 */
export const xpNeed = (lv: number) => Math.round(25 + 10 * Math.pow(lv, 1.3) * Math.exp(0.055 * lv));

/** 레벨별 키(미터) 기준점. 사이 값은 선형 보간 */
const HEIGHTS: [number, number][] = [[1, 1.1], [9, 1.6], [10, 2.1], [19, 3.1], [20, 3.8], [29, 5.4], [30, 6.4], [39, 8.8], [40, 10.5], [50, 15]];
export function heightAt(lv: number) {
  for (let i = 1; i < HEIGHTS.length; i++) {
    const [a, ha] = HEIGHTS[i - 1], [b, hb] = HEIGHTS[i];
    if (lv <= b) return ha + ((lv - a) / (b - a)) * (hb - ha);
  }
  return HEIGHTS[HEIGHTS.length - 1][1];
}

export const attackAt = (lv: number) => 10 * Math.pow(1.09, lv - 1);
export const hpAt = (lv: number) => Math.round(100 * Math.pow(1.06, lv - 1));
export const speedAt = (height: number) => 4.2 + height * 0.6;

export const CFG = {
  runMul: 1.45,
  runDamageMul: 1.35,
  chainMax: 6,            // 연쇄 파괴(도미노)가 이어지는 최대 횟수
  hitCooldown: 0.28,
  comboWindow: 2.6,
  comboBonusPer: 0.01,
  comboBonusMax: 0.5,
  abilityLevelBonus: 3,   // 특수 능력은 이만큼 높은 레벨의 물체까지 부순다
  respawnSec: 45,         // 파괴된 물체가 다시 생기는 시간
  autosaveSec: 5,
  worldRadius: 255,
};
