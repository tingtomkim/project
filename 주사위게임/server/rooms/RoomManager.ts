import { randomInt } from 'node:crypto';
import { Room } from './Room.ts';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 I·O·0·1 제외
/** 방 목록 (메모리) */
export class RoomManager {
  rooms = new Map<string, Room>(); max = 500;
  create(): Room | null {
    if (this.rooms.size >= this.max) return null;
    for (;;) { const code = Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join(''); if (!this.rooms.has(code)) { const r = new Room(code); this.rooms.set(code, r); return r; } }
  }
  get(code: unknown) { return this.rooms.get(String(code).toUpperCase()); }
  tick() { for (const [c, r] of this.rooms) if (r.tick()) this.rooms.delete(c); }
}
