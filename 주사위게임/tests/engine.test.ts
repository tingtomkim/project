import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS } from '../client/characters/characters.ts';
import { BAD, BALANCE, CHAR_IDS, MAPS } from '../shared/balance.ts';
import { act, createGame, currentPlayer } from '../shared/engine.ts';
import { generateMap, isCompletable } from '../shared/map.ts';
import type { Difficulty, GameEvent, GameState, MapType, Mode, TileKind } from '../shared/types.ts';

const DIFF: Difficulty[] = ['easy', 'normal', 'hard', 'extreme'];
/** 원하는 칸만 있는 일자 맵 */
function game(tiles: Record<number, TileKind> = {}, n = 1, mode: Mode = 'toilet', len = 60): GameState {
  const s = createGame({ mode, difficulty: 'normal', mapType: 'short', seed: 1, seats: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, charId: 'trex', stage: 0, bot: false })) });
  s.map.tiles = Array.from({ length: len }, (_, i) => ({ kind: tiles[i] ?? (i === 0 ? 'start' : i === len - 1 ? 'goal' : 'normal'), x: i, z: 0, to: tiles[i] === 'slide' ? i + 4 : undefined })); return s;
}
/** 정해진 주사위. 뒤의 값은 칸 효과용 난수 */
const die = (d: number, ...more: number[]) => { const q = [(d - .5) / 6, ...more]; return () => q.shift() ?? 0; };
const has = (ev: GameEvent[], t: string) => ev.filter(e => e.t === t);

test('1. 주사위는 1~6만, 골고루 나온다', () => {
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 12000; i++) { const e = act(game(), 'p0', Math.random)!.find(e => e.t === 'roll') as any; assert.ok(Number.isInteger(e.value) && e.value >= 1 && e.value <= 6); c[e.value]++; }
  for (let d = 1; d <= 6; d++) assert.ok(c[d] > 1700 && c[d] < 2300, `${d}: ${c[d]}`);
});
test('2·3. 나온 수만큼 이동하고 게이지가 표대로 오른다', () => { for (let d = 1; d <= 6; d++) { const s = game(); act(s, 'p0', die(d)); assert.equal(s.players[0].pos, d); assert.equal(s.players[0].urge, BALANCE.urge.dice[d]); } });
test('6. 게이지 100이면 즉시 실패', () => { const s = game(); s.players[0].urge = 95; const ev = act(s, 'p0', die(1))!; assert.equal(s.players[0].status, 'out'); assert.equal(s.players[0].urge, 100); assert.ok(s.over && !s.winner); assert.equal(has(ev, 'out').length, 1); });
test('7. 화장실에 도착하면 승리 (넘쳐도 도착, 100이 되는 턴이어도 도착이 우선)', () => { const s = game({}, 1, 'toilet', 10); s.players[0].pos = 6; s.players[0].urge = 99; act(s, 'p0', die(6)); assert.equal(s.winner, 'p0'); });
test('8. 하수구에 빠지면 시작 위치로, 게이지 페널티', () => { const s = game({ 3: 'sewer' }); act(s, 'p0', die(3)); assert.equal(s.players[0].pos, 0); assert.equal(s.players[0].urge, BALANCE.urge.dice[3] + BALANCE.urge.sewer); });
test('9. 악어를 밟으면 정확히 2턴 쉬고 그동안 게이지가 오른다', () => {
  const s = game({ 3: 'croc' }, 2); act(s, 'p0', die(3)); let skips = 0;
  for (let i = 0; i < 3; i++) { assert.equal(currentPlayer(s).id, i < 3 ? 'p1' : 'p0'); skips += has(act(s, 'p1', die(6))!, 'skip').length; if (skips === 2) break; }
  assert.equal(skips, 2); assert.equal(s.players[0].urge, BALANCE.urge.dice[3] + 2 * BALANCE.urge.stopped);
  if (currentPlayer(s).id === 'p1') act(s, 'p1', die(6));
  assert.equal(currentPlayer(s).id, 'p0'); assert.equal(s.players[0].stop, 0);
});
test('10. 말·미끄럼틀은 더 간다', () => { const s = game({ 3: 'horse' }); act(s, 'p0', die(3)); assert.equal(s.players[0].pos, 3 + BALANCE.horse.move); const q = game({ 3: 'slide' }); act(q, 'p0', die(3)); assert.equal(q.players[0].pos, 7); });
test('함정·방어막·무적', () => {
  const s = game({ 5: 'trap' }); act(s, 'p0', die(5)); assert.equal(s.players[0].pos, 2);
  const q = game({ 5: 'sewer' }); q.players[0].shield = 1; act(q, 'p0', die(5)); assert.equal(q.players[0].pos, 5); assert.equal(q.players[0].shield, 0);
  const r = game({ 5: 'croc' }); r.players[0].invincible = 2; act(r, 'p0', die(5)); assert.equal(r.players[0].stop, 0);
});
test('특별 이벤트: 자리 바꾸기', () => { const s = game({ 2: 'event' }, 2); s.players[1].pos = 9; act(s, 'p0', die(2, 0, 0)); assert.equal(s.players[0].pos, 9); assert.equal(s.players[1].pos, 2); });
test('행운 주사위는 큰 수를 쓰고 한 번만', () => { const s = game(); act(s, 'p0', die(2, 5.5 / 6), true); assert.equal(s.players[0].pos, 6); assert.equal(s.players[0].lucky, 0); });
test('17. 차례가 아닌 사람은 굴릴 수 없다', () => { const s = game({}, 3); assert.equal(act(s, 'p1', die(3)), null); assert.equal(act(s, 'nobody', die(3)), null); act(s, 'p0', die(3)); assert.equal(act(s, 'p0', die(3)), null); });
test('상어: 매 라운드 다가오고, 잡히면 탈락, 거북이는 막아 준다', () => {
  const s = game({}, 1, 'shark'), f = s.shark!.pos; act(s, 'p0', die(6)); assert.ok(s.shark!.pos > f);
  const q = game({}, 1, 'shark'); q.shark!.pos = 0; q.players[0].pos = 0; act(q, 'p0', die(1)); assert.equal(q.players[0].status, 'out'); assert.ok(q.over);
  const r = game({ 1: 'turtle' }, 1, 'shark'); r.shark!.pos = 0; act(r, 'p0', die(1)); assert.equal(r.players[0].status, 'play'); assert.ok(r.shark!.pos < 1);
});
test('바다 장애물: 바위는 멈추고 소용돌이는 뒤로, 해파리는 쉰다', () => {
  const s = game({ 3: 'rock' }, 1, 'shark'); act(s, 'p0', die(6)); assert.equal(s.players[0].pos, 3);
  const q = game({ 6: 'whirl' }, 1, 'shark'); act(q, 'p0', die(6)); assert.equal(q.players[0].pos, 6 - BALANCE.sea.whirlBack);
  const r = game({ 6: 'jelly' }, 1, 'shark'); assert.equal(has(act(r, 'p0', die(6))!, 'skip').length, 1);
});
test('11·12. 랜덤 맵: 다양하고, 겹치지 않고, 모두 완주 가능하고, 시드로 재현된다', () => {
  const seen = new Set<string>(); let n = 0;
  for (const mode of ['toilet', 'shark'] as Mode[]) for (const d of DIFF) for (const type of ['random', ...Object.keys(MAPS)] as (MapType | 'random')[]) for (let seed = 0; seed < 60; seed++) {
    const m = generateMap(mode, d, type, seed * 7919), j = JSON.stringify(m.tiles); n++; seen.add(j);
    assert.equal(JSON.stringify(generateMap(mode, d, type, seed * 7919).tiles), j);
    assert.ok(isCompletable(m)); assert.equal(new Set(m.tiles.map(t => `${t.x},${t.z}`)).size, m.tiles.length);
    let run = 0; for (const t of m.tiles) { run = BAD.includes(t.kind) ? run + 1 : 0; assert.ok(run <= 3); if (t.to) assert.ok(t.to < m.tiles.length - 1); }
    for (const k of BALANCE.always[mode]) assert.ok(m.tiles.some(t => t.kind === k), `${k} 없음`);
  }
  assert.ok(seen.size > n * .75, `${seen.size}/${n}`);
});
test('모든 판은 반드시 끝난다', () => { for (let i = 0; i < 3000; i++) { const s = createGame({ mode: i % 2 ? 'toilet' : 'shark', difficulty: DIFF[i % 4], mapType: 'random', seed: i, seats: Array.from({ length: 1 + i % 4 }, (_, k) => ({ id: 'p' + k, name: 'P', charId: 'trex', stage: 0, bot: false })) }); let k = 0; while (!s.over && k++ < 500) assert.ok(act(s, currentPlayer(s).id, Math.random)); assert.ok(s.over); } });
test('캐릭터 20종 목록이 서버와 같다', () => assert.deepEqual(CHARACTERS.map(c => c.id), CHAR_IDS));
