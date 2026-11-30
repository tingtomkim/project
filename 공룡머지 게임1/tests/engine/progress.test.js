import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultProgress, isStageUnlocked, getUnlockedDinoIds, recordClear, setSettings, createStorage
} from '../../src/engine/index.js';
import { memoryStorage } from './helpers.js';

const BASE = ['trex', 'triceratops', 'brachiosaurus', 'stegosaurus', 'velociraptor', 'pteranodon'];
const result = (stageId, over = {}) => ({
  stageId, age: stageId.split('-')[0], score: 1000, stars: 2, timeMs: 90000,
  moves: 20, mistakes: 2, maxCombo: 3, matchedTypes: { trex: 3, egg: 2, ankylosaurus: 1 }, ...over
});
const deepFreeze = o => { Object.values(o).forEach(v => { if (v && typeof v === 'object') deepFreeze(v); }); return Object.freeze(o); };

test('기본 진행도: 1스테이지만 열림, 기본 공룡 6종, 도감 12종', () => {
  const p = createDefaultProgress();
  assert.equal(p.version, 1);
  assert.equal(Object.keys(p.dex).length, 12);
  assert.deepEqual(getUnlockedDinoIds(p), BASE);
  assert.deepEqual(p.settings, { lastAge: null, adultTimeLimitSec: 0 });
  for (const age of ['kid', 'child', 'adult']) {
    assert.equal(isStageUnlocked(p, `${age}-1`), true);
    assert.equal(isStageUnlocked(p, `${age}-2`), false);
  }
  assert.equal(isStageUnlocked(p, 'nope-1'), false);
});

test('A9 recordClear: 해금, 최고 기록, 다음 스테이지, 입력 불변', () => {
  const p0 = deepFreeze(createDefaultProgress());
  const r1 = recordClear(p0, deepFreeze(result('kid-3')));
  assert.equal(r1.newBest, true);
  assert.deepEqual(r1.newlyUnlockedDinoIds, ['ankylosaurus']);
  assert.equal(r1.nextStageId, 'kid-4');
  assert.deepEqual(r1.progress.stages['kid-3'], { cleared: true, bestScore: 1000, bestStars: 2, bestTimeMs: 90000 });
  assert.equal(isStageUnlocked(r1.progress, 'kid-4'), true);
  assert.equal(isStageUnlocked(r1.progress, 'kid-5'), false);
  assert.ok(getUnlockedDinoIds(r1.progress).includes('ankylosaurus'));
  assert.equal(r1.progress.dex.trex.matchCount, 3);
  assert.equal(r1.progress.dex.ankylosaurus.matchCount, 1);
  assert.equal(r1.progress.dex.egg, undefined); // 아이템은 도감에 없음
  assert.equal(p0.stages['kid-3'], undefined);   // 입력 불변
  assert.equal(p0.dex.ankylosaurus.unlocked, false);

  // 두 번째 클리어: 점수 낮음, 별 높음, 시간 짧음 → 각각 최고 유지, 해금 없음
  const r2 = recordClear(deepFreeze(r1.progress), result('kid-3', { score: 500, stars: 3, timeMs: 80000 }));
  assert.equal(r2.newBest, false);
  assert.deepEqual(r2.newlyUnlockedDinoIds, []);
  assert.deepEqual(r2.progress.stages['kid-3'], { cleared: true, bestScore: 1000, bestStars: 3, bestTimeMs: 80000 });
  assert.equal(r2.progress.dex.trex.matchCount, 6);
  const r3 = recordClear(r2.progress, result('kid-3', { score: 1001, stars: 1, timeMs: 99999 }));
  assert.equal(r3.newBest, true);
  assert.deepEqual(r3.progress.stages['kid-3'], { cleared: true, bestScore: 1001, bestStars: 3, bestTimeMs: 80000 });

  // 마지막 스테이지
  const last = recordClear(createDefaultProgress(), result('child-10'));
  assert.equal(last.nextStageId, null);
  assert.deepEqual(last.newlyUnlockedDinoIds, ['spinosaurus']);
  assert.equal(recordClear(createDefaultProgress(), result('adult-5')).newlyUnlockedDinoIds[0], 'iguanodon');
});

test('setSettings: 알려진 값만 반영, 입력 불변', () => {
  const p0 = deepFreeze(createDefaultProgress());
  const p1 = setSettings(p0, { lastAge: 'adult', adultTimeLimitSec: 300 });
  assert.deepEqual(p1.settings, { lastAge: 'adult', adultTimeLimitSec: 300 });
  assert.equal(p0.settings.lastAge, null);
  const p2 = setSettings(p1, { lastAge: 'alien', adultTimeLimitSec: 7, junk: 1 });
  assert.deepEqual(p2.settings, { lastAge: 'adult', adultTimeLimitSec: 300 });
});

test('A10 storage: 저장/불러오기, 손상된 JSON, 예외 저장소, 없는 저장소', () => {
  const mem = memoryStorage();
  const s = createStorage(mem);
  assert.deepEqual(s.loadProgress(), createDefaultProgress());
  assert.equal(s.hasSavedGame(), false);
  const p = recordClear(createDefaultProgress(), result('kid-3')).progress;
  assert.equal(s.saveProgress(p), true);
  assert.deepEqual(s.loadProgress(), p);
  assert.ok(mem._map.has('dinoMahjong.progress.v1'));
  assert.equal(s.saveGame({ version: 1, a: 1 }), true);
  assert.ok(mem._map.has('dinoMahjong.game.v1'));
  assert.equal(s.hasSavedGame(), true);
  assert.deepEqual(s.loadGame(), { version: 1, a: 1 });
  assert.equal(s.clearGame(), true);
  assert.equal(s.loadGame(), null);

  // 손상된 데이터
  mem.setItem('dinoMahjong.progress.v1', '{not json');
  mem.setItem('dinoMahjong.game.v1', '[1,2');
  assert.deepEqual(s.loadProgress(), createDefaultProgress());
  assert.equal(s.loadGame(), null);
  mem.setItem('dinoMahjong.progress.v1', JSON.stringify({ version: 99 }));
  assert.deepEqual(s.loadProgress(), createDefaultProgress());
  mem.setItem('dinoMahjong.progress.v1', JSON.stringify({ version: 1, stages: { 'kid-1': { cleared: true, bestScore: 5, bestStars: 3, bestTimeMs: 1 }, 'bad-9': {} }, dex: 'x' }));
  const lp = s.loadProgress();
  assert.equal(lp.stages['kid-1'].cleared, true);
  assert.equal(lp.stages['bad-9'], undefined);
  assert.equal(Object.keys(lp.dex).length, 12);

  // 예외가 나는 저장소
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('quota'); }, removeItem() { throw new Error('x'); } };
  const b = createStorage(boom);
  assert.deepEqual(b.loadProgress(), createDefaultProgress());
  assert.equal(b.saveProgress(createDefaultProgress()), false);
  assert.equal(b.saveGame({}), false);
  assert.equal(b.loadGame(), null);
  assert.equal(b.clearGame(), false);
  assert.equal(b.hasSavedGame(), false);

  // 저장소가 없음 (undefined)
  const n = createStorage(undefined);
  assert.deepEqual(n.loadProgress(), createDefaultProgress());
  assert.equal(n.saveGame({}), false);
});
