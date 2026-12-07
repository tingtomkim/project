/** 방 하나: 대기실 + 진행 중인 게임. 게임 상태는 여기(서버)에만 진짜가 있다. */
import { randomBytes, randomInt } from 'node:crypto';
import type { WebSocket } from 'ws';
import { BALANCE, CHAR_IDS, DIFFS, MAPS, MODES } from '../../shared/balance.ts';
import { act, createGame, currentPlayer, leaveGame } from '../../shared/engine.ts';
import type { ClientMsg, Difficulty, GameEvent, GameState, MapType, Mode, RoomInfo, ServerMsg } from '../../shared/types.ts';

export interface Member { id: string; token: string; name: string; charId: string; stage: number; ready: boolean; ws: WebSocket | null; lostAt: number }
const O = BALANCE.online;
/** 예측할 수 없는 0~1 난수: 주사위는 서버에서만 정한다 */
const rnd = () => randomInt(0x7fffffff) / 0x7fffffff;
const clean = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 10) || '친구';
const charOf = (s: unknown) => CHAR_IDS.includes(s as string) ? s as string : 'trex';
const stageOf = (n: unknown) => Number.isInteger(n) ? Math.max(0, Math.min(4, n as number)) : 0;
export const tell = (ws: WebSocket | null, m: ServerMsg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

export class Room {
  code: string; members: Member[] = []; host = ''; mode: Mode = 'toilet'; difficulty: Difficulty = 'easy'; mapType: MapType | 'random' = 'random';
  game: GameState | null = null; emptyAt = 0; private playing = false; private deadline = 0; private startedAt = 0;
  constructor(code: string) { this.code = code; }

  get info(): RoomInfo { return { code: this.code, host: this.host, mode: this.mode, difficulty: this.difficulty, mapType: this.mapType, playing: this.playing, players: this.members.map(m => ({ id: m.id, name: m.name, charId: m.charId, stage: m.stage, ready: m.ready, online: !!m.ws })) }; }
  private all(m: ServerMsg) { for (const p of this.members) tell(p.ws, m); }
  private changed() { this.all({ t: 'room', room: this.info }); }
  get joinable() { return !this.playing && this.members.length < 4; }
  get isPlaying() { return this.playing; }

  join(ws: WebSocket, m: { name: string; charId: string; stage: number }): Member {
    const p: Member = { id: 'p' + randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'), name: clean(m.name), charId: charOf(m.charId), stage: stageOf(m.stage), ready: false, ws, lostAt: 0 };
    this.members.push(p); this.host ||= p.id; this.hello(p); this.changed(); return p;
  }
  resume(ws: WebSocket, token: string): Member | null {
    const p = this.members.find(q => q.token === token); if (!p) return null;
    const old = p.ws; p.ws = ws; p.lostAt = 0; if (old && old !== ws) old.close(4000, 'replaced');
    this.hello(p); this.changed(); return p;
  }
  private hello(p: Member) { this.emptyAt = 0; tell(p.ws, { t: 'welcome', id: p.id, token: p.token, room: this.info, game: this.playing ? this.game : null }); }
  /** 연결만 끊김: 자리는 남겨 둔다 */
  lost(p: Member, ws: WebSocket) { if (p.ws !== ws) return; p.ws = null; p.lostAt = Date.now(); if (this.playing && this.game && currentPlayer(this.game)?.id === p.id) this.deadline = Math.min(this.deadline, Date.now() + O.awaySec * 1000); this.changed(); }
  /** 방에서 나감 */
  leave(p: Member) {
    this.members = this.members.filter(q => q !== p);
    if (this.host === p.id) { this.host = (this.members.find(q => q.ws) ?? this.members[0])?.id ?? ''; }
    if (this.game && !this.game.over) { const ev = leaveGame(this.game, p.id); if (ev.length) this.publish(ev); }
    this.changed();
  }
  handle(p: Member, m: ClientMsg) {
    const host = p.id === this.host, no = (code: string, text: string) => tell(p.ws, { t: 'error', code, text });
    switch (m.t) {
      case 'char': if (this.playing) return; p.charId = charOf(m.charId); p.stage = stageOf(m.stage); return this.changed();
      case 'ready': if (this.playing) return; p.ready = m.ready === true; return this.changed();
      case 'options':
        if (!host || this.playing) return;
        if (Object.hasOwn(MODES, m.mode ?? '')) this.mode = m.mode!;
        if (Object.hasOwn(DIFFS, m.difficulty ?? '')) this.difficulty = m.difficulty!;
        if (m.mapType === 'random' || Object.hasOwn(MAPS, m.mapType ?? '')) this.mapType = m.mapType!;
        return this.changed();
      case 'start':
        if (!host) return no('host', '방장만 시작할 수 있어요.');
        if (this.playing && !this.game?.over) return;
        if (this.members.length < 2) return no('few', '두 명 이상 모여야 해요.');
        if (!this.members.every(q => q.id === this.host || q.ready)) return no('ready', '아직 준비하지 않은 친구가 있어요.');
        return this.start();
      case 'lobby': if (this.game?.over) { this.playing = false; this.game = null; } return this.changed();
      case 'roll': {
        const g = this.game; if (!this.playing || !g || g.over) return;
        // 차례와 턴 번호가 모두 맞아야 한다: 두 번 누르거나 여러 명이 동시에 눌러도 한 번만 처리된다
        if (currentPlayer(g).id !== p.id || m.turn !== g.turn) return no('turn', '지금은 차례가 아니에요.');
        return this.roll(p.id, m.lucky === true);
      }
    }
  }
  private start() {
    const seats = this.members.map(m => ({ id: m.id, name: m.name, charId: m.charId, stage: m.stage, bot: false }));
    for (let i = seats.length - 1; i > 0; i--) { const j = randomInt(i + 1); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    this.game = createGame({ mode: this.mode, difficulty: this.difficulty, mapType: this.mapType, seed: randomInt(0xffffffff), seats });
    this.playing = true; this.startedAt = Date.now(); for (const m of this.members) m.ready = false;
    this.wait(8); this.changed(); this.all({ t: 'game', game: this.game });
  }
  private roll(id: string, lucky: boolean) { const ev = act(this.game!, id, rnd, lucky); if (ev) this.publish(ev); }
  private publish(events: GameEvent[]) {
    const g = this.game!; this.wait(events.length * 1.3); this.all({ t: 'events', events, game: g });
    if (g.over) { this.playing = false; this.changed(); }
  }
  /** 다음 사람의 제한 시간. anim: 화면 연출에 걸리는 시간(초) */
  private wait(anim: number) { const g = this.game!, p = this.members.find(m => m.id === currentPlayer(g)?.id); this.deadline = Date.now() + (anim + (p?.ws ? O.turnSec : O.awaySec)) * 1000; }

  /** 1초마다: 시간 초과 자동 굴리기, 오래 끊긴 사람 정리. 방을 지워야 하면 true */
  tick(now = Date.now()): boolean {
    const g = this.game;
    if (this.playing && g && !g.over) {
      if (now - this.startedAt > O.gameSec * 1000) { g.over = true; this.publish([]); }
      else if (now > this.deadline) this.roll(currentPlayer(g).id, false);
    }
    if (!this.playing) for (const m of [...this.members]) if (!m.ws && now - m.lostAt > O.lobbyGraceSec * 1000) this.leave(m);
    if (this.members.some(m => m.ws)) this.emptyAt = 0; else this.emptyAt ||= now;
    return !this.members.length || (this.emptyAt > 0 && now - this.emptyAt > O.emptyRoomSec * 1000);
  }
}
