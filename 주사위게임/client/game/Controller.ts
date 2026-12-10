/** 화면 전환과 게임 진행을 묶는다. 혼자 하기는 엔진을 직접, 온라인은 Firebase 방(방장이 심판)을 통해 굴린다. */
import { josa } from '../../shared/josa.ts';
import { act, botLucky, createGame, currentPlayer } from '../../shared/engine.ts';
import type { ClientMsg, GameEvent, GameState, ServerMsg } from '../../shared/types.ts';
import { audio } from '../audio/Audio';
import { CHARACTERS } from '../characters/characters';
import { reward, save, skinOf } from '../characters/progress';
import type { Cloud } from '../net/Cloud';
import { get, set, type Screen } from '../store';
import { GameView } from './GameView';
import { CharView, TitleView } from './MenuViews';
import { Stage } from './Stage';

let stage: Stage, title: TitleView | null = null, chars: CharView | null = null, game: GameView | null = null, net: Cloud | null = null;
let queue: { events: GameEvent[]; state: GameState }[] = [], busy = false, state: GameState | null = null, rides = 0, peak = 0, rewarded = false, gid = 0;

export function boot(canvas: HTMLCanvasElement) { stage = new Stage(canvas); go('title'); (window as any).__game = { get state() { return state; }, get view() { return game; }, get ui() { return get(); }, roll }; }
export const charView = () => chars;

export function go(screen: Screen) {
  if (screen !== 'game' && game) { game = null; gid++; queue = []; busy = false; state = null; set({ view: null, result: null, canRoll: false, banner: null, overview: false, rolling: null }); }
  if (screen === 'char' || screen === 'dex' || screen === 'skins') { if (!chars) { chars = new CharView(); title = null; stage.set(chars); } }
  else if (screen !== 'game') { if (!title) { title = new TitleView(); chars = null; stage.set(title); } audio.music('menu'); }
  set({ screen, error: null });
}
const rename = (p: { id: string }) => p.id === get().me;

function begin(s: GameState, me: string) {
  title = chars = null; const id = ++gid; queue = []; busy = false; state = s; rides = 0; peak = 0; rewarded = false;
  set({ screen: 'game', me, view: s, result: null, canRoll: false, banner: null, overview: false, rolling: null });
  const mine = (f: () => void) => { if (id === gid) f(); };
  game = new GameView(s, me, stage.canvas, { hud: v => mine(() => set({ view: v })), banner: t => mine(() => set({ banner: t })), rolling: r => mine(() => set({ rolling: r })) });
  stage.set(game); audio.music(s.mode);
  if (s.turn > 1) { void pump(); return; }
  busy = true; void game.intro().then(() => mine(() => { busy = false; void pump(); }));
}
export function startSolo() {
  const u = get(), pool = CHARACTERS.filter(c => c.id !== save.char).sort(() => Math.random() - .5);
  set({ online: false });
  begin(createGame({ mode: u.mode, difficulty: u.difficulty, mapType: u.mapType, seed: crypto.getRandomValues(new Uint32Array(1))[0], seats: [
    { id: 'me', name: save.name || '나', charId: save.char, stage: skinOf(save.char), bot: false },
    ...pool.slice(0, u.bots).map((c, i) => ({ id: 'bot' + i, name: c.name, charId: c.id, stage: Math.floor(Math.random() * 3), bot: true })),
  ] }), 'me');
}
export function roll(lucky = false) {
  const u = get(); if (!u.canRoll || !state) return; set({ canRoll: false }); audio.unlock();
  if (u.online) net?.send({ t: 'roll', turn: state.turn, lucky }); else local(lucky);
}
function local(lucky: boolean) { const s = state!, ev = act(s, currentPlayer(s).id, Math.random, lucky); if (ev) { queue.push({ events: ev, state: structuredClone(s) }); void pump(); } }

async function pump() {
  if (busy || !game) return; busy = true; const id = gid, g = game;
  while (queue.length) {
    const b = queue.shift()!;
    if (queue.length < 3) { for (const e of b.events) { if (e.t === 'move' && e.p === get().me && (e.how === 'horse' || e.how === 'dolphin')) rides++; } await g.play(b.events); }
    if (id !== gid) return;
    const me = b.state.players.find(rename); if (me) peak = me.urge;
    g.sync(b.state); finish(b.state);
  }
  busy = false; const s = state; if (!s || s.over) return;
  const c = currentPlayer(s);
  if (c.id === get().me && c.status === 'play') set({ canRoll: true });
  else if (!get().online && c.bot) setTimeout(() => { if (id === gid && !busy) local(botLucky(s)); }, 450);
}
/** 내 승패가 정해졌으면 결과 화면 */
function finish(s: GameState) {
  const u = get(), me = s.players.find(p => p.id === u.me); if (!me) return;
  const done = s.over || me.status !== 'play'; if (!done || (u.result?.final)) return;
  if (u.result && !s.over) return;
  const win = s.winner === u.me, who = s.players.find(p => p.id === s.winner), final = s.over || !u.online;
  const r = rewarded ? u.result?.reward ?? null : reward({ char: me.charId, mode: s.mode, difficulty: s.difficulty, win, urge: peak, rides, online: u.online }); rewarded = true;
  audio.tension = 0; if (!win) audio.play('over');
  set({ canRoll: false, result: { win, final, canWatch: !s.over && u.online, reward: r, title: win ? 'WIN!' : 'GAME OVER', text: win ? (s.mode === 'toilet' ? '휴~ 화장실에 무사히 도착했어요!' : '무인도에 무사히 도착했어요!') : me.status === 'out' ? (s.mode === 'toilet' ? '화장실에 도착하지 못했습니다!' : '상어에게 잡혔습니다!') + (who ? ` (${who.name} 승리)` : '') : `${josa(who?.name ?? '친구', '이', '가')} 먼저 도착했어요!` } });
  if (!final || u.online) return; gid++; busy = false; // 혼자 하기: 남은 컴퓨터 차례는 진행하지 않는다
}
export function again() { if (get().online) { net?.send({ t: 'lobby' }); go('lobby'); } else startSolo(); }
export function quit() { if (get().online && net) { net.leave(); net = null; set({ room: null, online: false, chat: [], unread: 0 }); } go('title'); }
export function overview() { if (!game) return; game.overview = !game.overview; game.resetCam(); set({ overview: game.overview }); }

// ---------------------------------------------------------------- 온라인
export async function online(first: ClientMsg) {
  net?.close(); net = null; set({ online: true, net: 'connecting', error: null });
  const { Cloud } = await import('../net/Cloud'); // Firebase 는 친구 모드에서만 불러온다
  if (!get().online) return;
  const n = net = new Cloud(m => { if (net === n) onMsg(m); }); void n.connect(first);
}
export const send = (m: ClientMsg) => net?.send(m);
export const say = (text: string) => net?.say(text) ?? false;
function onMsg(m: ServerMsg) {
  switch (m.t) {
    case 'welcome': set({ room: m.room }); if (m.game) resume(m.game, m.id); else go('lobby'); break;
    case 'room': set({ room: m.room }); if (!m.room.playing && get().screen === 'game' && state && !state.over) go('lobby'); break;
    case 'game': begin(m.game, net!.id); break;
    case 'events': if (!game) { if (get().screen !== 'lobby') break; begin(m.game, net!.id); break; } state = m.game; set({ canRoll: false }); queue.push({ events: m.events, state: m.game }); void pump(); break;
    case 'error': set({ error: m.text }); if (m.code === 'gone') { set({ room: null, online: false }); if (get().screen !== 'friends') go('friends'); set({ error: m.text }); } else if (m.code === 'turn' && state && !busy) { const c = currentPlayer(state); set({ canRoll: c.id === get().me }); } break;
  }
}
/** 다시 접속: 같은 판이면 상태만 맞추고, 아니면 새로 연다 */
function resume(s: GameState, me: string) {
  if (game && state && state.map.seed === s.map.seed) { state = s; queue = [{ events: [], state: s }]; if (!busy) void pump(); } else begin(s, me);
  finish(s);
}
