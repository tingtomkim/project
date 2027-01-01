/** 친구와 함께하기: Firebase 실시간 DB 로 하는 방. 게임 서버가 따로 없으므로 방장 화면이 공룡(적)을 움직인다.
 *
 *    rooms/dino-hunter/{코드}/host        방장 유저 id
 *    rooms/dino-hunter/{코드}/core        방 정보 (맵, 자리, 시작 여부). 방장만 쓴다
 *    rooms/dino-hunter/{코드}/inbox       모두 → 방장 요청 (들어가기, 나가기, 내 공룡 바꾸기)
 *    rooms/dino-hunter/{코드}/presence    접속 중인 사람 (창을 닫으면 Firebase 가 지운다)
 *    rooms/dino-hunter/{코드}/chat        채팅 (최근 40개)
 *    rooms/dino-hunter/{코드}/snap        방장 → 모두: 적 위치·체력 (초당 8번)
 *    rooms/dino-hunter/{코드}/pl/{uid}    각자 → 모두: 내 공룡 위치·동작 (초당 8번)
 *    rooms/dino-hunter/{코드}/ev          사건 (때렸다, 쓰러뜨렸다, 총알, 포탄...)
 *    lobby/dino-hunter/{코드}             방 목록 요약
 *  방장이 6초 넘게 사라지면 다음 사람이 방장을 이어받는다(게임 중이면 적도 이어서 움직인다). */
import {
  type Unsubscribe, get, goOffline, goOnline, limitToLast, onChildAdded, onChildChanged, onChildRemoved, onDisconnect, onValue,
  orderByKey, push, query, ref, remove, serverTimestamp, set as put, startAfter, update,
} from 'firebase/database';
import { MAPS } from '../maps/GameMap';
import type { MapId } from '../save/SaveManager';
import { cleanChat } from './chat';
import { db, serverNow, signIn } from './firebase';

export const GAME = 'dino-hunter2', MAX = 4; // 1편과 방이 섞이지 않게
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AWAY = 6000, BEAT = 20e3, STALE = 60e3, DEAD = 3600e3, CHAT_KEEP = 40;
const roomRef = (code: string, p = '') => ref(db(), `rooms/${GAME}/${code}${p && '/' + p}`);
const rint = (n: number) => Math.floor(Math.random() * n);

export interface Seat { id: string; name: string; dino: string }
export interface RoomD { code: string; host: string; map: MapId; seats: Seat[]; playing: boolean; seed: number; round: number }
export interface LobbyRoom { code: string; name: string; hostName: string; dino: string; map: MapId; count: number; playing: boolean; at: number }
export interface ChatLine { key: string; u: string; name: string; text: string; at: number }
type Req = { t: 'join'; name: string; dino: string } | { t: 'leave' } | { t: 'me'; name: string; dino: string };

let users = 0;
const use = () => { if (users++ === 0) goOnline(db()); };
/** 아무도 쓰지 않으면 연결을 끊는다 (무료 동시 접속 100명 한도를 아끼려고) */
const unuse = () => { if (--users === 0) goOffline(db()); };

/** 들어갈 수 있는 방 목록을 계속 알려 준다. 돌려받은 함수를 부르면 멈춘다 */
export function watchRooms(cb: (rooms: LobbyRoom[] | null, error?: string) => void): () => void {
  let un: Unsubscribe | null = null, stop = false, last: LobbyRoom[] | null = null;
  use();
  const show = () => last && cb(last.filter(r => serverNow() - r.at < STALE && !r.playing && r.count < MAX).sort((a, b) => b.at - a.at));
  const t = setInterval(show, 5000);
  signIn().then(() => {
    if (stop) return;
    un = onValue(ref(db(), `lobby/${GAME}`), s => {
      const all: Record<string, LobbyRoom> = s.val() ?? {}, now = serverNow();
      last = Object.entries(all).map(([code, r]) => ({ ...r, code }));
      for (const r of last) if (now - r.at > DEAD) void update(ref(db()), { [`lobby/${GAME}/${r.code}`]: null, [`rooms/${GAME}/${r.code}`]: null }).catch(() => { });
      show();
    }, e => { console.warn(e); last = null; cb(null, '방 목록을 불러오지 못했어요. 잠시 뒤에 다시 들어와 주세요.'); });
  }, () => cb(null, '온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'));
  return () => { stop = true; clearInterval(t); un?.(); unuse(); };
}

export class Coop {
  me = ''; code = ''; d: RoomD | null = null; chat: ChatLine[] = []; unread = 0; net: 'connecting' | 'on' | 'lost' | 'off' = 'connecting';
  present = new Set<string>();
  /** 화면 쪽에서 채우는 알림들 */
  onRoom: (d: RoomD) => void = () => { }; onChat: (l: ChatLine | null) => void = () => { }; onError: (text: string) => void = () => { };
  onEvent: (u: string, m: any) => void = () => { }; onSnap: (s: any) => void = () => { }; onPl: (u: string, s: any | null) => void = () => { };
  onHost: (me: boolean) => void = () => { }; onNet: () => void = () => { };
  private subs: Unsubscribe[] = []; private gameSubs: Unsubscribe[] = []; private closed = false; private welcomed = false; private wasOnline = false;
  private hostId = ''; private hostGoneAt = 0; private isHost = false; private inboxSub: Unsubscribe | null = null; private done: string[] = [];
  private writing: Promise<void> = Promise.resolve(); private beat = 0; private timer = 0; private joinTimer = 0; private saidAt = 0; private evKeys: [string, number][] = [];
  get host() { return this.isHost; }

  /** 방 만들기 */
  async create(name: string, dino: string, map: MapId) {
    if (!(await this.start())) return;
    let code = '';
    for (let i = 0; i < 10 && !code; i++) { const c = Array.from({ length: 4 }, () => ABC[rint(ABC.length)]).join(''); if (!(await get(roomRef(c, 'host'))).exists()) code = c; }
    if (!code) return this.fail('방을 만들지 못했어요. 다시 해 주세요.');
    this.code = code; this.d = { code, host: this.me, map, seats: [{ id: this.me, name, dino }], playing: false, seed: 0, round: 0 };
    this.isHost = true;
    try { await this.write(true); } catch (e) { console.warn(e); return this.fail('방을 만들지 못했어요. 온라인 규칙을 확인해 주세요.'); }
    await this.attach(); this.listenInbox();
  }
  /** 방 들어가기 */
  async join(code: string, name: string, dino: string) {
    if (!(await this.start())) return;
    this.code = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    const c = await get(roomRef(this.code, 'core')).catch(() => null);
    const d = c?.exists() ? JSON.parse(c.val()) as RoomD : null;
    if (!d) return this.fail('그런 방이 없어요. 다른 방을 골라 주세요.');
    if (!d.seats.some(s => s.id === this.me)) {
      if (d.playing) return this.fail('이미 사냥을 시작한 방이에요. 다른 방을 골라 주세요.');
      if (d.seats.length >= MAX) return this.fail('방이 꽉 찼어요 (4명). 다른 방을 골라 주세요.');
    }
    await this.attach();
    if (!this.welcomed && !this.closed) { await this.ask({ t: 'join', name, dino }); this.joinTimer = window.setTimeout(() => { if (!this.welcomed) this.fail('방장이 응답하지 않아요. 다른 방을 골라 주세요.'); }, 12e3); }
  }
  private async start() {
    use(); this.net = 'connecting'; this.onNet();
    try { this.me = await signIn(); return !this.closed; } catch { this.fail('온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); return false; }
  }
  private ask(m: Req) { return push(roomRef(this.code, 'inbox'), { u: this.me, m: JSON.stringify(m) }); }

  private async attach() {
    const me = roomRef(this.code, 'presence/' + this.me);
    this.subs.push(onValue(ref(db(), '.info/connected'), s => {
      if (this.closed) return;
      if (s.val() === true) { void onDisconnect(me).remove().then(() => put(me, true)); this.wasOnline = true; if (this.welcomed) { this.net = 'on'; this.onNet(); } }
      else if (this.welcomed) { this.net = 'lost'; this.onNet(); }
    }));
    this.subs.push(onValue(roomRef(this.code, 'core'), s => {
      if (this.closed || !s.exists()) { if (!s.exists() && this.welcomed) this.gone('방이 사라졌어요.'); return; }
      const d = JSON.parse(s.val()) as RoomD; if (this.isHost && this.d && d.round < this.d.round) return;
      if (!this.isHost) this.d = d;
      const mine = d.seats.some(x => x.id === this.me);
      if (!this.welcomed && mine) { this.welcomed = true; clearTimeout(this.joinTimer); this.net = 'on'; this.onNet(); }
      else if (this.welcomed && !mine) return this.gone('방에서 나가졌어요.');
      if (this.welcomed) this.onRoom(this.isHost ? this.d! : d);
      this.checkHost();
    }));
    this.subs.push(onValue(roomRef(this.code, 'host'), s => { this.hostId = s.val() ?? ''; this.checkHost(); }));
    this.subs.push(onValue(roomRef(this.code, 'presence'), s => { this.present = new Set(Object.keys(s.val() ?? {})); this.checkHost(); if (this.isHost) this.prune(); }));
    this.timer = window.setInterval(() => { this.checkHost(); if (this.isHost) { void this.write(); this.cleanEv(); } }, 1000);
    const since = serverNow() - 2000; this.chat = []; this.unread = 0;
    const keys: string[] = [];
    this.subs.push(onChildAdded(query(roomRef(this.code, 'chat'), limitToLast(CHAT_KEEP)), s => {
      const v = s.val() as Partial<ChatLine> | null; if (!v || typeof v.text !== 'string') return;
      const line: ChatLine = { key: s.key!, u: String(v.u ?? ''), name: String(v.name ?? '친구').slice(0, 10), text: cleanChat(v.text), at: Number(v.at) || 0 };
      keys.push(line.key); if (this.chat.some(c => c.key === line.key)) return;
      this.chat = [...this.chat, line].slice(-CHAT_KEEP); if (line.u !== this.me && line.at > since) this.unread++;
      this.onChat(line);
      if (this.isHost && keys.length > CHAT_KEEP) for (const k of keys.splice(0, keys.length - CHAT_KEEP)) void remove(roomRef(this.code, 'chat/' + k)).catch(() => { });
    }));
  }
  /** 채팅 보내기 (1초에 한 번까지) */
  say(text: string): boolean {
    const t = cleanChat(text); if (!t || !this.welcomed || this.closed || Date.now() - this.saidAt < 1000) return false;
    this.saidAt = Date.now();
    const name = this.d?.seats.find(s => s.id === this.me)?.name ?? '친구';
    const r = push(roomRef(this.code, 'chat'), { u: this.me, name, text: t, at: serverTimestamp() });
    r.catch(() => { this.chat = this.chat.filter(c => c.key !== r.key); this.onChat(null); this.onError('채팅을 보내지 못했어요.'); });
    return true;
  }

  // ── 대기실 ──
  setMe(name: string, dino: string) { if (this.isHost && this.d) { const s = this.d.seats.find(x => x.id === this.me); if (s) { s.name = name; s.dino = dino; } void this.write(); this.onRoom(this.d); } else if (this.welcomed) void this.ask({ t: 'me', name, dino }).catch(() => { }); }
  setMap(map: MapId) { if (!this.isHost || !this.d || this.d.playing) return; this.d.map = map; void this.write(); this.onRoom(this.d); }
  begin() { if (!this.isHost || !this.d || this.d.playing) return; this.d.playing = true; this.d.seed = 1 + rint(2 ** 30); this.d.round++; void this.write(true); this.onRoom(this.d); }
  /** 사냥이 끝나면 대기실로 */
  endRound() { if (!this.isHost || !this.d || !this.d.playing) return; this.d.playing = false; void this.write(true).then(() => remove(roomRef(this.code, 'snap'))).catch(() => { }); this.onRoom(this.d); }

  // ── 게임 중 ──
  /** 게임 중 실시간 채널 열기 */
  openGame() {
    this.closeGame();
    const cursor = push(roomRef(this.code, 'ev')).key!;
    this.gameSubs.push(onChildAdded(query(roomRef(this.code, 'ev'), orderByKey(), startAfter(cursor)), s => {
      const v = s.val() as { u?: string; m?: string } | null; if (!v) return;
      if (this.isHost) this.evKeys.push([s.key!, Date.now()]);
      if (v.u === this.me) return;
      let m: any; try { m = JSON.parse(String(v.m)); } catch { return; }
      this.onEvent(String(v.u ?? ''), m);
    }));
    this.gameSubs.push(onValue(roomRef(this.code, 'snap'), s => { if (!this.isHost && s.exists()) { try { this.onSnap(JSON.parse(s.val())); } catch { /* 깨진 값 */ } } }));
    const pl = (s: { key: string | null; val(): any }, gone = false) => { if (s.key && s.key !== this.me) { try { this.onPl(s.key, gone ? null : JSON.parse(s.val())); } catch { /* 깨진 값 */ } } };
    const q = roomRef(this.code, 'pl');
    this.gameSubs.push(onChildAdded(q, s => pl(s)), onChildChanged(q, s => pl(s)), onChildRemoved(q, s => pl(s, true)));
    void onDisconnect(roomRef(this.code, 'pl/' + this.me)).remove();
  }
  closeGame() { for (const u of this.gameSubs.splice(0)) u(); if (this.code && this.me) void remove(roomRef(this.code, 'pl/' + this.me)).catch(() => { }); }
  ev(m: object) { if (this.welcomed && !this.closed) void push(roomRef(this.code, 'ev'), { u: this.me, m: JSON.stringify(m) }).catch(() => { }); }
  snap(s: object) { if (this.isHost && !this.closed) void put(roomRef(this.code, 'snap'), JSON.stringify(s)).catch(() => { }); }
  pl(s: object) { if (this.welcomed && !this.closed) void put(roomRef(this.code, 'pl/' + this.me), JSON.stringify(s)).catch(() => { }); }
  private cleanEv() { const old = Date.now() - 6000; while (this.evKeys.length && this.evKeys[0][1] < old) void remove(roomRef(this.code, 'ev/' + this.evKeys.shift()![0])).catch(() => { }); }

  // ── 방장 ──
  private listenInbox() {
    this.inboxSub?.(); this.inboxSub = onChildAdded(roomRef(this.code, 'inbox'), s => {
      const v = s.val() as { u?: string; m?: string } | null, d = this.d; this.done.push(s.key!);
      let m: Req; try { m = JSON.parse(String(v?.m)); } catch { void this.write(); return; }
      const u = String(v?.u ?? ''), clean = (x: unknown) => String(x ?? '').replace(/[<>]/g, '').trim().slice(0, 10) || '친구';
      if (d && u) {
        const seat = d.seats.find(x => x.id === u);
        if (m.t === 'join' && !seat && !d.playing && d.seats.length < MAX) d.seats.push({ id: u, name: clean(m.name), dino: String(m.dino).slice(0, 20) });
        else if ((m.t === 'me' || m.t === 'join') && seat) { seat.name = clean(m.name); seat.dino = String(m.dino).slice(0, 20); }
        else if (m.t === 'leave') d.seats = d.seats.filter(x => x.id !== u);
      }
      void this.write(); if (d) this.onRoom(d);
    });
  }
  /** 대기실에서 창을 닫고 사라진 사람은 자리를 뺀다 */
  private prune() { const d = this.d; if (!d || d.playing) return; const n = d.seats.length; d.seats = d.seats.filter(s => s.id === this.me || this.present.has(s.id)); if (d.seats.length !== n) { void this.write(); this.onRoom(d); } }
  /** 바뀐 방 정보를 한 번의 update 로 저장한다 */
  private write(force = false): Promise<void> {
    const run = async () => {
      const d = this.d; if (!d || !this.isHost || this.closed) return;
      const now = Date.now(); if (!force && !this.done.length && now - this.beat < BEAT && !this.dirty(d)) return;
      const base = `rooms/${GAME}/${d.code}`, u: Record<string, unknown> = {};
      for (const k of this.done.splice(0)) u[`${base}/inbox/${k}`] = null;
      d.host = this.me; u[`${base}/core`] = JSON.stringify(d); u[`${base}/host`] = this.me; u[`${base}/at`] = serverTimestamp();
      const h = d.seats.find(s => s.id === d.host) ?? d.seats[0];
      u[`lobby/${GAME}/${d.code}`] = h ? { name: `${h.name}의 방`, hostName: h.name, dino: h.dino, map: MAPS.some(m => m.id === d.map) ? d.map : 'grass', count: d.seats.length, playing: d.playing, at: serverTimestamp() } : null;
      await update(ref(db()), u); this.beat = now; this.last = JSON.stringify(d);
    };
    return this.writing = this.writing.then(run, run);
  }
  private last = '';
  private dirty(d: RoomD) { return JSON.stringify(d) !== this.last; }
  /** 방장이 사라졌으면 남은 사람 중 첫 번째가 이어받는다 */
  private checkHost() {
    if (this.closed || !this.welcomed || !this.d) return;
    if (this.hostId === this.me) { if (!this.isHost) this.becomeHost(); return; }
    if (this.isHost) { this.isHost = false; this.inboxSub?.(); this.inboxSub = null; this.onHost(false); }
    if (!this.hostId || this.present.has(this.hostId)) { this.hostGoneAt = 0; return; }
    this.hostGoneAt ||= Date.now();
    const next = this.d.seats.find(s => s.id !== this.hostId && this.present.has(s.id));
    if (next?.id === this.me && Date.now() - this.hostGoneAt > AWAY) { this.hostGoneAt = Date.now() + 5000; this.becomeHost(this.hostId); }
  }
  private becomeHost(from = '') {
    const d = this.d; if (!d) return;
    if (from) d.seats = d.seats.filter(s => s.id !== from);
    this.isHost = true;
    this.write(true).then(() => { if (this.closed) return; this.listenInbox(); this.onHost(true); this.onRoom(d); }, () => { this.isHost = false; });
  }

  private fail(text: string) { this.shut(); this.net = 'off'; this.onNet(); this.onError(text); }
  private gone(text: string) { this.shut(); this.net = 'off'; this.onNet(); this.onError(text); }
  private shut() {
    if (this.closed) return; this.closed = true;
    clearTimeout(this.joinTimer); clearInterval(this.timer); this.closeGame();
    for (const u of this.subs.splice(0)) u(); this.inboxSub?.();
    if (this.code && this.me) { const me = roomRef(this.code, 'presence/' + this.me); void remove(me).catch(() => { }); void onDisconnect(me).cancel().catch(() => { }); }
    setTimeout(unuse, 1500);
  }
  get alive() { return !this.closed; }
  /** 방 나가기 (방장이 마지막이면 방을 지운다) */
  leave() {
    if (this.closed) return;
    const d = this.d;
    if (this.isHost && d) {
      d.seats = d.seats.filter(s => s.id !== this.me);
      const code = d.code;
      if (!d.seats.length) { void this.writing.then(() => update(ref(db()), { [`lobby/${GAME}/${code}`]: null, [`rooms/${GAME}/${code}`]: null })).catch(() => { }).finally(() => this.shut()); return; }
      // 다음 사람에게 방장을 넘긴다
      d.host = d.seats[0].id; const base = `rooms/${GAME}/${code}`;
      void this.writing.then(() => update(ref(db()), { [`${base}/core`]: JSON.stringify(d), [`${base}/host`]: d.host, [`${base}/at`]: serverTimestamp() })).catch(() => { }).finally(() => this.shut());
      return;
    }
    if (this.welcomed) void this.ask({ t: 'leave' }).catch(() => { }).finally(() => this.shut()); else this.shut();
  }
}
