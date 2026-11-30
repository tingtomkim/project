// 진행도, 해금, 도감 (interface 6절, game-rules 11절). 모두 순수 함수이고 입력을 바꾸지 않는다.
import { AGES, getStage, getAgeConfig } from './config.js';
import { DINO_IDS, BASE_DINO_IDS, TILE_TYPES } from './tiles.js';

const clone = o => JSON.parse(JSON.stringify(o));

export function createDefaultProgress() {
  const dex = {};
  for (const id of DINO_IDS) dex[id] = { unlocked: BASE_DINO_IDS.includes(id), matchCount: 0 };
  return { version: 1, stages: {}, dex, settings: { lastAge: null, adultTimeLimitSec: 0 } };
}

// 손상되거나 빠진 값을 기본값으로 채운다 (저장소에서 읽을 때 사용)
export function normalizeProgress(p) {
  const out = createDefaultProgress();
  if (!p || typeof p !== 'object' || p.version !== 1) return out;
  if (p.stages && typeof p.stages === 'object') {
    for (const [id, r] of Object.entries(p.stages)) {
      if (!getStage(id) || !r || typeof r !== 'object') continue;
      out.stages[id] = {
        cleared: r.cleared === true,
        bestScore: Number.isFinite(r.bestScore) ? r.bestScore : 0,
        bestStars: Number.isFinite(r.bestStars) ? r.bestStars : 0,
        bestTimeMs: Number.isFinite(r.bestTimeMs) ? r.bestTimeMs : null
      };
    }
  }
  if (p.dex && typeof p.dex === 'object') {
    for (const id of DINO_IDS) {
      const d = p.dex[id];
      if (!d || typeof d !== 'object') continue;
      out.dex[id] = {
        unlocked: out.dex[id].unlocked || d.unlocked === true,
        matchCount: Number.isInteger(d.matchCount) && d.matchCount >= 0 ? d.matchCount : 0
      };
    }
  }
  if (p.settings && typeof p.settings === 'object') out.settings = setSettings(out, p.settings).settings;
  return out;
}

export function isStageUnlocked(progress, stageId) {
  const stage = getStage(stageId);
  if (!stage) return false;
  if (stage.number === 1) return true;
  const prev = progress && progress.stages && progress.stages[`${stage.age}-${stage.number - 1}`];
  return !!(prev && prev.cleared);
}

export function getUnlockedDinoIds(progress) {
  const dex = (progress && progress.dex) || {};
  return DINO_IDS.filter(id => BASE_DINO_IDS.includes(id) || (dex[id] && dex[id].unlocked === true));
}

export function recordClear(progress, result) {
  const p = clone(progress);
  const stage = getStage(result.stageId);
  if (!stage) return { progress: p, newBest: false, newlyUnlockedDinoIds: [], nextStageId: null };
  p.stages = p.stages || {};
  p.dex = p.dex || createDefaultProgress().dex;

  const prev = p.stages[stage.id];
  const firstClear = !prev || !prev.cleared;
  const newBest = firstClear || result.score > prev.bestScore;
  p.stages[stage.id] = firstClear
    ? { cleared: true, bestScore: result.score, bestStars: result.stars, bestTimeMs: result.timeMs }
    : {
        cleared: true,
        bestScore: Math.max(prev.bestScore, result.score),
        bestStars: Math.max(prev.bestStars, result.stars),
        bestTimeMs: prev.bestTimeMs === null || prev.bestTimeMs === undefined
          ? result.timeMs : Math.min(prev.bestTimeMs, result.timeMs)
      };

  for (const [type, count] of Object.entries(result.matchedTypes || {})) {
    if (!DINO_IDS.includes(type)) continue; // 아이템은 도감에 넣지 않는다
    const d = p.dex[type] || { unlocked: BASE_DINO_IDS.includes(type), matchCount: 0 };
    p.dex[type] = { ...d, matchCount: (d.matchCount || 0) + count };
  }

  const newlyUnlockedDinoIds = [];
  for (const t of TILE_TYPES) {
    if (t.unlockStageId !== stage.id) continue;
    const d = p.dex[t.id] || { unlocked: false, matchCount: 0 };
    if (!d.unlocked) {
      p.dex[t.id] = { ...d, unlocked: true };
      newlyUnlockedDinoIds.push(t.id);
    }
  }

  const next = getStage(`${stage.age}-${stage.number + 1}`);
  return { progress: p, newBest, newlyUnlockedDinoIds, nextStageId: next ? next.id : null };
}

export function setSettings(progress, patch) {
  const p = clone(progress);
  const s = { lastAge: null, adultTimeLimitSec: 0, ...(p.settings || {}) };
  if (patch && typeof patch === 'object') {
    if ('lastAge' in patch && (patch.lastAge === null || AGES.includes(patch.lastAge))) s.lastAge = patch.lastAge;
    if ('adultTimeLimitSec' in patch && getAgeConfig('adult').timeLimitOptionsSec.includes(patch.adultTimeLimitSec)) {
      s.adultTimeLimitSec = patch.adultTimeLimitSec;
    }
  }
  p.settings = s;
  return p;
}
