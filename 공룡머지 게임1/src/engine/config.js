// 연령 설정과 스테이지 표 (game-rules 4, 5, 13절)
import { TILE_TYPES } from './tiles.js';
import { LAYER_SPECS, gridFor } from './layouts.js';

export const AGES = Object.freeze(['kid', 'child', 'adult']);
export const BACKGROUNDS = Object.freeze(['forest', 'lake', 'volcano', 'ice', 'cave']);

const AGE_CONFIGS = {
  kid: {
    age: 'kid', labelKo: '유딩', hints: null, shuffles: null, undos: null,
    autoShuffle: true, comboWindowMs: null, showScore: false, timeLimitOptionsSec: [0]
  },
  child: {
    age: 'child', labelKo: '초딩', hints: 3, shuffles: 3, undos: 3,
    autoShuffle: false, comboWindowMs: 5000, showScore: true, timeLimitOptionsSec: [0]
  },
  adult: {
    age: 'adult', labelKo: '성인', hints: 1, shuffles: 2, undos: 1,
    autoShuffle: false, comboWindowMs: 4000, showScore: true, timeLimitOptionsSec: [0, 300, 600]
  }
};

// 점수 규칙 (엔진 내부용)
export const SCORE_RULES = Object.freeze({
  kid: { match: 10, comboStep: 0, mistake: 0, hint: 0, shuffle: 0, undo: 0, timeBonusPerSec: 0, parSecPerPair: null },
  child: { match: 100, comboStep: 20, mistake: 0, hint: 0, shuffle: 0, undo: 0, timeBonusPerSec: 5, parSecPerPair: 8 },
  adult: { match: 100, comboStep: 50, mistake: 20, hint: 50, shuffle: 100, undo: 50, timeBonusPerSec: 10, parSecPerPair: 6 }
});

const STAGE_COUNT = { kid: 6, child: 10, adult: 10 };

export function getAgeConfig(age) {
  const c = AGE_CONFIGS[age];
  if (!c) return undefined;
  return { ...c, timeLimitOptionsSec: [...c.timeLimitOptionsSec] };
}

const STAGES = [];
for (const age of AGES) {
  for (let number = 1; number <= STAGE_COUNT[age]; number++) {
    const id = `${age}-${number}`;
    const spec = LAYER_SPECS[id];
    const tileCount = spec.reduce((s, [w, h]) => s + w * h, 0);
    const pairs = tileCount / 2;
    const { cols, rows } = gridFor(id);
    const per = SCORE_RULES[age].parSecPerPair;
    const dino = TILE_TYPES.find(t => t.unlockStageId === id);
    STAGES.push(Object.freeze({
      id, age, number,
      background: BACKGROUNDS[(number - 1) % 5],
      tileCount, pairs, layers: spec.length, cols, rows,
      parTimeSec: per === null ? null : pairs * per,
      unlocksDinoId: dino ? dino.id : null
    }));
  }
}
const STAGE_BY_ID = new Map(STAGES.map(s => [s.id, s]));

export function getStages(age) {
  return STAGES.filter(s => s.age === age).map(s => ({ ...s }));
}

export function getStage(stageId) {
  const s = STAGE_BY_ID.get(stageId);
  return s ? { ...s } : undefined;
}

export function getAllStageIds() {
  return STAGES.map(s => s.id);
}
