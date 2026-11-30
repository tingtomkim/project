import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, restoreGame, getAgeConfig } from '../../src/engine/index.js';
import { solveBoard } from '../../src/engine/board.js';
import { calcStars, timeBonus } from '../../src/engine/scoring.js';
import { paint, paintPalindrome, paintStuckAfterK, idAt, findPair, findMismatch, IDS } from './helpers.js';

// 4x4 kid: 0행 [trex, egg, egg, trex], 1행 [egg, trex, trex, egg] ...
function kidBoard() {
  const g = createGame({ stageId: 'kid-1', seed: 1, now: 0 });
  const rows = [['trex', 'egg', 'egg', 'trex'], ['egg', 'trex', 'trex', 'egg'],
    ['leaf', 'bone', 'bone', 'leaf'], ['bone', 'leaf', 'leaf', 'bone']];
  paint(g, (x, y) => rows[y][x]);
  return g;
}

function solveAll(g, t0 = 0, step = 100) {
  let now = t0;
  for (const [a, b] of solveBoard(g.getState().tiles)) {
    g.select(`t${a}`, now); now += step;
    g.select(`t${b}`, now); now += step;
  }
  return now;
}

test('A2 매칭, mismatch, 재선택 해제, blocked, ignored', () => {
  const g = kidBoard();
  const id = (x, y) => idAt(g, x, y);
  assert.deepEqual(g.select(id(1, 0), 0), { type: 'blocked', tileId: id(1, 0) });
  assert.equal(g.getState().selectedId, null);
  assert.deepEqual(g.select(id(0, 0), 0), { type: 'selected', tileId: id(0, 0) });
  assert.equal(g.getState().selectedId, id(0, 0));
  assert.deepEqual(g.select(id(0, 0), 0), { type: 'deselected', tileId: id(0, 0) });
  assert.equal(g.getState().selectedId, null);

  g.select(id(0, 0), 0);
  const mm = g.select(id(0, 1), 0); // trex vs egg
  assert.equal(mm.type, 'mismatch');
  assert.deepEqual(mm.tileIds, [id(0, 0), id(0, 1)]);
  let st = g.getState();
  assert.deepEqual([st.moves, st.mistakes, st.combo, st.selectedId], [1, 1, 0, null]);

  g.select(id(0, 0), 0);
  const m = g.select(id(3, 0), 0);
  assert.equal(m.type, 'matched');
  assert.deepEqual(m.tileIds, [id(0, 0), id(3, 0)]);
  st = g.getState();
  assert.equal(st.moves, 2);
  assert.equal(st.remainingPairs, 7);
  assert.ok(st.tiles.find(t => t.id === id(0, 0)).removed);
  assert.equal(st.tiles.find(t => t.id === id(1, 0)).selectable, true);
  assert.deepEqual(g.select(id(0, 0), 0), { type: 'ignored', action: 'select' }); // 지운 타일
  assert.deepEqual(g.select('nope', 0), { type: 'ignored', action: 'select' });

  g.pause(10);
  assert.deepEqual(g.select(id(1, 0), 20), { type: 'ignored', action: 'select' });
  assert.deepEqual(g.hint(20), { type: 'ignored', action: 'hint' });
  assert.deepEqual(g.shuffle(20), { type: 'ignored', action: 'shuffle' });
  assert.deepEqual(g.undo(20), { type: 'ignored', action: 'undo' });
  assert.deepEqual(g.pause(20), { type: 'ignored', action: 'pause' });
  assert.deepEqual(g.resume(30), { type: 'resumed' });
  assert.deepEqual(g.resume(30), { type: 'ignored', action: 'resume' });
});

test('getState는 매번 새 객체, subscribe는 같은 이벤트를 받고 해지된다', () => {
  const g = kidBoard();
  const s1 = g.getState();
  s1.tiles[0].removed = true; s1.score = 999;
  assert.equal(g.getState().tiles[0].removed, false);
  assert.equal(g.getState().score, 0);
  const got = [];
  const off = g.subscribe((ev, state) => got.push([ev, state.selectedId]));
  const ev = g.select(idAt(g, 1, 0), 0); // blocked도 전달된다
  const ev2 = g.select(idAt(g, 0, 0), 0);
  assert.deepEqual(got.map(x => x[0]), [ev, ev2]);
  assert.equal(got[1][1], idAt(g, 0, 0));
  off();
  g.select(idAt(g, 0, 0), 0);
  assert.equal(got.length, 2);
});

test('A5 연령별 힌트, 셔플, 되돌리기 횟수와 소진 시 fail', () => {
  for (const age of ['kid', 'child', 'adult']) {
    const c = getAgeConfig(age);
    const st = createGame({ stageId: `${age}-1`, seed: 5 }).getState();
    assert.deepEqual([st.hintsLeft, st.shufflesLeft, st.undosLeft], [c.hints, c.shuffles, c.undos]);
  }
  assert.deepEqual([getAgeConfig('child').hints, getAgeConfig('child').shuffles, getAgeConfig('child').undos], [3, 3, 3]);
  assert.deepEqual([getAgeConfig('adult').hints, getAgeConfig('adult').shuffles, getAgeConfig('adult').undos], [1, 2, 1]);
  assert.deepEqual([getAgeConfig('kid').hints, getAgeConfig('kid').shuffles, getAgeConfig('kid').undos], [null, null, null]);

  // child 힌트 3회
  const c = createGame({ stageId: 'child-1', seed: 2, now: 0 });
  for (let i = 0; i < 3; i++) {
    const ev = c.hint(0);
    assert.equal(ev.type, 'hint');
    assert.deepEqual(c.getState().hintPair, ev.tileIds);
  }
  assert.deepEqual(c.hint(0), { type: 'fail', action: 'hint', reason: 'noneLeft' });
  assert.equal(c.getState().hintsLeft, 0);
  // hintPair는 다음 선택 동작 때 사라진다
  c.select(findPair(c.getState())[0], 0);
  assert.equal(c.getState().hintPair, null);
  // child 셔플 3회
  for (let i = 0; i < 3; i++) assert.equal(c.shuffle(0).type, 'shuffled');
  assert.deepEqual(c.shuffle(0), { type: 'fail', action: 'shuffle', reason: 'noneLeft' });
  // 되돌리기: 기록 없음
  assert.deepEqual(c.undo(0), { type: 'fail', action: 'undo', reason: 'noHistory' });
  assert.equal(c.getState().canUndo, false);

  // adult 되돌리기 1회
  const a = createGame({ stageId: 'adult-1', seed: 2, now: 0 });
  const [s0] = solveBoard(a.getState().tiles); // 풀이 경로를 따라가야 이후에도 막히지 않는다
  const [p, q] = [`t${s0[0]}`, `t${s0[1]}`];
  a.select(p, 0); a.select(q, 0);
  assert.equal(a.getState().canUndo, true);
  const u = a.undo(0);
  assert.equal(u.type, 'undone');
  assert.deepEqual(u.tileIds, [p, q]);
  const sa = a.getState();
  assert.equal(sa.tiles.find(t => t.id === p).removed, false);
  assert.equal(sa.undosLeft, 0);
  a.select(p, 0); a.select(q, 0);
  assert.equal(a.getState().canUndo, false);
  assert.deepEqual(a.undo(0), { type: 'fail', action: 'undo', reason: 'noneLeft' });
  assert.equal(a.hint(0).type, 'hint');
  assert.deepEqual(a.hint(0), { type: 'fail', action: 'hint', reason: 'noneLeft' });
  assert.equal(a.shuffle(0).type, 'shuffled');
  assert.equal(a.shuffle(0).type, 'shuffled');
  assert.deepEqual(a.shuffle(0), { type: 'fail', action: 'shuffle', reason: 'noneLeft' });

  // kid 무제한
  const k = kidBoard();
  for (let i = 0; i < 10; i++) assert.equal(k.hint(0).type, 'hint');
  for (let i = 0; i < 5; i++) assert.equal(k.shuffle(0).type, 'shuffled');
  for (let i = 0; i < 5; i++) {
    const [x, y] = findPair(k.getState());
    k.select(x, 0); k.select(y, 0);
    assert.equal(k.undo(0).type, 'undone');
  }
  const ks = k.getState();
  assert.deepEqual([ks.hintsLeft, ks.shufflesLeft, ks.undosLeft], [null, null, null]);

  // 힌트: 매칭 가능한 쌍이 없으면 실패하고 횟수는 그대로
  const s = createGame({ stageId: 'child-1', seed: 1, now: 0 });
  paintStuckAfterK(s);
  s.select(idAt(s, 0, 0), 0); s.select(idAt(s, 5, 0), 0);
  assert.equal(s.getState().stuck, true);
  assert.deepEqual(s.hint(0), { type: 'fail', action: 'hint', reason: 'noMoves' });
  assert.equal(s.getState().hintsLeft, 3);
});

test('A6 점수와 콤보 시간 창 (child)', () => {
  const g = createGame({ stageId: 'child-1', seed: 1, now: 0 });
  paintPalindrome(g, 6);
  const id = (x, y) => idAt(g, x, y);
  g.select(id(0, 0), 0);
  let ev = g.select(id(5, 0), 1000);
  assert.deepEqual([ev.scoreDelta, ev.combo], [100, 1]);
  g.select(id(0, 1), 2000);
  ev = g.select(id(5, 1), 6000); // 직전 매칭 뒤 5000ms
  assert.deepEqual([ev.scoreDelta, ev.combo], [120, 2]);
  g.select(id(0, 2), 7000);
  ev = g.select(id(5, 2), 8000);
  assert.deepEqual([ev.scoreDelta, ev.combo], [140, 3]);
  g.select(id(0, 3), 9000);
  ev = g.select(id(5, 3), 13001); // 5001ms → 끊김
  assert.deepEqual([ev.scoreDelta, ev.combo], [100, 1]);
  let st = g.getState();
  assert.deepEqual([st.score, st.combo, st.maxCombo], [460, 1, 3]);

  // 일시정지한 시간은 시간 창에서 뺀다
  g.pause(14000);
  g.resume(100000);
  g.select(id(0, 4), 100000);
  ev = g.select(id(5, 4), 102000); // 게임 시간으로 1000 + 2000 = 3000ms
  assert.equal(ev.combo, 2);
  assert.equal(g.getState().elapsedMs, 14000 + 2000);

  // mismatch는 콤보를 0으로 (child 감점 없음)
  g.select(id(0, 5), 103000);
  ev = g.select(id(1, 0), 103000);
  assert.deepEqual([ev.type, ev.scoreDelta], ['mismatch', 0]);
  assert.equal(g.getState().combo, 0);
  g.select(id(0, 5), 103000);
  ev = g.select(id(5, 5), 103500);
  assert.equal(ev.combo, 1);

  // 셔플과 되돌리기도 콤보 0
  g.shuffle(104000);
  assert.equal(g.getState().combo, 0);
});

test('A6 점수: adult 감점, 0 아래로 내려가지 않음, 되돌리기는 직전 득점을 뺌', () => {
  const g = createGame({ stageId: 'adult-1', seed: 1, now: 0 });
  paintPalindrome(g, 8);
  const id = (x, y) => idAt(g, x, y);
  g.select(id(0, 0), 0);
  let ev = g.select(id(0, 1), 0);
  assert.deepEqual([ev.type, ev.scoreDelta], ['mismatch', 0]); // 0점에서 −20 → 0
  g.select(id(0, 0), 0);
  ev = g.select(id(7, 0), 0);
  assert.equal(ev.scoreDelta, 100);
  g.select(id(0, 1), 1000);
  ev = g.select(id(7, 1), 2000);
  assert.deepEqual([ev.scoreDelta, ev.combo], [150, 2]); // 4000ms 창 안
  assert.equal(g.getState().score, 250);
  g.select(id(0, 2), 3000);
  ev = g.select(id(1, 0), 3000);
  assert.equal(ev.scoreDelta, -20);
  assert.equal(g.getState().score, 230);
  ev = g.undo(3000); // 직전 매칭 150 + 되돌리기 50
  assert.deepEqual([ev.type, ev.scoreDelta], ['undone', -200]);
  assert.equal(g.getState().score, 30);
  g.hint(3000); // −50 → 0
  assert.equal(g.getState().score, 0);
});

test('A6 별점과 클리어 시간 보너스', () => {
  assert.equal(calcStars('kid', 8, 99, 1e9, null), 3);
  assert.equal(calcStars('child', 18, 4, 144000, 144), 3);
  assert.equal(calcStars('child', 18, 5, 144000, 144), 2);
  assert.equal(calcStars('child', 18, 4, 144001, 144), 2);
  assert.equal(calcStars('adult', 32, 100, 1e9, 192), 1);
  assert.equal(timeBonus('child', 144, 100500), 43 * 5);
  assert.equal(timeBonus('adult', 192, 1e9), 0);
  assert.equal(timeBonus('kid', null, 0), 0);

  const g = createGame({ stageId: 'child-1', seed: 1, now: 0 });
  paintPalindrome(g, 6);
  const events = [];
  g.subscribe(e => events.push(e.type));
  let now = 0, last;
  for (let y = 0; y < 6; y++) {
    for (let k = 0; k < 3; k++) {
      g.select(idAt(g, k, y), now);
      last = g.select(idAt(g, 5 - k, y), now + 1000);
      now += 1000;
    }
  }
  assert.equal(last.type, 'matched');
  assert.equal(events.at(-1), 'won');
  const st = g.getState();
  assert.equal(st.status, 'won');
  const r = st.result;
  assert.equal(r.timeMs, 18000);
  assert.equal(r.stars, 3);
  assert.equal(r.moves, 18);
  assert.equal(r.maxCombo, 18);
  // 매칭 점수: 100 + Σ(k=2..18) (100 + 20(k−1)) , 보너스 (144−18)×5
  let expect = 0;
  for (let c = 1; c <= 18; c++) expect += 100 + (c >= 2 ? 20 * (c - 1) : 0);
  expect += (144 - 18) * 5;
  assert.equal(r.score, expect);
  assert.equal(st.score, expect);
  assert.equal(Object.values(r.matchedTypes).reduce((s, v) => s + v, 0), 18);
  assert.deepEqual(g.select(idAt(g, 0, 0), now), { type: 'ignored', action: 'select' });
  assert.equal(g.tick(now + 1e6), null);
});

test('A7 승리, 막힘(stuck), noMoves 패배', () => {
  // stuck이지만 되돌리기/셔플이 남아 계속
  const g = createGame({ stageId: 'child-1', seed: 1, now: 0 });
  paintStuckAfterK(g);
  const evs = [];
  g.subscribe(e => evs.push(e.type));
  g.select(idAt(g, 0, 0), 0);
  const ev = g.select(idAt(g, 5, 0), 0);
  assert.equal(ev.type, 'matched');
  assert.deepEqual(evs, ['selected', 'matched', 'stuck']);
  assert.equal(g.getState().status, 'playing');
  assert.equal(g.getState().stuck, true);
  assert.equal(g.getState().availableMatches, 0);
  assert.equal(g.shuffle(0).type, 'shuffled');
  assert.ok(g.getState().availableMatches > 0);

  // 셔플 0, 되돌리기 불가 → noMoves 패배
  const h = createGame({ stageId: 'child-1', seed: 1, now: 0 });
  paintStuckAfterK(h);
  h.shufflesLeft = 0; h.undosLeft = 0;
  const hev = [];
  h.subscribe(e => hev.push(e));
  h.select(idAt(h, 0, 0), 0);
  h.select(idAt(h, 5, 0), 0);
  assert.deepEqual(hev.map(e => e.type), ['selected', 'matched', 'stuck', 'lost']);
  assert.equal(hev.at(-1).reason, 'noMoves');
  const hs = h.getState();
  assert.deepEqual([hs.status, hs.lostReason], ['lost', 'noMoves']);
  assert.deepEqual(h.select(idAt(h, 1, 0), 0), { type: 'ignored', action: 'select' });

  // 끝까지 풀면 won (여러 스테이지)
  for (const stageId of ['kid-2', 'child-8', 'adult-6']) {
    const w = createGame({ stageId, seed: 11, now: 0 });
    solveAll(w);
    const ws = w.getState();
    assert.equal(ws.status, 'won', stageId);
    assert.equal(ws.remainingPairs, 0);
    assert.ok(ws.result && ws.result.stageId === stageId);
  }
});

test('A7 timeout 패배와 일시정지 중 시간 정지', () => {
  const g = createGame({ stageId: 'adult-1', seed: 1, timeLimitSec: 300, now: 0 });
  assert.equal(g.getState().timeLimitMs, 300000);
  assert.equal(g.tick(299999), null);
  assert.equal(g.getState().remainingMs, 1);
  g.pause(100000 + 199999); // 이미 299999까지 흘렀으므로 경과 그대로
  assert.equal(g.tick(1e9), null);
  assert.equal(g.getState().elapsedMs, 299999);
  g.resume(1e9);
  const evs = [];
  g.subscribe(e => evs.push(e));
  assert.equal(g.tick(1e9 + 0), null);
  const ev = g.tick(1e9 + 1);
  assert.deepEqual(ev, { type: 'lost', reason: 'timeout' });
  assert.deepEqual(evs, [ev]);
  const st = g.getState();
  assert.deepEqual([st.status, st.lostReason, st.remainingMs], ['lost', 'timeout', 0]);

  // 시간이 지난 뒤 조작하면 그 조작 대신 timeout
  const h = createGame({ stageId: 'adult-2', seed: 1, timeLimitSec: 600, now: 0 });
  assert.deepEqual(h.select('t0', 600000), { type: 'lost', reason: 'timeout' });

  // 허용되지 않은 값과 adult가 아닌 연령은 제한 없음
  assert.equal(createGame({ stageId: 'adult-1', timeLimitSec: 123 }).getState().timeLimitMs, null);
  assert.equal(createGame({ stageId: 'child-1', timeLimitSec: 300 }).getState().timeLimitMs, null);
});

test('A7 kid: 자동 셔플, 패배 없음', () => {
  const g = createGame({ stageId: 'kid-1', seed: 1, now: 0 });
  // 4x4에서 시작부터 막힌 배치: 양 끝 8장이 모두 다른 그림
  const e = IDS;
  const rows = [[e[0], e[2], e[3], e[1]], [e[2], e[0], e[1], e[3]], [e[4], e[6], e[7], e[5]], [e[6], e[4], e[5], e[7]]];
  paint(g, (x, y) => rows[y][x]);
  assert.equal(g.getState().stuck, true);
  const before = g.getState();
  const events = g._afterBoardChange([]); // 보드가 바뀐 직후 처리 (4x4 평면에서는 매칭으로 막힘이 생기지 않아 내부 함수로 확인)
  assert.deepEqual(events, [{ type: 'shuffled', auto: true }]);
  const st = g.getState();
  assert.equal(st.status, 'playing');
  assert.equal(st.stuck, false);
  assert.equal(st.shufflesLeft, null);
  st.tiles.forEach((t, i) => assert.deepEqual([t.x, t.y, t.removed], [before.tiles[i].x, before.tiles[i].y, before.tiles[i].removed]));
  assert.ok(Array.isArray(solveBoard(st.tiles)));

  // kid는 시간 제한이 없고, 실수해도 패배하지 않음
  const k = createGame({ stageId: 'kid-4', seed: 3, timeLimitSec: 300, now: 0 });
  assert.equal(k.getState().timeLimitMs, null);
  for (let i = 0; i < 20; i++) {
    const mm = findMismatch(k.getState());
    if (!mm) break;
    k.select(mm[0], i * 1e6); k.select(mm[1], i * 1e6);
  }
  assert.equal(k.tick(1e12), null);
  assert.equal(k.getState().status, 'playing');
  assert.equal(k.getState().score, 0);
  solveAll(k, 1e12);
  assert.equal(k.getState().status, 'won');
  assert.equal(k.getState().result.stars, 3);
});

test('A8 스냅샷 → 복원 → 같은 상태(paused)', () => {
  const g = createGame({ stageId: 'child-7', seed: 42, now: 0, unlockedDinoIds: ['parasaurolophus'] });
  const sol = solveBoard(g.getState().tiles);
  for (const [a, b] of sol.slice(0, 3)) { g.select(`t${a}`, 1000); g.select(`t${b}`, 2000); }
  g.hint(3000);
  g.select(findPair(g.getState())[0], 3500);
  const snap = JSON.parse(JSON.stringify(g.toSnapshot()));
  const r = restoreGame(snap, { now: 50000 });
  assert.ok(r);
  const a = g.getState(), b = r.getState();
  assert.equal(b.status, 'paused');
  assert.deepEqual({ ...b, status: a.status }, a);

  // 복원한 게임은 이어서 같은 결과를 낸다 (난수 상태 포함)
  r.resume(50000);
  assert.equal(r.getState().elapsedMs, a.elapsedMs);
  g.shuffle(3500); r.shuffle(50000);
  assert.deepEqual(r.getState().tiles, g.getState().tiles);
  r.tick(51000);
  assert.equal(r.getState().elapsedMs, a.elapsedMs + 1000);

  // 잘못된 스냅샷
  assert.equal(restoreGame(null), null);
  assert.equal(restoreGame({}), null);
  assert.equal(restoreGame('x'), null);
  assert.equal(restoreGame({ ...snap, stageId: 'zzz' }), null);
  assert.equal(restoreGame({ ...snap, tiles: snap.tiles.slice(1) }), null);
  assert.equal(restoreGame({ ...snap, tiles: snap.tiles.map((t, i) => (i === 0 ? { ...t, type: 'unicorn' } : t)) }), null);
  assert.equal(restoreGame({ ...snap, status: 'won' }), null);
  assert.equal(restoreGame({ ...snap, hintsLeft: 99 }), null);
  assert.equal(restoreGame({ ...snap, history: [{ tileIds: ['t0', 'bad'] }] }), null);
});

test('restart: 같은 스테이지, 새 시드, 초기화', () => {
  const g = createGame({ stageId: 'child-2', seed: 8, now: 0 });
  const before = g.getState().tiles.map(t => t.type).join();
  const [p, q] = findPair(g.getState());
  g.select(p, 0); g.select(q, 0);
  const evs = [];
  g.subscribe(e => evs.push(e.type));
  assert.deepEqual(g.restart(500), { type: 'restarted' });
  assert.deepEqual(evs, ['restarted']);
  const st = g.getState();
  assert.deepEqual([st.stageId, st.status, st.score, st.moves, st.remainingPairs, st.elapsedMs], ['child-2', 'playing', 0, 0, 18, 0]);
  assert.notEqual(st.tiles.map(t => t.type).join(), before);
  assert.throws(() => createGame({ stageId: 'nope' }));
});
