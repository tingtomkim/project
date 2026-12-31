import type { Species } from './DinosaurData';
import { STAR } from '../game/Balance';
import { NO_UP, UP_STEP, type Up } from '../game/Regions';

/** 경기 중 실제로 쓰는 능력치. 성장 단계·별·개체 차이를 모두 반영한 결과 */
export interface Stats { speed: number; sta: number; regen: number; drain: number; cd: number; turn: number; water: number; reach: number; knock: number; notice: number; skill: number; cruise: number }
/** 모든 공룡의 기본 이동속도 (별 1개에서는 누구나 같다) */
export const BASE_SPEED = 6.8;
/** 성장 단계별로 고유 능력치가 드러나는 정도: 아기 0 → 성장 0.6 → 청년부터 1 */
export const STAGE_POWER = [0, 0.6, 1, 1, 1, 1];

export function statsOf(sp: Species, star: number, stage: number, power = 0, up: Up = NO_UP): Stats {
  const k = STAGE_POWER[stage], n = Math.max(0, star - 1), t = (x: Species['trait'], per: number) => sp.trait === x ? n * per * k : 0, u = stage >= 5 ? sp.ult : '';
  return {
    speed: BASE_SPEED * (1 + t('swift', STAR.swift) + n * STAR.speed * k + power * 0.012) * (1 + up.spd * UP_STEP / 100),
    sta: 100 + (sp.sta - 100) * k + n * STAR.sta * k + power * 4 + up.sta * UP_STEP,
    regen: 1 + n * STAR.regen + t('breath', 0.05), drain: (u === 'lungs' ? 0.6 : 1) * (1 - t('endure', 0.05)),
    cd: (1 + (sp.cd - 1) * k) * (1 - n * STAR.cd) * (u === 'haste' ? 0.75 : 1) * (1 - up.cd * UP_STEP / 100),
    turn: 1 + t('turn', 0.08), water: u === 'sure' ? 1 : Math.min(1, 0.72 + t('swim', 0.07)), reach: t('reach', 0.14) + (u === 'nose' ? 0.9 : 0),
    knock: (1 - t('solid', 0.08)) * (u === 'calm' ? 0.4 : 1), notice: 1 - t('sly', 0.04), skill: 1 + n * STAR.skill, cruise: BASE_SPEED,
  };
}
