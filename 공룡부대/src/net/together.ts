/** 친구와 함께하기 (공용 모듈): Firebase 실시간 DB 로 방을 만들고, 같은 판을 함께 시작해서
 *  서로의 위치·점수를 보고 채팅하며 끝나면 순위를 본다. 게임 서버는 따로 없다.
 *
 *    rooms/{게임}/{코드}/host        방장 유저 id
 *    rooms/{게임}/{코드}/core        방 정보 (자리, 시작 여부, 판 번호, 씨앗). 방장만 쓴다
 *    rooms/{게임}/{코드}/inbox       모두 → 방장 요청 (들어가기, 나가기)
 *    rooms/{게임}/{코드}/presence    접속 중인 사람 (창을 닫으면 Firebase 가 지운다)
 *    rooms/{게임}/{코드}/chat        채팅 (최근 40개)
 *    rooms/{게임}/{코드}/pl/{uid}    각자 → 모두: 내 위치·점수 (초당 5번)
 *    rooms/{게임}/{코드}/ev          사건 (끝났어요 등)
 *    lobby/{게임}/{코드}             방 목록 요약
 *  방장이 6초 넘게 사라지면 남은 사람 중 첫 번째가 방장을 이어받는다.
 *  이 파일은 여러 게임에 똑같이 복사해 쓴다 (원본: portal/together.ts). */
import { type FirebaseApp, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import {
  type Database, type Unsubscribe, get, getDatabase, goOffline, goOnline, limitToLast, onChildAdded, onChildChanged, onChildRemoved,
  onDisconnect, onValue, orderByKey, push, query, ref, remove, serverTimestamp, set as put, startAfter, update,
} from 'firebase/database';

// ── Firebase 연결 (게임 놀이터 공용 프로젝트. 웹에 공개되는 값이고, 보호는 보안 규칙이 맡는다) ──
const CONFIG = {
  apiKey: 'AIzaSyACz_8N1idg-FsWjDucpekboFNeBJcVZAA',
  authDomain: 'tingtomkim-games.firebaseapp.com',
  databaseURL: 'https://tingtomkim-games-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'tingtomkim-games',
  storageBucket: 'tingtomkim-games.firebasestorage.app',
  messagingSenderId: '213479917687',
  appId: '1:213479917687:web:dbdb13928c6e802494de72',
};
let app: FirebaseApp | null = null, database: Database | null = null, offset = 0, uidP: Promise<string> | null = null, users = 0;
const init = () => app ??= initializeApp(CONFIG);
function db(): Database {
  if (!database) { database = getDatabase(init()); onValue(ref(database, '.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; }); }
  return database;
}
const serverNow = () => Date.now() + offset;
function signIn(): Promise<string> {
  return uidP ??= new Promise<string>((ok, no) => {
    const auth = getAuth(init());
    const un = onAuthStateChanged(auth, u => { if (u) { un(); ok(u.uid); } }, e => { un(); uidP = null; no(e); });
    if (!auth.currentUser) signInAnonymously(auth).catch(e => { un(); uidP = null; no(e); });
  });
}
/** 아무도 쓰지 않으면 연결을 끊는다 (무료 동시 접속 한도를 아끼려고) */
const use = () => { if (users++ === 0) goOnline(db()); };
const unuse = () => { if (--users === 0) goOffline(db()); };

// ── 채팅 다듬기 (어린이 게임) ──
const CHAT_MAX = 40, CHAT_KEEP = 40;
const BAD = ['시발', '씨발', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새', '새끼', '지랄', 'ㅈㄹ', '꺼져', '닥쳐', '미친', 'ㅁㅊ', '존나', 'ㅈㄴ', '좆', '엿먹', 'fuck', 'shit'];
const BAD_RE = new RegExp(BAD.map(w => [...w].join('[\\s.]*')).join('|'), 'gi');
const cleanChat = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX).replace(BAD_RE, m => '♡'.repeat(Math.min(3, m.length)));
const cleanName = (s: unknown) => String(s ?? '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 10);
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const QUICK = ['👋 안녕!', '💪 화이팅!', '🙏 도와줘!', '😂 ㅋㅋㅋ', '👍 잘했어!', '🏃 빨리 와!', '🔁 한 판 더!'];
const FACES = ['🦖', '🦕', '🐉', '🐊', '🐢', '🦍', '🐯', '🐺'];

export const MAX = 4;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', AWAY = 6000, BEAT = 20e3, STALE = 60e3, DEAD = 3600e3;
const rint = (n: number) => Math.floor(Math.random() * n);

export interface Seat { id: string; name: string; face: string }
export interface RoomD { code: string; host: string; seats: Seat[]; playing: boolean; seed: number; round: number; opt: string }
interface LobbyRoom { code: string; name: string; face?: string; count: number; playing: boolean; at: number; opt?: string }
interface ChatLine { key: string; u: string; name: string; text: string; at: number }
type Req = { t: 'join'; name: string; face: string } | { t: 'leave' };
/** 친구 한 명의 실시간 상태. st 는 게임이 정한 값 (x, z, r, s=점수 등) */
export interface Friend { id: string; name: string; face: string; st: any | null; at: number; done: { s: number; text: string } | null }

export interface TogetherOptions {
  /** Firebase 경로에 쓰는 게임 이름 (영문 소문자, 예: 'caveman') */
  game: string;
  /** 화면에 보이는 게임 이름 */
  title: string;
  /** 대기실에서 방장이 고르는 선택지 (예: 맵, 난이도). 첫 번째가 기본값 */
  options?: { label: string; list: { id: string; name: string }[] };
  /** 시작 버튼 글자 (예: '모험 시작!') */
  startText?: string;
  /** 점수 이름 (예: '음식', '점') */
  scoreName?: string;
  /** 방장이 시작하면 모두에게 불린다. 게임은 이 판을 함께 시작하면 된다 */
  onStart: (t: Together, info: { seed: number; round: number; opt: string }) => void;
  /** 제한 시간(초). 정하면 화면에 남은 시간이 보이고, 끝나면 onTimeUp 이 불린다 */
  time?: number;
  /** 게임 중 점수판을 화면 위에서 얼마나 내려 둘지 (px, 게임 화면과 겹치지 않게) */
  hudTop?: number;
  onTimeUp?: (t: Together) => void;
  /** 친구 화면에서 나가면 불린다 (게임 메뉴로 돌아가기) */
  onExit: () => void;
}

/** 내 이름: 게임 놀이터 로그인 이름을 쓰고, 없으면 이 게임에 저장한 이름 */
function myProfile(): { name: string; face: string } {
  let name = '', face = '';
  try { const u = JSON.parse(localStorage.getItem('dino-portal-user') || 'null'); if (u) { name = cleanName(u.name); face = FACES.includes(u.face) ? u.face : ''; } } catch { /* 저장 막힘 */ }
  try { name ||= cleanName(localStorage.getItem('together-name')); face ||= localStorage.getItem('together-face') || ''; } catch { /* 저장 막힘 */ }
  return { name, face: FACES.includes(face) ? face : FACES[0] };
}
function saveProfile(name: string, face: string) { try { localStorage.setItem('together-name', name); localStorage.setItem('together-face', face); } catch { /* 저장 막힘 */ } }

let active: Together | null = null;
/** 지금 친구와 함께하는 중이면 그 방 (게임 쪽에서 확인용) */
export const together = () => active;

/** 친구와 함께하기 화면 열기 */
export function openTogether(o: TogetherOptions) { active?.leave(); active = new Together(o); active.home(); return active; }

export class Together {
  me = ''; code = ''; d: RoomD | null = null; chat: ChatLine[] = []; net: 'connecting' | 'on' | 'lost' = 'connecting';
  friends = new Map<string, Friend>();
  /** 게임 중 친구 상태가 바뀔 때 (게임 쪽에서 유령을 움직일 때 씀) */
  onFriend: (f: Friend | null, id: string) => void = () => { };
  /** 게임 중 사건 (게임이 ev() 로 보낸 것) */
  onEvent: (u: string, m: any) => void = () => { };
  /** 방장이 판을 끝내 대기실로 돌아갈 때 (게임은 멈추고 정리) */
  onBackToLobby: () => void = () => { };
  private present = new Set<string>(); private subs: Unsubscribe[] = []; private gameSubs: Unsubscribe[] = []; private inboxSub: Unsubscribe | null = null;
  private closed = false; private welcomed = false; private isHost = false; private hostId = ''; private hostGoneAt = 0; private done: string[] = [];
  private writing: Promise<void> = Promise.resolve(); private beat = 0; private last = ''; private timer = 0; private joinTimer = 0; private saidAt = 0;
  private plAt = 0; private plLast = ''; private evKeys: [string, number][] = []; private round = 0; private stopList: (() => void) | null = null;
  private where: 'home' | 'lobby' | 'game' | 'result' | '' = ''; private root: HTMLElement; private hud: HTMLElement | null = null; private myDone: { s: number; text: string } | null = null;
  private profile = myProfile(); private used = false; private endAt = 0;
  constructor(private o: TogetherOptions) { css(); this.root = document.createElement('div'); this.root.className = 'tg-root'; document.body.append(this.root); }
  get host() { return this.isHost; }
  get playing() { return this.where === 'game' || this.where === 'result'; }

  // ════════ 화면 ════════
  /** 첫 화면: 내 이름 · 방 만들기 · 방 목록 · 초대 코드 */
  home(err = '') {
    this.where = 'home'; this.root.hidden = false; this.hideHud();
    let rooms: LobbyRoom[] | null = null, busy = false, opt = this.o.options?.list[0]?.id ?? '';
    const p = this.profile;
    this.root.innerHTML = `<div class="tg-card tg-wide"><header><button class="tg-btn tg-small" data-a="exit">← 뒤로</button><h2>친구와 함께하기</h2><span class="tg-muted">${esc(this.o.title)}</span></header>
      <div class="tg-cols"><section>
        <label class="tg-lab">내 이름 <input data-k="name" maxlength="10" placeholder="이름을 써 주세요" value="${esc(p.name)}"></label>
        <div class="tg-faces">${FACES.map(f => `<button data-a="face" data-v="${f}" class="${f === p.face ? 'on' : ''}">${f}</button>`).join('')}</div>
        ${this.o.options ? `<h3>${esc(this.o.options.label)}</h3><div class="tg-opts" data-k="opts"></div>` : ''}
        <button class="tg-btn tg-big" data-a="create">방 만들기</button>
        <label class="tg-lab tg-code">초대 코드 <input data-k="code" maxlength="4" placeholder="ABCD" autocapitalize="characters"><button class="tg-btn tg-small" data-a="code">들어가기</button></label>
      </section><section><h3>들어갈 수 있는 방</h3><div class="tg-rooms" data-k="list"></div><p class="tg-err" data-k="err"></p></section></div></div>`;
    const q = <T extends HTMLElement = HTMLElement>(k: string) => this.root.querySelector<T>(`[data-k=${k}]`)!;
    const name = () => { const i = q<HTMLInputElement>('name'); const v = cleanName(i.value) || '친구' + (1 + rint(99)); i.value = v; p.name = v; saveProfile(v, p.face); return v; };
    const draw = () => {
      q('err').textContent = err;
      if (this.o.options) q('opts').innerHTML = this.o.options.list.map(x => `<button data-a="opt" data-v="${esc(x.id)}" class="${x.id === opt ? 'on' : ''}">${esc(x.name)}</button>`).join('');
      q('list').innerHTML = rooms === null ? `<p class="tg-muted">${err ? '' : '방 목록을 불러오는 중...'}</p>` : rooms.length
        ? rooms.map(r => `<button class="tg-room" data-a="join" data-v="${esc(r.code)}"><i>${esc(r.face || '🦖')}</i><span><b>${esc(r.name)}</b><small>${esc(this.optName(r.opt))}${r.count}/${MAX}명</small></span><em>들어가기</em></button>`).join('')
        : '<p class="tg-muted">아직 방이 없어요. 방을 만들어 친구를 불러 보세요!</p>';
    };
    const go = (f: () => Promise<void>) => { if (busy) return; busy = true; err = '연결하는 중...'; draw(); void f().finally(() => { busy = false; }); };
    this.onFail = t => { err = t; busy = false; draw(); };
    bind(this.root, {
      exit: () => { this.leave(); this.o.onExit(); },
      face: v => { p.face = v; saveProfile(p.name, v); this.root.querySelectorAll<HTMLElement>('.tg-faces button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); },
      opt: v => { opt = v; draw(); },
      create: () => go(() => this.create(name(), p.face, opt)),
      join: v => go(() => this.join(v, name(), p.face)),
      code: () => { const v = q<HTMLInputElement>('code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length === 4) go(() => this.join(v, name(), p.face)); else { err = '초대 코드 4글자를 써 주세요.'; draw(); } },
    });
    q<HTMLInputElement>('code').addEventListener('keydown', e => { if (e.key === 'Enter') this.root.querySelector<HTMLElement>('[data-a=code]')!.click(); });
    this.stopList?.(); this.stopList = this.watchRooms((r, e) => { rooms = r; if (e) err = e; draw(); });
    draw();
  }
  private optName(id?: string) { const x = this.o.options?.list.find(l => l.id === id); return x ? x.name + ' · ' : ''; }

  /** 대기실: 함께할 사람 · 선택지 · 채팅 · 시작 */
  private lobby() {
    this.where = 'lobby'; this.root.hidden = false; this.hideHud(); this.myDone = null;
    this.root.innerHTML = `<div class="tg-card tg-wide"><header><button class="tg-btn tg-small" data-a="out">← 방 나가기</button><h2>대기실 <span class="tg-codebox" data-k="code"></span></h2><span class="tg-muted" data-k="net"></span></header>
      <div class="tg-cols"><section><div class="tg-seats" data-k="seats"></div><div data-k="opt"></div><div class="tg-go" data-k="go"></div><p class="tg-muted">친구에게 초대 코드를 알려 주면 같은 방에 들어올 수 있어요.</p></section>
      <section><h3>채팅</h3><div class="tg-chat" data-k="chat"></div></section></div></div>`;
    bind(this.root, {
      out: () => { this.leave(); this.o.onExit(); },
      opt: v => { if (this.isHost && this.d && !this.d.playing) { this.d.opt = v; void this.write(); this.drawLobby(); } },
      start: () => this.begin(),
    });
    this.chatBox(this.root.querySelector('[data-k=chat]')!);
    this.drawLobby();
  }
  private drawLobby() {
    const r = this.d; if (this.where !== 'lobby' || !r) return;
    const q = (k: string) => this.root.querySelector<HTMLElement>(`[data-k=${k}]`)!;
    q('code').textContent = r.code;
    q('net').textContent = this.net === 'lost' ? '⚠️ 연결이 끊겼어요' : this.isHost ? '👑 내가 방장' : '';
    q('seats').innerHTML = Array.from({ length: MAX }, (_, i) => { const s = r.seats[i]; return s ? `<div class="tg-seat${s.id === this.me ? ' me' : ''}"><i>${esc(s.face)}</i><b>${esc(s.name)}</b><small>${s.id === r.host ? '👑 방장' : '함께해요'}</small></div>` : '<div class="tg-seat empty"><i>·</i><b>빈 자리</b><small>친구를 기다려요</small></div>'; }).join('');
    const ol = this.o.options;
    q('opt').innerHTML = !ol ? '' : this.isHost ? `<h3>${esc(ol.label)}</h3><div class="tg-opts">${ol.list.map(x => `<button data-a="opt" data-v="${esc(x.id)}" class="${x.id === r.opt ? 'on' : ''}">${esc(x.name)}</button>`).join('')}</div>` : `<h3>${esc(ol.label)}: <b>${esc(ol.list.find(x => x.id === r.opt)?.name ?? '')}</b></h3>`;
    q('go').innerHTML = this.isHost ? `<button class="tg-btn tg-big" data-a="start">${esc(this.o.startText ?? '함께 시작!')}</button>` : '<span class="tg-muted">방장이 시작하면 함께 출발해요</span>';
  }

  /** 채팅 상자 */
  private chatHooks = new Set<() => void>();
  private chatBox(host: HTMLElement, onSent?: () => void) {
    host.innerHTML = `<div class="tg-log"></div><div class="tg-quick">${QUICK.map(t => `<button data-a="q" data-v="${t}">${t}</button>`).join('')}</div><form class="tg-form"><input maxlength="${CHAT_MAX}" placeholder="하고 싶은 말 (Enter)" enterkeyhint="send"><button class="tg-btn tg-small">보내기</button></form>`;
    const log = host.querySelector<HTMLElement>('.tg-log')!, inp = host.querySelector('input')!;
    const draw = () => { if (!host.isConnected) { this.chatHooks.delete(draw); return; } log.innerHTML = this.chat.length ? this.chat.map(l => `<p class="${l.u === this.me ? 'mine' : ''}"><b>${esc(l.name)}</b>${esc(l.text)}</p>`).join('') : '<p class="tg-muted">반갑게 인사해 보세요 👋</p>'; log.scrollTop = log.scrollHeight; };
    bind(host, { q: v => { if (this.say(v)) onSent?.(); } });
    host.querySelector('form')!.addEventListener('submit', e => { e.preventDefault(); if (inp.value.trim() && this.say(inp.value)) { inp.value = ''; onSent?.(); } });
    // 게임 키보드 조작이 채팅 글자를 가로채지 않도록
    for (const t of ['keydown', 'keyup', 'keypress']) inp.addEventListener(t, e => e.stopPropagation());
    this.chatHooks.add(draw); draw();
    return inp;
  }

  // ════════ 게임 중 ════════
  /** 게임 중 화면 위의 작은 친구 판 (점수 · 채팅) */
  private showHud() {
    this.hideHud(); this.root.hidden = true; this.root.innerHTML = '';
    const h = this.hud = document.createElement('div'); h.className = 'tg-hud';
    if (this.o.hudTop) h.style.top = `calc(max(8px, env(safe-area-inset-top)) + ${this.o.hudTop}px)`;
    h.innerHTML = `<div class="tg-board"></div><button class="tg-btn tg-small tg-chatbtn">💬 채팅<i hidden></i></button><div class="tg-bubbles"></div>`;
    document.body.append(h);
    h.querySelector('.tg-chatbtn')!.addEventListener('click', () => this.gameChat());
    this.drawHud();
  }
  private hideHud() { this.hud?.remove(); this.hud = null; document.querySelector('.tg-gchat')?.remove(); }
  private unread = 0; private hudAt = 0;
  private drawHud(force = true) {
    const h = this.hud; if (!h || !this.d) return;
    if (!force && Date.now() - this.hudAt < 400) return; this.hudAt = Date.now();
    const sn = this.o.scoreName ?? '점';
    const rows = this.d.seats.map(s => {
      const me = s.id === this.me, f = this.friends.get(s.id), score = me ? this.myScore : Number(f?.st?.s) || 0, dn = me ? this.myDone : f?.done;
      const away = !me && (!f || Date.now() - f.at > 8000) && !dn;
      return `<p class="${me ? 'me' : ''}${away ? ' away' : ''}"><i>${esc(s.face)}</i><b>${esc(s.name)}</b><span>${dn ? '🏁 ' + dn.s : score}${esc(sn)}</span></p>`;
    });
    const left = this.endAt && this.where === 'game' ? Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000)) : -1;
    h.querySelector('.tg-board')!.innerHTML = (left >= 0 ? `<p class="tg-time${left <= 10 ? ' hot' : ''}">⏱ 남은 시간 <span>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span></p>` : '') + rows.join('');
    const i = h.querySelector<HTMLElement>('.tg-chatbtn i')!; i.hidden = !this.unread; i.textContent = String(this.unread);
  }
  /** 게임은 멈추지 않는 채팅 창 */
  private gameChat() {
    if (document.querySelector('.tg-gchat')) return;
    const el = document.createElement('div'); el.className = 'tg-gchat';
    el.innerHTML = `<div class="tg-card"><header><b>채팅</b><button class="tg-btn tg-small" data-x>닫기</button></header><div class="tg-chat"></div></div>`;
    document.body.append(el);
    const close = () => { el.remove(); this.unread = 0; this.drawHud(); };
    const inp = this.chatBox(el.querySelector('.tg-chat')!, close);
    el.querySelector('[data-x]')!.addEventListener('click', close);
    inp.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    el.addEventListener('pointerdown', e => e.stopPropagation());
    this.unread = 0; this.drawHud(); setTimeout(() => inp.focus(), 50);
  }
  private bubble(l: ChatLine) {
    const b = this.hud?.querySelector('.tg-bubbles'); if (!b) return;
    const p = document.createElement('p'); p.innerHTML = `<b>${esc(l.name)}</b>${esc(l.text)}`; b.append(p);
    while (b.children.length > 3) b.firstElementChild!.remove();
    setTimeout(() => p.remove(), 5000);
  }

  private myScore = 0;
  /** 내 상태 보내기 (매 프레임 불러도 된다: 초당 5번만 보낸다). s 에 점수를 넣으면 친구 판에 보인다 */
  pl(st: { s?: number;[k: string]: unknown }) {
    if (st.s !== undefined) { const n = Math.round(Number(st.s) || 0); if (n !== this.myScore) { this.myScore = n; this.drawHud(false); } }
    if (!this.welcomed || this.closed || this.where !== 'game') return;
    const now = Date.now(); if (now - this.plAt < 200) return;
    const j = JSON.stringify(st, (_, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v); if (j.length > 1900) return;
    if (j === this.plLast && now - this.plAt < 2000) return;
    this.plAt = now; this.plLast = j;
    void put(this.roomRef('pl/' + this.me), j).catch(() => { });
  }
  /** 친구가 8초 넘게 소식이 없는지 (창을 닫았거나 연결이 끊김) */
  away(id: string) { if (id === this.me) return false; const f = this.friends.get(id); return !f || (!f.done && Date.now() - f.at > 8000); }
  /** 자리 순서에서 내 번호 (0부터) */
  get seatIndex() { return this.d?.seats.findIndex(s => s.id === this.me) ?? -1; }
  /** 사건 보내기 (게임 쪽에서 정함) */
  ev(m: object) { if (this.welcomed && !this.closed) void push(this.roomRef('ev'), { u: this.me, m: JSON.stringify(m) }).catch(() => { }); }

  /** 내 판이 끝났어요: 점수를 알리고 순위 화면을 보여 준다 */
  finish(score: number, text = '') {
    if (this.where !== 'game') return;
    this.myDone = { s: Math.round(score) || 0, text: cleanName(text) || '' }; this.myScore = this.myDone.s;
    this.ev({ t: 'done', s: this.myDone.s, text: this.myDone.text });
    this.where = 'result'; this.results();
  }
  private results() {
    if (this.where !== 'result' || !this.d) return;
    this.root.hidden = false; this.hud?.classList.add('tg-dim');
    const sn = this.o.scoreName ?? '점';
    const list = this.d.seats.map(s => { const me = s.id === this.me, f = this.friends.get(s.id), dn = me ? this.myDone : f?.done ?? null; return { s, dn, score: dn ? dn.s : Number(f?.st?.s) || 0, me }; })
      .sort((a, b) => b.score - a.score || Number(!!b.dn) - Number(!!a.dn));
    const waiting = list.some(x => !x.dn);
    const medal = ['🥇', '🥈', '🥉', '4'];
    this.root.innerHTML = `<div class="tg-card"><header><h2>함께한 결과</h2></header>
      <div class="tg-rank">${list.map((x, i) => `<p class="${x.me ? 'me' : ''}"><em>${medal[i]}</em><i>${esc(x.s.face)}</i><b>${esc(x.s.name)}</b><span>${x.score}${esc(sn)}${x.dn ? (x.dn.text ? ' · ' + esc(x.dn.text) : '') : ' <small>(아직 하는 중)</small>'}</span></p>`).join('')}</div>
      ${waiting ? '<p class="tg-muted">친구들이 끝날 때까지 기다리는 중... (기다리지 않아도 돼요)</p>' : ''}
      <div class="tg-go">${this.isHost ? '<button class="tg-btn tg-big" data-a="again">🔁 대기실로 (한 판 더)</button>' : '<span class="tg-muted">방장이 한 판 더 하면 대기실로 가요</span>'}<button class="tg-btn tg-small" data-a="out">방 나가기</button></div></div>`;
    bind(this.root, { again: () => this.endRound(), out: () => { this.leave(); this.o.onExit(); } });
  }

  // ════════ 네트워크 ════════
  private onFail: (t: string) => void = () => { };
  private roomRef(p = '') { return ref(db(), `rooms/${this.o.game}/${this.code}${p && '/' + p}`); }
  private watchRooms(cb: (rooms: LobbyRoom[] | null, error?: string) => void): () => void {
    let un: Unsubscribe | null = null, stop = false, last: LobbyRoom[] | null = null;
    use();
    const show = () => last && cb(last.filter(r => serverNow() - r.at < STALE && !r.playing && r.count < MAX).sort((a, b) => b.at - a.at));
    const t = setInterval(show, 5000);
    signIn().then(() => {
      if (stop) return;
      un = onValue(ref(db(), `lobby/${this.o.game}`), s => {
        const all: Record<string, LobbyRoom> = s.val() ?? {}, now = serverNow();
        last = Object.entries(all).map(([code, r]) => ({ ...r, code }));
        for (const r of last) if (now - r.at > DEAD) void update(ref(db()), { [`lobby/${this.o.game}/${r.code}`]: null, [`rooms/${this.o.game}/${r.code}`]: null }).catch(() => { });
        show();
      }, () => { last = null; cb(null, '방 목록을 불러오지 못했어요. 잠시 뒤에 다시 들어와 주세요.'); });
    }, () => cb(null, '온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'));
    return () => { if (stop) return; stop = true; clearInterval(t); un?.(); unuse(); };
  }
  private async start() {
    if (!this.used) { this.used = true; use(); }
    try { this.me = await signIn(); return !this.closed; } catch { this.onFail('온라인 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'); return false; }
  }
  private async create(name: string, face: string, opt: string) {
    if (!(await this.start())) return;
    let code = '';
    try { for (let i = 0; i < 10 && !code; i++) { const c = Array.from({ length: 4 }, () => ABC[rint(ABC.length)]).join(''); this.code = c; if (!(await get(this.roomRef('host'))).exists()) code = c; } } catch { /* 아래에서 알림 */ }
    if (!code) { this.code = ''; return this.onFail('방을 만들지 못했어요. 다시 해 주세요.'); }
    this.code = code; this.d = { code, host: this.me, seats: [{ id: this.me, name, face }], playing: false, seed: 0, round: 0, opt };
    this.isHost = true;
    try { await this.write(true); } catch { this.code = ''; this.d = null; this.isHost = false; return this.onFail('방을 만들지 못했어요. 잠시 뒤에 다시 해 주세요.'); }
    await this.attach(); this.listenInbox();
  }
  private async join(code: string, name: string, face: string) {
    if (!(await this.start())) return;
    this.code = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    const c = await get(this.roomRef('core')).catch(() => null);
    let d: RoomD | null = null; try { d = c?.exists() ? JSON.parse(c.val()) : null; } catch { /* 깨진 값 */ }
    if (!d) { this.code = ''; return this.onFail('그런 방이 없어요. 다른 방을 골라 주세요.'); }
    if (!d.seats.some(s => s.id === this.me)) {
      if (d.playing) { this.code = ''; return this.onFail('이미 시작한 방이에요. 다른 방을 골라 주세요.'); }
      if (d.seats.length >= MAX) { this.code = ''; return this.onFail(`방이 꽉 찼어요 (${MAX}명). 다른 방을 골라 주세요.`); }
    }
    await this.attach();
    if (!this.welcomed && !this.closed) {
      await push(this.roomRef('inbox'), { u: this.me, m: JSON.stringify({ t: 'join', name, face } satisfies Req) }).catch(() => { });
      this.joinTimer = window.setTimeout(() => { if (!this.welcomed) this.lost('방장이 응답하지 않아요. 다른 방을 골라 주세요.'); }, 12e3);
    }
  }
  private async attach() {
    const meRef = this.roomRef('presence/' + this.me);
    this.subs.push(onValue(ref(db(), '.info/connected'), s => {
      if (this.closed) return;
      if (s.val() === true) { void onDisconnect(meRef).remove().then(() => put(meRef, true)).catch(() => { }); if (this.welcomed) { this.net = 'on'; this.drawLobby(); } }
      else if (this.welcomed) { this.net = 'lost'; this.drawLobby(); }
    }));
    this.subs.push(onValue(this.roomRef('core'), s => {
      if (this.closed) return;
      if (!s.exists()) { if (this.welcomed) this.lost('방이 사라졌어요.'); return; }
      let d: RoomD; try { d = JSON.parse(s.val()); } catch { return; }
      if (this.isHost && this.d && d.round < this.d.round) return;
      if (!this.isHost) this.d = d;
      const mine = d.seats.some(x => x.id === this.me);
      if (!this.welcomed && mine) { this.welcomed = true; clearTimeout(this.joinTimer); this.net = 'on'; this.stopList?.(); this.stopList = null; this.lobby(); }
      else if (this.welcomed && !mine) { this.lost('방에서 나가졌어요.'); return; }
      if (this.welcomed) this.onRoom(this.isHost ? this.d! : d);
      this.checkHost();
    }));
    this.subs.push(onValue(this.roomRef('host'), s => { this.hostId = s.val() ?? ''; this.checkHost(); }));
    this.subs.push(onValue(this.roomRef('presence'), s => { this.present = new Set(Object.keys(s.val() ?? {})); this.checkHost(); if (this.isHost) this.prune(); }));
    this.timer = window.setInterval(() => { this.checkHost(); if (this.isHost) { void this.write().catch(() => { }); this.cleanEv(); } if (this.where === 'game') { this.drawHud(); if (this.endAt && Date.now() >= this.endAt) { this.endAt = 0; this.o.onTimeUp?.(this); } } }, 1000);
    const since = serverNow() - 2000, keys: string[] = [];
    this.chat = [];
    this.subs.push(onChildAdded(query(this.roomRef('chat'), limitToLast(CHAT_KEEP)), s => {
      const v = s.val() as Partial<ChatLine> | null; if (!v || typeof v.text !== 'string') return;
      const line: ChatLine = { key: s.key!, u: String(v.u ?? ''), name: cleanName(v.name) || '친구', text: cleanChat(v.text), at: Number(v.at) || 0 };
      keys.push(line.key); if (this.chat.some(c => c.key === line.key)) return;
      this.chat = [...this.chat, line].slice(-CHAT_KEEP);
      for (const f of [...this.chatHooks]) f();
      if (line.u !== this.me && line.at > since && this.hud && !document.querySelector('.tg-gchat')) { this.unread++; this.bubble(line); this.drawHud(); }
      if (this.isHost && keys.length > CHAT_KEEP) for (const k of keys.splice(0, keys.length - CHAT_KEEP)) void remove(this.roomRef('chat/' + k)).catch(() => { });
    }));
  }
  /** 방 정보가 바뀜: 대기실 다시 그리기, 시작했으면 게임으로, 끝났으면 대기실로 */
  private onRoom(d: RoomD) {
    if (d.playing && d.round > this.round && !this.playing) { this.round = d.round; this.startGame(d); return; }
    if (!d.playing && this.playing) { this.stopGame(); this.lobby(); this.onBackToLobby(); return; }
    if (this.where === 'lobby') this.drawLobby();
    if (this.where === 'result') this.results();
    if (this.where === 'game') this.drawHud();
  }
  private startGame(d: RoomD) {
    this.where = 'game'; this.myScore = 0; this.myDone = null; this.plLast = ''; this.endAt = this.o.time ? Date.now() + this.o.time * 1000 : 0;
    this.friends.clear();
    for (const s of d.seats) if (s.id !== this.me) this.friends.set(s.id, { id: s.id, name: s.name, face: s.face, st: null, at: 0, done: null });
    this.openGame(); this.showHud();
    this.o.onStart(this, { seed: d.seed, round: d.round, opt: d.opt });
  }
  private stopGame() { this.closeGame(); this.hideHud(); for (const id of [...this.friends.keys()]) this.onFriend(null, id); this.friends.clear(); }
  private openGame() {
    this.closeGame();
    const cursor = push(this.roomRef('ev')).key!;
    this.gameSubs.push(onChildAdded(query(this.roomRef('ev'), orderByKey(), startAfter(cursor)), s => {
      const v = s.val() as { u?: string; m?: string } | null; if (!v) return;
      if (this.isHost) this.evKeys.push([s.key!, Date.now()]);
      const u = String(v.u ?? ''); if (u === this.me) return;
      let m: any; try { m = JSON.parse(String(v.m)); } catch { return; }
      if (m?.t === 'done') { const f = this.friends.get(u); if (f) { f.done = { s: Math.round(Number(m.s) || 0), text: cleanName(m.text) }; this.drawHud(); this.results(); } return; }
      this.onEvent(u, m);
    }));
    const pl = (s: { key: string | null; val(): any }, gone = false) => {
      const id = s.key; if (!id || id === this.me) return;
      const f = this.friends.get(id); if (!f) return;
      if (gone) { f.st = null; this.onFriend(null, id); return; }
      try { f.st = JSON.parse(s.val()); f.at = Date.now(); this.onFriend(f, id); this.drawHud(false); } catch { /* 깨진 값 */ }
    };
    const q = this.roomRef('pl');
    this.gameSubs.push(onChildAdded(q, s => pl(s)), onChildChanged(q, s => pl(s)), onChildRemoved(q, s => pl(s, true)));
    void onDisconnect(this.roomRef('pl/' + this.me)).remove().catch(() => { });
  }
  private closeGame() { for (const u of this.gameSubs.splice(0)) u(); if (this.code && this.me) void remove(this.roomRef('pl/' + this.me)).catch(() => { }); }
  private cleanEv() { const old = Date.now() - 60000; while (this.evKeys.length && this.evKeys[0][1] < old) void remove(this.roomRef('ev/' + this.evKeys.shift()![0])).catch(() => { }); }

  private say(text: string): boolean {
    const t = cleanChat(text); if (!t || !this.welcomed || this.closed || Date.now() - this.saidAt < 1000) return false;
    this.saidAt = Date.now();
    const name = this.d?.seats.find(s => s.id === this.me)?.name ?? '친구';
    void push(this.roomRef('chat'), { u: this.me, name, text: t, at: serverTimestamp() }).catch(() => { });
    return true;
  }
  private begin() { const d = this.d; if (!this.isHost || !d || d.playing) return; d.playing = true; d.seed = 1 + rint(2 ** 30); d.round++; void this.write(true).catch(() => { }); this.onRoom(d); }
  private endRound() { const d = this.d; if (!this.isHost || !d || !d.playing) return; d.playing = false; void this.write(true).catch(() => { }); this.onRoom(d); }

  private listenInbox() {
    this.inboxSub?.(); this.inboxSub = onChildAdded(this.roomRef('inbox'), s => {
      const v = s.val() as { u?: string; m?: string } | null, d = this.d; this.done.push(s.key!);
      let m: Req | null = null; try { m = JSON.parse(String(v?.m)); } catch { /* 깨진 값 */ }
      const u = String(v?.u ?? '');
      if (d && u && m) {
        const seat = d.seats.find(x => x.id === u), face = FACES.includes((m as any).face) ? (m as any).face : FACES[0];
        if (m.t === 'join' && !seat && !d.playing && d.seats.length < MAX) d.seats.push({ id: u, name: cleanName(m.name) || '친구', face });
        else if (m.t === 'join' && seat) { seat.name = cleanName(m.name) || seat.name; seat.face = face; }
        else if (m.t === 'leave') d.seats = d.seats.filter(x => x.id !== u);
      }
      void this.write().catch(() => { }); if (d) this.onRoom(d);
    });
  }
  /** 대기실에서 창을 닫고 사라진 사람은 자리를 뺀다 */
  private prune() { const d = this.d; if (!d || d.playing) return; const n = d.seats.length; d.seats = d.seats.filter(s => s.id === this.me || this.present.has(s.id)); if (d.seats.length !== n) { void this.write().catch(() => { }); this.onRoom(d); } }
  private write(force = false): Promise<void> {
    const run = async () => {
      const d = this.d; if (!d || !this.isHost || this.closed) return;
      const now = Date.now(), j = JSON.stringify(d); if (!force && !this.done.length && now - this.beat < BEAT && j === this.last) return;
      const g = this.o.game, base = `rooms/${g}/${d.code}`, u: Record<string, unknown> = {};
      for (const k of this.done.splice(0)) u[`${base}/inbox/${k}`] = null;
      d.host = this.me; u[`${base}/core`] = JSON.stringify(d); u[`${base}/host`] = this.me; u[`${base}/at`] = serverTimestamp();
      const h = d.seats.find(s => s.id === d.host) ?? d.seats[0];
      u[`lobby/${g}/${d.code}`] = h ? { name: `${h.name}의 방`, face: h.face, count: d.seats.length, playing: d.playing, opt: d.opt, at: serverTimestamp() } : null;
      await update(ref(db()), u); this.beat = now; this.last = JSON.stringify(d);
    };
    return this.writing = this.writing.then(run, run);
  }
  /** 방장이 사라졌으면 남은 사람 중 첫 번째가 이어받는다 */
  private checkHost() {
    if (this.closed || !this.welcomed || !this.d) return;
    if (this.hostId === this.me) { if (!this.isHost) { this.isHost = true; this.listenInbox(); void this.write(true).catch(() => { }); this.drawLobby(); this.results(); } return; }
    if (this.isHost) { this.isHost = false; this.inboxSub?.(); this.inboxSub = null; this.drawLobby(); }
    if (!this.hostId || this.present.has(this.hostId)) { this.hostGoneAt = 0; return; }
    this.hostGoneAt ||= Date.now();
    const next = this.d.seats.find(s => s.id !== this.hostId && this.present.has(s.id));
    if (Date.now() - this.hostGoneAt > AWAY && next?.id === this.me) {
      const d = this.d; d.seats = d.seats.filter(s => s.id !== this.hostId);
      void put(this.roomRef('host'), this.me).catch(() => { });
    }
  }
  private lost(text: string) {
    const wasPlaying = this.playing;
    this.leave(true);
    if (wasPlaying) this.onBackToLobby();
    active = new Together(this.o); active.home(text);
  }
  /** 방에서 나가기 (화면도 닫는다) */
  leave(keepUi = false) {
    if (this.closed) return; this.closed = true;
    clearInterval(this.timer); clearTimeout(this.joinTimer); this.stopList?.(); this.stopList = null;
    this.closeGame();
    const d = this.d, me = this.me, code = this.code, g = this.o.game;
    if (code && me && this.welcomed) {
      void remove(this.roomRef('presence/' + me)).catch(() => { });
      if (this.isHost && d) {
        const rest = d.seats.filter(s => s.id !== me);
        if (!rest.length) void remove(this.roomRef()).then(() => remove(ref(db(), `lobby/${g}/${code}`))).catch(() => { });
        else { d.seats = rest; void update(ref(db()), { [`rooms/${g}/${code}/core`]: JSON.stringify(d) }).catch(() => { }); }
      } else void push(this.roomRef('inbox'), { u: me, m: JSON.stringify({ t: 'leave' }) }).catch(() => { });
    }
    for (const u of this.subs.splice(0)) u(); this.inboxSub?.();
    if (this.used) { this.used = false; setTimeout(unuse, 1500); }
    this.hideHud(); this.root.remove(); if (!keepUi && active === this) active = null;
    for (const id of [...this.friends.keys()]) this.onFriend(null, id);
  }
}

function bind(root: HTMLElement, acts: Record<string, (v: string) => void>) {
  root.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b || !root.contains(b)) return;
    const f = acts[b.dataset.a!]; if (f) { e.preventDefault(); f(b.dataset.v ?? ''); }
  });
}

let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
.tg-root{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:16px;background:rgba(8,30,38,.78);overflow:auto;font-family:Jua,"Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#fff9ea;word-break:keep-all;-webkit-user-select:none;user-select:none}
.tg-root[hidden]{display:none}
.tg-root *,.tg-hud *,.tg-gchat *{box-sizing:border-box}
.tg-card{width:min(520px,100%);background:#12303a;border-radius:24px;padding:20px;display:grid;gap:14px;box-shadow:0 10px 40px rgba(0,0,0,.4)}
.tg-card.tg-wide{width:min(900px,100%)}
.tg-card header{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.tg-card h2{margin:0;font-size:26px;font-weight:400;flex:1}.tg-card h3{margin:6px 0;font-size:18px;font-weight:400}
.tg-cols{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.tg-cols>section{display:grid;gap:10px;align-content:start;background:#1b4552;border-radius:18px;padding:14px}
.tg-btn{border:0;cursor:pointer;background:#ff6b35;color:#fff;font:inherit;font-size:20px;padding:11px 22px;border-radius:14px;box-shadow:0 4px 0 #b83f12}
.tg-btn:active{transform:translateY(3px);box-shadow:0 1px 0 #b83f12}
.tg-btn.tg-small{font-size:15px;padding:7px 12px;background:#2c6272;box-shadow:0 3px 0 #173944}
.tg-btn.tg-big{font-size:22px;padding:13px 24px}
.tg-muted{color:#bcd3d6;font-size:15px;margin:0}.tg-err{color:#ffce3a;margin:0;min-height:1.2em}
.tg-lab{display:grid;gap:6px;font-size:16px}
.tg-root input{font:inherit;font-size:18px;padding:10px 12px;border:0;border-radius:12px;background:#fff9ea;color:#12303a;width:100%;-webkit-user-select:text;user-select:text}
.tg-code{grid-template-columns:auto 1fr auto;align-items:center}
.tg-faces,.tg-opts,.tg-quick{display:flex;flex-wrap:wrap;gap:6px}
.tg-faces button{font-size:24px;width:44px;height:44px;border:0;border-radius:12px;background:#12303a;cursor:pointer}
.tg-faces button.on,.tg-opts button.on{background:#ffce3a;color:#12303a}
.tg-opts button{border:0;border-radius:12px;background:#12303a;color:#fff9ea;font:inherit;font-size:16px;padding:8px 12px;cursor:pointer}
.tg-rooms{display:grid;gap:8px;max-height:320px;overflow:auto}
.tg-room{display:flex;align-items:center;gap:10px;border:0;border-radius:14px;background:#12303a;color:#fff9ea;font:inherit;padding:10px;cursor:pointer;text-align:left}
.tg-room i,.tg-seat i,.tg-rank i,.tg-board i{font-style:normal;font-size:26px}
.tg-room span{flex:1;display:grid}.tg-room small{color:#bcd3d6}.tg-room em{font-style:normal;color:#ffce3a}
.tg-codebox{background:#ffce3a;color:#12303a;border-radius:10px;padding:2px 10px;letter-spacing:3px}
.tg-seats{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tg-seat{display:grid;justify-items:center;gap:2px;background:#12303a;border-radius:14px;padding:10px}
.tg-seat.me{outline:3px solid #ffce3a}.tg-seat.empty{opacity:.5}.tg-seat small{color:#bcd3d6}
.tg-go{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.tg-chat{display:grid;gap:8px}
.tg-log{height:200px;overflow:auto;background:#12303a;border-radius:12px;padding:8px 10px;-webkit-user-select:text;user-select:text}
.tg-log p{margin:3px 0;font-size:16px}.tg-log b{color:#ffce3a;margin-right:6px;font-weight:400}.tg-log p.mine b{color:#8fe3a1}
.tg-quick button{border:0;border-radius:10px;background:#12303a;color:#fff9ea;font:inherit;font-size:14px;padding:5px 8px;cursor:pointer}
.tg-form{display:flex;gap:6px}.tg-form input{font-size:16px;padding:8px 10px}
.tg-rank{display:grid;gap:8px}
.tg-rank p{display:flex;align-items:center;gap:10px;margin:0;background:#1b4552;border-radius:14px;padding:10px 14px;font-size:19px}
.tg-rank p.me{outline:3px solid #ffce3a}.tg-rank em{font-style:normal;width:30px;text-align:center}.tg-rank b{flex:1;font-weight:400}.tg-rank small{color:#bcd3d6}
.tg-hud{position:fixed;top:max(8px,env(safe-area-inset-top));right:8px;z-index:8000;display:grid;gap:6px;justify-items:end;font-family:Jua,"Malgun Gothic",sans-serif;color:#fff9ea;pointer-events:none;max-width:46vw}
.tg-hud.tg-dim{opacity:.35}
.tg-board{background:rgba(18,48,58,.82);border-radius:14px;padding:6px 10px;display:grid;gap:2px}
.tg-board p{margin:0;display:flex;align-items:center;gap:6px;font-size:15px;white-space:nowrap}
.tg-board p.me b{color:#ffce3a}.tg-board p.away{opacity:.45}.tg-board i{font-size:18px}.tg-board b{font-weight:400;overflow:hidden;text-overflow:ellipsis;max-width:7em}.tg-board span{margin-left:auto;padding-left:8px}
.tg-board p.tg-time{color:#ffce3a}.tg-board p.tg-time.hot{color:#ff8a65}
.tg-chatbtn{pointer-events:auto;position:relative}
.tg-chatbtn i{position:absolute;top:-6px;right:-6px;background:#ff6b35;border-radius:10px;font-style:normal;font-size:12px;padding:1px 6px}
.tg-bubbles{display:grid;gap:4px;justify-items:end}
.tg-bubbles p{margin:0;background:rgba(255,249,234,.95);color:#12303a;border-radius:12px;padding:5px 10px;font-size:15px;max-width:100%}
.tg-bubbles b{font-weight:400;color:#c4501f;margin-right:6px}
.tg-gchat{position:fixed;inset:auto 8px 8px auto;z-index:9500;width:min(380px,calc(100vw - 16px));font-family:Jua,"Malgun Gothic",sans-serif;color:#fff9ea}
.tg-gchat .tg-card{padding:12px;gap:8px}.tg-gchat header{display:flex;justify-content:space-between;align-items:center}
.tg-gchat input{font:inherit;font-size:16px;padding:8px 10px;border:0;border-radius:12px;background:#fff9ea;color:#12303a;width:100%}
.tg-gchat .tg-log{height:150px}
@media(max-width:700px){.tg-cols{grid-template-columns:1fr}.tg-card h2{font-size:22px}.tg-log{height:140px}}
`;
  document.head.append(s);
}
