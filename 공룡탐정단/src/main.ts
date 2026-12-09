import * as THREE from 'three';
import './ui/style.css';
import { bgm, sfx, suspendAudio, unlockAudio } from './audio/AudioManager';
import { DETECTIVES, DIFF } from './data/config';
import { Game } from './game/Game';
import { BoardScene } from './scenes/BoardScene';
import { persist, save } from './save/SaveManager';
import { Play } from './ui/Play';
import { Screens, type App } from './ui/Screens';

const $ = (id: string) => document.getElementById(id)!;
const ui = $('ui'), labels = $('labels'), canvas = $('gl') as HTMLCanvasElement;

function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  let play: Play | null = null, paused = false;
  const sc = new BoardScene(canvas, labels, () => { });
  const size = () => {
    const pr = Math.min(devicePixelRatio || 1, save.set.quality === 'high' ? 1.75 : 1.1);
    renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); sc.resize(innerWidth, innerHeight); sc.setShadows(save.set.quality === 'high');
  };
  const stop = () => { play?.dispose(); play = null; labels.classList.add('off'); };
  const store = (g: Game) => { save.game = g.phase === 'over' ? null : JSON.parse(JSON.stringify(g)); persist(); };
  const begin = (g: Game, fresh: boolean) => {
    stop(); screens.close(); unlockAudio(); paused = false; labels.classList.remove('off');
    sc.setup(g); for (const s of g.c.suspects) if (!save.seen.includes(s.dino)) save.seen.push(s.dino);
    play = new Play(ui, g, sc, {
      save: store, pause: () => app.pause(),
      win(g) {
        save.played++; save.solved++; save.streak++; save.best = Math.max(save.best, save.streak); save.stars += g.stars;
        const cul = g.c.suspects[g.c.culprit].dino; save.caught[cul] = (save.caught[cul] ?? 0) + 1;
        const coins = g.stars * 10 + (g.diff === 'hard' ? 15 : g.diff === 'normal' ? 5 : 0) + Math.min(25, (save.streak - 1) * 5); save.coins += coins;
        save.game = null; persist(); bgm('solved'); sfx('win'); setTimeout(() => sfx('coin'), 900);
        setTimeout(() => { screens.result(g, coins, save.streak); }, 600);
      },
      async lose(g) {
        save.played++; save.streak = 0; save.game = null; persist(); play!.busy = true; play!.update(); await sc.escape(); sfx('lose'); bgm('menu'); screens.result(g, 0, 0);
      },
    });
    if (fresh) { save.recent = [g.c.suspects[g.c.culprit].dino, ...save.recent].slice(0, 3); store(g); play.intro(); } else play.resume();
  };
  const app: App = {
    start() {
      const S = save.set, det = DETECTIVES.find(d => d.id === save.detective && save.solved >= d.need)?.id ?? 'pachy';
      const others = DETECTIVES.filter(d => d.id !== det).map(d => d.id);
      const g = Game.create({ diff: S.diff, auto: S.auto, detectives: [det, ...others].slice(0, S.players), items: { reroll: save.owned.reroll, hint: save.owned.hint }, avoid: save.recent, theme: save.theme });
      begin(g, true);
    },
    resume() { try { begin(Game.from(save.game as Record<string, unknown>), false); } catch { save.game = null; persist(); screens.menu(); } },
    again() { app.start(); },
    menu() { stop(); sc.menuScene(); bgm('menu'); screens.menu(); },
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
  renderer.setAnimationLoop(() => { const now = performance.now(), dt = Math.min(0.06, (now - last) / 1000); last = now; sc.update(dt); renderer.render(sc.scene, sc.camera); });
  Object.assign(window, { __dd: { get play() { return play; }, sc, app, screens, save, DIFF, renderer } }); // 테스트용
}
try { boot(); } catch (e) { console.error(e); ui.innerHTML = '<p class="fatal">이 기기에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; }
