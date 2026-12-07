import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test, { after, before } from 'node:test';
import { WebSocket } from 'ws';
import { createApp } from '../server/app.ts';
import type { ClientMsg, GameState, ServerMsg } from '../shared/types.ts';

let app: ReturnType<typeof createApp>, url = '';
before(async () => { app = createApp(); await new Promise<void>(r => app.http.listen(0, r)); url = `ws://localhost:${(app.http.address() as AddressInfo).port}`; });
after(() => app.close());
class C {
  ws!: WebSocket; log: ServerMsg[] = []; id = ''; token = ''; code = ''; game: GameState | null = null; events = 0;
  async open() { this.ws = new WebSocket(url); this.ws.on('message', d => { const m = JSON.parse(String(d)) as ServerMsg; this.log.push(m); if (m.t === 'welcome') { this.id = m.id; this.token = m.token; this.code = m.room.code; this.game = m.game; } if (m.t === 'game') this.game = m.game; if (m.t === 'events') { this.game = m.game; this.events++; } }); await new Promise(r => this.ws.once('open', r)); return this; }
  send(m: ClientMsg | object) { this.ws.send(JSON.stringify(m)); }
  async until(f: () => unknown, what = '조건') { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise(r => setTimeout(r, 10)); } throw new Error('시간 초과: ' + what); }
  last<K extends ServerMsg['t']>(t: K) { return this.log.filter(m => m.t === t).at(-1) as Extract<ServerMsg, { t: K }> | undefined; }
}
async function room(n: number, mode = 'toilet') {
  const cs: C[] = []; const h = await new C().open(); h.send({ t: 'create', name: '방장', charId: 'trex', stage: 0 }); await h.until(() => h.code); cs.push(h); h.send({ t: 'options', mode, difficulty: 'easy' });
  for (let i = 1; i < n; i++) { const c = await new C().open(); c.send({ t: 'join', code: h.code.toLowerCase(), name: '친구' + i, charId: 'wolf', stage: 9 }); await c.until(() => c.id); c.send({ t: 'ready', ready: true }); cs.push(c); }
  await h.until(() => h.last('room')?.room.players.filter(p => p.ready).length === n - 1);
  h.send({ t: 'start' }); for (const c of cs) await c.until(() => c.game, 'game'); return cs;
}
const cur = (c: C) => c.game!.players[c.game!.current].id;

test('13·14. 4명이 한 판을 끝까지, 모두 같은 상태를 본다', async () => {
  for (const mode of ['toilet', 'shark']) {
    const cs = await room(4, mode); assert.equal(cs[0].last('room')!.room.players[1].stage, 4);
    for (let i = 0; i < 300 && !cs[0].game!.over; i++) { const g = cs[0].game!, c = cs.find(c => c.id === cur(cs[0]))!, n = cs[0].events; c.send({ t: 'roll', turn: g.turn, lucky: false }); for (const x of cs) await x.until(() => x.events > n, 'events'); for (const x of cs) assert.deepEqual(x.game, cs[0].game); await new Promise(r => setTimeout(r, 130)); }
    assert.ok(cs[0].game!.over); for (const c of cs) c.ws.close();
  }
});
test('17. 남의 차례·옛 턴·동시 클릭은 한 번만 처리된다 / 주사위 조작 불가', async () => {
  const cs = await room(3), g = cs[0].game!, turn = g.turn, who = cs.find(c => c.id === cur(cs[0]))!;
  for (const c of cs) for (let k = 0; k < 3; k++) c.send({ t: 'roll', turn, lucky: false, value: 6, pos: 99 });
  await new Promise(r => setTimeout(r, 200)); for (const c of cs) assert.equal(c.events, 1);
  assert.notEqual(cur(cs[0]), who.id); assert.ok(cs[0].game!.players.every(p => p.pos < 15)); for (const c of cs) c.ws.close();
});
test('16. 끊겼다가 돌아오면 하던 게임이 이어진다', async () => {
  const cs = await room(2), a = cs[1]; a.ws.terminate(); await cs[0].until(() => cs[0].last('room')?.room.players.some(p => !p.online));
  const b = await new C().open(); b.send({ t: 'resume', code: a.code, token: a.token }); await b.until(() => b.game); assert.equal(b.id, a.id); assert.deepEqual(b.game, cs[0].game);
  const x = await new C().open(); x.send({ t: 'resume', code: a.code, token: 'wrong' }); await x.until(() => x.last('error')); assert.equal(x.last('error')!.code, 'gone'); for (const c of [cs[0], b, x]) c.ws.close();
});
test('끊긴 사람 차례는 자동으로 굴리고, 나가면 게임에서 빠지고 방장이 넘어간다', async () => {
  const cs = await room(3), r = app.rooms.get(cs[0].code)!, n = cs[0].events; r.tick(Date.now() + 120e3); await cs[0].until(() => cs[0].events > n);
  cs[0].send({ t: 'leave' }); await cs[1].until(() => cs[1].last('room')?.room.host === cs[1].id); assert.equal(cs[1].game!.players.find(p => p.id === cs[0].id)!.status, 'out'); assert.notEqual(cur(cs[1]), cs[0].id); for (const c of cs) c.ws.close();
});
test('잘못된 입장·권한·메시지를 거절한다', async () => {
  const cs = await room(2); const x = await new C().open(); x.send({ t: 'join', code: 'ZZZZ', name: 'x' }); await x.until(() => x.last('error')); assert.equal(x.last('error')!.code, 'none');
  x.send({ t: 'join', code: cs[0].code, name: 'x' }); await x.until(() => x.last('error')?.code === 'busy'); x.ws.send('쓰레기'); x.ws.send('null'); x.send({ t: 'roll' });
  const h = await new C().open(); h.send({ t: 'create', name: '<b>긴이름긴이름긴이름긴이름', charId: 'hacker', stage: -5 }); await h.until(() => h.code); const p = h.last('room')!.room.players[0]; assert.ok(p.name.length <= 10 && !p.name.includes('<')); assert.equal(p.charId, 'trex'); assert.equal(p.stage, 0);
  h.send({ t: 'start' }); await h.until(() => h.last('error')?.code === 'few'); h.send({ t: 'options', difficulty: 'toString', mode: 'x' }); await new Promise(r => setTimeout(r, 60)); assert.equal(h.last('room')!.room.difficulty, 'easy'); for (const c of [...cs, x, h]) c.ws.close();
});
test('방은 4명까지', async () => { const h = await new C().open(); h.send({ t: 'create', name: 'h' }); await h.until(() => h.code); const cs = await Promise.all([1, 2, 3, 4].map(async () => { const c = await new C().open(); c.send({ t: 'join', code: h.code, name: 'c' }); await c.until(() => c.id || c.last('error')); return c; })); assert.equal(cs.filter(c => c.id).length, 3); for (const c of [h, ...cs]) c.ws.close(); });
