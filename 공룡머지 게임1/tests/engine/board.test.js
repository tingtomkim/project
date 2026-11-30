import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNeighbors, computeSelectable, findMatchPairs, solveBoard } from '../../src/engine/board.js';
import { getLayout } from '../../src/engine/layouts.js';
import { getAllStageIds } from '../../src/engine/config.js';
import { createGame, getStages, getStage, AGES } from '../../src/engine/index.js';
import { findPair } from './helpers.js';

const T = (x, y, z, type = 'egg', removed = false) => ({ x, y, z, type, removed });

test('A1 선택 가능 판정: 위 덮임, 좌우 막힘, 한쪽 열림', () => {
  // 0층 가로 3장 + 가운데 위에 1장
  const tiles = [T(0, 0, 0), T(1, 0, 0), T(2, 0, 0), T(1, 0, 1)];
  const nb = buildNeighbors(tiles);
  assert.deepEqual([...computeSelectable(tiles, nb)], [1, 0, 1, 1]);
  tiles[3].removed = true; // 위는 비었지만 좌우가 막힘
  assert.deepEqual([...computeSelectable(tiles, nb)], [1, 0, 1, 0]);
  tiles[0].removed = true; // 왼쪽이 열림
  assert.deepEqual([...computeSelectable(tiles, nb)], [0, 1, 1, 0]);
  // 위가 덮이면 좌우가 열려 있어도 선택 불가
  const solo = [T(0, 0, 0), T(0, 0, 1)];
  assert.deepEqual([...computeSelectable(solo, buildNeighbors(solo))], [0, 1]);
});

test('스테이지 표: 연령별 개수, 타일 수, 층, 격자, 짝수', () => {
  assert.equal(getStages('kid').length, 6);
  assert.equal(getStages('child').length, 10);
  assert.equal(getStages('adult').length, 10);
  for (const age of AGES) {
    for (const s of getStages(age)) {
      const layout = getLayout(s.id);
      assert.equal(layout.length, s.tileCount, s.id);
      assert.equal(s.tileCount % 2, 0, s.id);
      assert.equal(s.pairs * 2, s.tileCount);
      assert.equal(new Set(layout.map(p => p.z)).size, s.layers, s.id);
      for (const p of layout) {
        assert.ok(p.x >= 0 && p.x < s.cols && p.y >= 0 && p.y < s.rows, `${s.id} 격자 밖`);
        if (p.z > 0) assert.ok(layout.some(q => q.x === p.x && q.y === p.y && q.z === p.z - 1), `${s.id} 받침 없음`);
      }
      const n = s.number;
      if (age === 'kid') assert.deepEqual([s.tileCount, s.layers, s.cols, s.rows, s.parTimeSec], [16, 1, 4, 4, null]);
      if (age === 'child') {
        assert.equal(s.tileCount, 36);
        assert.equal(s.parTimeSec, 18 * 8);
        if (n <= 3) assert.equal(s.layers, 1); else assert.ok(s.layers >= 2 && s.layers <= 3);
      }
      if (age === 'adult') {
        if (n <= 2) assert.deepEqual([s.tileCount, s.layers, s.cols, s.rows], [64, 1, 8, 8]);
        else {
          assert.ok(s.tileCount >= 72 && s.tileCount <= 100);
          assert.ok(s.layers >= 3 && s.layers <= 4);
          assert.ok(s.cols <= 10 && s.rows <= 8);
        }
        assert.equal(s.parTimeSec, s.pairs * 6);
      }
      assert.equal(s.background, ['forest', 'lake', 'volcano', 'ice', 'cave'][(n - 1) % 5]);
    }
  }
  assert.equal(getStage('kid-3').unlocksDinoId, 'ankylosaurus');
  assert.equal(getStage('adult-5').unlocksDinoId, 'iguanodon');
  assert.equal(getStage('nope'), undefined);
});

test('A3 모든 스테이지 × 시드 20개: 생성된 보드를 솔버가 끝까지 푼다', () => {
  for (const stageId of getAllStageIds()) {
    const stage = getStage(stageId);
    for (let seed = 1; seed <= 20; seed++) {
      const st = createGame({ stageId, seed, now: 0 }).getState();
      assert.equal(st.tiles.length, stage.tileCount);
      const counts = {};
      st.tiles.forEach(t => { counts[t.type] = (counts[t.type] || 0) + 1; });
      for (const c of Object.values(counts)) assert.equal(c % 2, 0, `${stageId}/${seed} 홀수 그림`);
      assert.ok(st.availableMatches > 0, `${stageId}/${seed} 시작부터 막힘`);
      const sol = solveBoard(st.tiles);
      assert.ok(Array.isArray(sol), `${stageId}/${seed} 풀지 못함 (${sol})`);
      assert.equal(sol.length, stage.pairs);
    }
  }
});

test('같은 시드는 같은 보드, 다른 시드는 대체로 다른 보드', () => {
  const a = createGame({ stageId: 'adult-7', seed: 99, now: 0 }).getState().tiles.map(t => t.type).join();
  const b = createGame({ stageId: 'adult-7', seed: 99, now: 0 }).getState().tiles.map(t => t.type).join();
  const c = createGame({ stageId: 'adult-7', seed: 100, now: 0 }).getState().tiles.map(t => t.type).join();
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('그림 풀: kid-1은 기본 공룡 6종 + 알 + 발자국, 잠긴 공룡은 나오지 않음', () => {
  const allowed = new Set(['trex', 'triceratops', 'brachiosaurus', 'stegosaurus', 'velociraptor', 'pteranodon', 'egg', 'footprint']);
  for (let seed = 1; seed <= 10; seed++) {
    for (const t of createGame({ stageId: 'kid-1', seed }).getState().tiles) assert.ok(allowed.has(t.type));
    for (const t of createGame({ stageId: 'adult-3', seed }).getState().tiles) assert.notEqual(t.type, 'spinosaurus');
  }
  let seen = false;
  for (let seed = 1; seed <= 10 && !seen; seed++) {
    seen = createGame({ stageId: 'adult-10', seed, unlockedDinoIds: ['spinosaurus'] }).getState().tiles.some(t => t.type === 'spinosaurus');
  }
  assert.ok(seen, '해금한 공룡이 풀에 들어감');
});

test('A4 셔플 결과는 풀 수 있고 위치는 유지된다', () => {
  for (const stageId of ['child-1', 'child-7', 'child-10', 'adult-3', 'adult-10']) {
    for (let seed = 1; seed <= 5; seed++) {
      const g = createGame({ stageId, seed, now: 0 });
      // 솔버 순서대로 몇 쌍 지운다
      const sol = solveBoard(g.getState().tiles);
      for (const [a, b] of sol.slice(0, 4)) { g.select(`t${a}`, 0); g.select(`t${b}`, 0); }
      const before = g.getState();
      const ev = g.shuffle(0);
      assert.equal(ev.type, 'shuffled');
      assert.equal(ev.auto, false);
      const after = g.getState();
      assert.equal(after.tiles.length, before.tiles.length);
      after.tiles.forEach((t, i) => {
        const p = before.tiles[i];
        assert.deepEqual([t.id, t.x, t.y, t.z, t.removed], [p.id, p.x, p.y, p.z, p.removed]);
      });
      const multiset = s => s.tiles.filter(t => !t.removed).map(t => t.type).sort().join();
      assert.equal(multiset(after), multiset(before));
      assert.ok(after.availableMatches > 0);
      assert.ok(Array.isArray(solveBoard(after.tiles)), `${stageId}/${seed} 셔플 후 풀 수 없음`);
      assert.equal(after.selectedId, null);
    }
  }
});

test('findMatchPairs와 availableMatches 일치', () => {
  const g = createGame({ stageId: 'child-5', seed: 3 });
  const st = g.getState();
  const tiles = st.tiles.map(t => ({ ...t }));
  assert.equal(findMatchPairs(tiles, buildNeighbors(tiles)).length, st.availableMatches);
  assert.ok(findPair(st));
});
