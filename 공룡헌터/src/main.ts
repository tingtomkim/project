import * as THREE from 'three';
import './ui/style.css';
import { speciesById } from './characters/DinosaurData';
import { GameScene } from './scenes/GameScene';
import { Showcase } from './scenes/Showcase';
import { save, type MapId } from './save/SaveManager';
import { bgm, suspendAudio, unlockAudio } from './audio/AudioManager';
import { buildThumbs } from './ui/Thumbs';
import * as S from './ui/Screens';
import { coopState, friendsScreen, gameChat, leaveCoop, lobbyScreen } from './ui/CoopScreens';

const canvas = document.getElementById('gl') as HTMLCanvasElement;
let renderer: THREE.WebGLRenderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('ui')!.innerHTML = '<p class="fatal">이 브라우저에서는 3D 화면을 켤 수 없어요. 다른 브라우저로 열어 주세요.</p>'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
buildThumbs(renderer);

const show = new Showcase();
let game: GameScene | null = null, mode = 'menu';

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, save.set.quality === 'high' ? 2 : 1.25)); renderer.setSize(w, h);
  const tall = w < h; show.shift = mode === 'result' || mode === 'maps' ? { x: 0, y: 0 } : mode === 'menu' ? (tall ? { x: 0, y: -0.04 } : { x: 0.17, y: 0 }) : tall ? { x: 0, y: 0.31 } : { x: 0.28, y: 0.15 };
  show.dist = mode === 'select' ? 1.35 : 1.1;
  const z = Math.max(1, Math.min(1.7, Math.min(w / 1280, h / 800))); document.documentElement.style.setProperty('--z', String(z));
  show.resize(w, h); game?.resize(w, h);
}
addEventListener('resize', resize);

function endGame() { game?.dispose(); game = null; renderer.renderLists.dispose(); }
function setMode(m: string) { mode = m; show.victory = m === 'result'; document.body.dataset.mode = m; resize(); }

const app: S.AppApi = {
  go(s) {
    endGame(); bgm('menu'); setMode(s === 'dexDino' || s === 'friends' ? 'select' : s);
    if (s !== 'friends' && coopState.c) leaveCoop();
    if (s === 'friends') friendsScreen(app); else if (s === 'menu') S.menuScreen(app); else if (s === 'select') S.dinoScreen(app, false); else if (s === 'dexDino') S.dinoScreen(app, true); else if (s === 'maps') S.mapScreen(app); else if (s === 'dexWeapon') S.weaponDex(app); else S.settingsScreen(app);
  },
  play(map: MapId, seed = 0) {
    endGame(); S.clearScreen(); setMode('game');
    const c = seed ? coopState.c : null;
    const g: GameScene = new GameScene(save.dino, map, canvas, r => {
      endGame(); show.set(save.dino, true); bgm('menu'); setMode('result');
      if (c?.alive) { c.endRound(); coopState.where = 'result'; S.resultScreen(app, r, true); } else S.resultScreen(app, r);
    }, w => openMenu(w), c ? { c, seed } : undefined);
    game = g; g.input.onKey = c => {
      if (c === 'Enter' && g.net) openMenu('chat');
      else if (c === 'KeyI') { if (g.paused) app.resume(); else openMenu('bag'); }
      else if (c === 'Escape' || c === 'KeyP') { if (g.paused) app.resume(); else openMenu('pause'); }
    };
    resize();
  },
  preview: id => show.set(id, true), demo: () => show.demo(), quality: resize,
  resume() { if (!game) return; S.clearScreen(); game.paused = false; game.menuOpen = false; game.input.clear(); },
  quit: () => app.go('menu'),
  coopPlay: (map, seed) => app.play(map, seed),
  coopLost(text) { if (game?.net) { game.net.solo(); game.hud.toast(`<b>${text}</b><br>혼자서 계속 사냥해요`); } },
  lobby() { endGame(); bgm('menu'); setMode('select'); if (coopState.c?.alive) lobbyScreen(app); else friendsScreen(app); },
  bagChanged() { if (!game) { show.set(save.dino, true); return; } game.player.refreshWeapon(); game.player.refreshStats(); game.hud.refresh(); },
};
let closeChat: (() => void) | null = null;
function openMenu(w: 'pause' | 'bag' | 'chat') {
  if (!game || game.state !== 'play') return;
  if (w === 'chat') { if (closeChat) return closeChat(); const g = game, c = coopState.c; if (!c) return; g.menuOpen = true; closeChat = gameChat(c, () => { closeChat = null; g.menuOpen = false; g.hud.refresh(); }); return; }
  closeChat?.();
  // 같이하기 중에는 게임을 멈추지 않는다 (친구들은 계속 싸우는 중)
  if (game.net) game.menuOpen = true; else game.paused = true;
  game.input.clear();
  if (w === 'pause') S.pauseScreen(app); else S.bagScreen(app, speciesById(save.dino).diet, save.points ? 'stats' : 'weapon');
}

for (const t of ['pointerdown', 'keydown']) addEventListener(t, unlockAudio, true);
document.addEventListener('visibilitychange', () => { suspendAudio(document.hidden); if (document.hidden && game && !game.paused && !game.net) openMenu('pause'); });
document.addEventListener('gesturestart', e => e.preventDefault());

let last = performance.now();
function frame(dt: number) { if (game) { game.update(dt); if (game) renderer.render(game.scene, game.camera); } else if (mode !== 'dexWeapon' && mode !== 'settings') { show.update(dt); renderer.render(show.scene, show.camera); } }
renderer.setAnimationLoop(() => { const n = performance.now(), dt = Math.min(0.1, (n - last) / 1000); last = n; frame(dt); });
app.go('menu');

// 자동 테스트용 (#test 로 열었을 때만)
if (location.hash === '#test') Object.assign(window, { __dh: { app, save, show, renderer, get game() { return game; }, step(n: number, dt = 1 / 60) { for (let i = 0; i < n; i++) if (game) game.update(dt); } } });
