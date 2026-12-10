/** Firebase 로 하는 온라인 방. Online(WebSocket)과 같은 메시지(ClientMsg/ServerMsg)를 주고받는다.
 *
 *  게임 서버가 따로 없으므로 방장 화면이 심판(RoomCore)이 된다.
 *    rooms/{게임}/{코드}/host      방장 유저 id
 *    rooms/{게임}/{코드}/core      방 상태 전체(JSON) + 마지막 메시지 번호 n. 방장이 바뀌면 여기서 이어간다
 *    rooms/{게임}/{코드}/out/{n}   방장 → 모두(또는 한 명) 메시지. 번호 순서대로 처리
 *    rooms/{게임}/{코드}/inbox     모두 → 방장 요청 (입장, 준비, 주사위...)
 *    rooms/{게임}/{코드}/presence  접속 중인 사람 (창을 닫으면 Firebase 가 지운다)
 *    rooms/{게임}/{코드}/chat      채팅 (방장과 상관없이 각자 쓴다. 최근 40개만 둔다)
 *    lobby/{게임}/{코드}           방 목록에 보이는 요약
 *  방장이 6초 넘게 사라지면 다음 사람이 방장을 이어받는다. */
import {
  type Unsubscribe, get, goOffline, goOnline, onChildAdded, onDisconnect, onValue,
  limitToLast, orderByKey, push, query, ref, remove, serverTimestamp, set as put, startAfter, update,
} from 'firebase/database';
import { BALANCE, DIFFS, MODES } from '../../shared/balance.ts';
import { type RoomData, RoomCore, newRoom } from '../../shared/room.ts';
import type { ClientMsg, Difficulty, Mode, ServerMsg } from '../../shared/types.ts';
import { type ChatLine, get as ui, set } from '../store';
import { cleanChat } from './chat';
import { db, serverNow, signIn } from './firebase';
import { keepSeat } from './seat';

export const GAME = 'poop-dash';
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 I·O·0·1 제외
const pad = (n: number) => String(n).padStart(8, '0');
const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 0x100000000;
const dice = { rnd, int: (n: number) => Math.floor(rnd() * n) };
const AWAY = BALANCE.online.awaySec * 1000, KEEP = 80, BEAT = 20e3, STALE = 60e3, DEAD = 3600e3;
const CHAT_KEEP = 40;
const roomRef = (code: string, p = '') => ref(db(), `rooms/${GAME}/${code}${p && '/' + p}`);

// ---------------------------------------------------------------- 방 목록
export interface LobbyRoom { code: string; name: string; hostName: string; charId: string; stage: number; mode: Mode; difficulty: Difficulty; count: number; playing: boolean; at: number }
let users = 0;
const use = () => { if (users++ === 0) goOnline(db()); };
/** 아무도 Firebase 를 쓰지 않으면 연결을 끊는다 (무료 동시 접속 100명 한도를 아끼려고) */
const unuse = () => { if (--users === 0) goOffline(db()); };

/** 들어갈 수 있는 방 목록을 계속 알려 준다. 돌려받은 함수를 부르면 멈춘다 */
export function watchRooms(cb: (rooms: LobbyRoom[] | null, error?: string) => void): () => void {
  let un: Unsubscribe | null = null, stop = false, last: LobbyRoom[] | null = null;
  use();
  const show = () => last && cb(last.filter(r => serverNow() - r.at < STALE && !r.playing && r.count < 4).sort((a, b) => b.at - a.at));
  const t = setInterval(show, 5000);
  signIn().then(() => {
    if (stop) return;
    un = onValue(ref(db(), `lobby/${GAME}`), s => {
      const all: Record<string, LobbyRoom> = s.val() ?? {}, now = serverNow();
      last = Object.entries(all).map(([code, r]) => ({ ...r, code }));
      // 1시간 넘게 버려진 방은 누구든 치운다
      for (const r of last) if (now - r.at > DEAD) void update(ref(db()), { [`lobby/${GAME}/${r.code}`]: null, [`rooms/${GAME}/${r.code}`]: null }).catch(() => {});
      show();
    }, e => { console.warn(e); last = null; cb(null, '방 목록을 불러오지 못했어요. 잠시 뒤에 다시 들어와 주세요.'); });
  }, () => cb(null, '온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'));
  return () => { stop = true; clearInterval(t); un?.(); unuse(); };
}

// ---------------------------------------------------------------- 방
interface Packet { to?: string; m: ServerMsg }
interface Core { d: RoomData; n: number }

export class Cloud {
  id = ''; private code = ''; private subs: Unsubscribe[] = []; private closed = false; private used = false;
  private seen = -1; private welcomed = false; private early: { n: number; p: Packet }[] = []; private leaving = false;
  private hostId = ''; private present = new Set<string>(); private hostGoneAt = 0; private known: RoomData | null = null;
  private referee: Referee | null = null; private wasOnline = false; private joinTimer = 0; private electTimer = 0; private electing = false;
  constructor(private onMsg: (m: ServerMsg) => void) {}

  async connect(first: ClientMsg) {
    set({ net: 'connecting', error: null }); use(); this.used = true;
    try { this.id = await signIn(); } catch { return this.fail('온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
    if (this.closed) return;
    try {
      if (first.t === 'create') {
        let code = '';
        for (let i = 0; i < 10 && !code; i++) { const c = Array.from({ length: 4 }, () => ABC[dice.int(ABC.length)]).join(''); if (!(await get(roomRef(c, 'host'))).exists()) code = c; }
        if (!code) return this.fail('방을 만들지 못했어요. 다시 해 주세요.');
        this.code = code;
        const r = new Referee(this, newRoom(code), 0); r.core.join(this.id, first);
        await r.flush(true); this.referee = r;
        if (this.closed) return;
        await this.attach(false); r.listen();
      } else if (first.t === 'join' || first.t === 'resume') {
        this.code = String(first.code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
        if (!this.code || !(await get(roomRef(this.code, 'host'))).exists()) return this.gone(first.t === 'join' ? '그런 방이 없어요. 다른 방을 골라 주세요.' : '방이 사라졌어요. 새로 만들어 주세요.');
        await this.attach(first.t === 'resume');
        if (first.t === 'join' && !this.closed && !this.welcomed) {
          await this.ask(first);
          this.joinTimer = window.setTimeout(() => { if (!this.welcomed) this.fail('방장이 응답하지 않아요. 다른 방을 골라 주세요.'); }, 12e3);
        }
      }
    } catch (e) { console.warn(e); this.fail('온라인 서버에 연결하지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
  }
  private saidAt = 0;
  /** 채팅 보내기 (1초에 한 번까지). 보냈으면 true */
  say(text: string): boolean {
    const t = cleanChat(text); if (!t || !this.welcomed || this.closed || Date.now() - this.saidAt < 1000) return false;
    this.saidAt = Date.now();
    const name = this.known?.seats.find(s => s.id === this.id)?.name ?? '친구';
    const r = push(roomRef(this.code, 'chat'), { u: this.id, name, text: t, at: serverTimestamp() });
    // 거절되면 화면에 먼저 보였던 내 글을 지운다
    r.catch(() => set({ error: '채팅을 보내지 못했어요.', chat: ui().chat.filter(c => c.key !== r.key) }));
    return true;
  }
  /** 방장에게 요청 보내기 */
  private ask(m: ClientMsg) { return push(roomRef(this.code, 'inbox'), { u: this.id, m: JSON.stringify(m) }); }
  send(m: ClientMsg) { if (this.code && this.welcomed && m.t !== 'ping') void this.ask(m).catch(() => {}); }

  private async attach(resume: boolean) {
    const me = roomRef(this.code, 'presence/' + this.id);
    // 접속 표시: 연결이 끊기면 Firebase 가 지워 준다. 다시 연결되면 다시 표시하고 최신 상태를 받는다
    this.subs.push(onValue(ref(db(), '.info/connected'), s => {
      if (this.closed) return;
      if (s.val() === true) {
        void onDisconnect(me).remove().then(() => put(me, true));
        if (this.wasOnline && this.welcomed) void this.rewelcome();
        this.wasOnline = true; if (this.welcomed) set({ net: 'on' });
      } else if (this.welcomed) set({ net: 'lost' });
    }));
    const c0 = await this.readCore(); const n0 = c0?.n ?? 0;
    this.subs.push(onChildAdded(query(roomRef(this.code, 'out'), orderByKey(), startAfter(pad(n0))), s => this.packet(Number(s.key), JSON.parse(s.val()))));
    this.subs.push(onValue(roomRef(this.code, 'host'), s => { this.hostId = s.val() ?? ''; this.checkHost(); }));
    this.subs.push(onValue(roomRef(this.code, 'presence'), s => { this.present = new Set(Object.keys(s.val() ?? {})); this.referee?.presence(this.present); this.checkHost(); }));
    this.subs.push(onValue(roomRef(this.code, 'core'), s => { const c = s.val() ? JSON.parse(s.val()) as Core : null; if (c) { this.known = c.d; if (!this.welcomed && c.d.seats.some(x => x.id === this.id)) this.welcome(c); } this.checkHost(); }));
    this.electTimer = window.setInterval(() => this.checkHost(), 1000);
    // 채팅: 들어오기 전 대화도 최근 것은 보여 주되, 안 읽음 표시는 들어온 뒤 것만
    const since = serverNow() - 2000, keys: string[] = []; set({ chat: [], unread: 0 });
    this.subs.push(onChildAdded(query(roomRef(this.code, 'chat'), limitToLast(CHAT_KEEP)), s => {
      const v = s.val() as Partial<ChatLine> | null; if (!v || typeof v.text !== 'string') return;
      const line: ChatLine = { key: s.key!, u: String(v.u ?? ''), name: String(v.name ?? '친구'), text: cleanChat(v.text), at: Number(v.at) || 0 };
      keys.push(line.key); const cur = ui();
      set({ chat: [...cur.chat, line].slice(-CHAT_KEEP), unread: cur.unread + (line.u !== this.id && line.at > since ? 1 : 0) });
      // 방장이 오래된 채팅을 지운다
      if (this.referee && keys.length > CHAT_KEEP) for (const k of keys.splice(0, keys.length - CHAT_KEEP)) void remove(roomRef(this.code, 'chat/' + k)).catch(() => {});
    }));
    if (resume && c0 && !c0.d.seats.some(x => x.id === this.id)) this.gone('방이 사라졌어요. 새로 만들어 주세요.');
  }
  private async readCore(): Promise<Core | null> { const s = await get(roomRef(this.code, 'core')); return s.exists() ? JSON.parse(s.val()) : null; }

  private welcome(c: Core) {
    clearTimeout(this.joinTimer); this.welcomed = true; this.seen = c.n;
    keepSeat({ code: this.code, token: '', at: Date.now() }); set({ net: 'on', error: null, me: this.id });
    const ref = new RoomCore(c.d, { all() {}, to() {} }, dice);
    this.onMsg({ t: 'welcome', id: this.id, token: '', room: ref.info, game: c.d.playing ? c.d.game : null });
    for (const e of this.early.splice(0)) this.packet(e.n, e.p);
  }
  /** 오래 끊겼다 돌아옴: 놓친 메시지가 있을 수 있으니 최신 상태로 다시 맞춘다 */
  private async rewelcome() { const c = await this.readCore().catch(() => null); if (!c || this.closed) return; if (!c.d.seats.some(x => x.id === this.id)) return this.gone('방에서 나가졌어요.'); this.welcomed = false; this.welcome(c); }

  private packet(n: number, p: Packet) {
    if (this.closed || (p.to && p.to !== this.id)) return;
    if (!this.welcomed) { if (p.m.t === 'error') { this.onMsg(p.m); if (p.m.code === 'busy') this.fail(p.m.text, true); } else this.early.push({ n, p }); return; }
    if (n <= this.seen) return; this.seen = n;
    if (p.m.t === 'room' && !p.m.room.players.some(x => x.id === this.id)) { if (!this.leaving) this.gone('방에서 나가졌어요.'); return; }
    this.onMsg(p.m);
  }
  /** 방장이 사라졌으면 남은 사람 중 첫 번째가 이어받는다 */
  private checkHost() {
    if (this.closed || !this.welcomed || !this.known) return;
    if (this.hostId === this.id) { if (!this.referee) void this.becomeHost(); return; }
    if (this.referee) { this.referee.stop(); this.referee = null; } // 다른 사람이 방장이 됨
    if (!this.hostId || this.present.has(this.hostId)) { this.hostGoneAt = 0; return; }
    this.hostGoneAt ||= Date.now();
    const next = this.known.seats.find(s => s.id !== this.hostId && this.present.has(s.id));
    if (next?.id === this.id && Date.now() - this.hostGoneAt > AWAY) { this.hostGoneAt = Date.now() + 5000; void this.becomeHost(this.hostId); }
  }
  private async becomeHost(from = '') {
    if (this.electing) return; this.electing = true;
    try { await this.takeOver(from); } finally { this.electing = false; }
  }
  private async takeOver(from: string) {
    const c = await this.readCore(); if (!c || this.closed || this.referee) return;
    const r = new Referee(this, c.d, c.n);
    if (from) { if (c.d.host !== from && c.d.host !== this.id) return; c.d.host = this.id; r.core.online(from, false); }
    try { await r.flush(true); } catch { return; } // 규칙이 막음: 그 사이 방장이 돌아왔다
    if (this.closed) return;
    this.referee = r; r.presence(this.present); r.listen();
  }

  /** Referee 가 쓰는 정보 */
  get room() { return this.code; }
  get me() { return this.id; }

  private fail(text: string, quiet = false) { if (!quiet) set({ error: text }); this.shut(); set({ net: 'off' }); if (!quiet) this.onMsg({ t: 'error', code: 'net', text }); }
  private gone(text: string) { keepSeat(null); this.shut(); set({ net: 'off' }); this.onMsg({ t: 'error', code: 'gone', text }); }
  private shut() {
    if (this.closed) return; this.closed = true;
    clearTimeout(this.joinTimer); clearInterval(this.electTimer);
    for (const u of this.subs.splice(0)) u();
    this.referee?.stop();
    if (this.code && this.id) { const me = roomRef(this.code, 'presence/' + this.id); void remove(me).catch(() => {}); void onDisconnect(me).cancel().catch(() => {}); }
    if (this.used) { this.used = false; setTimeout(unuse, 1500); }
  }
  close() { this.shut(); set({ net: 'off' }); }
  leave() {
    keepSeat(null); this.leaving = true;
    if (this.referee) { const r = this.referee; r.core.leave(this.id); void (r.core.d.seats.length ? r.flush() : r.close()).catch(() => {}).finally(() => this.close()); return; }
    if (this.welcomed) void this.ask({ t: 'leave' }).catch(() => {}).finally(() => this.close()); else this.close();
  }
}

/** 방장 화면에서 도는 심판: 요청을 받아 RoomCore 로 처리하고, 결과를 한 번에 저장한다 */
class Referee {
  core: RoomCore; private n: number; private out: Packet[] = []; private done: string[] = []; private subs: Unsubscribe[] = [];
  private timer = 0; private lastJson = ''; private beatAt = 0; private writing: Promise<void> = Promise.resolve(); private stopped = false;
  constructor(private cloud: Cloud, d: RoomData, n: number) {
    this.n = n;
    this.core = new RoomCore(d, { all: m => this.out.push({ m }), to: (to, m) => this.out.push({ to, m }) }, dice);
  }
  listen() {
    this.subs.push(onChildAdded(roomRef(this.cloud.room, 'inbox'), s => {
      if (this.stopped) return;
      const v = s.val() as { u?: string; m?: string } | null; this.done.push(s.key!);
      let m: ClientMsg; try { m = JSON.parse(String(v?.m)); } catch { return; }
      const u = String(v?.u ?? ''); if (!u || !m || typeof m !== 'object') return;
      if (m.t === 'join') this.core.join(u, m);
      else if (m.t === 'leave') this.core.leave(u);
      else this.core.handle(u, m);
      void this.flush();
    }));
    this.timer = window.setInterval(() => { if (this.core.tick()) void this.close(); else void this.flush(); }, 1000);
  }
  presence(on: Set<string>) { for (const s of this.core.d.seats) this.core.online(s.id, on.has(s.id)); void this.flush(); }
  stop() { this.stopped = true; clearInterval(this.timer); for (const u of this.subs.splice(0)) u(); }

  /** 바뀐 것을 한 번의 update 로 저장한다. force: 바뀐 게 없어도 저장 */
  flush(force = false): Promise<void> {
    const run = async () => {
      const d = this.core.d, json = JSON.stringify(d), now = Date.now(), beat = now - this.beatAt > BEAT;
      if (!force && !this.out.length && !this.done.length && json === this.lastJson && !beat) return;
      const base = `rooms/${GAME}/${d.code}`, u: Record<string, unknown> = {};
      for (const p of this.out.splice(0)) { this.n++; u[`${base}/out/${pad(this.n)}`] = JSON.stringify(p); if (this.n > KEEP) u[`${base}/out/${pad(this.n - KEEP)}`] = null; }
      for (const k of this.done.splice(0)) u[`${base}/inbox/${k}`] = null;
      u[`${base}/core`] = JSON.stringify({ d, n: this.n }); u[`${base}/host`] = d.host; u[`${base}/at`] = serverTimestamp();
      const h = d.seats.find(s => s.id === d.host) ?? d.seats[0];
      u[`lobby/${GAME}/${d.code}`] = h ? { name: `${h.name}의 방`, hostName: h.name, charId: h.charId, stage: h.stage, mode: d.mode in MODES ? d.mode : 'toilet', difficulty: d.difficulty in DIFFS ? d.difficulty : 'easy', count: d.seats.length, playing: d.playing, at: serverTimestamp() } : null;
      await update(ref(db()), u); this.lastJson = json; if (beat) this.beatAt = now;
    };
    return this.writing = this.writing.then(run, run);
  }
  /** 모두 떠난 방을 지운다 */
  async close() {
    this.stop(); const code = this.core.d.code;
    await this.writing.catch(() => {});
    await update(ref(db()), { [`lobby/${GAME}/${code}`]: null, [`rooms/${GAME}/${code}`]: null }).catch(() => {});
  }
}
