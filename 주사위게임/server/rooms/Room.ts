/** Node 서버용 방: 규칙은 shared/room.ts 의 RoomCore, 여기서는 WebSocket 연결만 잇는다. */
import { randomBytes, randomInt } from 'node:crypto';
import type { WebSocket } from 'ws';
import { RoomCore, newRoom } from '../../shared/room.ts';
import type { ClientMsg, ServerMsg } from '../../shared/types.ts';

export interface Member { id: string; token: string; ws: WebSocket | null }
/** 예측할 수 없는 난수: 주사위는 서버에서만 정한다 */
const dice = { rnd: () => randomInt(0x7fffffff) / 0x7fffffff, int: (n: number) => randomInt(n) };
export const tell = (ws: WebSocket | null, m: ServerMsg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

export class Room {
  code: string; members: Member[] = []; core: RoomCore;
  constructor(code: string) {
    this.code = code;
    const ws = (id: string) => this.members.find(m => m.id === id)?.ws ?? null;
    this.core = new RoomCore(newRoom(code), { all: m => { for (const p of this.members) tell(p.ws, m); }, to: (id, m) => tell(ws(id), m) }, dice);
  }
  get joinable() { return this.core.joinable; }
  get isPlaying() { return this.core.d.playing; }

  join(ws: WebSocket, m: { name: string; charId: string; stage: number }): Member | null {
    const p: Member = { id: 'p' + randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'), ws };
    this.members.push(p);
    if (!this.core.join(p.id, m)) { this.members.pop(); return null; }
    this.hello(p); return p;
  }
  resume(ws: WebSocket, token: string): Member | null {
    const p = this.members.find(q => q.token === token); if (!p) return null;
    const old = p.ws; p.ws = ws; if (old && old !== ws) old.close(4000, 'replaced');
    this.hello(p); this.core.online(p.id, true); return p;
  }
  private hello(p: Member) { const d = this.core.d; tell(p.ws, { t: 'welcome', id: p.id, token: p.token, room: this.core.info, game: d.playing ? d.game : null }); }
  /** 연결만 끊김: 자리는 남겨 둔다 */
  lost(p: Member, ws: WebSocket) { if (p.ws !== ws) return; p.ws = null; this.core.online(p.id, false); }
  leave(p: Member) { this.members = this.members.filter(q => q !== p); this.core.leave(p.id); }
  handle(p: Member, m: ClientMsg) { this.core.handle(p.id, m); }
  /** 방을 지워야 하면 true */
  tick(now = Date.now()) {
    const gone = this.core.tick(now), ids = new Set(this.core.d.seats.map(s => s.id));
    this.members = this.members.filter(m => ids.has(m.id));
    return gone;
  }
}
