// 레벨별 필요 먹이 수. from~to 레벨에서 다음 레벨로 갈 때 필요한 양입니다.
import { CONFIG } from './config.js';

export const FOOD_BANDS = [
  { from: 1, to: 9, need: lv => lv * 10 },   // 10, 20, 30 ... 90마리
  { from: 10, to: 19, need: 100 },
  { from: 20, to: 29, need: 200 },
  { from: 30, to: 39, need: 300 },
  { from: 40, to: 49, need: 400 },
  { from: 50, to: 59, need: 500 },
  { from: 60, to: 69, need: 600 },
  { from: 70, to: 79, need: 700 },
  { from: 80, to: 89, need: 800 },
  { from: 90, to: 98, need: 900 },
  { from: 99, to: 99, need: 1000 },          // 마지막 레벨업
];

export function foodNeeded(level) {
  if (level >= CONFIG.maxLevel) return Infinity;
  const b = FOOD_BANDS.find(x => level >= x.from && level <= x.to);
  return typeof b.need === 'function' ? b.need(level) : b.need;
}
// 진화 단계(0~9). Lv.1~9 → 0, Lv.10~19 → 1 ... Lv.90~100 → 9
export const stageOf = level => Math.min(9, Math.floor(level / 10));
export const stageStartLevel = stage => (stage === 0 ? 1 : stage * 10);

export const STAGES = [
  { title: '아주 작은 아기', range: 'Lv.1~9' },
  { title: '조금 자란 아기', range: 'Lv.10~19' },
  { title: '어린', range: 'Lv.20~29' },
  { title: '청소년', range: 'Lv.30~39' },
  { title: '성장한', range: 'Lv.40~49' },
  { title: '준성체', range: 'Lv.50~59' },
  { title: '성체', range: 'Lv.60~69' },
  { title: '강력한 성체', range: 'Lv.70~79' },
  { title: '위엄 있는 거대', range: 'Lv.80~89' },
  { title: '전설의 최종 진화', range: 'Lv.90~100' },
];
