/**
 * 게임 규칙 엔진. 화면·통신과 무관한 순수 규칙이라 서버(온라인)와 브라우저(혼자 하기)가 똑같이 쓴다.
 * act() 가 상태를 바꾸고, 화면이 재생할 사건 목록(GameEvent[])을 돌려준다.
 */
import { BALANCE as B } from './balance.ts';
import { josa } from './josa.ts';
import { generateMap } from './map.ts';
import type { Difficulty, GameEvent, GameState, MapType, Mode, MoveHow, OutCause, Player, TileKind } from './types.ts';

export type Rnd = () => number;
export interface Seat { id: string; name: string; charId: string; stage: number; bot: boolean }

export function createGame(o: { mode: Mode; difficulty: Difficulty; mapType: MapType | 'random'; seed: number; seats: Seat[] }): GameState {
  return {
    mode: o.mode, difficulty: o.difficulty, map: generateMap(o.mode, o.difficulty, o.mapType, o.seed),
    players: o.seats.map(s => ({ ...s, pos: 0, urge: 0, stop: 0, shield: 0, invincible: 0, safe: 0, diceBonus: 0, lucky: B.luckyPerGame, status: 'play' })),
    current: 0, turn: 1, round: 1, over: false, winner: null,
    shark: o.mode === 'shark' ? { pos: -B.difficulty[o.difficulty].shark.gap } : null,
  };
}
export const currentPlayer = (s: GameState): Player => s.players[s.current];

/** 지금 차례인 사람이 주사위를 굴린다. 차례가 아니면 null */
export function act(s: GameState, pid: string, rnd: Rnd, lucky = false): GameEvent[] | null {
  const p = currentPlayer(s);
  if (s.over || !p || p.id !== pid || p.status !== 'play') return null;
  const ev: GameEvent[] = [], D = B.difficulty[s.difficulty], last = s.map.tiles.length - 1;
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

  const die = int(1, 6); let value = die, pair: [number, number] | undefined;
  if (lucky && p.lucky > 0) { p.lucky--; const d2 = int(1, 6); pair = [die, d2]; value = Math.max(die, d2); }
  const bonus = p.diceBonus; p.diceBonus = 0;
  ev.push({ t: 'roll', p: p.id, value, pair, bonus });

  // 이동. 바위는 지나갈 수 없어 그 자리에서 멈춘다.
  let to = Math.min(last, p.pos + value + bonus);
  for (let k = p.pos + 1; k < to; k++) if (s.map.tiles[k].kind === 'rock') {
    if (p.shield || p.invincible) { if (!p.invincible) p.shield--; ev.push({ t: 'block', p: p.id, kind: 'rock' }); } else { to = k; break; }
  }
  move(s, ev, p, to, 'walk');
  land(s, ev, p, rnd);

  const arrived = p.pos >= last;
  if (s.mode === 'toilet') addUrge(ev, p, Math.round(B.urge.dice[value] * D.urgeMul));
  if (s.mode === 'toilet' && p.urge >= 100 && !(arrived && B.urge.arriveWins)) knockOut(ev, p, 'urge');
  else if (arrived) { p.status = 'win'; s.over = true; s.winner = p.id; ev.push({ t: 'win', p: p.id }); return ev; }
  // 사건 칸에서 다른 사람이 도착점까지 밀려 가는 일은 없다(자리 바꾸기는 도착 전 칸끼리만)
  if (p.invincible) p.invincible--;
  if (p.safe) p.safe--;
  nextTurn(s, ev);
  return ev;
}

/** 나간 사람을 게임에서 뺀다 */
export function leaveGame(s: GameState, pid: string): GameEvent[] {
  const p = s.players.find(q => q.id === pid), ev: GameEvent[] = [];
  if (!p || p.status !== 'play' || s.over) return ev;
  const mine = currentPlayer(s) === p;
  knockOut(ev, p, 'leave');
  if (mine) nextTurn(s, ev); else if (!s.players.some(q => q.status === 'play')) s.over = true;
  return ev;
}

function move(s: GameState, ev: GameEvent[], p: Player, to: number, how: MoveHow) {
  to = Math.max(0, Math.min(s.map.tiles.length - 1, to));
  if (to === p.pos) return;
  ev.push({ t: 'move', p: p.id, from: p.pos, to, how }); p.pos = to;
}
function addUrge(ev: GameEvent[], p: Player, d: number) {
  const from = p.urge; p.urge = Math.max(0, Math.min(100, p.urge + d));
  if (p.urge !== from) ev.push({ t: 'urge', p: p.id, from, to: p.urge });
}
function halt(ev: GameEvent[], p: Player, turns: number) { p.stop += turns; ev.push({ t: 'stop', p: p.id, turns: p.stop }); }
function knockOut(ev: GameEvent[], p: Player, cause: OutCause) { p.status = 'out'; ev.push({ t: 'out', p: p.id, cause }); }

/** 도착한 칸의 효과. 효과로 옮겨진 칸의 효과는 다시 일어나지 않는다. */
function land(s: GameState, ev: GameEvent[], p: Player, rnd: Rnd) {
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const tile = s.map.tiles[p.pos], k = tile.kind, scale = B.difficulty[s.difficulty].urgeMul, toilet = s.mode === 'toilet';
  const say = (text: string) => ev.push({ t: 'tile', p: p.id, kind: k as TileKind, text });
  /** 방어막·무적이면 장애물을 막는다 */
  const bad = () => {
    if (p.invincible > 0) { ev.push({ t: 'block', p: p.id, kind: k }); return false; }
    if (p.shield > 0) { p.shield--; ev.push({ t: 'block', p: p.id, kind: k }); return false; }
    return true;
  };
  switch (k) {
    case 'sewer': if (bad()) { say('하수구에 풍덩! 처음으로 돌아가요'); move(s, ev, p, B.sewer.to, 'fall'); addUrge(ev, p, Math.round(B.urge.sewer * scale)); } break;
    case 'croc': if (bad()) { say(`악어가 덥석! ${B.croc.stop}턴 동안 못 움직여요`); halt(ev, p, B.croc.stop); } break;
    case 'trap': if (bad()) { say(`바나나 함정! ${B.trap.back}칸 뒤로 미끄러져요`); move(s, ev, p, p.pos - B.trap.back, 'back'); if (B.trap.stop) halt(ev, p, B.trap.stop); addUrge(ev, p, Math.round(B.urge.trap * scale)); } break;
    case 'horse': say(`말을 탔어요! ${B.horse.move}칸 더 달려요`); move(s, ev, p, p.pos + B.horse.move, 'horse'); break;
    case 'slide': say('슝~ 미끄럼틀!'); move(s, ev, p, tile.to!, 'slide'); break;
    case 'short': say('비밀 지름길 발견!'); move(s, ev, p, tile.to!, 'short'); break;
    case 'ice': { const d = int(B.ice.move[0], B.ice.move[1]); say(`미끌미끌! ${d}칸 미끄러져요`); move(s, ev, p, p.pos + d, 'ice'); break; }
    case 'jelly': if (bad()) { say('해파리에 찌릿! 한 턴 쉬어요'); halt(ev, p, B.sea.jellyStop); } break;
    case 'whirl': if (bad()) { say(`소용돌이! ${B.sea.whirlBack}칸 뒤로 밀려나요`); move(s, ev, p, p.pos - B.sea.whirlBack, 'whirl'); } break;
    case 'rock': say('바위에 쿵! 여기서 멈춰요'); break;
    case 'boat': say(`보트를 탔어요! ${B.sea.boat}칸 더 가요`); move(s, ev, p, p.pos + B.sea.boat, 'boat'); break;
    case 'dolphin': say(`돌고래 친구! ${B.sea.dolphin}칸 더 가요`); move(s, ev, p, p.pos + B.sea.dolphin, 'dolphin'); break;
    case 'turtle': say('바다거북이 상어를 막아 줘요'); p.safe = B.sea.turtleSafe + 1; ev.push({ t: 'gain', p: p.id, what: 'safe' }); break;
    case 'drift': say('떠다니는 통나무 지름길!'); move(s, ev, p, tile.to!, 'drift'); break;
    case 'bonus': {
      const q = int(0, 3);
      if (q === 0) {
        if (toilet) { say('휴~ 배가 조금 편해졌어요'); addUrge(ev, p, -B.urge.relief); }
        else { say('상어가 물고기에 한눈을 팔아요'); const f = s.shark!.pos; s.shark!.pos -= B.bonus.sharkBack; ev.push({ t: 'shark', from: f, to: s.shark!.pos }); }
      } else if (q === 1) { say(`힘이 불끈! ${B.bonus.move}칸 더 가요`); move(s, ev, p, p.pos + B.bonus.move, 'run'); }
      else if (q === 2) { say(`다음 주사위에 +${B.bonus.dice}!`); p.diceBonus = B.bonus.dice; ev.push({ t: 'gain', p: p.id, what: 'dice' }); }
      else { say('방어막! 장애물을 한 번 막아 줘요'); p.shield++; ev.push({ t: 'gain', p: p.id, what: 'shield' }); }
      break;
    }
    case 'event': {
      const others = s.players.filter(o => o !== p && o.status === 'play'), o = others[int(0, Math.max(0, others.length - 1))];
      const q = o ? int(0, 3) : int(3, 4);
      if (q === 0) { say(`${josa(o.name, '과', '와')} 자리 바꾸기!`); const a = p.pos, b = o.pos; move(s, ev, p, b, 'swap'); move(s, ev, o, a, 'swap'); }
      else if (q === 1) { say(`방귀 공격! ${o.name} ${B.event.push}칸 뒤로`); move(s, ev, o, o.pos - B.event.push, 'back'); }
      else if (q === 2) { say(`${o.name}에게 껌을 붙였어요! 한 턴 쉬기`); halt(ev, o, B.event.stop); }
      else if (q === 3) { say(`무적! ${B.event.invincible}턴 동안 장애물 무시`); p.invincible = B.event.invincible + 1; ev.push({ t: 'gain', p: p.id, what: 'invincible' }); }
      else { say(`바람이 밀어 줘요! ${B.event.move}칸 더`); move(s, ev, p, p.pos + B.event.move, 'run'); }
      break;
    }
  }
}

/** 다음 사람에게 차례를 넘긴다. 쉬는 사람은 건너뛰고(게이지는 오른다), 한 바퀴가 끝나면 상어가 움직인다. */
function nextTurn(s: GameState, ev: GameEvent[]) {
  for (;;) {
    if (!s.players.some(p => p.status === 'play')) { s.over = true; return; }
    s.current++;
    if (s.current >= s.players.length) { s.current = 0; s.round++; if (s.shark) moveShark(s, ev); if (!s.players.some(p => p.status === 'play')) { s.over = true; return; } }
    const p = currentPlayer(s);
    if (p.status !== 'play') continue;
    s.turn++;
    if (p.stop > 0) {
      p.stop--; ev.push({ t: 'skip', p: p.id, left: p.stop });
      if (s.mode === 'toilet') { addUrge(ev, p, Math.round(B.urge.stopped * B.difficulty[s.difficulty].urgeMul)); if (p.urge >= 100) knockOut(ev, p, 'urge'); }
      if (p.invincible) p.invincible--;
      if (p.safe) p.safe--;
      continue;
    }
    ev.push({ t: 'turn', p: p.id });
    return;
  }
}
function moveShark(s: GameState, ev: GameEvent[]) {
  const C = B.difficulty[s.difficulty].shark, k = s.shark!, from = k.pos;
  let to = from + Math.min(C.max, C.speed + C.accel * (s.round - 2));
  // 거북이·무적인 사람에게 닿으면 튕겨 나간다
  const hit = s.players.filter(p => p.status === 'play' && p.pos <= to).sort((a, b) => a.pos - b.pos);
  const guard = hit.find(p => p.safe > 0 || p.invincible > 0);
  if (guard) to = Math.max(from, guard.pos);
  k.pos = to; ev.push({ t: 'shark', from, to });
  for (const p of hit) if (p.pos <= to && !(p.safe > 0 || p.invincible > 0)) knockOut(ev, p, 'shark');
  if (guard) { guard.safe = 0; ev.push({ t: 'guard', p: guard.id }); k.pos = guard.pos - B.sea.guardKnockback; ev.push({ t: 'shark', from: to, to: k.pos }); }
}

/** 컴퓨터 친구의 행운 주사위 사용 판단 */
export const botLucky = (s: GameState) => { const p = currentPlayer(s); return p.lucky > 0 && (s.shark ? p.pos - s.shark.pos < 4.5 : p.urge > 45); };
/** 상어 상태 1(멀리)~5(공격) */
export const sharkLevel = (dist: number) => dist > 8 ? 1 : dist > 5.2 ? 2 : dist > 3.4 ? 3 : dist > 1.5 ? 4 : 5;
