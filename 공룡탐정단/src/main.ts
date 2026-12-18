import * as THREE from 'three';
import './ui/style.css';
import { bgm, sfx, suspendAudio, unlockAudio } from './audio/AudioManager';
import { DETECTIVES, DIFF } from './data/config';
import { Game } from './game/Game';
import { BoardScene } from './scenes/BoardScene';
import { persist, save } from './save/SaveManager';
import { Play, type PlayNet } from './ui/Play';
import { openTogether, type Together } from './net/together';
import type { Diff } from './data/config';

/** 같은 씨앗이면 같은 수가 나오는 난수 (친구들이 똑같은 사건을 받도록) */
const seeded = (a: number) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
import { Screens, type App } from './ui/Screens';

const $ = (id: string) => document.getElementById(id)!;
const ui = $('ui'), labels = $('labels'), canvas = $('gl') as HTMLCanvasElement;

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  let play: Play | null = null, paused = false, coop: Together | null = null;
  const sc = new BoardScene(canvas, labels, () => { });
  const size = () => {
    const pr = Math.min(devicePixelRatio || 1, save.set.quality === 'high' ? 1.75 : 1.1);
    renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); sc.resize(innerWidth, innerHeight); sc.setShadows(save.set.quality === 'high');
  };
  const stop = () => { play?.dispose(); play = null; labels.classList.add('off'); };
  const store = (g: Game) => { if (coop) return; save.game = g.phase === 'over' ? null : JSON.parse(JSON.stringify(g)); persist(); };
  const begin = (g: Game, fresh: boolean, net?: PlayNet) => {
    stop(); screens.close(); unlockAudio(); paused = false; labels.classList.remove('off');
    sc.setup(g); for (const s of g.c.suspects) if (!save.seen.includes(s.dino)) save.seen.push(s.dino);
    play = new Play(ui, g, sc, {
      save: store, pause: () => app.pause(),
      win(g) {
        save.played++; save.solved++; save.streak++; save.best = Math.max(save.best, save.streak); save.stars += g.stars;
        const cul = g.c.suspects[g.c.culprit].dino; save.caught[cul] = (save.caught[cul] ?? 0) + 1;
        const coins = g.stars * 10 + (g.diff === 'hard' ? 15 : g.diff === 'normal' ? 5 : 0) + Math.min(25, (save.streak - 1) * 5); save.coins += coins;
        save.game = null; persist(); bgm('solved'); sfx('win'); setTimeout(() => sfx('coin'), 900);
        setTimeout(() => { screens.result(g, coins, save.streak); coop?.finish(g.stars, '🎉 범인을 잡았어요!'); }, 600);
      },
      async lose(g) {
        save.played++; save.streak = 0; save.game = null; persist(); play!.busy = true; play!.update(); await sc.escape(); sfx('lose'); bgm('menu'); screens.result(g, 0, 0); coop?.finish(0, '🎈 범인이 도망갔어요');
      },
    }, net);
    if (net) { play.intro(); return; }
    if (fresh) { save.recent = [g.c.suspects[g.c.culprit].dino, ...save.recent].slice(0, 3); store(g); play.intro(); } else play.resume();
  };
  const app: App = {
    start() {
      const S = save.set, det = DETECTIVES.find(d => d.id === save.detective && save.solved >= d.need)?.id ?? 'pachy';
      const others = DETECTIVES.filter(d => d.id !== det).map(d => d.id);
      const g = Game.create({ diff: S.diff, auto: S.auto, detectives: [det, ...others].slice(0, S.players), items: { reroll: save.owned.reroll, hint: save.owned.hint }, avoid: save.recent, theme: save.theme });
      begin(g, true);
    },
    /** 친구와 함께하기: 친구마다 탐정 한 명씩 맡아 차례대로 움직이며 함께 범인을 찾는다 */
    friends() {
      coop?.leave(); coop = null; screens.close();
      coop = openTogether({
        game: 'dino-detective', title: '공룡 탐정단', startText: '🔍 함께 수사 시작!', scoreName: '⭐',
        options: { label: '난이도', list: (Object.keys(DIFF) as Diff[]).map(k => ({ id: k, name: DIFF[k].name })) },
        onStart: (t, info) => {
          coop = t; const seats = t.d!.seats, me = t.seatIndex;
          const g = Game.create({ diff: (info.opt in DIFF ? info.opt : 'easy') as Diff, auto: true, detectives: DETECTIVES.map(d => d.id).slice(0, seats.length), items: { reroll: false, hint: false }, theme: save.theme }, seeded(info.seed));
          const net: PlayNet = {
            names: seats.map(s => `${s.face} ${s.name}`),
            // 내 차례이거나, 차례인 친구가 사라졌으면 방장이 대신 움직인다
            mine: () => play?.g.cur === me || (t.host && t.away(seats[play?.g.cur ?? 0]?.id ?? '')),
            send: m => t.ev(m),
          };
          t.onEvent = (_u, m) => play?.remote(m);
          t.onBackToLobby = () => { stop(); sc.menuScene(); bgm('menu'); };
          begin(g, true, net);
        },
        onExit: () => { coop = null; app.menu(); },
      });
    },
    resume() { try { begin(Game.from(save.game as Record<string, unknown>), false); } catch { save.game = null; persist(); screens.menu(); } },
    again() { app.start(); },
    menu() { coop?.leave(); coop = null; stop(); sc.menuScene(); bgm('menu'); screens.menu(); },
    quality: size, theme() { sc.setTheme(save.theme); if (!play) sc.menuScene(); },
    pause() { if (!play || paused) return; paused = true; screens.pause(); },
    unpause() { paused = false; screens.close(); },
    quit() { if (play) store(play.g); paused = false; app.menu(); },
  };
  const screens = new Screens(ui, app);
  addEventListener('resize', size); size();
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => unlockAudio());
  document.addEventListener('visibilitychange', () => suspendAudio(document.hidden));
  labels.classList.add('off'); bgm('menu'); screens.menu();
  let last = performance.now();
  renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.06, (now - last) / 1000); last = now; sc.update(dt);
    if (coop && play) coop.pl({ s: play.g.found.length }); renderer.render(sc.scene, sc.camera); });
  Object.assign(window, { __dd: { get play() { return play; }, sc, app, screens, save, DIFF, renderer } }); // 테스트용
}
try { boot(); } catch (e) { console.error(e); ui.innerHTML = '<p class="fatal">이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; }
