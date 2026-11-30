// 점수, 콤보, 별점 (game-rules 5, 6절)
import { SCORE_RULES, getAgeConfig } from './config.js';

// 직전 매칭 뒤 콤보 시간 창 안이면 +1, 아니면 1. 시간은 일시정지를 뺀 게임 시간(elapsedMs)으로 잰다.
export function nextCombo(age, combo, lastMatchElapsedMs, elapsedMs) {
  const win = getAgeConfig(age).comboWindowMs;
  if (win === null) return 1;
  if (combo >= 1 && lastMatchElapsedMs !== null && elapsedMs - lastMatchElapsedMs <= win) return combo + 1;
  return 1;
}

export function matchScore(age, combo) {
  const r = SCORE_RULES[age];
  return r.match + (combo >= 2 ? r.comboStep * (combo - 1) : 0);
}

export function penalty(age, kind) {
  return SCORE_RULES[age][kind]; // kind: 'mistake' | 'hint' | 'shuffle' | 'undo'
}

export function timeBonus(age, parTimeSec, elapsedMs) {
  const r = SCORE_RULES[age];
  if (!r.timeBonusPerSec || parTimeSec === null) return 0;
  return Math.floor(Math.max(0, parTimeSec - elapsedMs / 1000)) * r.timeBonusPerSec;
}

export function calcStars(age, pairs, mistakes, elapsedMs, parTimeSec) {
  if (age === 'kid') return 3;
  let s = 3;
  if (mistakes > Math.floor(pairs / 4)) s--;
  if (parTimeSec !== null && elapsedMs > parTimeSec * 1000) s--;
  return Math.max(1, s);
}
