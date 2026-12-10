/** 방 하나의 규칙: 대기실 + 진행 중인 게임. 통신 방법과 무관하다.
 *  Node 서버(server/rooms/Room.ts)와 Firebase 방장 화면(client/net/Cloud.ts)이 함께 쓴다.
 *  data 는 JSON 으로 저장·복원할 수 있어, 방장이 바뀌어도 그대로 이어진다. */
import { BALANCE, CHAR_IDS, DIFFS, MAPS, MODES } from './balance.ts';
import { act, createGame, currentPlayer, leaveGame } from './engine.ts';
import type { ClientMsg, Difficulty, GameEvent, GameState, MapType, Mode, RoomInfo, ServerMsg } from './types.ts';

export interface Seat { id: string; name: string; charId: string; stage: number; ready: boolean; online: boolean; lostAt: number }
export interface RoomData {
  code: string; host: string; mode: Mode; difficulty: Difficulty; mapType: MapType | 'random';
  seats: Seat[]; game: GameState | null; playing: boolean; deadline: number; startedAt: number; emptyAt: number;
}
export interface RoomOut { all(m: ServerMsg): void; to(id: string, m: ServerMsg): void }
/** rnd: 0~1 난수, int(n): 0~n-1 정수 */
export interface Dice { rnd(): number; int(n: number): number }

const O = BALANCE.online;
export const cleanName = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 10) || '친구';
const charOf = (s: unknown) => CHAR_IDS.includes(s as string) ? s as string : 'trex';
const stageOf = (n: unknown) => Number.isInteger(n) ? Math.max(0, Math.min(4, n as number)) : 0;

export const newRoom = (code: string): RoomData => ({ code, host: '', mode: 'toilet', difficulty: 'easy', mapType: 'random', seats: [], game: null, playing: false, deadline: 0, startedAt: 0, emptyAt: 0 });

export class RoomCore {
  d: RoomData; private out: RoomOut; private dice: Dice;
  constructor(d: RoomData, out: RoomOut, dice: Dice) { this.d = d; this.out = out; this.dice = dice; }

  get info(): RoomInfo { const d = this.d; return { code: d.code, host: d.host, mode: d.mode, difficulty: d.difficulty, mapType: d.mapType, playing: d.playing, players: d.seats.map(s => ({ id: s.id, name: s.name, charId: s.charId, stage: s.stage, ready: s.ready, online: s.online })) }; }
  get joinable() { return !this.d.playing && this.d.seats.length < 4; }
  seat(id: string) { return this.d.seats.find(s => s.id === id); }
  private changed() { this.out.all({ t: 'room', room: this.info }); }

  /** 입장. 이미 있는 id 면 그 자리로 돌아온다 */
  join(id: string, m: { name?: unknown; charId?: unknown; stage?: unknown }): Seat | null {
    const old = this.seat(id); if (old) { this.online(id, true); return old; }
    if (!this.joinable) { this.out.to(id, { t: 'error', code: 'busy', text: this.d.playing ? '벌써 게임 중인 방이에요.' : '방이 꽉 찼어요. (최대 4명)' }); return null; }
    const s: Seat = { id, name: cleanName(m.name), charId: charOf(m.charId), stage: stageOf(m.stage), ready: false, online: true, lostAt: 0 };
    this.d.seats.push(s); this.d.host ||= id; this.d.emptyAt = 0; this.changed(); return s;
  }
  /** 연결이 끊기거나 돌아옴: 자리는 남겨 둔다 */
  online(id: string, on: boolean, now = Date.now()) {
    const s = this.seat(id); if (!s || s.online === on) return;
    s.online = on; s.lostAt = on ? 0 : now;
    const g = this.d.game;
    if (!on && this.d.playing && g && currentPlayer(g)?.id === id) this.d.deadline = Math.min(this.d.deadline, now + O.awaySec * 1000);
    if (on) this.d.emptyAt = 0;
    this.changed();
  }
  /** 방에서 나감 */
  leave(id: string) {
    const d = this.d; if (!this.seat(id)) return;
    d.seats = d.seats.filter(s => s.id !== id);
    if (d.host === id) d.host = (d.seats.find(s => s.online) ?? d.seats[0])?.id ?? '';
    if (d.game && !d.game.over) { const ev = leaveGame(d.game, id); if (ev.length) this.publish(ev); }
    this.changed();
  }
  handle(id: string, m: ClientMsg) {
    const d = this.d, p = this.seat(id); if (!p || !m || typeof m !== 'object') return;
    const host = id === d.host, no = (code: string, text: string) => this.out.to(id, { t: 'error', code, text });
    switch (m.t) {
      case 'char': if (d.playing) return; p.charId = charOf(m.charId); p.stage = stageOf(m.stage); return this.changed();
      case 'ready': if (d.playing) return; p.ready = m.ready === true; return this.changed();
      case 'options':
        if (!host || d.playing) return;
        if (Object.hasOwn(MODES, m.mode ?? '')) d.mode = m.mode!;
        if (Object.hasOwn(DIFFS, m.difficulty ?? '')) d.difficulty = m.difficulty!;
        if (m.mapType === 'random' || Object.hasOwn(MAPS, m.mapType ?? '')) d.mapType = m.mapType!;
        return this.changed();
      case 'start':
        if (!host) return no('host', '방장만 시작할 수 있어요.');
        if (d.playing && !d.game?.over) return;
        if (d.seats.length < 2) return no('few', '두 명 이상 모여야 해요.');
        if (!d.seats.every(q => q.id === d.host || q.ready)) return no('ready', '아직 준비하지 않은 친구가 있어요.');
        return this.start();
      case 'lobby': if (d.game?.over) { d.playing = false; d.game = null; } return this.changed();
      case 'roll': {
        const g = d.game; if (!d.playing || !g || g.over) return;
        // 차례와 턴 번호가 모두 맞아야 한다: 두 번 누르거나 여러 명이 동시에 눌러도 한 번만 처리된다
        if (currentPlayer(g).id !== id || m.turn !== g.turn) return no('turn', '지금은 차례가 아니에요.');
        return this.roll(id, m.lucky === true);
      }
    }
  }
  private start() {
    const d = this.d, seats = d.seats.map(m => ({ id: m.id, name: m.name, charId: m.charId, stage: m.stage, bot: false }));
    for (let i = seats.length - 1; i > 0; i--) { const j = this.dice.int(i + 1); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    d.game = createGame({ mode: d.mode, difficulty: d.difficulty, mapType: d.mapType, seed: this.dice.int(0xffffffff), seats });
    d.playing = true; d.startedAt = Date.now(); for (const m of d.seats) m.ready = false;
    this.wait(8); this.changed(); this.out.all({ t: 'game', game: d.game });
  }
  private roll(id: string, lucky: boolean) { const ev = act(this.d.game!, id, () => this.dice.rnd(), lucky); if (ev) this.publish(ev); }
  private publish(events: GameEvent[]) {
    const d = this.d, g = d.game!; this.wait(events.length * 1.3); this.out.all({ t: 'events', events, game: g });
    if (g.over) { d.playing = false; this.changed(); }
  }
  /** 다음 사람의 제한 시간. anim: 화면 연출에 걸리는 시간(초) */
  private wait(anim: number) { const d = this.d, p = this.seat(currentPlayer(d.game!)?.id ?? ''); d.deadline = Date.now() + (anim + (p?.online ? O.turnSec : O.awaySec)) * 1000; }

  /** 1초마다: 시간 초과 자동 굴리기, 오래 끊긴 사람 정리. 방을 지워야 하면 true */
  tick(now = Date.now()): boolean {
    const d = this.d, g = d.game;
    if (d.playing && g && !g.over) {
      if (now - d.startedAt > O.gameSec * 1000) { g.over = true; this.publish([]); }
      else if (now > d.deadline) this.roll(currentPlayer(g).id, false);
    }
    if (!d.playing) for (const s of [...d.seats]) if (!s.online && now - s.lostAt > O.lobbyGraceSec * 1000) this.leave(s.id);
    if (d.seats.some(s => s.online)) d.emptyAt = 0; else d.emptyAt ||= now;
    return !d.seats.length || (d.emptyAt > 0 && now - d.emptyAt > O.emptyRoomSec * 1000);
  }
}
