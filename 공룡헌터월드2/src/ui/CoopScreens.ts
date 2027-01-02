import { dinoLv } from '../skills/SkillManager';
import { SPECIES, speciesById } from '../characters/DinosaurData';
import { MAPS, mapInfo } from '../maps/GameMap';
import { persist, save, type MapId } from '../save/SaveManager';
import { sfx } from '../audio/AudioManager';
import { Coop, MAX, watchRooms, type ChatLine, type LobbyRoom, type RoomD } from '../net/Coop';
import { CHAT_MAX, QUICK } from '../net/chat';
import { bagScreen, bind, clearScreen, mount, type AppApi } from './Screens';
import { dinoThumb } from './Thumbs';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const cleanName = (s: string) => s.replace(/[<>]/g, '').trim().slice(0, 10);

/** 친구와 함께하기 상태 (방 하나) */
export const coopState = { c: null as Coop | null, round: 0, where: '' as '' | 'lobby' | 'game' | 'result' };
let stopList: (() => void) | null = null;
/** 채팅이 오면 알릴 곳들 (대기실 채팅 상자, 게임 화면) */
export const chatHooks = new Set<(l: ChatLine | null) => void>();
export function leaveCoop() { stopList?.(); stopList = null; coopState.c?.leave(); coopState.c = null; coopState.where = ''; }

/** 친구와 함께하기 첫 화면: 이름 · 방 목록 · 방 만들기 */
export function friendsScreen(app: AppApi) {
  leaveCoop();
  let map: MapId = 'grass', rooms: LobbyRoom[] | null = null, err = '', busy = false;
  const sp = speciesById(save.dino);
  const d = mount('friends', `<header class="top"><button class="btn small" data-act="back">← 뒤로</button><h2>친구와 함께하기</h2><span class="lv">공룡 Lv.${dinoLv(save, save.dino)}</span></header>
    <div class="fbody"><section class="fme panel">
      <label class="fname">내 이름 <input data-k="name" maxlength="10" placeholder="이름을 써 주세요" value="${esc(save.name)}"></label>
      <div class="fdino"><img src="${dinoThumb(sp.id)}" alt=""><div><b>${sp.name}</b><small>대기실에서 공룡을 바꿀 수 있어요</small></div></div>
      <h3>새 방 사냥터</h3><div class="fmaps">${MAPS.map(m => `<button class="fmap" data-act="map" data-v="${m.id}" style="--c:${m.css}">${m.name}</button>`).join('')}</div>
      <button class="btn big" data-act="create">방 만들기</button>
      <label class="fcode">초대 코드 <input data-k="code" maxlength="4" placeholder="ABCD"><button class="btn small" data-act="code">들어가기</button></label>
    </section><section class="frooms panel"><h3>들어갈 수 있는 방</h3><div class="rlist" data-k="list"><p class="muted">방 목록을 불러오는 중...</p></div><p class="msg" data-k="err"></p></section></div>`, {
    back: () => { leaveCoop(); app.go('menu'); },
    map: v => { map = v as MapId; draw(); },
    create: () => go(c => c.create(name(), save.dino, map)),
    join: v => go(c => c.join(v, name(), save.dino)),
    code: () => { const v = (d.querySelector<HTMLInputElement>('[data-k=code]')!.value || '').toUpperCase(); if (v.length === 4) go(c => c.join(v, name(), save.dino)); else { err = '초대 코드 4글자를 써 주세요.'; draw(); } },
  });
  const q = (k: string) => d.querySelector<HTMLElement>(`[data-k=${k}]`)!;
  const name = () => { const v = cleanName((q('name') as HTMLInputElement).value) || '헌터' + (1 + Math.floor(Math.random() * 99)); save.name = v; persist(); (q('name') as HTMLInputElement).value = v; return v; };
  const draw = () => {
    d.querySelectorAll<HTMLElement>('.fmap').forEach(b => b.classList.toggle('on', b.dataset.v === map));
    q('err').textContent = err;
    q('list').innerHTML = rooms === null ? `<p class="muted">${err ? '' : '방 목록을 불러오는 중...'}</p>` : rooms.length ? rooms.map(r => `<button class="room" data-act="join" data-v="${r.code}"><img src="${dinoThumb(r.dino)}" alt=""><span><b>${esc(r.name)}</b><small>${mapInfo(r.map)?.name ?? ''} · ${r.count}/${MAX}명</small></span><em>들어가기</em></button>`).join('') : '<p class="muted">아직 방이 없어요. 방을 만들어 친구를 불러 보세요!</p>';
  };
  const go = (f: (c: Coop) => Promise<void>) => {
    if (busy) return; busy = true; err = '연결하는 중...'; draw();
    const c = new Coop(); coopState.c = c; let entered = false;
    c.onChat = l => { for (const f of [...chatHooks]) f(l); };
    c.onError = t => { if (!entered) { busy = false; err = t; coopState.c = null; draw(); } else coopError(app, t); };
    c.onRoom = r => { if (!entered) { entered = true; stopList?.(); stopList = null; lobbyScreen(app); } onRoom(app, r); };
    void f(c);
  };
  stopList = watchRooms((r, e) => { rooms = r; if (e) err = e; draw(); });
  draw();
}

/** 방 정보가 바뀜: 대기실 다시 그리기, 시작했으면 게임으로 */
function onRoom(app: AppApi, d: RoomD) {
  if (d.playing && d.round > coopState.round && coopState.where !== 'game') { coopState.round = d.round; coopState.where = 'game'; app.coopPlay(d.map, d.seed); return; }
  if (coopState.where === 'lobby') redrawLobby?.();
}
function coopError(app: AppApi, text: string) {
  const c = coopState.c; coopState.c = null;
  if (coopState.where === 'game') { app.coopLost(text); return; }
  void c; if (coopState.where === 'lobby') { coopState.where = ''; friendsScreen(app); const e = document.querySelector<HTMLElement>('.friends [data-k=err]'); if (e) e.textContent = text; }
}

let redrawLobby: (() => void) | null = null;
/** 대기실: 함께할 사람 · 사냥터 · 내 공룡 · 채팅 */
export function lobbyScreen(app: AppApi) {
  const c = coopState.c; if (!c) return friendsScreen(app);
  coopState.where = 'lobby'; c.onRoom = r => onRoom(app, r); c.onError = t => coopError(app, t); c.onHost = () => redrawLobby?.();
  app.preview(save.dino);
  const d = mount('lobby', `<header class="top"><button class="btn small" data-act="out">← 방 나가기</button><h2>대기실 <span class="code" data-k="code"></span></h2><span class="lv" data-k="net"></span></header>
    <div class="lbody"><section class="panel lmain"><div class="seats" data-k="seats"></div><div data-k="map"></div>
      <h3>내 공룡</h3><div class="dpick">${SPECIES.map(s => `<button data-act="dino" data-v="${s.id}" title="${s.name}"><img src="${dinoThumb(s.id)}" alt="${s.name}"></button>`).join('')}</div>
      <div class="row"><button class="btn small" data-act="gear">🛡️ 장비 바꾸기</button><span data-k="go"></span></div></section>
    <section class="panel lchat"><h3>채팅</h3><div class="chatbox" data-k="chat"></div></section></div>`, {
    out: () => { leaveCoop(); app.go('menu'); },
    dino: v => { save.dino = v; persist(); app.preview(v); c.setMe(save.name, v); draw(); },
    map: v => c.setMap(v as MapId),
    start: () => { sfx('up'); c.begin(); },
    gear: () => { coopState.where = ''; bagScreen(app, speciesById(save.dino).diet, 'helmet', () => lobbyScreen(app)); },
  });
  const q = (k: string) => d.querySelector<HTMLElement>(`[data-k=${k}]`)!;
  chatBox(q('chat'), c);
  const draw = () => {
    const r = c.d; if (!r || !d.isConnected) return;
    q('code').textContent = r.code;
    q('net').textContent = c.net === 'lost' ? '⚠️ 연결이 끊겼어요' : c.host ? '👑 내가 방장' : '';
    q('seats').innerHTML = Array.from({ length: MAX }, (_, i) => { const s = r.seats[i]; return s ? `<div class="seat${s.id === c.me ? ' me' : ''}"><img src="${dinoThumb(s.dino)}" alt=""><b>${esc(s.name)}</b><small>${s.id === r.host ? '👑 방장' : speciesById(s.dino).name}</small></div>` : '<div class="seat empty"><b>빈 자리</b><small>친구를 기다려요</small></div>'; }).join('');
    q('map').innerHTML = c.host ? `<h3>사냥터 고르기</h3><div class="fmaps">${MAPS.map(m => `<button class="fmap${m.id === r.map ? ' on' : ''}" data-act="map" data-v="${m.id}" style="--c:${m.css}">${m.name}</button>`).join('')}</div>` : `<h3>사냥터: <b style="color:${mapInfo(r.map).css}">${mapInfo(r.map).name}</b></h3>`;
    q('go').innerHTML = c.host ? `<button class="btn big" data-act="start">사냥 시작!</button>` : '<span class="muted">방장이 시작하면 함께 출발해요</span>';
    d.querySelectorAll<HTMLElement>('.dpick button').forEach(b => b.classList.toggle('on', b.dataset.v === save.dino));
  };
  redrawLobby = draw; c.onNet = draw; draw();
  // 처음 들어왔을 때 내 공룡·이름을 알려 준다
  if (!c.host) c.setMe(save.name, save.dino);
}

/** 채팅 상자: 대화 목록 + 빠른 채팅 + 입력 */
export function chatBox(host: HTMLElement, c: Coop, onSent?: () => void) {
  host.innerHTML = `<div class="clog"></div><div class="cquick">${QUICK.map(t => `<button data-act="q" data-v="${t}">${t}</button>`).join('')}</div><form class="cform"><input maxlength="${CHAT_MAX}" placeholder="하고 싶은 말 (Enter)" enterkeyhint="send"><button class="btn small">보내기</button></form>`;
  const log = host.querySelector<HTMLElement>('.clog')!, inp = host.querySelector('input')!;
  const line = (l: ChatLine) => `<p class="${l.u === c.me ? 'mine' : ''}"><b>${esc(l.name)}</b>${esc(l.text)}</p>`;
  const draw = () => { log.innerHTML = c.chat.length ? c.chat.map(line).join('') : '<p class="muted">반갑게 인사해 보세요 👋</p>'; log.scrollTop = log.scrollHeight; };
  const send = (t: string) => { if (c.say(t)) { sfx('ui'); onSent?.(); } else sfx('no'); };
  bind(host, { q: v => send(v) });
  host.querySelector('form')!.addEventListener('submit', e => { e.preventDefault(); if (inp.value.trim()) { send(inp.value); inp.value = ''; } });
  const hook = () => { if (!host.isConnected) { chatHooks.delete(hook); return; } c.unread = 0; draw(); }; chatHooks.add(hook);
  c.unread = 0; draw();
  return { input: inp, draw };
}

/** 게임 중 채팅 창 (게임은 멈추지 않는다) */
export function gameChat(c: Coop, onClose: () => void) {
  const el = document.createElement('div'); el.className = 'gchat';
  el.innerHTML = `<div class="gchat-in"><header><b>채팅</b><button class="btn small" data-x>닫기</button></header><div class="chatbox"></div></div>`;
  document.getElementById('ui')!.append(el);
  const close = () => { el.remove(); onClose(); };
  const box = chatBox(el.querySelector('.chatbox')!, c, () => { });
  el.querySelector('[data-x]')!.addEventListener('click', close);
  box.input.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  setTimeout(() => box.input.focus(), 50);
  return close;
}
export { clearScreen };
