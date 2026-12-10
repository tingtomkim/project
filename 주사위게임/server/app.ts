/** HTTP(게임 화면 제공) + WebSocket(실시간 게임) */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMsg } from '../shared/types.ts';
import { type Member, type Room, tell } from './rooms/Room.ts';
import { RoomManager } from './rooms/RoomManager.ts';

const PAGE = new URL('../dist/index.html', import.meta.url);
export function createApp() {
  const rooms = new RoomManager();
  const http = createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health') return void res.end('ok');
    if (path !== '/' && path !== '/index.html') { res.statusCode = 404; return void res.end('not found'); }
    try { const html = await readFile(PAGE); res.setHeader('content-type', 'text/html; charset=utf-8'); res.setHeader('cache-control', 'no-cache'); res.end(html); }
    catch { res.statusCode = 503; res.end('run "npm run build" first'); }
  });
  const wss = new WebSocketServer({ server: http, maxPayload: 2048 });
  wss.on('connection', ws => session(ws, rooms));
  const alive = new WeakSet<WebSocket>();
  wss.on('connection', ws => { alive.add(ws); ws.on('pong', () => alive.add(ws)); });
  const ping = setInterval(() => { for (const ws of wss.clients) { if (!alive.has(ws)) { ws.terminate(); continue; } alive.delete(ws); ws.ping(); } }, 20000);
  const tick = setInterval(() => rooms.tick(), 1000);
  return { http, rooms, close() { clearInterval(ping); clearInterval(tick); for (const ws of wss.clients) ws.terminate(); wss.close(); http.close(); } };
}
function session(ws: WebSocket, rooms: RoomManager) {
  let room: Room | null = null, me: Member | null = null, count = 0, since = Date.now();
  const gone = (text: string) => tell(ws, { t: 'error', code: 'gone', text });
  ws.on('error', () => {});
  ws.on('message', data => {
    const now = Date.now(); if (now - since > 5000) { since = now; count = 0; } if (++count > 40) return void ws.close(4001, 'too many');
    let m: ClientMsg; try { m = JSON.parse(String(data)); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return tell(ws, { t: 'pong' });
    if (!room || !me) {
      if (m.t === 'create') { room = rooms.create(); if (!room) return tell(ws, { t: 'error', code: 'full', text: '지금은 방이 너무 많아요. 잠시 뒤에 해 주세요.' }); me = room.join(ws, m); }
      else if (m.t === 'join') {
        const r = rooms.get(m.code);
        if (!r) return tell(ws, { t: 'error', code: 'none', text: '그런 방이 없어요. 코드를 확인해 주세요.' });
        if (!r.joinable) return tell(ws, { t: 'error', code: 'busy', text: r.isPlaying ? '벌써 게임 중인 방이에요.' : '방이 꽉 찼어요. (최대 4명)' });
        me = r.join(ws, m); if (me) room = r;
      } else if (m.t === 'resume') { const r = rooms.get(m.code), p = r?.resume(ws, String(m.token)); if (!r || !p) return gone('방이 사라졌어요. 새로 만들어 주세요.'); room = r; me = p; }
      return;
    }
    if (m.t === 'leave') { const r = room, p = me; room = me = null; r.leave(p); return; }
    room.handle(me, m);
  });
  ws.on('close', () => { if (room && me) room.lost(me, ws); });
}
